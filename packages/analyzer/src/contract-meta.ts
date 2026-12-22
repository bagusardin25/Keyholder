/**
 * Decodes the Soroban custom sections of a contract WASM:
 * `contractenvmetav0` (interface protocol), `contractmetav0` (build metadata)
 * and `contractspecv0` (function and type spec).
 */
import { xdr } from '@stellar/stellar-sdk';
import type { WasmModule } from './wasm.ts';

export interface SpecFunction {
  name: string;
  doc: string;
  inputs: { name: string; type: string }[];
  outputs: string[];
}

export interface SpecUnion {
  name: string;
  /** Cases without payload, e.g. `DataKey::Admin`. */
  voidCases: string[];
  /** Cases with a payload, e.g. `Operation::Upgrade(BytesN<32>)`. */
  tupleCases: { name: string; types: string[] }[];
}

export interface SpecStruct {
  name: string;
  fields: { name: string; type: string }[];
}

export interface ContractMeta {
  interfaceProtocol?: number;
  preRelease?: number;
  meta: Record<string, string>;
  functions: SpecFunction[];
  unions: SpecUnion[];
  structs: SpecStruct[];
  /** Section names that failed to decode, so the report can say what it could not read. */
  undecodable: string[];
}

export function readContractMeta(mod: WasmModule): ContractMeta {
  const out: ContractMeta = { meta: {}, functions: [], unions: [], structs: [], undecodable: [] };

  for (const chunk of mod.custom.get('contractenvmetav0') ?? []) {
    try {
      for (const e of xdr.decodeStream(xdr.ScEnvMetaEntry, chunk)) {
        if (e.type === 'scEnvMetaKindInterfaceVersion') {
          out.interfaceProtocol = e.interfaceVersion.protocol;
          out.preRelease = e.interfaceVersion.preRelease;
        }
      }
    } catch {
      out.undecodable.push('contractenvmetav0');
    }
  }

  for (const chunk of mod.custom.get('contractmetav0') ?? []) {
    try {
      for (const e of xdr.decodeStream(xdr.ScMetaEntry, chunk)) {
        if (e.type === 'scMetaV0') out.meta[e.v0.key.toString()] = e.v0.val.toString();
      }
    } catch {
      out.undecodable.push('contractmetav0');
    }
  }

  for (const chunk of mod.custom.get('contractspecv0') ?? []) {
    try {
      for (const e of xdr.decodeStream(xdr.ScSpecEntry, chunk)) {
        if (e.type === 'scSpecEntryFunctionV0') {
          const f = e.functionV0;
          out.functions.push({
            name: f.name.toString(),
            doc: f.doc.toString(),
            inputs: f.inputs.map((i) => ({ name: i.name.toString(), type: formatSpecType(i.type.toJSON()) })),
            outputs: f.outputs.map((o) => formatSpecType(o.toJSON())),
          });
        } else if (e.type === 'scSpecEntryUdtStructV0') {
          const s = e.udtStructV0;
          out.structs.push({
            name: s.name.toString(),
            fields: s.fields.map((x) => ({
              name: x.name.toString(),
              type: formatSpecType(x.type.toJSON()),
            })),
          });
        } else if (e.type === 'scSpecEntryUdtUnionV0') {
          const u = e.udtUnionV0;
          out.unions.push({
            name: u.name.toString(),
            voidCases: u.cases.flatMap((c) =>
              c.type === 'scSpecUdtUnionCaseVoidV0' ? [c.voidCase.name.toString()] : [],
            ),
            tupleCases: u.cases.flatMap((c) =>
              c.type === 'scSpecUdtUnionCaseTupleV0'
                ? [
                    {
                      name: c.tupleCase.name.toString(),
                      types: c.tupleCase.type.map((t) => formatSpecType(t.toJSON())),
                    },
                  ]
                : [],
            ),
          });
        }
      }
    } catch {
      out.undecodable.push('contractspecv0');
    }
  }
  return out;
}

/**
 * Renders a spec type from its JSON view (`toJSON()`), e.g.
 * `"address"`, `{ "option": { "value_type": "u32" } }`, `{ "bytes_n": { "n": 32 } }`.
 */
export function formatSpecType(t: unknown): string {
  if (typeof t === 'string') return t;
  if (!t || typeof t !== 'object') return String(t);
  const [kind, body] = Object.entries(t as Record<string, unknown>)[0] ?? ['?', undefined];
  const b = (body ?? {}) as Record<string, unknown>;
  switch (kind) {
    case 'option':
      return `option<${formatSpecType(b.value_type)}>`;
    case 'vec':
      return `vec<${formatSpecType(b.element_type)}>`;
    case 'map':
      return `map<${formatSpecType(b.key_type)}, ${formatSpecType(b.value_type)}>`;
    case 'result':
      return `result<${formatSpecType(b.ok_type)}, ${formatSpecType(b.error_type)}>`;
    case 'tuple':
      return `(${((b.value_types as unknown[]) ?? []).map(formatSpecType).join(', ')})`;
    case 'bytes_n':
      return `bytes_n<${String(b.n)}>`;
    case 'udt':
      return String(b.name);
    default:
      return kind;
  }
}
