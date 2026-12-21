/** Tiny WASM assembler for tests: just enough sections to exercise the analyzer. */

const u32 = (n: number): number[] => {
  const out: number[] = [];
  do {
    let b = n & 0x7f;
    n >>>= 7;
    if (n) b |= 0x80;
    out.push(b);
  } while (n);
  return out;
};
const str = (s: string): number[] => {
  const b = [...new TextEncoder().encode(s)];
  return [...u32(b.length), ...b];
};
const section = (id: number, body: number[]): number[] => [id, ...u32(body.length), ...body];
const vec = (items: number[][]): number[] => [...u32(items.length), ...items.flat()];

export interface TestFunc {
  export?: string;
  /** Callee function indices (imports come first). */
  calls?: number[];
  callIndirect?: boolean;
}

export function buildWasm(opts: {
  imports: [module: string, name: string][];
  funcs: TestFunc[];
  /** Function indices placed in the table (element segment, flag 0). */
  table?: number[];
  custom?: [name: string, bytes: number[]][];
}): Uint8Array {
  const type = section(1, vec([[0x60, 0x00, 0x00]]));
  const imports = section(2, vec(opts.imports.map(([m, n]) => [...str(m), ...str(n), 0x00, 0x00])));
  const funcs = section(3, vec(opts.funcs.map(() => [0x00])));
  const exportsList = opts.funcs.flatMap((f, i) =>
    f.export ? [[...str(f.export), 0x00, ...u32(opts.imports.length + i)]] : [],
  );
  const exports = section(7, vec(exportsList));
  const elements = opts.table
    ? section(9, vec([[0x00, 0x41, 0x00, 0x0b, ...vec(opts.table.map((i) => u32(i)))]]))
    : [];
  const bodies = opts.funcs.map((f) => {
    const code = [
      0x00, // no locals
      0x41,
      0x05,
      0x1a, // i32.const 5; drop (exercises immediates)
      ...(f.calls ?? []).flatMap((c) => [0x10, ...u32(c)]),
      ...(f.callIndirect ? [0x41, 0x00, 0x11, 0x00, 0x00] : []),
      0x0b,
    ];
    return [...u32(code.length), ...code];
  });
  const code = section(10, vec(bodies));
  const custom = (opts.custom ?? []).flatMap(([name, bytes]) => section(0, [...str(name), ...bytes]));
  return new Uint8Array([
    0x00,
    0x61,
    0x73,
    0x6d,
    0x01,
    0x00,
    0x00,
    0x00,
    ...type,
    ...imports,
    ...funcs,
    ...exports,
    ...elements,
    ...code,
    ...custom,
  ]);
}

/** contractenvmetav0 entry: SC_ENV_META_KIND_INTERFACE_VERSION { protocol, preRelease }. */
export const envMeta = (protocol: number): number[] => [0, 0, 0, 0, 0, 0, 0, protocol, 0, 0, 0, 0];
