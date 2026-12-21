/**
 * Runs every check of this repository in order and prints one table. Exits 1 if any fails.
 *
 *   pnpm verify             all checks; the last ones read Stellar testnet and need a network
 *   pnpm verify --offline   without the live testnet check
 */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const offline = process.argv.includes('--offline');
// pnpm is a .cmd file on Windows, which only a shell can start. All arguments below are constants.
const run = (command: string, cwd = root) =>
  spawnSync(command, { cwd, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const hasCargo = run('cargo --version').status === 0;

interface Step {
  name: string;
  command: string;
  cwd?: string;
  skip?: string | false;
}
const steps: Step[] = [
  { name: 'TypeScript, strict', command: 'pnpm typecheck' },
  { name: 'Analyzer unit tests', command: 'pnpm test' },
  { name: 'Web production build', command: 'pnpm build' },
  {
    name: 'Contract tests (Rust)',
    command: 'cargo test',
    cwd: join(root, 'contracts'),
    skip: !hasCargo && 'Rust is not installed',
  },
  {
    name: 'Live answers for the testnet fixtures',
    command: 'pnpm fixtures:check',
    skip: offline && '--offline',
  },
];

const rows: string[] = [];
let failed = 0;
for (const s of steps) {
  if (s.skip) {
    rows.push(`–  ${s.name.padEnd(40)} skipped: ${s.skip}`);
    continue;
  }
  console.log(`… ${s.name}: ${s.command}`);
  const t = Date.now();
  const r = run(s.command, s.cwd);
  const seconds = ((Date.now() - t) / 1000).toFixed(1).padStart(6);
  if (r.status !== 0) {
    failed++;
    console.log(`${r.stdout}\n${r.stderr}`.split('\n').slice(-60).join('\n'));
  }
  rows.push(`${r.status === 0 ? '✓' : '✗'}  ${s.name.padEnd(40)} ${seconds} s`);
}
console.log(`\n${rows.join('\n')}\n\n${failed ? `${failed} check(s) failed` : 'All checks passed'}`);
process.exit(failed ? 1 : 0);
