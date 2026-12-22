/** Helpers to render storage keys and find addresses inside Soroban values. */
import { Address, type xdr } from '@stellar/stellar-sdk';

export function addressToString(a: xdr.ScAddress): string | undefined {
  try {
    return Address.fromScAddress(a).toString();
  } catch {
    return undefined;
  }
}

/** Short, human form of a storage key: `Admin`, `Balance(GABC…)`, `"name"`, `42`. */
export function renderScVal(v: xdr.ScVal, depth = 0): string {
  if (depth > 4) return '…';
  switch (v.type) {
    case 'scvSymbol':
      return v.sym.toString();
    case 'scvString':
      return JSON.stringify(v.str.toString());
    case 'scvAddress':
      return addressToString(v.address) ?? 'address';
    case 'scvU32':
      return String(v.u32);
    case 'scvI32':
      return String(v.i32);
    case 'scvU64':
      return String(v.u64);
    case 'scvI64':
      return String(v.i64);
    case 'scvBool':
      return String(v.b);
    case 'scvVoid':
      return '()';
    case 'scvBytes': {
      const hex = Buffer.from(v.bytes.value).toString('hex');
      return hex.length > 16 ? `0x${hex.slice(0, 16)}…` : `0x${hex}`;
    }
    case 'scvLedgerKeyContractInstance':
      return 'instance';
    case 'scvExecutableTag':
      return `tag(${JSON.stringify(v.executableTag.toString())})`;
    case 'scvVec': {
      const items = v.vec ?? [];
      const [head, ...rest] = items;
      if (head?.type === 'scvSymbol') {
        return rest.length
          ? `${head.sym.toString()}(${rest.map((x) => renderScVal(x, depth + 1)).join(', ')})`
          : head.sym.toString();
      }
      return `[${items.map((x) => renderScVal(x, depth + 1)).join(', ')}]`;
    }
    case 'scvMap':
      return `{${(v.map ?? []).map((e) => `${renderScVal(e.key, depth + 1)}: ${renderScVal(e.val, depth + 1)}`).join(', ')}}`;
    default:
      return v.type.replace(/^scv/, '').toLowerCase();
  }
}

/** Every address that appears anywhere inside a value, with the path that leads to it. */
export function findAddresses(
  v: xdr.ScVal,
  path: string[] = [],
  out: { address: string; path: string[] }[] = [],
) {
  switch (v.type) {
    case 'scvAddress': {
      const a = addressToString(v.address);
      if (a) out.push({ address: a, path });
      break;
    }
    case 'scvVec':
      for (const [i, x] of (v.vec ?? []).entries()) findAddresses(x, [...path, String(i)], out);
      break;
    case 'scvMap':
      for (const e of v.map ?? []) findAddresses(e.val, [...path, renderScVal(e.key)], out);
      break;
    default:
      break;
  }
  return out;
}

/** Every 32-byte value and every whole number inside a stored value. */
export function leaves(v: xdr.ScVal): { hashes: string[]; numbers: number[] } {
  if (v.type === 'scvBytes') {
    const bytes = Buffer.from(v.bytes.value);
    return { hashes: bytes.length === 32 ? [bytes.toString('hex')] : [], numbers: [] };
  }
  if (v.type === 'scvU64') return { hashes: [], numbers: [Number(v.u64)] };
  const inner =
    v.type === 'scvVec' ? (v.vec ?? []) : v.type === 'scvMap' ? (v.map ?? []).map((e) => e.val) : [];
  const found = inner.map(leaves);
  return { hashes: found.flatMap((f) => f.hashes), numbers: found.flatMap((f) => f.numbers) };
}
