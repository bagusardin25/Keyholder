import {
  type ContractReport,
  type Control,
  describeControl,
  type Power,
  provenPaths,
  short,
} from '@keyholder/analyzer';
import { capitalize } from '@/lib/format';
import { Identicon } from '../identicon';
import { Code, Fold, Mono } from '../ui';
import { Entry } from './parts';

/** Every address that holds a role, and what it takes to sign for it. */
export function HolderFold({ report }: { report: ContractReport }) {
  const proven = provenPaths(report.proofs);
  const upgraders = new Set(proven.flatMap((p) => p.signers.map((s) => s.address)));
  const turnedAway = new Set(proven.flatMap((p) => p.rejectedCallers));
  const n = new Set(report.powers.map((p) => p.address)).size;
  return (
    <Fold title="Who holds a role" answer={`${n} role holder${n === 1 ? '' : 's'} found on the ledger`}>
      <ul>
        {report.powers.map((h) => (
          <Entry
            key={`${h.address}|${h.foundAt}`}
            label={
              <>
                <p className="font-bold first-letter:uppercase">{h.role.replaceAll('_', ' ')}</p>
                <p className="text-ink-2">
                  {h.storage}, <Code>{h.foundAt}</Code>
                </p>
                {upgraders.has(h.address) ? (
                  <p className="mt-1 font-bold">Signs upgrades</p>
                ) : (
                  turnedAway.has(h.address) && <p className="mt-1">Turned away as upgrader</p>
                )}
              </>
            }
          >
            <Holder power={h} />
          </Entry>
        ))}
      </ul>
    </Fold>
  );
}

function Holder({ power }: { power: Power }) {
  const c = power.control;
  return (
    <>
      <Mono value={power.address} avatar {...(power.evidence[0] ? { href: power.evidence[0].url } : {})} />
      <p className="mt-1">
        <span className="font-bold">{capitalize(describeControl(c))}.</span> {'reason' in c && c.reason}
        {'note' in c && c.note}
      </p>
      <SignerList control={c} />
      {power.evidence.length > 1 && (
        <p className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
          {power.evidence.slice(1).map((e) => (
            <a key={e.url} href={e.url} target="_blank" rel="noreferrer" className="link">
              {e.label}
            </a>
          ))}
        </p>
      )}
    </>
  );
}

function SignerList({ control }: { control: Control }) {
  // For a single signer, the sentence above already says everything.
  if (!('signers' in control) || !control.signers || control.signers.length < 2) return null;
  const t = control.thresholds;
  return (
    <table className="mt-3 w-full max-w-[720px] text-left">
      <caption className="pb-1.5 text-left text-ink-2">
        {control.signers.length} signers
        {t && `, thresholds low ${t.low}, medium ${t.med}, high ${t.high}. Soroban uses the medium one.`}
      </caption>
      <thead className="sr-only">
        <tr>
          <th>Signer</th>
          <th>Weight</th>
        </tr>
      </thead>
      <tbody>
        {control.signers.map((s) => (
          <tr key={s.key} className="border-t border-line">
            <td className="py-1.5 font-mono text-[16px]">
              <span className="inline-flex min-w-0 items-center gap-2.5">
                {s.type === 'ed25519_public_key' && <Identicon value={s.key} size={18} />}
                <span title={s.key}>{short(s.key)}</span>
                {s.type !== 'ed25519_public_key' && <span className="text-ink-2">({s.type})</span>}
              </span>
            </td>
            <td className="py-1.5 text-right tabular-nums">weight {s.weight}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
