# SUBMISSION — Stellar Hacks: Full Orbit (v1, 20 Dec 2026)

> v1 dibuat setelah PRD; diisi seiring build. Teks untuk juri dalam bahasa Inggris. Batas karakter form BUIDL DoraHacks belum diketahui → dicek dan diisi di P11. Semua angka bertanda `<…>` belum diukur dan **tidak boleh** dikirim sebelum ada buktinya.

| Field | Limit | Count | Text |
|---|---|---|---|
| Project name | ? | 9 | Keyholder |
| Tagline | ? | 84 | Who can change this Soroban contract? Proven by simulating the upgrade, not guessed. |
| Short description | ? | — | Paste a Soroban contract ID. Keyholder simulates an upgrade on the live contract, without signing or sending anything, and shows whose signature the network asks for, how many keys that takes, and how long the change has to wait. Every answer can be run again by anyone. |
| Track | — | — | General ranking (top 10) |
| Repository URL | — | — | `<public GitHub URL — needs user's OK to make public>` |
| Live demo URL | — | — | `<Vercel URL after G3>` |
| Cover thumbnail (16:9) | 1280×720+ | not yet | `<assets/cover.png>` |
| Video URL (optional) | none | not yet | `<YouTube unlisted>` |
| Built with (tags) | — | — | Stellar, Soroban, Rust, TypeScript, Next.js, Protocol 28 CAP-85, Protocol 30 CAP-84 |
| Contract IDs / tx hashes | required | ✓ | testnet: vault CCHKTQ26KSZGA5FO5SY4LHLIPAAVJ2J3ET5B6LBJ3646ZQ35OAYG4GYT, timelocked vault CBGLGJUE3AK2OQ2MAQ5IQ2C3DENN7ZFREMDAVYLJACXLXYWYHOU3RKB2, fleet vault CDZLFXCT7TDA6ZHDPOAZ2DCG3V64VTWWPFG6YJ56PVFG2ECBXZ37IEAA, immutable vault CBARASIE6QF776Z6MEQJXKMLBEWR4TOF2TKF2QYJORRHDRNP4IXK46KQ; all in `evidence/fixtures.json` |

## Inspiration / Problem

SDF's DeFi Security Standards (July 2026) ask that "users and integrators should be able to see the full set of powers that exist over a protocol without reading the source or trusting a verbal assurance." Today that information is spread across contract storage, Horizon signer lists and source code. Protocol 28 (CAP-85) now lets one owner contract swap the code of a whole fleet in a single call, and `get_address_executable` hides that owner.

## What it does

Input a contract ID (mainnet or testnet) → Keyholder fetches the instance and code over Soroban RPC and works out the following:
- **who has to sign an upgrade, proven by simulating it**: the recorded authorization names the signer, the `executable_update` event shows the code was replaced, and the simulated state shows any waiting period.
- whether the bytecode can replace its own code (host imports `l.6` / `l.j`).
- what kind of executable it runs (WASM, Stellar Asset Contract, or a CAP-85 external reference).
- which addresses in storage hold power, and how those addresses are controlled (one key, m-of-n, locked, a timelock contract).
- which protocol and SDK it was built for, and whether its transfer-style functions accept Protocol 30 W addresses.

→ Output: a Powers card, a Readiness card and a line-by-line checklist against the SDF standards, where every line links to its ledger evidence. For teams upgrading their own contract, a diff mode shows which powers the new Wasm would add or remove.

## How we built it

`<fill at P11>` — TypeScript analyzer library (own WASM parser + `@stellar/stellar-sdk` 17.4), CLI, Next.js app on Vercel, Rust fixture contracts (soroban-sdk 30) on testnet.

## Sponsor technology used

| Primitive | What runs | Proof link |
|---|---|---|
| Soroban RPC `simulateTransaction` (auth recording) | proof of who signs an upgrade | `packages/analyzer/src/proof.ts` + recorded mainnet responses in its tests |
| Soroban RPC (`getLedgerEntries`, contract WASM) | every report | `<report URL with ledger number>` |
| CAP-85 external executable refs (Protocol 28) | proof of who can change a whole fleet | fleet owner CDUB76EGIMO7WZYOUCD7GN5BS56QA4QYCSYKMFPO25YWEF2I2NIQJXN2 on testnet |
| CAP-84 muxed contract addresses (Protocol 30) | W-address readiness check | `<fixture + check output>` |
| Soroban SDK 30 + Stellar CLI 30.0.1 | vault, timelock and fleet-owner contracts; demo upgrade | `evidence/fixtures.json`, `pnpm demo:upgrade` |
| Horizon | admin signer/threshold analysis | `<link>` |

## Criterion → evidence → verify by

| Criterion | Evidence | Verify by |
|---|---|---|
| Working product | live URL, fixtures on testnet, mainnet reports | `pnpm install && pnpm demo:upgrade`, `pnpm fixtures:check` |
| Innovation | upgrade signer and waiting period proven by simulation; bytecode-level upgrade detection; CAP-85 owner reveal | `pnpm keyholder inspect CBQDHN…C6QUK`, or simulate the unsigned transaction from the report in Stellar Lab |
| Market fit | checklist mapped to SDF standards; API/badge; CI mode | README table |
| Code quality | typed analyzer library, tests on real WASM, CI | GitHub Actions badge |

## Challenges we ran into

`<fill during build>`

## Accomplishments we're proud of

`<the measured number from the ecosystem report — only after it is measured>`

## What we learned

`<fill>`

## Honest scope

- Real: `<fill>`
- Demo fixtures (labelled in the UI): four testnet contracts we wrote and deployed ourselves.
- Limits: "1 key" is one signature on the ledger (MPC or custody behind it is not visible); a waiting time is the one the contract applies now.
- Heuristic: admin discovery for custom storage layouts; shown as "unknown" when unsure.
- Not yet: `<fill>`

## Prior work disclosure

No code before 14 Dec 2026. Repository created 19 Dec 2026. Built with AI assistance (Claude Code). Third-party libraries: `@stellar/stellar-sdk`, `soroban-sdk` (Apache-2.0), Next.js, Tailwind (MIT).

## What's next (3 bullets)

- `<fill>`

## Links

Live · Repo · Video (optional) · Report · API

## Post draft (needs the user's OK before posting)

`<≤ 280 chars, written at P11>`
