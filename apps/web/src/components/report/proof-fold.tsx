import { describeSigners, formatDelay, type UpgradeProof } from '@keyholder/analyzer';
import { Code, Fold, Tag, type Tone } from '../ui';
import { Entry, RunAgain } from './parts';

const PROOF_STATUS: Record<UpgradeProof['status'], { label: string; tone: Tone }> = {
  proven: { label: 'Proven', tone: 'solid' },
  anyone: { label: 'Open to anyone', tone: 'hot' },
  not_proven: { label: 'Not proven', tone: 'quiet' },
};

/** Each simulated call, what the node answered, and the envelope to run it again. */
export function ProofFold({ proofs }: { proofs: UpgradeProof[] }) {
  const gave = (p: UpgradeProof) => p.status !== 'not_proven';
  const proven = proofs.filter(gave).length;
  const sorted = [...proofs].sort((a, b) => Number(gave(b)) - Number(gave(a)));
  return (
    <Fold
      title="What the simulation showed"
      answer={`${proven} of ${proofs.length} simulated call${proofs.length === 1 ? '' : 's'} gave proof`}
    >
      <p className="mb-6 max-w-[84ch] text-ink-2">
        {proofs[0]?.owner
          ? 'This contract stores no code, so Keyholder called its CAP-85 owner in a simulation, with the code hash that is already live.'
          : 'Keyholder called the contract’s own upgrade function in a simulation, with the code hash that is already live.'}
      </p>
      <ul>
        {sorted.map((p, i) => (
          <Entry
            key={`${p.fn}-${i}`}
            label={<Tag tone={PROOF_STATUS[p.status].tone}>{PROOF_STATUS[p.status].label}</Tag>}
          >
            <p className="font-bold">
              <Code>{p.fn}()</Code>
              {p.status === 'proven' && (
                <>
                  {' '}
                  needs {describeSigners(p.signers)}
                  {p.delaySeconds !== undefined && <> and waits about {formatDelay(p.delaySeconds)}</>}
                </>
              )}
            </p>
            <p className="mt-1">{p.detail}</p>
            {p.txXdr && <RunAgain xdr={p.txXdr} />}
          </Entry>
        ))}
      </ul>
    </Fold>
  );
}
