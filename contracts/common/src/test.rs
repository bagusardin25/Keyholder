use soroban_sdk::{
    contract, contractimpl,
    testutils::{
        storage::Instance as _, Address as _, Events as _, Ledger as _, MockAuth, MockAuthInvoke,
    },
    Address, Env, Event as _, IntoVal,
};

use crate::{
    admin::{self, AdminError, AdminTransferStarted, AdminTransferred},
    ttl,
};

/// The smallest contract that uses the module, so that calls and authorization work as on the network.
#[contract]
struct Managed;

#[contractimpl]
impl Managed {
    pub fn __constructor(env: Env, admin: Address) {
        admin::init(&env, &admin);
    }

    pub fn admin(env: Env) -> Address {
        admin::get(&env)
    }

    pub fn pending_admin(env: Env) -> Option<Address> {
        admin::pending(&env)
    }

    pub fn transfer_admin(env: Env, new_admin: Address) {
        admin::start_transfer(&env, new_admin);
    }

    pub fn accept_admin(env: Env) {
        admin::accept_transfer(&env);
    }

    pub fn touch(env: Env) {
        ttl::extend_instance(&env);
    }
}

fn setup(env: &Env) -> (Address, ManagedClient<'_>) {
    let admin = Address::generate(env);
    let id = env.register(Managed, (&admin,));
    (admin, ManagedClient::new(env, &id))
}

#[test]
fn the_role_moves_only_when_the_successor_accepts() {
    let env = Env::default();
    let (admin, managed) = setup(&env);
    let next = Address::generate(&env);

    env.mock_all_auths();
    managed.transfer_admin(&next);
    let started = AdminTransferStarted {
        admin: admin.clone(),
        new_admin: next.clone(),
    };
    assert_eq!(env.events().all(), [started.to_xdr(&env, &managed.address)]);
    assert_eq!(managed.admin(), admin);
    assert_eq!(managed.pending_admin(), Some(next.clone()));

    managed.accept_admin();
    let transferred = AdminTransferred {
        previous_admin: admin,
        new_admin: next.clone(),
    };
    assert_eq!(
        env.events().all(),
        [transferred.to_xdr(&env, &managed.address)]
    );
    assert_eq!(managed.admin(), next);
    assert_eq!(managed.pending_admin(), None);
}

#[test]
fn each_step_needs_the_right_signature() {
    let env = Env::default();
    let (admin, managed) = setup(&env);
    let next = Address::generate(&env);

    // The successor cannot name itself.
    let name_next = MockAuthInvoke {
        contract: &managed.address,
        fn_name: "transfer_admin",
        args: (&next,).into_val(&env),
        sub_invokes: &[],
    };
    env.mock_auths(&[MockAuth {
        address: &next,
        invoke: &name_next,
    }]);
    assert!(managed.try_transfer_admin(&next).is_err());

    env.mock_auths(&[MockAuth {
        address: &admin,
        invoke: &name_next,
    }]);
    managed.transfer_admin(&next);

    // The old admin cannot accept for the successor.
    env.mock_auths(&[MockAuth {
        address: &admin,
        invoke: &MockAuthInvoke {
            contract: &managed.address,
            fn_name: "accept_admin",
            args: ().into_val(&env),
            sub_invokes: &[],
        },
    }]);
    assert!(managed.try_accept_admin().is_err());
    assert_eq!(managed.admin(), admin);
}

#[test]
fn nobody_can_accept_a_role_that_was_not_offered() {
    let env = Env::default();
    let (_, managed) = setup(&env);
    env.mock_all_auths();
    assert_eq!(
        managed.try_accept_admin(),
        Err(Ok(AdminError::NoPendingAdmin.into()))
    );
}

#[test]
fn the_instance_is_extended_to_the_network_maximum() {
    let env = Env::default();
    env.ledger().set_max_entry_ttl(180 * ttl::DAY);
    env.ledger().set_min_persistent_entry_ttl(120 * ttl::DAY);
    let (_, managed) = setup(&env);
    let lifetime = || env.as_contract(&managed.address, || env.storage().instance().get_ttl());

    managed.touch();
    let max = 180 * ttl::DAY;
    assert_eq!(lifetime(), max);

    // Within the first 30 days a call does not pay for another extension.
    env.ledger()
        .set_sequence_number(env.ledger().sequence() + 29 * ttl::DAY);
    managed.touch();
    assert_eq!(lifetime(), max - 29 * ttl::DAY);
    env.ledger()
        .set_sequence_number(env.ledger().sequence() + ttl::DAY);
    managed.touch();
    assert_eq!(lifetime(), max);
}

#[test]
fn a_lower_network_maximum_does_not_break_the_contract() {
    let env = Env::default();
    env.ledger().set_max_entry_ttl(10 * ttl::DAY);
    env.ledger().set_min_persistent_entry_ttl(ttl::DAY);
    let (_, managed) = setup(&env);
    managed.touch();
}
