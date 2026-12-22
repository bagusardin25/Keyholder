import 'server-only';
import type { Network } from '@keyholder/analyzer';
import { FIXTURE_ANSWERS } from '@/data/fixture-answers';
import { FIXTURES } from '@/data/fixtures';
import { labelFor, RECORDED_ENTRIES, recordedReport } from './recorded';
import { directoryName, mapData, recordedVerdict } from './report';
import type { SearchEntry } from './search';
import { toneOf, type Verdict } from './verdict';
import { verdictOf } from './verdict-report';

/** The name Keyholder shows for a contract: our label for an example, else the public directory's. */
export function nameOf(network: Network, id: string): string | undefined {
  return labelFor(network, id)?.label ?? (network === 'mainnet' ? directoryName(id) : undefined);
}

/** The answer Keyholder has on record, without a live read. */
export function knownVerdict(
  network: Network,
  id: string,
): { verdict: Verdict; asOfLedger: number } | undefined {
  const name = nameOf(network, id) ?? 'this contract';
  const report = recordedReport(network, id);
  if (report) return { verdict: verdictOf(report, name), asOfLedger: report.asOfLedger };
  return network === 'mainnet' ? recordedVerdict(id, name) : undefined;
}

/** Everything that can be found by name: the mainnet report, our examples and the demo contracts. */
export function searchEntries(): SearchEntry[] {
  const map = mapData();
  const groups = new Map<string, SearchEntry>();
  for (const [id, name, domain, answer] of map.rows) {
    const { by, kind } = map.answers[answer]!;
    const from = map.domains[domain]!;
    const key = `${name}|${from}|${by}`;
    const group = groups.get(key) ?? {
      id,
      network: 'mainnet',
      name,
      from,
      by,
      tone: toneOf(kind, by),
      count: 0,
    };
    groups.set(key, group);
    group.count++;
    if (!group.full && recordedReport('mainnet', id)) {
      group.id = id;
      group.full = true;
    }
  }
  const examples = RECORDED_ENTRIES.filter((e) => !directoryName(e.contractId)).flatMap(
    (e): SearchEntry[] => {
      const known = knownVerdict(e.network, e.contractId);
      const by = recordedReport(e.network, e.contractId)?.summary.changedBy;
      if (!known || !by) return [];
      return [
        {
          id: e.contractId,
          network: e.network,
          name: e.label,
          from: 'Stellar mainnet',
          by,
          tone: known.verdict.tone,
          count: 1,
          full: true,
        },
      ];
    },
  );
  const demos = FIXTURES.map(
    (f): SearchEntry => ({
      id: f.contractId,
      network: 'testnet',
      name: f.title,
      from: 'Demo on testnet',
      by: f.expect.changedBy,
      tone: FIXTURE_ANSWERS[f.name]!.tone,
      count: 1,
    }),
  );
  return [...groups.values(), ...examples, ...demos];
}
