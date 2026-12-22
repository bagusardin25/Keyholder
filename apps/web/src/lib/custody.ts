import {
  CAPABILITY_IMPORTS,
  type Capability,
  type CodeFacts,
  type ContractReport,
  describeControl,
  type Fn,
  formatDelay,
  HOST_FUNCTION_NAMES,
  mainHolder,
  type Power,
  provenPaths,
  short,
  type UpgradeProof,
} from '@keyholder/analyzer';
import { bytes, capitalize } from './format';

export interface CustodyNode {
  kicker: string;
  title: string;
  sub?: string;
  mono?: boolean;
  /** When the node is an address, its identicon is drawn before the title. */
  address?: string;
  /** end: who signs in the end. stop: the path goes no further. alert: nobody has to sign. */
  tone?: 'default' | 'end' | 'stop' | 'alert';
}

export interface CustodyPath {
  label: string;
  nodes: CustodyNode[];
}

/** The ways to change a contract, each from the function that is called to who signs for it. */
export function custodyPaths(r: ContractReport): CustodyPath[] {
  if (r.executable.kind === 'stellar_asset') return assetPaths(r);
  if (r.executable.kind === 'external_ref') return [referencePath(r, r.executable.tag, r.executable.owner)];
  if (!r.code) return [];
  const started = provenPaths(r.proofs).filter((p) => p.step === 'propose');
  if (started.length) return started.map((p) => startPath(r, p));
  return [
    ...upgradePaths(r, r.code),
    ...(r.code.upgradePaths.length ? [] : [fixedCodePath(r.code)]),
    ...otherPowersPath(r, r.code),
  ];
}

/** A Stellar Asset Contract: the network runs its code, and the asset's admin has powers in it. */
function assetPaths(r: ContractReport): CustodyPath[] {
  const fns = r.builtin?.functions.filter((f) => f.privileged) ?? [];
  return [
    {
      label: 'Code',
      nodes: [
        { kicker: 'Executable', title: 'Stellar Asset Contract', sub: 'implemented by the network itself' },
        {
          kicker: 'Can it be replaced?',
          title: 'Only by a protocol upgrade',
          sub: 'validators vote on network upgrades',
          tone: 'stop',
        },
      ],
    },
    {
      label: 'Asset admin powers',
      nodes: [{ kicker: 'Admin functions', title: fnNames(fns), mono: true }, ...holderNodes(r)],
    },
  ];
}

/** A contract that stores no code and follows a tag, which its owner can rewrite (CAP-85). */
function referencePath(r: ContractReport, tag: string, owner: string): CustodyPath {
  const proven = provenPaths(r.proofs)[0];
  const holder = r.powers.find((p) => p.role === 'external_ref_owner');
  const rewrites: CustodyNode[] = proven
    ? [
        {
          kicker: 'Rewrites the tag',
          title: `${proven.fn}()`,
          mono: true,
          sub: 'on the owner, for every contract that follows it',
        },
        ...signerNodes(r, proven),
      ]
    : [
        {
          kicker: 'Who rewrites the tag',
          title: holder ? capitalize(describeControl(holder.control)) : 'Owner contract',
          tone: 'end',
        },
      ];
  return {
    label: 'Code reference (CAP-85)',
    nodes: [
      { kicker: 'This contract', title: short(r.contractId), mono: true, sub: 'stores no code of its own' },
      { kicker: 'Executable reference', title: `tag "${tag}"`, sub: `owner ${short(owner)}` },
      ...rewrites,
    ],
  };
}

/** A call that only starts an upgrade: the code changes later, in another call. */
function startPath(r: ContractReport, p: UpgradeProof): CustodyPath {
  return {
    label: 'Starting an upgrade, from the simulation',
    nodes: [
      { kicker: 'Exported function', title: `${p.fn}()`, mono: true },
      {
        kicker: 'Effect',
        title:
          p.delaySeconds !== undefined
            ? `Scheduled about ${formatDelay(p.delaySeconds)} ahead`
            : 'Recorded, code unchanged',
        sub: 'the code does not change in this call',
      },
      ...signerNodes(r, p),
    ],
  };
}

/** The functions that replace the code, three at most. Direct calls count before indirect ones. */
function upgradePaths(r: ContractReport, code: CodeFacts): CustodyPath[] {
  const direct = code.upgradePaths.filter((p) => p.via === 'direct');
  return (direct.length ? direct : code.upgradePaths).slice(0, 3).map((p) => {
    const ids = CAPABILITY_IMPORTS[p.capability as Capability];
    const id = ids.find((x) => code.imports.includes(x)) ?? ids[0] ?? '';
    const proof = r.proofs.find((x) => x.fn === p.fn && x.step === 'replace');
    return {
      label: `Upgrade path${p.via === 'indirect' ? ' (only through an indirect call)' : ''}`,
      nodes: [
        { kicker: 'Exported function', title: `${p.fn}()`, mono: true },
        {
          kicker: `Host call ${id}`,
          title: HOST_FUNCTION_NAMES[id] ?? id,
          mono: true,
          sub:
            p.capability === 'replace_code'
              ? 'replaces this contract’s Wasm'
              : 'moves onto a fleet reference',
        },
        ...authorizationNodes(r, proof, p.authCheckReachable),
      ],
    };
  });
}

