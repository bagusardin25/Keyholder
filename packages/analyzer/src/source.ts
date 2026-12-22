/**
 * Where the running code comes from (SEP-55).
 *
 * A Wasm file can name its source repository in its metadata, but anyone can write any name there.
 * GitHub can sign that a workflow of that repository built a file with exactly this hash. Keyholder
 * looks that signed statement up, checks the signature against Sigstore's public trust root, and
 * reads the repository and the commit from the certificate, not from the unsigned parts.
 *
 * It proves which repository and commit the code came from. It does not say that the code is safe.
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bundleFromJSON } from '@sigstore/bundle';
import { getTrustedRoot } from '@sigstore/tuf';
import { toSignedEntity, toTrustMaterial, Verifier } from '@sigstore/verify';
import type { CodeFacts, Evidence, SourceProof } from './types.ts';

export type TrustedRoot = Awaited<ReturnType<typeof getTrustedRoot>>;

const GITHUB = 'https://github.com';
const API = 'https://api.github.com';
const TIMEOUT_MS = 8000;
/** GitHub's own identity provider. A certificate from any other issuer is not a GitHub build. */
const ISSUER = 'https://token.actions.githubusercontent.com';

/** Certificate extensions of GitHub builds: https://github.com/sigstore/fulcio/blob/main/docs/oid-info.md */
const FULCIO = '1.3.6.1.4.1.57264.1.';
const EXTENSION = { repo: `${FULCIO}12`, commit: `${FULCIO}13`, ref: `${FULCIO}14`, run: `${FULCIO}21` };

export interface SignedBuild {
  /** `owner/name` */
  repo: string;
  commit: string;
  ref: string;
  /** The workflow run, on GitHub. */
  run: string;
}

