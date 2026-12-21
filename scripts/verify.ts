/**
 * Runs every check of this repository and prints one table. Exits 1 if any fails.
 *
 *   pnpm verify             all checks; the last one reads Stellar testnet and needs a network
 *   pnpm verify --offline   without the live testnet check
 */
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const offline = process.argv.includes('--offline');

interface Result {
  ok: boolean;
  seconds: number;
  output: string;
}

/** pnpm is a .cmd file on Windows, which only a shell can start. Every command below is a constant. */
function run(command: string): Promise<Result> {
  const started = Date.now();
  return new Promise((resolve) => {
    let output = '';
    const child = spawn(command, { cwd: ROOT, shell: true });
    child.stdout.on('data', (chunk) => {
      output += chunk;
    });
    child.stderr.on('data', (chunk) => {
      output += chunk;
    });
    child.on('close', (code) => resolve({ ok: code === 0, seconds: (Date.now() - started) / 1000, output }));
  });
}

interface Step {
  name: string;
  /** Commands that depend on each other, in order. */
  commands: string[];
  skip?: string | false;
}

const hasCargo = (await run('cargo --version')).ok;
const noRust = !hasCargo && 'Rust is not installed';

/** Steps in one group run at the same time. Groups run one after another. */
const GROUPS: Step[][] = [
  [
    { name: 'Lint and format (Biome)', commands: ['pnpm lint'] },
    { name: 'Analyzer unit tests', commands: ['pnpm test'] },
    // The build writes the route types that the type check of the web app reads.
    { name: 'Web production build, then types', commands: ['pnpm build', 'pnpm typecheck'] },
    { name: 'Live testnet fixtures', commands: ['pnpm fixtures:check'], skip: offline && '--offline' },
  ],
  [
    {
      name: 'Contracts: format and clippy',
      commands: [
        'cargo fmt --all --check',
        'cargo clippy --workspace --all-targets --all-features --locked -- -D warnings',
      ],
      skip: noRust,
    },
  ],
  [
    {
      name: 'Contracts: tests of every build',
      commands: [
        'cargo test --workspace --locked',
        'cargo test -p vault --locked --all-features',
        'cargo test -p vault --locked --no-default-features --features fee',
      ],
      skip: noRust,
    },
  ],
];

const rows: string[] = [];
let failed = 0;

async function check(step: Step): Promise<void> {
  if (step.skip) {
    rows.push(`–  ${step.name.padEnd(36)} skipped: ${step.skip}`);
    return;
  }
  let seconds = 0;
  for (const command of step.commands) {
    const result = await run(command);
    seconds += result.seconds;
    if (!result.ok) {
      failed++;
      rows.push(`✗  ${step.name.padEnd(36)} ${command}`);
      console.log(`\n${command}\n${result.output.split('\n').slice(-60).join('\n')}`);
      return;
    }
  }
  rows.push(`✓  ${step.name.padEnd(36)} ${seconds.toFixed(1).padStart(6)} s`);
}

for (const group of GROUPS) {
  console.log(`… ${group.map((s) => s.name).join(' · ')}`);
  await Promise.all(group.map(check));
}
console.log(
  `\n${rows.join('\n')}\n\n${failed ? `${failed} check${failed === 1 ? '' : 's'} failed` : 'All checks passed'}`,
);
process.exit(failed ? 1 : 0);
