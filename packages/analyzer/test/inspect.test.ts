import { afterEach, describe, expect, it, vi } from 'vitest';
import { type ContractReport, inspectContract, KeyholderError } from '../src/index.ts';
import { loadRead, type Read, replay } from './replay.ts';

/** Runs a whole read of a real contract against the recorded network. */
async function inspect(name: string, change: (read: Read) => void = () => {}): Promise<ContractReport> {
  const read = loadRead(name);
  change(read);
  vi.spyOn(Date, 'now').mockReturnValue(read.recordedAt);
  vi.stubGlobal('fetch', replay(read));
  return inspectContract(read.contractId, { network: read.network });
}

const standard = (r: ContractReport, id: string) => r.standards.find((s) => s.id === id)!;

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('inspectContract: Aquarius router (mainnet, recorded)', () => {
  it('proves 2 of 3 keys and the 3 days', async () => {
    const r = await inspect('aquarius-router');
    expect(r.summary).toMatchObject({
      codeCanChange: 'yes',
      basis: 'simulation',
      changedBy: '2 of 3 keys, after 3 days',
    });
  });

  it('names the emergency switch that may skip the wait', async () => {
    const r = await inspect('aquarius-router');
    expect(r.summary.headline).toContain('set_emergency_mode(), which may skip that wait');
    expect(standard(r, 'timelock').because).toContain('set_emergency_mode() may skip that wait');
  });

  it('tries every role holder, and says who was turned away', async () => {
    const r = await inspect('aquarius-router');
    const holders = new Set(r.powers.map((p) => p.address));
    const start = r.proofs.find((p) => p.fn === 'commit_upgrade')!;
    expect(holders.size).toBe(7);
    expect(new Set([...start.signers.map((s) => s.address), ...start.rejectedCallers])).toEqual(holders);
    expect(start.detail).not.toContain('were not tried');
    expect(standard(r, 'roles-visible').because).toContain('Found 7 role holder(s)');
  });

  it('lists the emergency switch, but not a role that was only offered', async () => {
    const r = await inspect('aquarius-router');
    expect(standard(r, 'emergency-powers')).toMatchObject({ status: 'met' });
    expect(standard(r, 'emergency-powers').because).toContain('set_emergency_mode');
    expect(r.powers.map((p) => p.foundAt)).toContain('EmergencyAdmin');
    expect(r.powers.map((p) => p.foundAt)).not.toContain('FutureEmergencyAdmin');
  });
});

describe('inspectContract: contracts behind contracts', () => {
  it('follows a timelock to the account that runs it (testnet, recorded)', async () => {
    const r = await inspect('vault-timelock');
    expect(r.controllers).toHaveLength(1);
    expect(r.controllers[0]).toMatchObject({ basis: 'simulation', by: '1 key', delaySeconds: 300 });
    expect(r.summary.changedBy).toBe('1 key, through a timelock contract (5 min delay)');
    expect(standard(r, 'timelock').status).toBe('met');
  });

  it('proves who can queue an operation that is named after the upgrade (mainnet, recorded)', async () => {
    const r = await inspect('xoxno-position-nft');
    expect(r.controllers.map((c) => [c.basis, c.fn])).toEqual([
      ['simulation', 'upgrade_position_nft'],
      ['simulation', 'propose'],
    ]);
    expect(r.summary.changedBy).toBe(
      '1 key, through a timelock contract (delay of 12 ledgers, about 1 min) and another contract',
    );
  });

  it('follows three contracts to a multisig and tries each of its signers (mainnet, recorded)', async () => {
    const r = await inspect('k2-token');
    expect(r.controllers.map((c) => [c.basis, c.fn])).toEqual([
      ['simulation', 'update_atoken_implementation'],
      ['simulation', 'update_atoken'],
      ['getters', 'invoke'],
    ]);
    const multisig = r.controllers.at(-1)!;
    expect(multisig.signers).toHaveLength(5);
    expect(multisig.detail).toContain('took it from 5 of its 5 signers');
    // That three have to agree is what the contract says. Nothing here may call it proven.
    expect(multisig.detail).toContain('cannot show that count');
    expect(r.summary.changedBy).toBe('3 of 5 keys, through a multisig contract and another contract');
    expect(r.summary.headline).toContain('is what the contract itself says');
  });

  it('proves that a role of the timelock can skip its delay (mainnet, recorded)', async () => {
    const r = await inspect('chainlink-oracle');
    expect(r.controllers[0]).toMatchObject({ fn: 'bypasser_execute_batch', skipsDelay: true });
    expect(r.controllers[0]!.detail).toContain('schedule_batch(), the other way, stored a time about 5 min');
    expect(r.summary.changedBy).toBe(
      'at least 5 of 15 signers, through a multisig contract and a timelock contract (5 min delay, can be skipped)',
    );
    expect(standard(r, 'timelock')).toMatchObject({ status: 'not_met' });
    expect(standard(r, 'timelock').because).toContain('bypasser_execute_batch()');
  });

  it('proves who can change a CAP-85 fleet (testnet, recorded)', async () => {
    const r = await inspect('vault-fleet');
    expect(r.executable.kind).toBe('external_ref');
    expect(r.summary).toMatchObject({
      codeCanChange: 'fleet',
      basis: 'simulation',
      changedBy: '1 key, through the fleet owner',
    });
  });
});

describe('inspectContract: when something cannot be read', () => {
  const forget = (part: RegExp) => (read: Read) => {
    for (const key of Object.keys(read.answers)) if (part.test(key)) delete read.answers[key];
  };

  it('falls back to role names and says that nothing is proven', async () => {
    const r = await inspect('aquarius-router', forget(/^simulateTransaction/));
    expect(r.summary.basis).toBe('storage');
    expect(r.summary.headline).toContain('the simulation did not prove it');
    expect(r.notes.join()).toContain('The upgrade could not be simulated');
  });

  it('keeps the steps it could read, and says that one is missing', async () => {
    const r = await inspect('k2-token', (read) => {
      // The multisig is the last of the three contracts, and invoke() is what it was asked. Forget that.
      for (const question of Object.keys(read.answers)) {
        const envelope = /"transaction":"([^"]+)"/.exec(question)?.[1];
        if (envelope && Buffer.from(envelope, 'base64').includes('invoke')) delete read.answers[question];
      }
    });
    expect(r.controllers.map((c) => c.basis)).toEqual(['simulation', 'simulation']);
    expect(r.notes.join()).toContain('Who runs the contract that has to sign could not be read');
    expect(r.summary.changedBy).not.toContain('3 of 5');
  });

  it('does not guess when an account cannot be read', async () => {
    const r = await inspect('aquarius-router', forget(/horizon/));
    expect(new Set(r.powers.map((p) => p.control.type))).toEqual(new Set(['unknown']));
    expect(r.summary.changedBy).toBe('an unidentified holder, after 3 days');
    expect(standard(r, 'roles-visible').status).toBe('unknown');
  });

  it('fails when no RPC answers, and refuses text that is not a contract ID', async () => {
    await expect(inspect('aquarius-router', forget(/./))).rejects.toMatchObject({ code: 'rpc_unavailable' });
    await expect(inspectContract('GABC', { network: 'mainnet' })).rejects.toThrow(KeyholderError);
  });
});
