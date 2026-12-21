/**
 * Minimal WebAssembly binary reader for Soroban contracts.
 *
 * It reads what Keyholder needs and nothing more: imports, exports, custom
 * sections, the element section and the call graph of the code section.
 * Soroban contracts target `wasm32v1-none` (MVP plus a few post-MVP features),
 * so SIMD, threads and GC opcodes are rejected rather than guessed.
 */

export interface WasmImport {
  module: string;
  name: string;
  /** `module.name`, the form env.json uses (e.g. `l.6`). */
  id: string;
  kind: 'func' | 'table' | 'memory' | 'global';
}

export interface WasmExport {
  name: string;
  kind: 'func' | 'table' | 'memory' | 'global';
  index: number;
}

export interface WasmModule {
  imports: WasmImport[];
  exports: WasmExport[];
  /** Custom sections by name. A name can appear more than once. */
  custom: Map<string, Uint8Array[]>;
  /** Number of imported functions; defined function `i` has index `importedFuncs + i`. */
  importedFuncs: number;
  /** Direct call targets per defined function, indexed like the code section. */
  calls: number[][];
  /** Whether each defined function contains a call_indirect. */
  callsIndirect: boolean[];
  /** Function indices placed in tables (possible call_indirect targets). */
  tableFuncs: Set<number>;
  /** False if the element or code section used an encoding this reader does not decode. */
  callGraphComplete: boolean;
}

const MAGIC = [0x00, 0x61, 0x73, 0x6d];
const EXTERNAL_KIND = ['func', 'table', 'memory', 'global'] as const;

export class WasmFormatError extends Error {
  override name = 'WasmFormatError';
}

class Reader {
  pos: number;
  constructor(
    readonly buf: Uint8Array,
    start = 0,
    readonly end = buf.length,
  ) {
    this.pos = start;
  }
  get done(): boolean {
    return this.pos >= this.end;
  }
  byte(): number {
    if (this.pos >= this.end) throw new WasmFormatError('unexpected end of section');
    return this.buf[this.pos++]!;
  }
  u32(): number {
    let result = 0;
    let shift = 0;
    for (;;) {
      const b = this.byte();
      result |= (b & 0x7f) << shift;
      if ((b & 0x80) === 0) break;
      shift += 7;
      if (shift > 35) throw new WasmFormatError('LEB128 too long');
    }
    return result >>> 0;
  }
  /** Skips a signed LEB128 of any width (i32/i64/s33 immediates). */
  skipLeb(): void {
    for (let i = 0; i < 10; i++) {
      if ((this.byte() & 0x80) === 0) return;
    }
    throw new WasmFormatError('LEB128 too long');
  }
  skip(n: number): void {
    if (this.pos + n > this.end) throw new WasmFormatError('unexpected end of section');
    this.pos += n;
  }
  bytes(n: number): Uint8Array {
    const start = this.pos;
    this.skip(n);
    return this.buf.subarray(start, start + n);
  }
  name(): string {
    return new TextDecoder().decode(this.bytes(this.u32()));
  }
}

export function isWasm(bytes: Uint8Array): boolean {
  return bytes.length >= 8 && MAGIC.every((b, i) => bytes[i] === b);
}

export function parseWasm(bytes: Uint8Array): WasmModule {
  if (!isWasm(bytes)) throw new WasmFormatError('not a WebAssembly module (bad magic)');
  const mod: WasmModule = {
    imports: [],
    exports: [],
    custom: new Map(),
    importedFuncs: 0,
    calls: [],
    callsIndirect: [],
    tableFuncs: new Set(),
    callGraphComplete: true,
  };
  const r = new Reader(bytes, 8);
  while (!r.done) {
    const id = r.byte();
    const size = r.u32();
    const start = r.pos;
    const end = start + size;
    if (end > bytes.length) throw new WasmFormatError(`section ${id} overruns the module`);
    const s = new Reader(bytes, start, end);
    switch (id) {
      case 0: {
        const name = s.name();
        const list = mod.custom.get(name) ?? [];
        list.push(bytes.subarray(s.pos, end));
        mod.custom.set(name, list);
        break;
      }
      case 2:
        readImports(s, mod);
        break;
      case 7:
        readExports(s, mod);
        break;
      case 9:
        try {
          readElements(s, mod);
        } catch (e) {
          if (!(e instanceof WasmFormatError)) throw e;
          mod.callGraphComplete = false;
        }
        break;
      case 10:
        try {
          readCode(s, mod);
        } catch (e) {
          if (!(e instanceof WasmFormatError)) throw e;
          mod.callGraphComplete = false;
          mod.calls = [];
          mod.callsIndirect = [];
        }
        break;
      default:
        break;
    }
    r.pos = end;
  }
  return mod;
}

