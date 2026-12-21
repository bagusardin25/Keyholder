/** Readiness: how this contract meets recent network changes (protocol 28 and 30 features). */
import type { Check, CodeFacts, Evidence, Executable } from './types.ts';

const CAP = (n: number): Evidence => ({
  label: `CAP-${String(n).padStart(4, '0')} (stellar-protocol)`,
  url: `https://github.com/stellar/stellar-protocol/blob/master/core/cap-${String(n).padStart(4, '0')}.md`,
});

/** Roughly 5 seconds per ledger on mainnet and testnet. Used only for "about N days" wording. */
const LEDGERS_PER_DAY = 17_280;

/** Functions that move value to a destination. The destination input decides whether W/M addresses work. */
function destinationInputs(code: CodeFacts) {
  const out: { fn: string; input: string; type: string }[] = [];
  for (const f of code.functions) {
    if (!/transfer|send|pay|withdraw|deposit/.test(f.name)) continue;
    for (const i of f.inputs) {
      if (/^(to|recipient|destination|receiver)$/.test(i.name))
        out.push({ fn: f.name, input: i.name, type: i.type });
    }
  }
  return out;
}

export function readinessChecks(args: {
  executable: Executable;
  code?: CodeFacts;
  networkProtocol: number;
  asOfLedger: number;
  liveUntilLedger?: number;
}): Check[] {
  const { executable, code, networkProtocol, asOfLedger, liveUntilLedger } = args;
  const checks: Check[] = [];

  if (executable.kind === 'stellar_asset') {
    checks.push({
      id: 'interface-protocol',
      title: 'Protocol interface',
      status: 'n/a',
      detail: `Built-in Stellar Asset Contract: it always runs the network's own implementation (protocol ${networkProtocol}).`,
      evidence: [],
    });
    checks.push({
      id: 'muxed-destination',
      title: 'Accepts W and M destinations',
      cap: 'CAP-84',
      status: 'pass',
      detail:
        'The Stellar Asset Contract takes `to: MuxedAddress` in transfer, so payments to M (muxed account) and W (muxed contract) addresses work.',
      evidence: [CAP(84)],
    });
  }

  if (code) {
    if (code.interfaceProtocol !== undefined) {
      const behind = networkProtocol - code.interfaceProtocol;
      checks.push({
        id: 'interface-protocol',
        title: 'Protocol interface',
        status: 'info',
        detail:
          `Built against the protocol ${code.interfaceProtocol} interface` +
          (code.sdkVersion ? ` with soroban-sdk ${code.sdkVersion}` : '') +
          `; the network runs protocol ${networkProtocol}.` +
          (behind > 0
            ? ` It keeps working, but host functions added after protocol ${code.interfaceProtocol} are not available to this code.`
            : ''),
        evidence: [],
      });
    }

    const dests = destinationInputs(code);
    if (dests.length === 0) {
      checks.push({
        id: 'muxed-destination',
        title: 'Accepts W and M destinations',
        cap: 'CAP-84',
        status: 'n/a',
        detail: 'No transfer-style function with a destination input was found in the spec.',
        evidence: [CAP(84)],
      });
    } else {
      const plain = dests.filter((d) => d.type === 'address');
      const upgradable = code.capabilities.replace_code || code.capabilities.switch_to_external_ref;
      const list = (xs: typeof dests) => xs.map((d) => `${d.fn}(${d.input}: ${d.type})`).join(', ');
      checks.push(
        plain.length === 0
          ? {
              id: 'muxed-destination',
              title: 'Accepts W and M destinations',
              cap: 'CAP-84',
              status: dests.some((d) => d.type === 'muxed_address') ? 'pass' : 'info',
              detail: `Destination inputs: ${list(dests)}.`,
              evidence: [CAP(84)],
            }
          : {
              id: 'muxed-destination',
              title: 'Accepts W and M destinations',
              cap: 'CAP-84',
              status: 'warn',
              detail:
                `${list(plain)} takes a plain Address, so a payment to an M or W (muxed contract, protocol 30) address is rejected. ` +
                (upgradable
                  ? 'The contract is upgradable, so this can be fixed in place by switching the input to MuxedAddress.'
                  : 'The contract cannot be upgraded, so fixing this needs a new deployment.'),
              evidence: [CAP(84)],
            },
      );
    }

    if (code.capabilities.verify_ml_dsa) {
      checks.push({
        id: 'ml-dsa',
        title: 'Post-quantum signatures',
        cap: 'CAP-87',
        status: 'info',
        detail: 'Imports an ML-DSA verify host function (protocol 30).',
        evidence: [CAP(87)],
      });
    }
  }

  if (executable.kind === 'external_ref') {
    checks.push({
      id: 'cap85-reference',
      title: 'Fleet code reference',
      cap: 'CAP-85',
      status: 'info',
      detail:
        `Code is read from owner ${executable.owner}, tag "${executable.tag}"` +
        (executable.resolvedWasmHash
          ? ` (currently Wasm ${executable.resolvedWasmHash.slice(0, 12)}…)`
          : ' (tag entry not found)') +
        '. Tools that only call get_address_executable see the resolved hash, not this reference.',
      evidence: [CAP(85)],
    });
  }

  if (liveUntilLedger !== undefined) {
    const left = liveUntilLedger - asOfLedger;
    const days = Math.floor(left / LEDGERS_PER_DAY);
    checks.push({
      id: 'instance-ttl',
      title: 'Instance lifetime (TTL)',
      status: left < LEDGERS_PER_DAY * 7 ? 'warn' : 'info',
      detail: `Instance is live until ledger ${liveUntilLedger}, about ${days} day(s) from ledger ${asOfLedger}, unless someone extends it.`,
      evidence: [],
    });
  }
  return checks;
}