/** Who has to agree: from the simulation when it proved something, else from storage and bytecode. */
function authorizationNodes(
  r: ContractReport,
  proof: UpgradeProof | undefined,
  authCheckReachable: boolean,
): CustodyNode[] {
  if (proof?.status === 'anyone')
    return [
      {
        kicker: 'Authorization',
        title: 'Nobody has to sign',
        sub: 'the simulated call replaced the code',
        tone: 'alert',
      },
    ];
  if (proof?.status === 'proven') return signerNodes(r, proof);
  if (authCheckReachable) return holderNodes(r);
  return [
    {
      kicker: 'Authorization',
      title: 'No auth check reachable',
      sub: 'from this function, including indirect calls',
      tone: 'alert',
    },
  ];
}

function fixedCodePath(code: CodeFacts): CustodyPath {
  return {
    label: 'Code',
    nodes: [
      {
        kicker: 'Wasm',
        title: short(code.wasmHash),
        mono: true,
        sub: `${bytes(code.sizeBytes)} · protocol ${code.interfaceProtocol ?? '?'}`,
      },
      {
        kicker: 'Can it be replaced?',
        title: 'No code-changing host call',
        sub: 'no l.6 or l.j import in the bytecode',
        tone: 'stop',
      },
    ],
  };
}

/** Privileged functions that leave the code alone, when storage names a holder for them. */
function otherPowersPath(r: ContractReport, code: CodeFacts): CustodyPath[] {
  const fns = code.functions.filter(
    (f) =>
      f.privileged && !f.reaches.includes('replace_code') && !f.reaches.includes('switch_to_external_ref'),
  );
  if (!fns.length || !leadingHolder(r)) return [];
  return [
    {
      label: 'Other privileged functions',
      nodes: [
        { kicker: `${fns.length} function${fns.length === 1 ? '' : 's'}`, title: fnNames(fns), mono: true },
        ...holderNodes(r),
      ],
    },
  ];
}

/** The first holder of a role that rules the whole contract. */
function leadingHolder(r: ContractReport): Power | undefined {
  return r.powers.find((p) => p.role === 'admin' || p.role === 'owner' || p.role === 'external_ref_owner');
}

/** The holder that storage names, and who signs for it. */
function holderNodes(r: ContractReport): CustodyNode[] {
  const h = mainHolder(r) ?? leadingHolder(r);
  if (!h)
    return [
      {
        kicker: 'Holder',
        title: 'Not found in storage',
        sub: 'instance + probed persistent keys',
        tone: 'stop',
      },
    ];
  return [
    {
      kicker: `${h.role.replaceAll('_', ' ')} · ${h.foundAt}`,
      title: short(h.address),
      mono: true,
      address: h.address,
    },
    {
      kicker: 'Who signs',
      title: capitalize(describeControl(h.control)),
      tone: h.control.type === 'locked' ? 'stop' : 'end',
    },
  ];
}

/** The signatures that the simulation asked for. A contract that signs leads on to who runs it. */
function signerNodes(r: ContractReport, proof: UpgradeProof): CustodyNode[] {
  return proof.signers.flatMap(({ address, control }) => {
    const runBy = control.type === 'contract' ? controllerNodes(r) : [];
    return [
      { kicker: 'Has to sign', title: short(address), mono: true, address },
      {
        kicker: 'Who signs',
        title: capitalize(describeControl(control)),
        tone: control.type === 'locked' ? 'stop' : runBy.length ? 'default' : 'end',
      },
      ...runBy,
    ];
  });
}

function controllerNodes(r: ContractReport): CustodyNode[] {
  return r.controllers.map((c, i) => {
    const last = i === r.controllers.length - 1;
    return {
      kicker: c.basis === 'storage' ? 'Likely run by' : 'Run by',
      title: c.basis === 'none' ? 'Not readable' : capitalize(c.by),
      tone: !last ? 'default' : c.basis === 'none' ? 'stop' : 'end',
    };
  });
}

/** "upgrade(), set_admin(), pause() +2" */
function fnNames(fns: Fn[]): string {
  const names = fns.map((f) => `${f.name}()`);
  return names.length > 3 ? `${names.slice(0, 3).join(', ')} +${names.length - 3}` : names.join(', ');
}
