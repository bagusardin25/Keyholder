use super::*;
use soroban_sdk::testutils::Address as _;

mod v1 {
    soroban_sdk::contractimport!(file = "../../fixtures/wasm/vault_immutable.wasm");
}

const V2: &[u8] = include_bytes!("../../../fixtures/wasm/vault_v2.wasm");

fn setup(env: &Env) -> (Address, FleetOwnerClient<'_>, String) {
    let admin = Address::generate(env);
    let id = env.register(FleetOwner, (admin.clone(),));
    (admin, FleetOwnerClient::new(env, &id), String::from_str(env, "vault"))
}

#[test]
fn one_publish_changes_the_whole_fleet() {
    let env = Env::default();
    let (admin, owner, tag) = setup(&env);
    let first = env.deployer().upload_contract_wasm(v1::WASM);
    let second = env.deployer().upload_contract_wasm(V2);
    env.mock_all_auths();
    owner.publish(&tag, &first);
    assert_eq!(env.auths()[0].0, admin);

    let vault_admin = Address::generate(&env);
    let token = Address::generate(&env);
    let fleet = [1u8, 2, 3].map(|n| owner.deploy_vault(&tag, &BytesN::from_array(&env, &[n; 32]), &vault_admin, &token));
    for id in &fleet {
        assert_eq!(v1::Client::new(&env, id).admin(), vault_admin);
        // `fee()` exists only in v2.
        assert!(vault::VaultClient::new(&env, id).try_balance(&vault_admin).is_ok());
        assert!(env.try_invoke_contract::<u32, soroban_sdk::Error>(id, &soroban_sdk::symbol_short!("fee"), soroban_sdk::vec![&env]).is_err());
    }

    owner.publish(&tag, &second);
    assert_eq!(owner.current(&tag), Some(second));
    for id in &fleet {
        assert_eq!(env.invoke_contract::<u32>(id, &soroban_sdk::symbol_short!("fee"), soroban_sdk::vec![&env]), 0);
    }
}

#[test]
#[should_panic]
fn only_the_admin_can_publish() {
    let env = Env::default();
    let (_, owner, tag) = setup(&env);
    let hash = env.deployer().upload_contract_wasm(v1::WASM);
    owner.publish(&tag, &hash);
}
