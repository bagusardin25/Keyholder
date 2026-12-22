/**
 * keyholder: who can change this Soroban contract, read from the ledger.
 *
 *   keyholder inspect <contractId> [--network mainnet|testnet] [--json]
 *   keyholder diff <contractId> <new.wasm> [--network mainnet|testnet] [--json]
 *
 * Installed on the PATH as `stellar-keyholder`, it is also a plugin of the Stellar CLI:
 * `stellar keyholder inspect <contractId>`.
 *
 * Exit codes: 0 ok · 1 diff found policy violations · 2 usage or lookup error.
 */
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import {
  analyzeWasm,
  type ContractReport,
  type DiffReport,
  describeControl,
  describeSigners,
  diffCode,
  formatDelay,
  inspectContract,
  KeyholderError,
  type Network,
} from '@keyholder/analyzer';

const USAGE = `Who can change a Soroban contract, and what a new Wasm would add.

  keyholder inspect <contractId> [--network mainnet|testnet] [--json]
  keyholder diff <contractId> <new.wasm> [--network mainnet|testnet] [--json]

As a plugin of the Stellar CLI: stellar keyholder inspect <contractId>
Nothing is signed or sent. diff exits with 1 when the new code adds a power.`;

async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      network: { type: 'string', short: 'n', default: 'mainnet' },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  const [command, ...rest] = positionals;
  if (values.help || !command) {
    console.log(USAGE);
    return command ? 0 : 2;
  }
  const network = values.network as Network;
  if (network !== 'mainnet' && network !== 'testnet') {
    console.error(`--network must be mainnet or testnet, got "${values.network}"`);
    return 2;
  }

  if (command === 'inspect') {
    const [id] = rest;
    if (!id) return usage();
    const report = await inspectContract(id, { network });
    console.log(values.json ? JSON.stringify(report, null, 2) : renderReport(report));
    return 0;
  }

  if (command === 'diff') {
    const [id, file] = rest;
    if (!id || !file) return usage();
    const [report, bytes] = await Promise.all([inspectContract(id, { network }), readFile(file)]);
    if (!report.code) {
      console.error(
        'The live contract has no Wasm code to compare (Stellar Asset Contract or unresolved reference).',
      );
      return 2;
    }
    const { metaRaw: _ignored, ...candidate } = analyzeWasm(new Uint8Array(bytes));
    const diff = diffCode(report.code, candidate);
    console.log(values.json ? JSON.stringify(diff, null, 2) : renderDiff(report, diff));
    return diff.policyViolations.length ? 1 : 0;
  }

  console.error(`Unknown command "${command}".`);
  return usage();
}

function usage(): number {
  console.error(USAGE);
  return 2;
}

const BASIS: Record<ContractReport['summary']['basis'], string> = {
  simulation: 'proven: the upgrade was simulated on the live contract (nothing signed or sent)',
  storage: 'inferred from role names in storage, NOT proven',
  bytecode: 'follows from the bytecode or the executable type',
  none: 'could not be determined',
};

const CONTROLLER_BASIS: Record<ContractReport['controllers'][number]['basis'], string> = {
  simulation: 'proven by simulation',
  getters: 'count reported by the contract itself',
  storage: 'role names in storage, NOT proven',
  none: 'not readable',
};

const SOURCE_STATUS: Record<NonNullable<ContractReport['source']>['status'], string> = {
  verified: 'proven by a signed build',
  declared: 'claimed by the code, NOT proven',
  none: 'not named',
  unchecked: 'claimed by the code, could not be checked',
};

const STATUS_MARK: Record<string, string> = {
  pass: '✓',
  met: '✓',
  warn: '!',
  not_met: '✗',
  fail: '✗',
  info: '·',
  unknown: '?',
  'n/a': '–',
};

