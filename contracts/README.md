# Demo contracts

Four builds of a vault, an upgrade timelock and a CAP-85 fleet owner, written for this project. They run on Stellar testnet so that Keyholder has contracts with known answers to read. They hold test tokens only and have not been audited.

| Crate | What it is | Who can change its code |
|---|---|---|
| [`vault`](vault) | holds one token for many users | depends on the build, see below |
| [`timelock`](timelock) | admin of other contracts; an upgrade is proposed, waits, and is then executed by anyone | nobody |
| [`fleet-owner`](fleet-owner) | owns the executable reference (CAP-85) that a fleet of vaults runs from | nobody, but its admin changes the code of the whole fleet |
| [`common`](common) | library: the admin role with a two-step handover, and lifetimes of stored data | not a contract |

| Wasm in `fixtures/wasm` | Vault features | Upgradeable | Admin can set a fee |
|---|---|---|---|
| `vault_v1` | default | yes | no |
| `vault_v2` | `fee` | yes | yes, up to 10% |
| `vault_immutable` | `--no-default-features` | no | no |
| `vault_immutable_v2` | `--no-default-features --features fee` | no | yes, up to 10% |

## Build and test

From the repository root, with Rust and [Stellar CLI 30.0.1](https://developers.stellar.org/docs/tools/cli/install-cli). `rust-toolchain.toml` installs the Wasm target.

```bash
cargo test --workspace        # unit, authorization, event, lifetime and property tests
stellar contract build        # default builds, into target/wasm32v1-none/release
pnpm contracts:build          # all six files in fixtures/wasm, with source_repo metadata
```

The upgrade and fleet tests load the committed files in `fixtures/wasm`, which are the ones deployed on testnet. The workflow [`contracts-release.yml`](../.github/workflows/contracts-release.yml) builds them on GitHub, and GitHub signs the result (SEP-55). [Its run on commit `459a780`](https://github.com/bagusardin25/Keyholder/actions/runs/51018755347) produced exactly the bytes that a developer's Windows machine had built and deployed before. So the code on testnet can be traced to this repository:

```bash
gh attestation verify fixtures/wasm/vault_v1.wasm --repo bagusardin25/Keyholder
```

## Conventions, and where they come from

| In the code | Source |
|---|---|
| Workspace at the root, one crate per contract, release profile with `overflow-checks` | [Hello World](https://developers.stellar.org/docs/build/smart-contracts/getting-started/hello-world), [workspaces](https://developers.stellar.org/docs/build/guides/conventions/workspace) |
| `#[contracterror]` enums, raised with `panic_with_error!` | [Errors](https://developers.stellar.org/docs/build/guides/conventions/error-enum) |
| A `#[contractevent]` for every change of state, with the new balance in the data. `upgrade` publishes none, because the network does | [Events](https://developers.stellar.org/docs/build/guides/events/publish), [SEP-49](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0049.md) |
| Instance storage for configuration, one persistent entry per user, lifetimes computed from `max_ttl()` | [Default lifetime policies](https://developers.stellar.org/docs/build/guides/storage/storage-strategies#default-policies) |
| `binver` metadata, and `source_repo` added at build time | [SEP-49](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0049.md), [SEP-55](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0055.md) |
| `withdraw` pays a `MuxedAddress` (M…, or W… since Protocol 30) | [CAP-84](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0084.md) |
| Fleet deployed from `ContractExecutable::ExternalRef` | [CAP-85](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0085.md) |
| Tests name the exact signer with `mock_auths`, and compare whole authorization trees | [Testing authorization](https://developers.stellar.org/docs/build/guides/testing/test-contract-auth) |

## Decisions worth knowing

- **Two steps to hand over the admin role.** The successor has to accept, so a mistyped address cannot take the role.
- **The timelock's delay and code are final.** Nobody can shorten the wait. The timelock can only upgrade a target: it cannot set a vault's fee or hand the vault's admin role on. New code could, but new code has to wait too.
- **A proposal expires 14 days after its time.** Otherwise anyone could execute an old, forgotten one.
- **No migration from `vault_v1` to `vault_v2`.** The new version reads the same keys, and a vault with no stored fee charges none. A test upgrades the real Wasm files and checks the balances.
- **The vault trusts its token.** It credits the amount it asked for, so it is not made for tokens that take a fee on transfer.
