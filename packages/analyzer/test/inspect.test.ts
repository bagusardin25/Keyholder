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

  it('marks the step that it can only read from storage as likely (mainnet, recorded)', async () => {
    const r = await inspect('xoxno-position-nft');
    expect(r.controllers.map((c) => c.basis)).toEqual(['simulation', 'storage']);
    expect(r.summary.changedBy).toMatch(/through another contract, likely run by 1 key$/);
    expect(r.summary.headline).toContain('which is not proven');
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
