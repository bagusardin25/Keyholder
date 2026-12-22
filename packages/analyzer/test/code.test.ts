import { describe, expect, it } from 'vitest';
import { analyzeWasm, isEmergencyPower } from '../src/code.ts';
import { diffCode } from '../src/diff.ts';
import { parseWasm, reachableImports, WasmFormatError } from '../src/wasm.ts';
import { buildWasm, envMeta } from './wasm-builder.ts';

// Import indices: 0 = l.6 update_current_contract_wasm, 1 = a.0 require_auth.
const IMPORTS: [string, string][] = [
  ['l', '6'],
  ['a', '0'],
];

describe('isEmergencyPower', () => {
  const address = [{ name: 'admin', type: 'address' }];
  const fn = (name: string, outputs: string[] = [], inputs = address) => ({ name, inputs, outputs });

  it('finds the word anywhere in the name', () => {
    for (const name of [
      'pause',
      'unpause',
      'set_paused',
      'set_emergency_mode',
      'kill_swap',
      'pause_borrow_g',
    ])
      expect(isEmergencyPower(fn(name)), name).toBe(true);
    expect(isEmergencyPower(fn('pause', [], []))).toBe(true);
  });

  it('leaves out functions that only read it, or that name who may do it', () => {
    for (const name of ['get_emergency_mode', 'is_paused', 'funding_paused', 'require_not_paused'])
      expect(isEmergencyPower(fn(name, ['bool'])), name).toBe(false);
    expect(isEmergencyPower(fn('paused', ['bool'], []))).toBe(false);
    expect(isEmergencyPower(fn('set_pause_admin'))).toBe(false);
    expect(isEmergencyPower(fn('skill_points'))).toBe(false);
  });
});

describe('parseWasm', () => {
  it('rejects bytes that are not WebAssembly', () => {
    expect(() => parseWasm(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))).toThrow(WasmFormatError);
  });

  it('reads imports, exports and custom sections', () => {
    const mod = parseWasm(
      buildWasm({
        imports: IMPORTS,
        funcs: [{ export: 'upgrade', calls: [1, 0] }],
        custom: [['contractenvmetav0', envMeta(22)]],
      }),
    );
    expect(mod.imports.map((i) => i.id)).toEqual(['l.6', 'a.0']);
    expect(mod.exports).toEqual([{ name: 'upgrade', kind: 'func', index: 2 }]);
    expect(mod.custom.get('contractenvmetav0')?.[0]?.length).toBe(12);
    expect(mod.callGraphComplete).toBe(true);
  });
});

describe('reachableImports', () => {
  it('follows direct calls through helpers', () => {
    // upgrade → helper → l.6 ; helper also calls a.0
    const mod = parseWasm(
      buildWasm({
        imports: IMPORTS,
        funcs: [{ export: 'upgrade', calls: [3] }, { calls: [1, 0] }, { export: 'balance' }],
      }),
    );
    const r = reachableImports(mod);
    expect([...r.get('upgrade')!.direct].sort()).toEqual(['a.0', 'l.6']);
    expect(r.get('balance')!.direct.size).toBe(0);
  });

  it('separates paths that exist only through call_indirect', () => {
    // dispatch uses call_indirect; the table holds `hidden`, which calls l.6
    const mod = parseWasm(
      buildWasm({
        imports: IMPORTS,
        funcs: [{ export: 'dispatch', callIndirect: true }, { calls: [0] }],
        table: [3],
      }),
    );
    const r = reachableImports(mod).get('dispatch')!;
    expect(r.direct.has('l.6')).toBe(false);
    expect(r.withIndirect.has('l.6')).toBe(true);
  });
});

describe('analyzeWasm', () => {
  it('flags an upgrade path and whether an auth check is reachable', () => {
    const facts = analyzeWasm(
      buildWasm({
        imports: IMPORTS,
        funcs: [
          { export: 'upgrade', calls: [1, 0] },
          { export: 'sneaky_upgrade', calls: [0] },
        ],
        custom: [['contractenvmetav0', envMeta(22)]],
      }),
    );
    expect(facts.interfaceProtocol).toBe(22);
    expect(facts.capabilities.replace_code).toBe(true);
    expect(facts.capabilities.require_auth).toBe(true);
    expect(facts.upgradePaths).toEqual([
      { fn: 'sneaky_upgrade', capability: 'replace_code', via: 'direct', authCheckReachable: false },
      { fn: 'upgrade', capability: 'replace_code', via: 'direct', authCheckReachable: true },
    ]);
    expect(facts.functions.find((f) => f.name === 'upgrade')?.privileged?.reason).toMatch(
      /update_current_contract_wasm/,
    );
  });

  it('treats code without upgrade imports as immutable', () => {
    const facts = analyzeWasm(
      buildWasm({ imports: [['a', '0']], funcs: [{ export: 'deposit', calls: [0] }] }),
    );
    expect(facts.capabilities.replace_code).toBe(false);
    expect(facts.upgradePaths).toEqual([]);
  });
});

describe('diffCode', () => {
  it('reports a new privileged function and an unguarded upgrade path as violations', () => {
    const base = analyzeWasm(buildWasm({ imports: IMPORTS, funcs: [{ export: 'upgrade', calls: [1, 0] }] }));
    const next = analyzeWasm(
      buildWasm({
        imports: IMPORTS,
        funcs: [
          { export: 'upgrade', calls: [1, 0] },
          { export: 'set_fee', calls: [1] },
          { export: 'migrate', calls: [0] },
        ],
      }),
    );
    const d = diffCode(base, next);
    expect(d.added.map((c) => `${c.kind}:${c.subject}`)).toEqual(
      expect.arrayContaining([
        'function_added:set_fee',
        'privileged_added:set_fee',
        'upgrade_path_added:migrate',
      ]),
    );
    expect(d.policyViolations.some((v) => v.includes('set_fee'))).toBe(true);
    expect(
      d.policyViolations.some((v) => v.includes('migrate') && v.includes('no reachable authorization')),
    ).toBe(true);
  });

  it('is clean when nothing power-relevant changes', () => {
    const a = analyzeWasm(buildWasm({ imports: IMPORTS, funcs: [{ export: 'upgrade', calls: [1, 0] }] }));
    expect(diffCode(a, a).policyViolations).toEqual([]);
  });
});
