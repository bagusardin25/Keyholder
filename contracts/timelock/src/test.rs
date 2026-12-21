use super::*;
use soroban_sdk::testutils::{Address as _, Ledger as _};
use vault::{Vault, VaultClient};

const DELAY: u64 = 300;

fn setup(env: &Env) -> (Address, TimelockClient<'_>, VaultClient<'_>) {
    env.ledger().set_timestamp(1_000);
    let admin = Address::generate(env);
    let timelock = env.register(Timelock, (admin.clone(), DELAY));
    let token = Address::generate(env);
    let vault = env.register(Vault, (timelock.clone(), token));
    (admin, TimelockClient::new(env, &timelock), VaultClient::new(env, &vault))
}

/// Any Wasm that is on the ledger will do as the new code.
fn uploaded_wasm(env: &Env) -> BytesN<32> {
    env.deployer().upload_contract_wasm(include_bytes!("../../../fixtures/wasm/vault_v2.wasm").as_slice())
}

#[test]
fn execute_works_only_after_the_delay() {
    let env = Env::default();
    let (admin, timelock, vault) = setup(&env);
    let hash = uploaded_wasm(&env);

    env.mock_all_auths();
    let eta = timelock.propose(&vault.address, &hash);
    assert_eq!(env.auths()[0].0, admin);
    assert_eq!(eta, 1_000 + DELAY);

    // From here on nobody signs anything: the timelock itself is the vault's admin.
    env.set_auths(&[]);
    env.ledger().set_timestamp(eta - 1);
    assert_eq!(timelock.try_execute(&vault.address), Err(Ok(Error::TooEarly)));
    env.ledger().set_timestamp(eta);
    timelock.execute(&vault.address);
    // `fee()` exists only in v2, so the vault really runs the new code.
    assert_eq!(env.invoke_contract::<u32>(&vault.address, &soroban_sdk::symbol_short!("fee"), soroban_sdk::vec![&env]), 0);
    assert_eq!(timelock.pending(&vault.address), None);
    assert_eq!(timelock.try_execute(&vault.address), Err(Ok(Error::NothingProposed)));
}

#[test]
fn a_new_proposal_restarts_the_clock() {
    let env = Env::default();
    let (_, timelock, vault) = setup(&env);
    let hash = uploaded_wasm(&env);
    env.mock_all_auths();
    timelock.propose(&vault.address, &hash);
    env.ledger().set_timestamp(1_200);
    assert_eq!(timelock.propose(&vault.address, &hash), 1_200 + DELAY);
}

#[test]
fn cancel_removes_the_proposal() {
    let env = Env::default();
    let (_, timelock, vault) = setup(&env);
    let hash = uploaded_wasm(&env);
    env.mock_all_auths();
    timelock.propose(&vault.address, &hash);
    timelock.cancel(&vault.address);
    env.ledger().set_timestamp(10_000);
    assert_eq!(timelock.try_execute(&vault.address), Err(Ok(Error::NothingProposed)));
}

#[test]
#[should_panic]
fn only_the_admin_can_propose() {
    let env = Env::default();
    let (_, timelock, vault) = setup(&env);
    let hash = uploaded_wasm(&env);
    timelock.propose(&vault.address, &hash);
}