function readImports(s: Reader, mod: WasmModule): void {
  const count = s.u32();
  for (let i = 0; i < count; i++) {
    const module = s.name();
    const name = s.name();
    const kindByte = s.byte();
    const kind = EXTERNAL_KIND[kindByte];
    if (!kind) throw new WasmFormatError(`unknown import kind ${kindByte}`);
    switch (kind) {
      case 'func':
        s.u32();
        mod.importedFuncs++;
        break;
      case 'table':
        s.byte();
        readLimits(s);
        break;
      case 'memory':
        readLimits(s);
        break;
      case 'global':
        s.byte();
        s.byte();
        break;
    }
    mod.imports.push({ module, name, id: `${module}.${name}`, kind });
  }
}

function readLimits(s: Reader): void {
  const flag = s.byte();
  s.u32();
  if (flag & 0x01) s.u32();
}

function readExports(s: Reader, mod: WasmModule): void {
  const count = s.u32();
  for (let i = 0; i < count; i++) {
    const name = s.name();
    const kindByte = s.byte();
    const kind = EXTERNAL_KIND[kindByte];
    if (!kind) throw new WasmFormatError(`unknown export kind ${kindByte}`);
    mod.exports.push({ name, kind, index: s.u32() });
  }
}

/** Reads a constant expression up to its `end` (0x0B). */
function skipConstExpr(s: Reader): void {
  for (;;) {
    const op = s.byte();
    if (op === 0x0b) return;
    if (op === 0x41 || op === 0x42 || op === 0x23 || op === 0xd2) s.skipLeb();
    else if (op === 0xd0) s.byte();
    else throw new WasmFormatError(`unsupported constant expression opcode 0x${op.toString(16)}`);
  }
}

function readElements(s: Reader, mod: WasmModule): void {
  const count = s.u32();
  for (let i = 0; i < count; i++) {
    const flags = s.u32();
    // Only the function-index encodings are decoded (flags 0-3). Rust/LLVM emits flag 0.
    if (flags > 3) throw new WasmFormatError(`element segment flags ${flags} not supported`);
    if (flags === 0) skipConstExpr(s);
    if (flags === 2) {
      s.u32();
      skipConstExpr(s);
    }
    if (flags === 1 || flags === 2 || flags === 3) s.byte(); // elemkind 0x00 = funcref
    const n = s.u32();
    for (let j = 0; j < n; j++) mod.tableFuncs.add(s.u32());
  }
}

function readCode(s: Reader, mod: WasmModule): void {
  const count = s.u32();
  for (let i = 0; i < count; i++) {
    const size = s.u32();
    const end = s.pos + size;
    const body = new Reader(s.buf, s.pos, end);
    const localGroups = body.u32();
    for (let g = 0; g < localGroups; g++) {
      body.u32();
      body.byte();
    }
    const calls: number[] = [];
    let indirect = false;
    while (!body.done) {
      const op = body.byte();
      if (op === 0x10 || op === 0x12) calls.push(body.u32());
      else if (op === 0x11 || op === 0x13) {
        indirect = true;
        body.u32();
        body.u32();
      } else skipImmediates(op, body);
    }
    mod.calls.push(calls);
    mod.callsIndirect.push(indirect);
    s.pos = end;
  }
}

