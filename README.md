# Keyholder

**Who can change this Soroban contract, and what will change it next. Read from the ledger, not the docs.**

Paste a contract ID. Keyholder reads the contract's bytecode, storage and signer thresholds from Stellar and answers: can the code be replaced, by whom, with how many keys, with what delay, and how does the contract meet the latest protocol changes. Before an upgrade, `keyholder diff` shows which powers a new Wasm adds.

[Live demo](#) · [Ecosystem report](#) · [Submission](#) — *links are added once deployed; nothing below is claimed until it runs.*

> Status: **in development** for Stellar Hacks: Full Orbit (14–29 Dec 2026). Items marked *not yet* are planned, not built.

## Built with Stellar

| Stellar tech | What it does here | Proof |
|---|---|---|
| Soroban RPC (`getLedgerEntries`, contract code, `simulateTransaction`) | reads instances, Wasm, role keys and SAC `name()` for every report, mainnet and testnet | `packages/analyzer/src/ledger.ts`; every report carries the ledger it was read at |
| Host function imports (`env.json` of rs-soroban-env) | finds `update_current_contract_wasm` (l.6), `update_current_contract_executable_ref` (l.j), `create_executable_tag` (l.h) and `require_auth`, and which exported function reaches them | `packages/analyzer/src/wasm.ts`, `code.ts`; tests in `packages/analyzer/test/` |
| Horizon accounts | reads signers and thresholds of role-holder accounts; applies Soroban's medium-threshold rule | `packages/analyzer/src/control.ts` (links the rs-soroban-env source it follows) |
| CAP-85 external executable refs (Protocol 28) | resolves fleet owner + tag and the Wasm it points to | detection in `ledger.ts`; testnet fixture *not yet* |
| CAP-84 muxed contract addresses (Protocol 30) | flags transfer-style functions whose destination is `Address` instead of `MuxedAddress` | `packages/analyzer/src/readiness.ts`; testnet fixture *not yet* |
| Soroban SDK 30.0.0 · Stellar CLI 30.0.1 | demo fixture contracts (`contracts/vault`: v1, v2, immutable) | `cargo test` 3/3; Wasm built; testnet deploy *not yet* |

## How to run

Requirements: Node ≥ 22.12 and pnpm 10. No API keys and no environment variables: mainnet reads use public Soroban RPC endpoints, with fallback.

```bash
pnpm install
pnpm dev                     # web app on http://localhost:3100
```

Command line:

```bash
pnpm keyholder inspect CALI2BYU2JE6WVRUFYTS6MSBNEHGJ35P4AVCZYF3B6QOE3QKOB2PLE6M          # Reflector oracle, mainnet
pnpm keyholder inspect <contractId> --network testnet --json
pnpm keyholder diff <contractId> path/to/new.wasm --network testnet                       # exit 1 on a policy violation
```

Other commands:

| Command | What it does |
|---|---|
| `pnpm test` | analyzer unit tests (vitest) |
| `pnpm typecheck` | TypeScript strict across all packages |
| `pnpm build` | production build of the web app |
| `pnpm record` | re-reads the example mainnet contracts and saves their reports to `apps/web/src/data/recorded/` |
| `cd contracts && cargo test` | fixture contract tests (needs Rust) |
| `stellar contract build --package vault [--features v2\|immutable]` | rebuilds the fixture Wasm (needs Rust + Stellar CLI 30.0.1) |

*not yet:* `pnpm demo`, `pnpm verify`, `pnpm fixtures:deploy`, `pnpm demo:upgrade`, `pnpm report:mainnet`.

## Contract IDs and transactions

*not yet*: will list every fixture contract ID and transaction hash on testnet (`evidence/fixtures.json`).

Mainnet contracts used as examples (read-only), with where each identity comes from:

| Contract | ID | Identity source |
|---|---|---|
| Reflector price oracle | `CALI2BYU2JE6WVRUFYTS6MSBNEHGJ35P4AVCZYF3B6QOE3QKOB2PLE6M` | contract metadata `source_repo` |
| Blend v2 lending pool | `CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD` | contract metadata `source_repo` |
| Blend v2 backstop | `CAQQR5SWBXKIGZKPBZDH3KM5GQ5GUTPKB7JAFCINLZBC5WXPJKRG3IM7` | contract metadata `source_repo` |
| USDC (SAC) | `CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75` | SAC `name()` |
| KALE (SAC) | `CB23WRDQWGSP6YPMY4UV5C4OW5CBTXKYN3XEATG7KJEZCXMJBYEHOUOV` | SAC `name()` |
| Soroswap router / factory | `CAG5LRYQ5JVEUI5TEID72EYOVX44TTUJT5BQR2J6J77FH65PCCFAJDDH` / `CA4HEQTL2WPEUYKYKCDOHCDNIV4QHNJ7EL4J4NQ6VADP7SYHVRYZ7AW2` | [soroswap/core mainnet.contracts.json](https://github.com/soroswap/core/blob/main/public/mainnet.contracts.json) |

## How it works

1. **Bytecode.** The analyzer parses the Wasm import table and code section, builds a call graph, and reports which exported functions reach a code-changing host call and whether `require_auth` is reachable from them. Indirect calls are tracked separately.
2. **Storage and accounts.** Role addresses come from instance storage and from persistent keys built from the contract's own spec (`DataKey::Admin` → `vec[symbol("Admin")]`). Each account's signers are checked against the medium threshold that Soroban uses for account authorization; an account whose signers cannot reach it is reported as locked.
3. **Standards and readiness.** Findings map to lines of SDF's DeFi security standards post (met / not met / unknown, no overall score) and to Protocol 28–30 changes.

## What's real vs demo fixtures

| Part | Status |
|---|---|
| Mainnet contract data | read-only, live, stamped with the ledger number |
| Home-page example and Report page | real analyzer output saved earlier, labelled "Recorded" with its ledger; the Report is a 7-contract preview sample |
| Diff sample | two local builds of `contracts/vault` (v1 → v2), labelled as such |
| Testnet fixtures | contracts we wrote for the demo, labelled "Demo fixture"; *not deployed yet* |
| Role discovery for unusual storage layouts | key-name heuristic; shown as "not found" rather than guessed |

## Honest limits

- A reachable `require_auth` does not prove it guards the upgrade; the UI says "auth check reachable".
- Timelock and multisig contracts are recognised from their function names.
- Audit-to-deployment parity is shown as "unknown" (the deployed hash and declared source are shown, not yet matched to audits).

## Prior work and credits

No code was written before 14 Dec 2026. Built with AI assistance (Claude Code). Uses `@stellar/stellar-sdk` and `soroban-sdk` (Apache-2.0), Next.js and Tailwind (MIT), lucide icons (ISC).

## License

Apache-2.0 (license file added before submission).
