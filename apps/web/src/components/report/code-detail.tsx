import {
  CAPABILITY_IMPORTS,
  type Capability,
  type ContractReport,
  type Fn,
  short,
} from '@keyholder/analyzer';
import { bytes } from '@/lib/format';
import { CopyButton } from '../copy-button';
import { Code, Tag } from '../ui';

const CAP_LABEL: Record<Capability, string> = {
  replace_code: 'Replace own code',
  switch_to_external_ref: 'Switch to fleet reference',
  create_executable_tag: 'Write fleet code tag',
  deploy_contract: 'Deploy contracts',
  require_auth: 'Check authorization',
  verify_ml_dsa: 'Verify ML-DSA signatures',
};

export function CodeDetail({ report, functions }: { report: ContractReport; functions: Fn[] }) {
  const code = report.code;
  return (
    <>
      {code ? (
        <div className="split gap-y-8">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1.5">
            <dt className="text-ink-2">Wasm hash</dt>
            <dd className="flex items-center gap-1 font-mono text-[16px]" title={code.wasmHash}>
              {short(code.wasmHash)} <CopyButton value={code.wasmHash} />
            </dd>
            <dt className="text-ink-2">Size</dt>
            <dd>{bytes(code.sizeBytes)}</dd>
            <dt className="text-ink-2">Interface</dt>
            <dd>protocol {code.interfaceProtocol ?? 'unknown'}</dd>
            <dt className="text-ink-2">soroban-sdk</dt>
            <dd>{code.sdkVersion ?? 'not declared'}</dd>
            <dt className="text-ink-2">Rust</dt>
            <dd>{code.rustVersion ?? 'not declared'}</dd>
            <dt className="text-ink-2">Call graph</dt>
            <dd>{code.callGraphComplete ? 'decoded' : 'not decoded (imports only)'}</dd>
          </dl>
          <div>
            <p>The code can use the host capabilities in solid labels. It has no call for the others.</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {(Object.keys(CAP_LABEL) as Capability[]).map((c) => (
                <li key={c}>
                  <Tag tone={code.capabilities[c] ? 'solid' : 'outline'} className="max-sm:text-[14px]">
                    <span className={code.capabilities[c] ? '' : 'text-ink-2 line-through'}>
                      {CAP_LABEL[c]}
                    </span>
                    <span className="font-mono font-normal">{CAPABILITY_IMPORTS[c].join('/')}</span>
                  </Tag>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        report.builtin && (
          <p className="max-w-[84ch]">
            Stellar Asset Contracts have no Wasm. The functions below are the{' '}
            <a className="link" href={report.builtin.docs.url} target="_blank" rel="noreferrer">
              documented interface
            </a>
            .
          </p>
        )
      )}
      <FunctionList functions={functions} />
    </>
  );
}

function FunctionList({ functions }: { functions: Fn[] }) {
  const sorted = [...functions].sort((a, b) => a.name.localeCompare(b.name));
  const privileged = sorted.filter((f) => f.privileged);
  const others = sorted.filter((f) => !f.privileged);
  const signature = (f: Fn) => `${f.name}(${f.inputs.map((i) => `${i.name}: ${i.type}`).join(', ')})`;
  return (
    <>
      {privileged.length > 0 && (
        <>
          <h3 className="mb-3 mt-10 font-bold">Privileged functions</h3>
          <ul className="border-b border-line">
            {privileged.map((f) => (
              <li
                key={f.name}
                className="grid grid-cols-1 gap-x-10 gap-y-1 border-t border-line py-2.5 lg:grid-cols-[3fr_2fr]"
              >
                <Code>{signature(f)}</Code>
                <span className="text-ink-2">{f.privileged?.reason}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {others.length > 0 && (
        <>
          <h3 className="mb-2 mt-10 font-bold">Other functions</h3>
          <p className="max-w-[110ch] text-ink-2">
            {others.map((f, i) => (
              <span key={f.name} title={signature(f)}>
                {i > 0 && ', '}
                <Code>{f.name}</Code>
              </span>
            ))}
          </p>
        </>
      )}
    </>
  );
}