function skipImmediates(op: number, r: Reader): void {
  if (op <= 0x01) return; // unreachable, nop
  if (op <= 0x04) {
    // block, loop, if: blocktype is 0x40, a value type, or an s33 type index
    const b = r.buf[r.pos];
    if (b === 0x40 || (b !== undefined && b >= 0x6f && b <= 0x7f)) r.byte();
    else r.skipLeb();
    return;
  }
  if (op === 0x05 || op === 0x0b || op === 0x0f) return; // else, end, return
  if (op === 0x0c || op === 0x0d) return void r.u32(); // br, br_if
  if (op === 0x0e) {
    const n = r.u32();
    for (let i = 0; i <= n; i++) r.u32();
    return;
  }
  if (op === 0x1a || op === 0x1b) return; // drop, select
  if (op === 0x1c) {
    const n = r.u32();
    r.skip(n);
    return;
  }
  if (op >= 0x20 && op <= 0x26) return void r.u32(); // locals, globals, table.get/set
  if (op >= 0x28 && op <= 0x3e) {
    r.u32(); // align
    r.u32(); // offset
    return;
  }
  if (op === 0x3f || op === 0x40) return void r.byte(); // memory.size/grow
  if (op === 0x41 || op === 0x42) return void r.skipLeb();
  if (op === 0x43) return void r.skip(4);
  if (op === 0x44) return void r.skip(8);
  if (op >= 0x45 && op <= 0xc4) return; // numeric and sign-extension ops
  if (op === 0xd0) return void r.byte(); // ref.null
  if (op === 0xd1) return; // ref.is_null
  if (op === 0xd2) return void r.u32(); // ref.func
  if (op === 0xfc) {
    const sub = r.u32();
    if (sub <= 7) return; // saturating truncation
    switch (sub) {
      case 8: // memory.init
        r.u32();
        r.byte();
        return;
      case 9: // data.drop
      case 11: // memory.fill
      case 13: // elem.drop
      case 15: // table.grow
      case 16: // table.size
      case 17: // table.fill
        if (sub === 11) r.byte();
        else r.u32();
        return;
      case 10: // memory.copy
        r.byte();
        r.byte();
        return;
      case 12: // table.init
      case 14: // table.copy
        r.u32();
        r.u32();
        return;
      default:
        throw new WasmFormatError(`unsupported 0xFC sub-opcode ${sub}`);
    }
  }
  throw new WasmFormatError(`unsupported opcode 0x${op.toString(16)}`);
}

export interface Reachability {
  /** Imported function ids reachable through direct calls only. */
  direct: Set<string>;
  /** Imported function ids reachable when call_indirect may reach any table function. */
  withIndirect: Set<string>;
}

/**
 * For each exported function, which imported host functions it can reach.
 * `withIndirect` over-approximates: any call_indirect may land on any function in a table.
 */
export function reachableImports(mod: WasmModule): Map<string, Reachability> {
  const funcImports = mod.imports.filter((i) => i.kind === 'func');
  const importId = (idx: number): string | undefined =>
    idx < mod.importedFuncs ? funcImports[idx]?.id : undefined;

  const walk = (start: number, followIndirect: boolean): Set<string> => {
    const found = new Set<string>();
    const seen = new Set<number>();
    const stack = [start];
    while (stack.length) {
      const f = stack.pop()!;
      if (seen.has(f)) continue;
      seen.add(f);
      const imp = importId(f);
      if (imp) {
        found.add(imp);
        continue;
      }
      const local = f - mod.importedFuncs;
      for (const callee of mod.calls[local] ?? []) stack.push(callee);
      if (followIndirect && mod.callsIndirect[local]) for (const t of mod.tableFuncs) stack.push(t);
    }
    return found;
  };

  const out = new Map<string, Reachability>();
  for (const e of mod.exports) {
    if (e.kind !== 'func') continue;
    out.set(e.name, { direct: walk(e.index, false), withIndirect: walk(e.index, true) });
  }
  return out;
}
