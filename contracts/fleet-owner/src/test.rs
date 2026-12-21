use soroban_sdk::{
    testutils::{Address as _, Events as _, Ledger as _, MockAuth, MockAuthInvoke},
    Address, BytesN, Env, Event as _, IntoVal, String,
};

use crate::{FleetError, FleetOwner, FleetOwnerClient, Published, VaultDeployed};

/// The committed files, which are also the ones on testnet.
mod v1 {
    soroban_sdk::contractimport!(file = "../../fixtures/wasm/vault_immutable.wasm");
}
mod v2 {
    soroban_sdk::contractimport!(file = "../../fixtures/wasm/vault_immutable_v2.wasm");
}

struct Setup<'a> {
    env: Env,
    admin: Address,
    owner: FleetOwnerClient<'a>,
    tag: String,
}

fn setup<'a>() -> Setup<'a> {
    let env = Env::default();
    let admin = Address::generate(&env);
    let owner = env.register(FleetOwner, (&admin,));
    Setup {
        owner: FleetOwnerClient::new(&env, &owner),
        tag: String::from_str(&env, "vault"),
        env,
        admin,
    }
}

#[test]
fn one_publish_changes_the_whole_fleet() {
    let s = setup();
    let first = s.env.deployer().upload_contract_wasm(v1::WASM);
    let second = s.env.deployer().upload_contract_wasm(v2::WASM);
    s.env.mock_all_auths();
    s.owner.publish(&s.tag, &first);

    let vault_admin = Address::generate(&s.env);
    let token = Address::generate(&s.env);
    let fleet = [1, 2, 3].map(|n| {
        let salt = BytesN::from_array(&s.env, &[n; 32]);
        s.owner.deploy_vault(&s.tag, &salt, &vault_admin, &token)
    });
    for vault in &fleet {
        assert_eq!(v1::Client::new(&s.env, vault).admin(), vault_admin);
        // `fee` exists only in the second version.
        assert!(v2::Client::new(&s.env, vault).try_fee().is_err());
    }

    s.owner.publish(&s.tag, &second);
    assert_eq!(s.owner.current(&s.tag), Some(second));
    for vault in &fleet {
        assert_eq!(v2::Client::new(&s.env, vault).fee(), None);
        assert_eq!(v1::Client::new(&s.env, vault).admin(), vault_admin);
    }
}

#[test]
fn publishing_and_deploying_are_announced() {
    let s = setup();
    let wasm_hash = s.env.deployer().upload_contract_wasm(v1::WASM);
    let published = || s.env.events().all().filter_by_contract(&s.owner.address);
    s.env.mock_all_auths();

    s.owner.publish(&s.tag, &wasm_hash);
    let event = Published {
        tag: s.tag.clone(),
        wasm_hash,
    };
    assert_eq!(published(), [event.to_xdr(&s.env, &s.owner.address)]);

    let salt = BytesN::from_array(&s.env, &[1; 32]);
    let vault = s
        .owner
        .deploy_vault(&s.tag, &salt, &s.admin, &Address::generate(&s.env));
    let event = VaultDeployed {
        tag: s.tag.clone(),
        vault,
    };
    assert_eq!(published(), [event.to_xdr(&s.env, &s.owner.address)]);
}

#[test]
fn only_the_admin_can_publish_and_deploy() {
    let s = setup();
    let hash = s.env.deployer().upload_contract_wasm(v1::WASM);
    let stranger = Address::generate(&s.env);
    let sign = |fn_name, args| {
        s.env.mock_auths(&[MockAuth {
            address: &stranger,
            invoke: &MockAuthInvoke {
                contract: &s.owner.address,
                fn_name,
                args,
                sub_invokes: &[],
            },
        }]);
    };
    sign("publish", (&s.tag, &hash).into_val(&s.env));
    assert!(s.owner.try_publish(&s.tag, &hash).is_err());
    assert_eq!(s.owner.current(&s.tag), None);

    let salt = BytesN::from_array(&s.env, &[1; 32]);
    sign(
        "deploy_vault",
        (&s.tag, &salt, &stranger, &stranger).into_val(&s.env),
    );
    let deployed = s
        .owner
        .try_deploy_vault(&s.tag, &salt, &stranger, &stranger);
    assert!(deployed.is_err());
}

#[test]
fn a_vault_needs_a_published_tag() {
    let s = setup();
    s.env.mock_all_auths();
    let salt = BytesN::from_array(&s.env, &[1; 32]);
    assert_eq!(
        s.owner.try_deploy_vault(&s.tag, &salt, &s.admin, &s.admin),
        Err(Ok(FleetError::UnknownTag.into()))
    );
}

#[test]
fn code_must_be_uploaded_before_it_is_published() {
    let s = setup();
    s.env.mock_all_auths();
    let unknown = BytesN::from_array(&s.env, &[7; 32]);
    assert!(s.owner.try_publish(&s.tag, &unknown).is_err());
}

#[test]
fn a_published_tag_gets_the_longest_lifetime() {
    let s = setup();
    let hash = s.env.deployer().upload_contract_wasm(v1::WASM);
    s.env.ledger().set_max_entry_ttl(3_110_399);
    s.env.mock_all_auths();
    s.owner.publish(&s.tag, &hash);
    s.env.as_contract(&s.owner.address, || {
        assert_eq!(s.env.executable_refs().get_ttl(&s.tag), 3_110_399);
    });
}
