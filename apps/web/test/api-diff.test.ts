import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { POST } from '@/app/api/diff/route';

const wasm = (name: string) => readFileSync(join(import.meta.dirname, '../public/fixtures', name));
const V1 = wasm('vault_v1.wasm');
const V2 = wasm('vault_v2.wasm');

async function post(body: string) {
  const res = await POST(new Request('http://localhost/api/diff', { method: 'POST', body }));
  return { status: res.status, json: await res.json() };
}
const compare = (base: Buffer, candidate: Buffer) =>
  post(
    JSON.stringify({
      baseWasmBase64: base.toString('base64'),
      wasmBase64: candidate.toString('base64'),
    }),
  );

describe('POST /api/diff', () => {
  it('reports the power that new code adds, and nothing for the same code', async () => {
    const added = await compare(V1, V2);
    expect(added.status).toBe(200);
    expect(added.json.diff.policyViolations.join()).toContain('set_fee()');

    const same = await compare(V1, V1);
    expect(same.status).toBe(200);
    expect(same.json.diff.policyViolations).toEqual([]);
  });

  it.each([
    ['{oops', 'not valid JSON'],
    ['', 'not valid JSON'],
    ['null', 'must be a JSON object'],
    ['[]', 'must be a JSON object'],
    ['{}', 'wasmBase64 is missing'],
  ])('answers 400 to the body %j', async (body, message) => {
    const { status, json } = await post(body);
    expect(status).toBe(400);
    expect(json.error.code).toBe('bad_request');
    expect(json.error.message).toContain(message);
  });

  it('answers 400 to a file that is not WebAssembly, or that is cut off', async () => {
    const text = await compare(V1, Buffer.from('hello'));
    expect(text.status).toBe(400);
    expect(text.json.error.message).toBe('wasmBase64 is not a WebAssembly file.');

    const cut = await compare(V1.subarray(0, 1000), V2);
    expect(cut.status).toBe(400);
    expect(cut.json.error.code).toBe('not_wasm');
    expect(cut.json.error.message).toContain('baseWasmBase64 is damaged or incomplete');
  });

  it('answers 413 to a file over the limit', async () => {
    expect((await compare(V1, Buffer.alloc(256 * 1024 + 1))).status).toBe(413);
  });
});
