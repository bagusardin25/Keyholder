/** Runs the real command. Its exit codes are what the GitHub Action and other scripts rely on. */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadRead } from '../../../packages/analyzer/test/replay.ts';

const ROOT = join(import.meta.dirname, '..', '..', '..');
const READ = 'vault-single-key';
const VAULT = loadRead(READ).contractId;
/** The recording knows nothing about this one, so for the command the network is down. */
const NOT_RECORDED = loadRead('aquarius-router').contractId;

function keyholder(...args: string[]) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    ['--import', 'tsx', '--import', './apps/cli/test/offline.ts', 'apps/cli/src/main.ts', ...args],
    { cwd: ROOT, encoding: 'utf8', env: { ...process.env, KEYHOLDER_TEST_READ: READ } },
  );
  return { status, stdout, stderr };
}

// Every command starts its own Node process, which can take many seconds on a busy computer.
describe('keyholder', { timeout: 120_000 }, () => {
  it('inspect prints the answer and how it is known', () => {
    const { status, stdout } = keyholder('inspect', VAULT, '--network', 'testnet');
    expect(stdout).toContain('1 key can replace this contract’s code at once, via upgrade().');
    expect(stdout).toContain('proven: the upgrade was simulated');
    expect(status).toBe(0);
  });

  it('inspect --json prints the whole report', () => {
    const { stdout } = keyholder('inspect', VAULT, '--network', 'testnet', '--json');
    expect(JSON.parse(stdout)).toMatchObject({ contractId: VAULT, summary: { changedBy: '1 key' } });
  });

  it('diff exits with 0 for the same code and with 1 for a new power', () => {
    const same = keyholder('diff', VAULT, 'fixtures/wasm/vault_v1.wasm', '--network', 'testnet');
    expect(same.stdout).toContain('POLICY: ok');
    expect(same.status).toBe(0);
    const next = keyholder('diff', VAULT, 'fixtures/wasm/vault_v2.wasm', '--network', 'testnet');
    expect(next.stdout).toContain('New privileged function set_fee()');
    expect(next.status).toBe(1);
  });

  it('exits with 2 when it is used wrongly or cannot read the contract', () => {
    expect(keyholder('inspect').status).toBe(2);
    expect(keyholder('inspect', 'GABC').stderr).toContain('is not a valid contract ID');
    const offline = keyholder('inspect', NOT_RECORDED);
    expect(offline.stderr).toContain('All RPC endpoints failed');
    expect(offline.status).toBe(2);
  });
});