/** `owner/name` from `github:owner/name` (SEP-55), a GitHub URL, or the bare form some contracts use. */
export function githubRepo(declared: string): string | undefined {
  const m = /^(?:github:|(?:git\+)?https:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(
    declared.trim(),
  );
  if (!m || [m[1], m[2]].some((part) => /^\.+$/.test(part!))) return undefined;
  return `${m[1]}/${m[2]}`;
}

/**
 * GitHub signs builds of private repositories with keys of its own, and writes no entry in the public
 * log. Such a proof may be fine, but Sigstore's public trust root cannot tell.
 */
export class PrivateBuildError extends Error {
  constructor() {
    super('it was signed while the repository was private, with keys that are not in the public trust root');
  }
}

/**
 * Checks one Sigstore bundle from GitHub. Throws when the signature, the certificate, the
 * transparency log entry or the file hash does not match.
 */
export function verifyBuild(bundle: unknown, wasmHash: string, root: TrustedRoot): SignedBuild {
  const parsed = bundleFromJSON(bundle);
  if (!parsed.verificationMaterial.tlogEntries.length) throw new PrivateBuildError();
  const { identity } = new Verifier(toTrustMaterial(root)).verify(toSignedEntity(parsed));
  if (identity?.extensions?.issuer !== ISSUER) throw new Error('not signed by a GitHub workflow');

  // The signature covers the payload, so the hash in it can be trusted from here on.
  if (parsed.content.$case !== 'dsseEnvelope') throw new Error('not a build statement');
  const statement = JSON.parse(parsed.content.dsseEnvelope.payload.toString('utf8')) as {
    subject?: { digest?: { sha256?: string } }[];
  };
  if (!statement.subject?.some((s) => s.digest?.sha256 === wasmHash))
    throw new Error('the statement is about another file');

  const read = (oid: string) => {
    const found = identity.oids?.find((o) => o.oid?.id.join('.') === oid);
    if (!found) throw new Error(`the certificate has no extension ${oid}`);
    return derString(found.value);
  };
  return {
    repo: read(EXTENSION.repo).replace(`${GITHUB}/`, ''),
    commit: read(EXTENSION.commit),
    ref: read(EXTENSION.ref),
    run: read(EXTENSION.run),
  };
}

/** The text of a DER-encoded UTF8String. */
function derString(der: Buffer): string {
  const long = der[1]! > 0x80 ? der[1]! - 0x80 : 0;
  return der.subarray(2 + long).toString('utf8');
}

let trust: Promise<TrustedRoot> | undefined;
/** Sigstore's public keys, fetched and checked through TUF, once per process. */
function trustedRoot(): Promise<TrustedRoot> {
  trust ??= getTrustedRoot({
    cachePath: join(tmpdir(), 'keyholder-sigstore'),
    timeout: TIMEOUT_MS / 2,
    retry: 1,
  });
  trust.catch(() => {
    trust = undefined;
  });
  return trust;
}

/** Signed builds never change, so a verified answer is kept for the life of the process. */
const verified = new Map<string, SourceProof>();

export interface SourceOptions {
  /** Raises GitHub's limit of 60 anonymous requests per hour. Any token works; it needs no rights. */
  githubToken?: string | undefined;
  /** Answers that were verified before, by Wasm hash. */
  known?: ReadonlyMap<string, SourceProof> | undefined;
}

/** Finds and checks the signed build of `code`. Never throws: a failed lookup is an answer too. */
export async function proveSource(
  code: Pick<CodeFacts, 'wasmHash' | 'sourceRepo'>,
  { githubToken = process.env.GITHUB_TOKEN, known }: SourceOptions = {},
): Promise<SourceProof> {
  const declared = code.sourceRepo;
  if (!declared)
    return { status: 'none', detail: 'The code does not name a source repository.', evidence: [] };

  const hit = verified.get(code.wasmHash) ?? known?.get(code.wasmHash);
  if (hit) return hit;

  const repo = githubRepo(declared);
  if (!repo) {
    return {
      status: 'declared',
      declared,
      detail: `The code names ${declared} as its source. That is not on GitHub, so there is no signed build to look up.`,
      evidence: [],
    };
  }
  const evidence = [{ label: `${repo} on GitHub`, url: `${GITHUB}/${repo}` }];
  const unproven = (detail: string): SourceProof => ({
    status: 'declared',
    declared,
    repo,
    detail,
    evidence,
  });

  let bundles: unknown[];
  let root: TrustedRoot;
  try {
    [bundles, root] = await Promise.all([fetchBundles(repo, code.wasmHash, githubToken), trustedRoot()]);
  } catch (e) {
    return {
      status: 'unchecked',
      declared,
      repo,
      detail: `The code names ${repo} as its source. The signed build could not be looked up just now: ${e instanceof Error ? e.message : String(e)}.`,
      evidence,
    };
  }
  if (!bundles.length)
    return unproven(`The code names ${repo} as its source, but GitHub has no signed build of it.`);

  const problems = new Set<string>();
  let onlyPrivate = true;
  for (const bundle of bundles) {
    try {
      const build = verifyBuild(bundle, code.wasmHash, root);
      if (build.repo.toLowerCase() !== repo.toLowerCase()) {
        onlyPrivate = false;
        problems.add(`it was signed for ${build.repo}`);
        continue;
      }
      const proof = signedBy(build, declared);
      verified.set(code.wasmHash, proof);
      return proof;
    } catch (e) {
      if (!(e instanceof PrivateBuildError)) onlyPrivate = false;
      problems.add(e instanceof Error ? e.message : String(e));
    }
  }
  const why = [...problems].join('; ');
  if (onlyPrivate) {
    return {
      ...unproven(
        `The code names ${repo} as its source. GitHub has a signed build, but Keyholder cannot check it: ${why}.`,
      ),
      status: 'unchecked',
    };
  }
  return unproven(
    `The code names ${repo} as its source. GitHub has a build statement, but it did not pass the check: ${why}.`,
  );
}

function signedBy(build: SignedBuild, declared: string): SourceProof {
  const { repo, commit, ref, run } = build;
  const evidence: Evidence[] = [
    { label: `Source at commit ${commit.slice(0, 7)}`, url: `${GITHUB}/${repo}/tree/${commit}` },
    { label: 'The workflow run that built it', url: run },
  ];
  return {
    status: 'verified',
    declared,
    repo,
    commit,
    ref: ref.replace(/^refs\/(heads|tags)\//, ''),
    detail: `GitHub signed that a workflow of ${repo} built exactly this code from commit ${commit.slice(0, 7)}. Keyholder checked the signature. It proves where the code comes from, not that it is safe.`,
    evidence,
  };
}

async function fetchBundles(repo: string, wasmHash: string, token?: string): Promise<unknown[]> {
  const res = await fetch(`${API}/repos/${repo}/attestations/sha256:${wasmHash}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'keyholder',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 404) return [];
  if (res.status === 403 || res.status === 429) throw new Error('GitHub’s request limit is reached');
  if (!res.ok) throw new Error(`GitHub answered with status ${res.status}`);
  const body = (await res.json()) as { attestations?: { bundle?: unknown }[] };
  return (body.attestations ?? []).flatMap((a) => (a.bundle ? [a.bundle] : []));
}
