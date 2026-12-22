import { readFileSync } from 'node:fs';
import { TrustedRoot } from '@sigstore/protobuf-specs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { githubRepo, PrivateBuildError, proveSource, verifyBuild } from '../src/source.ts';
import type { SourceProof } from '../src/types.ts';

/** A real, public proof: GitHub's signed build of the Blend v2 backstop on mainnet. */
const recorded = JSON.parse(readFileSync(new URL('fixtures/signed-build.json', import.meta.url), 'utf8'));
const root = TrustedRoot.fromJSON(recorded.trustedRoot);
const { repo, wasmHash } = recorded;
const copy = () => structuredClone(recorded.bundle);

vi.mock('@sigstore/tuf', () => ({ getTrustedRoot: async () => root }));
afterEach(() => vi.unstubAllGlobals());

/** Lets GitHub answer with these bundles, and counts the requests. */
function github(bundles: unknown[], status = 200) {
  const fetch = vi.fn(
    async (_url: string) =>
      new Response(JSON.stringify({ attestations: bundles.map((bundle) => ({ bundle })) }), { status }),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('verifyBuild', () => {
  it('reads repository and commit from the signed certificate', () => {
    expect(verifyBuild(copy(), wasmHash, root)).toEqual({
      repo,
      commit: 'c19abee5b9be4f49e0cda9057e87d343e5dcc095',
      ref: 'refs/tags/v2.0.0',
      run: 'https://github.com/blend-capital/blend-contracts-v2/actions/runs/14450325635/attempts/1',
    });
  });

  it('refuses a valid signature for another file', () => {
    expect(() => verifyBuild(copy(), '0'.repeat(64), root)).toThrow('another file');
  });

  it('refuses a statement that was changed after signing', () => {
    const forged = copy();
    const statement = JSON.parse(Buffer.from(forged.dsseEnvelope.payload, 'base64').toString());
    statement.subject[0].digest.sha256 = 'a'.repeat(64);
    forged.dsseEnvelope.payload = Buffer.from(JSON.stringify(statement)).toString('base64');
    expect(() => verifyBuild(forged, 'a'.repeat(64), root)).toThrow();
  });

  it('tells a build of a private repository from a bad signature', () => {
    const withoutLog = copy();
    withoutLog.verificationMaterial.tlogEntries = [];
    expect(() => verifyBuild(withoutLog, wasmHash, root)).toThrow(PrivateBuildError);
  });
});

describe('proveSource', () => {
  const status = async (sourceRepo?: string, known?: Map<string, SourceProof>) =>
    (await proveSource({ wasmHash, ...(sourceRepo ? { sourceRepo } : {}) }, { known })).status;

  it('needs no request when the code names no repository, or one that is not on GitHub', async () => {
    const fetch = github([]);
    expect(await status()).toBe('none');
    expect(await status('radicle:zssaAF91kxuquZmZCV2SiK2FNX6s')).toBe('declared');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('does not accept a proof that was signed for another repository', async () => {
    github([copy()]);
    const proof = await proveSource({ wasmHash, sourceRepo: 'github:someone/else' });
    expect(proof.status).toBe('declared');
    expect(proof.detail).toContain('signed for blend-capital/blend-contracts-v2');
  });

  it('says that it does not know when GitHub cannot be asked', async () => {
    github([], 403);
    const proof = await proveSource({ wasmHash, sourceRepo: `github:${repo}` });
    expect(proof.status).toBe('unchecked');
    expect(proof.detail).toContain('request limit');
  });

  it('keeps a claim without a signed build a claim', async () => {
    github([], 404);
    expect(await status(`github:${repo}`)).toBe('declared');
  });

  it('accepts one good proof among bad ones, and remembers it', async () => {
    const bad = copy();
    bad.dsseEnvelope.signatures[0].sig = Buffer.from('nonsense').toString('base64');
    const fetch = github([bad, copy()]);
    const proof = await proveSource({ wasmHash, sourceRepo: `github:${repo}` });
    expect(proof).toMatchObject({ status: 'verified', repo, ref: 'v2.0.0' });
    await proveSource({ wasmHash, sourceRepo: `github:${repo}` });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

it('githubRepo reads the forms that contracts use', () => {
  for (const form of ['github:a/b', 'https://github.com/a/b', 'https://github.com/a/b.git', 'a/b'])
    expect(githubRepo(form), form).toBe('a/b');
  for (const form of ['radicle:zssa', 'https://gitlab.com/a/b', 'github:a/b/../../c', 'a/b?x=1', '../..'])
    expect(githubRepo(form), form).toBeUndefined();
});
