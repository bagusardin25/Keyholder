import {
  type ContractReport,
  type Control,
  describeControl,
  formatDelay,
  mainHolder,
  type Power,
  proposalDelay,
  provenPaths,
} from '@keyholder/analyzer';
import type { OrbitSet, SceneData } from '@/components/scene/scene-bus';
import { shortId } from './format';

/** Short names for the SDF standards lines, for labels in the 3D scene. The page text keeps the full wording. */
const STANDARD_LABEL: Record<string, string> = {
  'roles-visible': 'roles visible',
  'upgrade-path': 'upgrade path known',
  multisig: 'multisig admin',
  timelock: 'timelock',
  'emergency-powers': 'emergency powers',
  'audit-parity': 'audited code',
};

const HOST_CALL = {
  replace_code: 'update_current_contract_wasm',
  switch_to_external_ref: 'update_current_contract_executable_ref',
} as const;

type SignerControl = Extract<Control, { type: 'multisig' | 'single_key' }>;

/** What the home-page key scene draws, taken from one analyzer report. Null when the report has no signer set to draw. */
export function sceneDataFrom(report: ContractReport): SceneData | null {
  const main = mainHolder(report);
  const signs = (p: Power | undefined) => p?.control.type === 'multisig' || p?.control.type === 'single_key';
  const power = signs(main) ? main : report.powers.find(signs);
  if (!power) return null;
  const control = power.control as SignerControl;
  const code = report.code;
  const path = code?.upgradePaths[0];
  return {
    required: control.required,
    total: control.total,
    fns: (code?.functions ?? []).map((f) => ({
      name: f.name,
      privileged: Boolean(f.privileged),
      upgrade: Boolean(code?.upgradePaths.some((u) => u.fn === f.name)),
    })),
    upgradeHostCall: path ? HOST_CALL[path.capability] : null,
    holder: { short: shortId(power.address), role: power.role },
    standards: report.standards.map((s) => ({
      id: s.id,
      label: STANDARD_LABEL[s.id] ?? s.id.replace(/-/g, ' '),
      status: s.status,
    })),
    sealed: report.summary.codeCanChange === 'no',
  };
}

function orbitSetFrom(report: ContractReport, holder: Power | undefined): OrbitSet {
  const sealed = report.summary.codeCanChange === 'no';
  const c = holder?.control;
  if (!c) return { holder: 'none', required: 0, total: 0, sealed };
  if (c.type === 'multisig' || c.type === 'single_key')
    return { holder: 'keys', required: c.required, total: c.total, sealed };
  if (c.type === 'locked') return { holder: 'locked', required: 0, total: c.signers?.length ?? 0, sealed };
  if (c.type === 'contract') return { holder: 'contract', required: 0, total: 1, sealed };
  return { holder: 'none', required: 0, total: 0, sealed };
}

function codePhrase(report: ContractReport): string {
  if (report.executable.kind === 'stellar_asset') return 'built-in SAC code';
  switch (report.summary.codeCanChange) {
    case 'yes': {
      const delay = proposalDelay(report.proofs);
      return delay === undefined
        ? 'code can be replaced'
        : `code can be replaced after ${formatDelay(delay)}`;
    }
    case 'no':
      return 'code is fixed';
    case 'fleet':
      return 'code follows a CAP-85 fleet owner';
    default:
      return 'could not tell if the code can change';
  }
}

/** One example contract as the hero shows it: the orbit to draw and the caption that says the same in words. */
export interface HeroExample {
  contractId: string;
  label: string;
  set: OrbitSet;
  /** "upgrade signed by" when a simulation proved it, else "admin held by"; null when no role holder was found. */
  holderLead: string | null;
  /** "4 of 7 keys", "a locked account (no one can sign)", "no role holder found". */
  holderText: string;
  code: string;
  asOfLedger: number;
}

export function heroExampleFrom(report: ContractReport, label: string): HeroExample {
  const holder = mainHolder(report);
  return {
    contractId: report.contractId,
    label,
    set: orbitSetFrom(report, holder),
    holderLead: !holder
      ? null
      : provenPaths(report.proofs).length
        ? 'upgrade signed by'
        : `${holder.role.replace(/_/g, ' ')} held by`,
    holderText: holder ? describeControl(holder.control) : 'no role holder found',
    code: codePhrase(report),
    asOfLedger: report.asOfLedger,
  };
}
