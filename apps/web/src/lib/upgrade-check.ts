import check from '../../../../evidence/upgrade-check.json';

/** One real upgrade as `pnpm upgrades:check` wrote it (scripts/check-upgrades.ts). */
interface CheckedUpgrade {
  contractId: string;
  txHash: string;
  through: 'signature' | 'calls';
  authorizedBy: string[];
  result: 'same' | 'different' | 'not_proven' | 'now_fixed';
  /** Made by contracts: whether a key that Keyholder names behind the last one started the transaction. */
  runBy?: 'same' | 'different' | 'not_named';
}

const rows = check.rows as CheckedUpgrade[];
const count = (keep: (r: CheckedUpgrade) => boolean) => rows.filter(keep).length;

/** How Keyholder's answers compare with the upgrades that really happened on mainnet. */
export const UPGRADE_CHECK = {
  createdAt: check.createdAt,
  days: check.days,
  upgrades: rows.length,
  contracts: new Set(rows.map((r) => r.contractId)).size,
  unread: check.unread.length,
  same: count((r) => r.result === 'same'),
  different: count((r) => r.result === 'different'),
  notProven: count((r) => r.result === 'not_proven'),
  nowFixed: count((r) => r.result === 'now_fixed'),
  /** Of the matching ones: who authorized the upgrade. */
  byAccount: count((r) => r.result === 'same' && r.through === 'signature' && !signedItself(r)),
  byItself: count((r) => r.result === 'same' && r.through === 'signature' && signedItself(r)),
  byContract: count((r) => r.result === 'same' && r.through === 'calls'),
  runBySame: count((r) => r.runBy === 'same'),
  /** How many different contracts those keys run. */
  runContracts: new Set(rows.filter((r) => r.runBy === 'same').map((r) => r.authorizedBy.at(-1))).size,
  runByDifferent: count((r) => r.runBy === 'different'),
};

/** A smart wallet that authorized the change of its own code. */
function signedItself(r: CheckedUpgrade): boolean {
  return r.authorizedBy.includes(r.contractId);
}
