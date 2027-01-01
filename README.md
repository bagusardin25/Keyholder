# Keyholder

**Who can change this Soroban contract? Proven by simulating the upgrade, not guessed from names.**

![Who holds the key? A map of 464 Stellar contracts, one dot each. In 49 of them, one key can rewrite the code at once](apps/web/src/app/opengraph-image.png)

**[Watch the demo video](https://youtu.be/MHaNDshGVgo)** (1:37)

Search a project by name, or paste a contract ID. Keyholder calls the contract's own upgrade function in a simulation on the live ledger, without signing or sending anything, and shows whose signature the network asks for, how many keys that takes, and how long the change has to wait.

Who it is for, and when they need it:

| Who | The moment | What they run |
|---|---|---|
| A wallet, aggregator or vault curator | before listing someone else's contract | `keyholder inspect <contract> --json` in the listing review |
| A depositor | before putting money in | the [website](https://keyholder-stellar.vercel.app): search the project by name |
| A team that upgrades its own contract | in the pull request, before anyone signs | the [GitHub Action](#in-your-ci): it fails when the new code adds a power |

## Why it is needed

**SDF asks for it.** Its [security standards for Stellar DeFi](https://stellar.org/blog/ecosystem/stellar-defi-security-standards-and-best-practices) (July 2026) say that users and integrators should see every power over a protocol "without reading the source or trusting a verbal assurance". Keyholder reads the power to change the code from the ledger, also when a team has not written it down.

**Money has been lost this way.** Two cases from other chains, in the terms that Keyholder reports:

| Case | What it took to change the code | Lost |
|---|---|---|
| [Wasabi Protocol, April 2026](https://www.halborn.com/blog/post/explained-the-wasabi-protocol-hack-april-2026) (analysis by Halborn) | 1 key, no waiting time | about $5 million |
| [Radiant Capital, October 2024](https://medium.com/@RadiantCapital/radiant-post-mortem-fecd6cd38081) (its own post-mortem) | 3 signatures; a 72-hour wait was announced afterwards | about $50 million |

Keyholder does not stop a stolen key. It shows, before you put money in, how many keys it takes and whether you would have time to leave.

**It is routine on Stellar.** Mainnet saw 95 contract upgrades in six days (16 to 22 December 2026). In our list of 464 contracts, one key can replace the code of 49 at once.

## Why storage names are not enough

Why not just read the `Admin` key in storage? Because names mislead. Two mainnet contracts from the examples below:

| Contract | What storage names suggest | What the simulation proves |
|---|---|---|
| Aquarius router | several admin-like keys, some held by 1 key | read on 22 December 2026: only the 2-of-3 account can start an upgrade, and it waits about 3 days; the other six role holders are turned away. That account scheduled new code on 29 December and the wait ended on 1 January 2027, 08:34 UTC, so until that upgrade is finished or called off the live answer is that 2 of 3 keys can finish it now. The report also names `set_emergency_mode()`: in [the code of Aquarius's 2025 audit contest](https://github.com/Certora/aquarius-cantina-fv/blob/03a865a/upgrade/src/lib.rs#L29), emergency mode skips the wait |
| Unnamed price oracle | an owner with 1 key and an `upgrade()` function | `upgrade()` does not replace the code: it schedules the change about 2 days ahead |

## Through contracts, to the keys

Often no account signs at all: a contract does, and storage ends there. Keyholder takes the exact call that has to be signed for, wraps it into the function with which that contract passes calls on, and simulates it from each of its signers and from an address with no role. It repeats this for up to three contracts.

| Contract | Who has to sign | Who is behind it |
|---|---|---|
| [K2 token `CDTH…5ORU5K`](https://keyholder-stellar.vercel.app/contract/mainnet/CDTHJR27QWKAPCFTZWKP7GTX3RZO7HACVAC2KLCW2RENCMOCI35ORU5K) | its lending pool | the pool, then a configurator, then a multisig that took the call from each of its 5 signers and says that 3 have to agree |
| [Chainlink oracle `CDQB…S32ZLZ`](https://keyholder-stellar.vercel.app/contract/mainnet/CDQBHEUGLDHMSUHG4IH33RJBUTMNCZOT4JIAQR4WZFRDZW6DR6S32ZLZ) | a timelock with a 5 min delay | two multisigs. One has to wait. The other can skip the delay: in the simulation `bypasser_execute_batch()` replaced the code at once. It says that at least 5 of its 15 signers have to agree |

Such a bypass role is part of the timelock's own code, not a flaw. But someone who only reads "a timelock with a delay" does not learn about it.

**[Live demo](https://keyholder-stellar.vercel.app)** · [Demo contracts on testnet](https://keyholder-stellar.vercel.app/fixtures) · [Example: the Aquarius router, read live](https://keyholder-stellar.vercel.app/contract/mainnet/CBQDHNBFBZYE4MKPWBSJOPIYLW4SFSXAXUTSXJN76GNKYVYPCKWC6QUK)

## What it found on mainnet

`pnpm report:mainnet` ran on every contract with a web domain in [StellarExpert's public directory](https://github.com/stellar-expert/public-directory): 464 contracts from 50 projects (2026-12-22). It describes that list, not all of Stellar.

- The code of **287 of 464** contracts can be replaced. For **283 of those 287** the simulation proved whose signature it takes.
- In **23 of the 36** projects with replaceable contracts, one signature is enough to replace the code of at least one contract at once.
- In 4 of those 36 projects, every upgrade has to wait first.
- The running code of 36 of 459 contracts, from 12 projects, can be traced to a public commit by a signed build. 6 more only name a repository.

**Checked against reality.** Every upgrade on mainnet publishes an event, so the answers can be compared with what really happened. `pnpm upgrades:check` read all 95 upgrades from 16 to 22 December 2026, in 93 contracts. 92 of the 95 upgrades went through the one address that Keyholder names, and it never named a different one:

- **18** were signed by the account that Keyholder names. This is the strongest match: a real signature against a named account.
- **18** were signed by smart wallets that changed their own code.
- **56** were made by contracts, and the contract that Keyholder names was on the way to the upgrade call. In **56 of these 56** Keyholder also names the keys behind it, and one of those keys started the transaction. All 56 went through one multisig, so this shows that the method works there, not that it works for every contract.
- **3** did not get a name: Keyholder says that the signer is not proven.

This is a second sample, not the list above: only 2 of the 95 upgrades are of contracts on it. Keyholder read each contract after its upgrade, not before.

Results: [Report page](https://keyholder-stellar.vercel.app/report) · [`evidence/mainnet-report.json`](evidence/mainnet-report.json) · [`evidence/upgrade-check.json`](evidence/upgrade-check.json). Built for Stellar Hacks: Full Orbit (14–29 Dec 2026).

## Built with Stellar

| Stellar tech | What it does here | Proof |
|---|---|---|
| Soroban RPC `simulateTransaction` (auth recording) | runs the contract's upgrade function on live state; the recorded auth entries name the signer, the `executable_update` system event proves the code was replaced, and the simulated state changes show a waiting period | `packages/analyzer/src/proof.ts`; tests replay recorded mainnet responses (`packages/analyzer/test/proof.test.ts`) |
| Soroban RPC `getLedgerEntries`, contract code | reads instances, Wasm and role keys for every report, mainnet and testnet | `packages/analyzer/src/ledger.ts`; every report carries the ledger it was read at |
| Host function imports (`env.json` of rs-soroban-env) | finds `update_current_contract_wasm` (l.6), `update_current_contract_executable_ref` (l.j), `create_executable_tag` (l.h) and `require_auth`, and which exported function reaches them | `packages/analyzer/src/wasm.ts`, `code.ts`; tests in `packages/analyzer/test/` |
| Contracts that sign for contracts | follows a manager, multisig or timelock to whoever runs it: the call that has to be signed for is wrapped, with the types from the contract's own spec, and simulated | `packages/analyzer/src/controllers.ts`, `relay.ts`; tests replay the whole K2 and Chainlink reads |
| Contract events, RPC `getEvents` | finds every real upgrade through the network's own `executable_update` event, then follows the calls and signatures of its transaction | `scripts/check-upgrades.ts`; result in `evidence/upgrade-check.json` |
| Contract metadata and signed builds (SEP-46, SEP-55) | reads the repository a Wasm names, finds GitHub's signed build statement for that exact hash, and checks the signature against Sigstore's public trust root | `packages/analyzer/src/source.ts`; tests include forged statements |
| Horizon accounts | reads signers and thresholds of role-holder accounts; applies Soroban's medium-threshold rule | `packages/analyzer/src/control.ts` (links the rs-soroban-env source it follows) |
| CAP-85 external executable refs (Protocol 28) | resolves the fleet owner, the tag and the Wasm it points to, then simulates the owner's function that rewrites the tag to prove who can change the whole fleet | `proveFleet` in `packages/analyzer/src/proof.ts`; fleet of three vaults on testnet (below) |
| CAP-84 muxed contract addresses (Protocol 30) | flags transfer-style functions whose destination is `Address` instead of `MuxedAddress` | `packages/analyzer/src/readiness.ts`; our own vault takes a `MuxedAddress` in `withdraw` (`contracts/vault/src/contract.rs`) |
| Soroban SDK 30.0.0 · Stellar CLI 30.0.1 | demo contracts: vault, upgrade timelock, CAP-85 fleet owner; which Stellar guide each convention follows is listed in [`contracts/README.md`](contracts/README.md) | `cargo test --workspace`: 30 tests, among them authorization, lifetimes and a property test; live on testnet, IDs and transactions below |

## How to run

Requirements: Node ≥ 22.12 and pnpm 10. No API keys and no environment variables: mainnet reads use public Soroban RPC endpoints, with fallback.

```bash
pnpm install
pnpm dev                     # web app on http://localhost:3100
```

The whole story in the terminal, on testnet: deploy a vault, ask who can change it, let that key change it, ask again. It uses a throwaway account from Friendbot, so it needs no key and no Rust (under a minute):

```bash
pnpm demo:upgrade
```

Command line:

```bash
pnpm keyholder inspect CBQDHNBFBZYE4MKPWBSJOPIYLW4SFSXAXUTSXJN76GNKYVYPCKWC6QUK          # Aquarius router: 2 of 3 keys (on 1 Jan 2027: to finish an upgrade that is already prepared)
pnpm keyholder inspect CALI2BYU2JE6WVRUFYTS6MSBNEHGJ35P4AVCZYF3B6QOE3QKOB2PLE6M          # Reflector oracle: 4 of 7 keys
pnpm keyholder inspect <contractId> --network testnet --json
pnpm keyholder diff <contractId> path/to/new.wasm --network testnet                       # exit 1 on a policy violation
```

### In the Stellar CLI

The command line also runs as a [Stellar CLI plugin](https://developers.stellar.org/docs/tools/cli/plugins). From a clone of this repository:

```bash
pnpm plugin:pack && npm install --global ./apps/cli/dist/keyholder.tgz
stellar keyholder inspect CBQDHNBFBZYE4MKPWBSJOPIYLW4SFSXAXUTSXJN76GNKYVYPCKWC6QUK
```

### In your CI

A GitHub Action that compares a new build with the live contract, and fails when the new code adds a power, for example a function that only an admin can call:

```yaml
- uses: bagusardin25/Keyholder@v1
  with:
    contract: C…            # the live contract
    wasm: target/wasm32v1-none/release/my_contract.wasm
```

It also sets the output `new-powers`, and `fail-on-new-powers: 'false'` only reports.

### Other commands

| Command | What it does |
|---|---|
| `pnpm verify` | everything below that checks: lint, types, tests, web build, contracts (if Rust is installed) and live answers from testnet |
| `pnpm report:mainnet` | reads the listed mainnet contracts again and writes `evidence/mainnet-report.json` (about 4 minutes, no key). `--domain xoxno.com` reads one project again in seconds |
| `pnpm upgrades:check` | compares Keyholder's answers with the real mainnet upgrades of the last days and writes `evidence/upgrade-check.json` (about a minute, no key) |
| `pnpm test` | analyzer, website and command line tests (vitest). Whole reads of five real contracts are replayed from recordings, so no network is needed |
| `pnpm typecheck` · `pnpm lint` | TypeScript strict across all packages; Biome for lint and format |
| `pnpm build` | production build of the web app |
| `pnpm record` | re-reads the example mainnet contracts and saves their reports to `apps/web/src/data/recorded/` |
| `pnpm fixtures:check` | reads the four testnet fixtures live, compares Keyholder's answers with what they must be, and checks the signed build of their code |
| `pnpm fixtures:deploy` | deploys a fresh set of fixtures (creates and funds a testnet key in `.env` if there is none; about 6 minutes) |
| `pnpm contracts:test` | contract tests, the same as `cargo test --workspace --locked` (needs Rust) |
| `pnpm contracts:build` | rebuilds the fixture Wasm in `fixtures/wasm` (needs Rust + Stellar CLI 30.0.1) |

## Repository layout

```
apps/web            the website (Next.js): the map, contract pages, Report, Compare (/diff), Demos (/fixtures)
apps/cli            the `keyholder` command
packages/analyzer   the core: reads the ledger, simulates upgrades, writes the answer; no UI
contracts           demo contracts in Rust, with their own README
fixtures/wasm       the built demo contracts, as deployed on testnet
scripts             deploy, check and report commands behind the `pnpm` scripts
data                the public list of mainnet contracts that the Report reads
evidence            what the tools wrote: transactions, the mainnet report, saved proofs
media               pictures of the app
```

The website and the command line are thin: both call `inspectContract` from `packages/analyzer`. Start reading at [`analyze.ts`](packages/analyzer/src/analyze.ts), then [`proof.ts`](packages/analyzer/src/proof.ts).

## Contract IDs and transactions

Demo contracts on **Stellar testnet**, written for this project (`contracts/`) and deployed with `pnpm fixtures:deploy`. All transactions are in [`evidence/fixtures.json`](evidence/fixtures.json); `pnpm fixtures:check` reads each contract live and compares the answer. GitHub built and signed the same files from [commit `459a780`](https://github.com/bagusardin25/Keyholder/actions/runs/51018755347), so Keyholder shows these contracts as "Verified source" too.

| Fixture | Contract ID | What Keyholder must answer | Transactions |
|---|---|---|---|
| Vault, single-key admin | [`CBZXOACG2WXJ35GDTCTEMPAWHBTH2EJOPJRMZ7CXLE4JWU7GE54HJUE2`](https://stellar.expert/explorer/testnet/contract/CBZXOACG2WXJ35GDTCTEMPAWHBTH2EJOPJRMZ7CXLE4JWU7GE54HJUE2) | 1 key can replace the code at once | [deploy](https://stellar.expert/explorer/testnet/tx/37202e6818fc8d0851dfe8c50d36be0beb00bbff5b1372892cab03716284d902) |
| Vault behind a timelock | [`CCQKL2MCM43AN33VXKU7RRZ4MTGKXUHSWXROWNBPKRPEQDPITCUUO5RT`](https://stellar.expert/explorer/testnet/contract/CCQKL2MCM43AN33VXKU7RRZ4MTGKXUHSWXROWNBPKRPEQDPITCUUO5RT) | a timelock contract with a 5 min delay | [propose](https://stellar.expert/explorer/testnet/tx/7d1ec2ee25320a8b89724e80fea6425bb10cc80451a006523a5cf02558f61d77) · [execute after the delay](https://stellar.expert/explorer/testnet/tx/680cb4228415ae26b73ebef47b49729f017a9870a918b0a3b45e487d8cada44f) |
| ↳ its timelock | [`CBYBGLDMZCXEEFKGYDYQWIU3UTBICCYHUFK5PO6WHHOOQOA3I7UFFPEY`](https://stellar.expert/explorer/testnet/contract/CBYBGLDMZCXEEFKGYDYQWIU3UTBICCYHUFK5PO6WHHOOQOA3I7UFFPEY) | | [deploy](https://stellar.expert/explorer/testnet/tx/0ce306a13066d35eaacbcd9ace33f2a89f235645c7320b7f86a86840caf908f5) |
| CAP-85 fleet vault (1 of 3) | [`CDSVBFG6ZGA23HIOBHEK5TUCOOZMFNRC7QVH26VXFIBCAC6BGZCKBQ5C`](https://stellar.expert/explorer/testnet/contract/CDSVBFG6ZGA23HIOBHEK5TUCOOZMFNRC7QVH26VXFIBCAC6BGZCKBQ5C) | no upgrade function of its own, yet 1 key can change it through the fleet owner | [one call changed all three](https://stellar.expert/explorer/testnet/tx/20126293219c4767800e11c654ed32fdcb7256ff8caf31d87385c9bed5e11ef3) |
| ↳ its fleet owner | [`CDH6Z7KI3FUZ4IC6NGFSQC7F3OGA6KJ477QHODIUYKELIXZIVIHDBSAG`](https://stellar.expert/explorer/testnet/contract/CDH6Z7KI3FUZ4IC6NGFSQC7F3OGA6KJ477QHODIUYKELIXZIVIHDBSAG) | | [deploy](https://stellar.expert/explorer/testnet/tx/2af5353d7f23abda5200ad2bcba4f95e3d7ebddda62a9d09f78d46034d84b2e0) |
| Immutable vault | [`CDH6V6Y34CA6TA5GRVSPSUEPVRG4QBZEOLGKCMDIQUEJO7XDGMD3EFXC`](https://stellar.expert/explorer/testnet/contract/CDH6V6Y34CA6TA5GRVSPSUEPVRG4QBZEOLGKCMDIQUEJO7XDGMD3EFXC) | the code cannot be replaced | [deploy](https://stellar.expert/explorer/testnet/tx/cbaa9dc4b0213468a1ad5d73b70cc8798b95c2765942527be65a6219611d159b) |

Mainnet contracts used as examples (read-only), with where each identity comes from:

| Contract | ID | Identity source |
|---|---|---|
| Upshift vault | `CALFCZ4TY2CLHDHNJWCZX6JKYGUPV7P3GNQ3UVABXNE5JCV2E774APUM` | contract metadata `source_repo` |
| Aquarius router | `CBQDHNBFBZYE4MKPWBSJOPIYLW4SFSXAXUTSXJN76GNKYVYPCKWC6QUK` | [StellarExpert public directory](https://github.com/stellar-expert/public-directory/blob/master/accounts/CBQDHNBFBZYE4MKPWBSJOPIYLW4SFSXAXUTSXJN76GNKYVYPCKWC6QUK.json) |
| RedStone price feeds | `CA526Y2NQWGWVVQ7RFFPGAZMU66PSYJ3UC2MTVAV4ZU7OM5BOPHDXUSG` | [Stellar docs, oracle providers](https://developers.stellar.org/docs/data/oracles/oracle-providers) |
| SolvBTC token | `CBIJBDNZNF4X35BJ4FFZWCDBSCKOP5NB4PLG4SNENRMLAPYG4P5FM6VN` | [StellarExpert public directory](https://github.com/stellar-expert/public-directory/blob/master/accounts/CBIJBDNZNF4X35BJ4FFZWCDBSCKOP5NB4PLG4SNENRMLAPYG4P5FM6VN.json) |
| Unnamed price oracle | `CBOQCQTVJARKLART4MQ3GXCA5TVLBD24MIK2KIXQQHURX5AKYGWX6W7U` | none declared; described by its exported functions |
| Reflector price oracle | `CALI2BYU2JE6WVRUFYTS6MSBNEHGJ35P4AVCZYF3B6QOE3QKOB2PLE6M` | contract metadata `source_repo` |
| Blend v2 lending pool | `CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD` | contract metadata `source_repo` |
| Blend v2 backstop | `CAQQR5SWBXKIGZKPBZDH3KM5GQ5GUTPKB7JAFCINLZBC5WXPJKRG3IM7` | contract metadata `source_repo` |
| USDC (SAC) | `CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75` | SAC `name()` |
| KALE (SAC) | `CB23WRDQWGSP6YPMY4UV5C4OW5CBTXKYN3XEATG7KJEZCXMJBYEHOUOV` | SAC `name()` |
| Soroswap router / factory | `CAG5LRYQ5JVEUI5TEID72EYOVX44TTUJT5BQR2J6J77FH65PCCFAJDDH` / `CA4HEQTL2WPEUYKYKCDOHCDNIV4QHNJ7EL4J4NQ6VADP7SYHVRYZ7AW2` | [soroswap/core mainnet.contracts.json](https://github.com/soroswap/core/blob/main/public/mainnet.contracts.json) |

## How it works

1. **Bytecode.** The analyzer parses the Wasm import table and code section, builds a call graph, and reports which exported functions reach a code-changing host call and whether `require_auth` is reachable from them. Indirect calls are tracked separately.
2. **Simulation.** It calls that upgrade function through `simulateTransaction`, passing the code hash that is already live. The node runs the real code on the real state and records who must authorize the call. Only a run in which the node reports the code as replaced, or in which the call stores the new code or a future time for it, counts as proof. If the function takes a caller, every role holder found in storage is tried (up to 20, and the report says so when there are more) next to an address that has no role; a holder counts only if the no-role address is rejected. Each result includes the unsigned transaction, so anyone can run it again.
3. **Contracts that sign.** When the signer is itself a contract, the same method is used one step up: a function of that contract is simulated, and it counts only if the inspected contract's code is replaced or scheduled. For example, a simulated `upgrade_vault()` call on a manager contract replaces the code of the vault it manages, and names the account behind the manager.
4. **Storage and accounts.** Role addresses come from instance storage and from persistent keys built from the contract's own spec (`DataKey::Admin` → `vec[symbol("Admin")]`). Each account's signers are checked against the medium threshold that Soroban uses for account authorization; an account whose signers cannot reach it is reported as locked.
5. **Source.** If the Wasm names a GitHub repository, Keyholder looks for a build statement that GitHub signed for exactly this file, checks the signature, and shows the repository and the commit from the certificate. A name without such a proof is shown as "not proven".
6. **Standards and readiness.** Findings map to lines of SDF's DeFi security standards post (met / not met / unknown, no overall score) and to Protocol 28–30 changes.

## What's real vs demo fixtures

| Part | Status |
|---|---|
| Mainnet contract data | read-only, live, stamped with the ledger number |
| Home-page map and Report page | real analyzer output saved earlier, with its ledger; both cover the same 464 contracts from a public list we did not choose |
| Contract page | a live read; a contract we have read before first shows that recorded answer, marked "recorded", until the live read is done |
| Diff sample | two local builds of `contracts/vault` (v1 → v2), labelled as such |
| Testnet fixtures | contracts we wrote for the demo, labelled "Demo fixture" and read exactly like any other contract |
| Role discovery for unusual storage layouts | key-name heuristic; shown as "not found" rather than guessed |

## Honest limits

- When a simulation cannot prove the signer, the report says "likely" and "not proven" and falls back to role names in storage.
- "1 key" means one signature on the ledger. An off-chain setup behind that key, such as MPC or a custodian, is not visible.
- A waiting time is the one the contract applies now. The contract may have ways to change or skip it. Keyholder names a function that looks like one, such as `set_emergency_mode()`, but does not test it.
- Where a contract collects approvals for an upgrade, the proof covers who can start it, not how many must approve.
- When a contract has to sign, Keyholder follows it up to three steps. A step it cannot simulate is read from the contract's own signer functions, or from role names in storage and then marked "likely".
- How many signers a multisig needs is what the multisig itself says. The simulation shows which signers it takes a call from, but not the count, because that needs more than one transaction. The same goes for a queued call: that it was stored is proven, running it later is not simulated.
- Smart wallets that change their own code are named, but their signers are not listed.
- Upgrade functions with custom argument types are not simulated.
- Timelock and multisig contracts are recognised from their function names. A timelock delay stored as `u32` is read as a number of ledgers.
- A verified source says which commit the running code was built from. It does not say that the code is safe or audited; the audit line stays "unknown", because Keyholder does not read audit reports.
- Builds that GitHub signed while a repository was private use other keys. Keyholder shows them as "not checked".
- GitHub answers 60 anonymous lookups per hour. Past that, the source is shown as "not checked"; a `GITHUB_TOKEN` in the environment raises the limit.

## Prior work and credits

No code was written before 14 Dec 2026. Built with AI assistance. Uses `@stellar/stellar-sdk` and `soroban-sdk` (Apache-2.0), Next.js and Tailwind (MIT), lucide icons (ISC).

## License

[Apache-2.0](LICENSE)
