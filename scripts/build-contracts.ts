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

const BUILDS: { out: string; pkg: string; features?: string; web?: boolean }[] = [
  { out: 'vault_v1', pkg: 'vault', web: true },
  { out: 'vault_v2', pkg: 'vault', features: 'v2', web: true },
  { out: 'vault_immutable', pkg: 'vault', features: 'immutable', web: true },
  { out: 'vault_immutable_v2', pkg: 'vault', features: 'immutable,v2' },
  { out: 'timelock', pkg: 'timelock' },
  { out: 'fleet_owner', pkg: 'fleet-owner' },
];

const contracts = join(ROOT, 'contracts');
const webDir = join(ROOT, 'apps', 'web', 'public', 'fixtures');
mkdirSync(WASM_DIR, { recursive: true });
for (const b of BUILDS) {
  execFileSync(
    'stellar',
    ['contract', 'build', '--package', b.pkg, ...(b.features ? ['--features', b.features] : [])],
    { cwd: contracts, stdio: ['ignore', 'ignore', 'pipe'] },
  );
  const built = join(contracts, 'target', 'wasm32v1-none', 'release', `${b.pkg.replaceAll('-', '_')}.wasm`);
  copyFileSync(built, join(WASM_DIR, `${b.out}.wasm`));
  if (b.web) copyFileSync(built, join(webDir, `${b.out}.wasm`));
  const { bytes, hash } = await readWasmFile(b.out);
  console.log(`${b.out.padEnd(20)} ${String(bytes.length).padStart(6)} bytes  ${hash}`);
}