function renderReport(r: ContractReport): string {
  const out: string[] = [];
  out.push(`${r.contractId}  (${r.network}, as of ledger ${r.asOfLedger}, protocol ${r.networkProtocol})`);
  if (r.fixture) out.push(`Demo fixture: ${r.fixture.name}. ${r.fixture.description}`);
  out.push('');
  out.push(`POWERS  ${r.summary.headline}`);
  out.push(`  how we know  ${BASIS[r.summary.basis]}`);
  const ex = r.executable;
  out.push(
    `  executable   ${ex.kind === 'wasm' ? `wasm ${ex.wasmHash}` : ex.kind === 'external_ref' ? `external_ref owner=${ex.owner} tag="${ex.tag}"${ex.resolvedWasmHash ? ` → ${ex.resolvedWasmHash}` : ''}` : 'stellar_asset'}`,
  );
  if (r.code) {
    const caps = Object.entries(r.code.capabilities)
      .filter(([, v]) => v)
      .map(([k]) => k);
    out.push(
      `  code         ${r.code.sizeBytes} bytes · interface protocol ${r.code.interfaceProtocol ?? '?'} · sdk ${r.code.sdkVersion ?? '?'}`,
    );
    if (r.source) {
      out.push(
        `  source       ${SOURCE_STATUS[r.source.status]}${r.source.repo ? `: ${r.source.repo}` : ''}${r.source.commit ? ` @ ${r.source.commit}` : ''}`,
      );
      out.push(`               ${r.source.detail}`);
    }
    out.push(`  host calls   ${caps.join(', ') || 'none of interest'}`);
    for (const p of r.code.upgradePaths) {
      out.push(
        `  upgrade path ${p.fn}() → ${p.capability} (${p.via}${p.authCheckReachable ? ', auth check reachable' : ', NO auth check reachable'})`,
      );
    }
    if (r.prepared) {
      const when = r.prepared.notBefore
        ? `, with the time ${new Date(r.prepared.notBefore * 1000).toISOString().slice(0, 16).replace('T', ' ')} UTC`
        : '';
      out.push(`  prepared     new code that does not run yet: wasm ${r.prepared.wasmHash}${when}`);
    }
    for (const p of r.proofs) {
      const wait = p.delaySeconds !== undefined ? `, waits about ${formatDelay(p.delaySeconds)}` : '';
      const by =
        p.status === 'proven'
          ? `${describeSigners(p.signers)} (${p.signers.map((s) => s.address).join(', ')})${wait}`
          : p.status === 'anyone'
            ? 'ANYONE'
            : 'not proven';
      out.push(`  simulated    ${p.fn}() → ${by}`);
      out.push(`               ${p.detail}`);
      if (p.rejectedCallers.length && p.status === 'proven')
        out.push(`               turned away: ${p.rejectedCallers.join(', ')}`);
    }
    for (const c of r.controllers) {
      const wait = c.delaySeconds !== undefined ? `, waits about ${formatDelay(c.delaySeconds)}` : '';
      out.push(`  behind it    ${c.contractId} → ${c.by}${wait}  [${CONTROLLER_BASIS[c.basis]}]`);
      out.push(`               ${c.detail}`);
    }
    const priv = r.code.functions.filter((f) => f.privileged);
    if (priv.length) out.push(`  privileged   ${priv.map((f) => f.name).join(', ')}`);
  }
  for (const p of r.powers) {
    out.push(
      `  ${p.role.padEnd(12)} ${p.address}  [${p.storage}: ${p.foundAt}]  → ${describeControl(p.control)}`,
    );
    if ('reason' in p.control) out.push(`               ${p.control.reason}`);
    if ('note' in p.control && p.control.note) out.push(`               ${p.control.note}`);
  }
  out.push('');
  out.push('READINESS');
  for (const c of r.readiness)
    out.push(`  ${STATUS_MARK[c.status]} ${c.title}${c.cap ? ` (${c.cap})` : ''}: ${c.detail}`);
  out.push('');
  out.push('SDF STANDARDS (from the ledger; no overall score)');
  for (const s of r.standards) out.push(`  ${STATUS_MARK[s.status]} ${s.requirement} ${s.because}`);
  if (r.notes.length) {
    out.push('');
    out.push('NOTES');
    for (const n of r.notes) out.push(`  ${n}`);
  }
  out.push('');
  out.push('EVIDENCE');
  for (const e of r.evidence) out.push(`  ${e.label}: ${e.url}`);
  return out.join('\n');
}

function renderDiff(r: ContractReport, d: DiffReport): string {
  const out = [
    `Diff for ${r.contractId} (${r.network})`,
    `  live      ${d.baseWasmHash}`,
    `  candidate ${d.candidateWasmHash}`,
    '',
  ];
  for (const c of d.added) out.push(`  + ${c.kind.padEnd(22)} ${c.detail}`);
  for (const c of d.removed) out.push(`  - ${c.kind.padEnd(22)} ${c.detail}`);
  for (const c of d.changed) out.push(`  ~ ${c.kind.padEnd(22)} ${c.subject}: ${c.detail}`);
  if (!d.added.length && !d.removed.length && !d.changed.length) out.push('  No power-relevant changes.');
  out.push('');
  if (d.policyViolations.length) {
    out.push(`POLICY: ${d.policyViolations.length} violation(s)`);
    for (const v of d.policyViolations) out.push(`  ✗ ${v}`);
  } else out.push('POLICY: ok');
  return out.join('\n');
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e: unknown) => {
    if (e instanceof KeyholderError) console.error(`keyholder: ${e.message}`);
    else console.error(e);
    process.exit(2);
  },
);
