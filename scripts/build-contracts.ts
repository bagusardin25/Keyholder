/**
 * Builds every fixture Wasm into fixtures/wasm (needs Rust with wasm32v1-none and Stellar CLI 30.0.1).
 * The built files are committed, so the other scripts and the web app do not need Rust.
 *
 *   pnpm contracts:build
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, readWasmFile, WASM_DIR } from './testnet.ts';

/** SEP-55: names the repository in the Wasm, so that a build can be traced back to its source. */
const SOURCE_REPO = 'source_repo=github:bagusardin25/Keyholder';

/** `flags` pick the Cargo features. `web` files are also served by the web app, for the Diff page. */
const BUILDS: { out: string; pkg: string; flags?: string[]; web?: boolean }[] = [
  { out: 'vault_v1', pkg: 'vault', web: true },
  { out: 'vault_v2', pkg: 'vault', flags: ['--features', 'fee'], web: true },
  { out: 'vault_immutable', pkg: 'vault', flags: ['--no-default-features'], web: true },
  { out: 'vault_immutable_v2', pkg: 'vault', flags: ['--no-default-features', '--features', 'fee'] },
  { out: 'timelock', pkg: 'timelock' },
  { out: 'fleet_owner', pkg: 'fleet-owner' },
];

const built = (pkg: string) =>
  join(ROOT, 'target', 'wasm32v1-none', 'release', `${pkg.replaceAll('-', '_')}.wasm`);
const webDir = join(ROOT, 'apps', 'web', 'public', 'fixtures');

mkdirSync(WASM_DIR, { recursive: true });
for (const b of BUILDS) {
  const args = [
    'contract',
    'build',
    '--locked',
    '--package',
    b.pkg,
    '--meta',
    SOURCE_REPO,
    ...(b.flags ?? []),
  ];
  execFileSync('stellar', args, { cwd: ROOT, stdio: ['ignore', 'ignore', 'pipe'] });
  copyFileSync(built(b.pkg), join(WASM_DIR, `${b.out}.wasm`));
  if (b.web) copyFileSync(built(b.pkg), join(webDir, `${b.out}.wasm`));
  const { bytes, hash } = await readWasmFile(b.out);
  console.log(`${b.out.padEnd(20)} ${String(bytes.length).padStart(6)} bytes  ${hash}`);
}
