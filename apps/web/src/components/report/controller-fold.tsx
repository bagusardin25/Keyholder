import { type ContractReport, type Controller, explorerUrl, formatDelay } from '@keyholder/analyzer';
import { Fold, Mono, Tag, type Tone } from '../ui';
import { Entry, RunAgain } from './parts';

const CONTROLLER_BASIS: Record<Controller['basis'], { label: string; tone: Tone }> = {
  simulation: { label: 'Proven', tone: 'solid' },
  getters: { label: 'Count self-reported', tone: 'outline' },
  storage: { label: 'Not proven', tone: 'quiet' },
  none: { label: 'Not readable', tone: 'quiet' },
};

const runBy = (c: Controller) =>
  c.basis === 'none'
    ? 'Keyholder could not read who runs it'
    : `${c.basis === 'storage' ? 'Likely run' : 'Run'} by ${c.by}`;

/** When a contract has to sign: who runs that contract, one step after another. */
export function ControllerFold({
  controllers,
  network,
}: {
  controllers: Controller[];
  network: ContractReport['network'];
}) {
  return (
    <Fold title="Who runs the contract that signs" answer={runBy(controllers.at(-1)!)}>
      <p className="mb-6 max-w-[84ch] text-ink-2">
        A contract signs only when someone calls it. Keyholder simulates such calls to see whose signature
        makes it change the inspected contract’s code. A multisig or a timelock gets the exact call that has
        to be signed for, from each of its signers and from an address with no role. Where that shows nothing,
        Keyholder reads what the contract stores or reports, and says so.
      </p>
      <ol>
        {controllers.map((c) => (
          <Entry
            key={c.contractId}
            label={<Tag tone={CONTROLLER_BASIS[c.basis].tone}>{CONTROLLER_BASIS[c.basis].label}</Tag>}
          >
            <Mono value={c.contractId} avatar href={explorerUrl(network, 'contract', c.contractId)} />
            <p className="mt-1 font-bold">
              {runBy(c)}
              {c.delaySeconds !== undefined && `, and waits about ${formatDelay(c.delaySeconds)}`}
            </p>
            <p className="mt-1">{c.detail}</p>
            {c.signers.length > 0 && (
              <p className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
                {c.signers.map((s) => (
                  <Mono
                    key={s.address}
                    value={s.address}
                    avatar
                    href={explorerUrl(network, s.address.startsWith('C') ? 'contract' : 'account', s.address)}
                  />
                ))}
              </p>
            )}
            {c.txXdr && <RunAgain xdr={c.txXdr} />}
          </Entry>
        ))}
      </ol>
    </Fold>
  );
}
