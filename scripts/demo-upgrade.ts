/**
 * The whole story in one command, on testnet: deploy a vault, ask Keyholder who can change
 * it, let that key change it, and ask again. Uses a throwaway account funded by Friendbot,
 * so it needs no key, no setup and no Rust. Takes about half a minute.
 *
 *   pnpm demo:upgrade
 */

import { analyzeWasm, type ContractReport, diffCode, inspectContract } from '@keyholder/analyzer';
import { Asset, Networks } from '@stellar/stellar-sdk';
import { create, invoke, readWasmFile, throwawayAccount, txUrl, upload, val } from './testnet.ts';

const show = (r: ContractReport) => {
  console.log(`   ${r.summary.headline}`);
  for (const p of r.proofs) for (const s of p.signers) console.log(`   signer: ${s.address}`);
  console.log(`   code: ${r.code?.wasmHash}`);
};

console.log('1. Creating a testnet account and deploying a vault…');
const kp = await throwawayAccount();
const [v1, v2] = await Promise.all([readWasmFile('vault_v1'), readWasmFile('vault_v2')]);
await upload(kp, v1);
await upload(kp, v2);
const vault = await create(kp, v1.hash, [
  val.address(kp.publicKey()),
  val.address(Asset.native().contractId(Networks.TESTNET)),
]);
console.log(`   vault ${vault.contractId}\n   ${txUrl(vault.hash)}`);

console.log('\n2. Keyholder: who can change it?');
const before = await inspectContract(vault.contractId, { network: 'testnet' });
show(before);

console.log('\n3. What would the new code add? (keyholder diff)');
const { metaRaw: _ignored, ...candidate } = analyzeWasm(new Uint8Array(v2.bytes));
const diff = diffCode(before.code!, candidate);
for (const c of [...diff.added, ...diff.removed, ...diff.changed]) console.log(`   ${c.detail}`);
for (const v of diff.policyViolations) console.log(`   ✗ ${v}`);

console.log('\n4. The proven signer upgrades the vault…');
const upgraded = await invoke(kp, vault.contractId, 'upgrade', val.hash(v2.hash));
console.log(`   ${txUrl(upgraded.hash)}`);

console.log('\n5. Keyholder, after the upgrade:');
const after = await inspectContract(vault.contractId, { network: 'testnet' });
show(after);

const signer = before.proofs.flatMap((p) => p.signers)[0]?.address;
const ok = signer === kp.publicKey() && before.code?.wasmHash === v1.hash && after.code?.wasmHash === v2.hash;
console.log(
  ok
    ? '\n✓ The key Keyholder named is the key that changed the code.'
    : '\n✗ The result does not match the prediction.',
);
process.exit(ok ? 0 : 1);
