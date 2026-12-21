use soroban_sdk::{
    testutils::{Address as _, Events as _, Ledger as _, MockAuth, MockAuthInvoke},
    Address, BytesN, Env, Event as _, IntoVal,
};
use vault::{Vault, VaultClient};

use crate::{
    Cancelled, Executed, Proposal, Proposed, Timelock, TimelockClient, TimelockError, GRACE_PERIOD,
    MAX_DELAY,
};

const NOW: u64 = 1_000;
const DELAY: u64 = 300;

mod vault_v2 {
    soroban_sdk::contractimport!(file = "../../fixtures/wasm/vault_v2.wasm");
}

struct Setup<'a> {
    env: Env,
    admin: Address,
    timelock: TimelockClient<'a>,
    /// A vault whose admin is the timelock.
    vault: VaultClient<'a>,
    /// Hash of the uploaded new code.
    hash: BytesN<32>,
}

fn setup<'a>() -> Setup<'a> {
    let env = Env::default();
    env.ledger().set_timestamp(NOW);
    let admin = Address::generate(&env);
    let timelock = env.register(Timelock, (&admin, DELAY));
    let vault = env.register(Vault, (&timelock, Address::generate(&env)));
    Setup {
        hash: env.deployer().upload_contract_wasm(vault_v2::WASM),
        timelock: TimelockClient::new(&env, &timelock),
        vault: VaultClient::new(&env, &vault),
        env,
        admin,
    }
}

/// Proposes the new code with the admin's signature, and then leaves nobody signed in.
fn propose(s: &Setup) -> u64 {
    s.env.mock_all_auths();
    let eta = s.timelock.propose(&s.vault.address, &s.hash);
    s.env.set_auths(&[]);
    eta
}

#[test]
fn anyone_can_execute_after_the_delay_and_not_before() {
    let s = setup();
    let eta = propose(&s);
    assert_eq!(eta, NOW + DELAY);
    let target = &s.vault.address;
    assert_eq!(
        s.timelock.pending(target),
        Some(Proposal {
            wasm_hash: s.hash.clone(),
            eta
        })
    );

    s.env.ledger().set_timestamp(eta - 1);
    assert_eq!(
        s.timelock.try_execute(target),
        Err(Ok(TimelockError::TooEarly.into()))
    );

    // Nobody signs: the vault's admin is the timelock itself.
    s.env.ledger().set_timestamp(eta);
    s.timelock.execute(target);
    // `fee` exists only in the new code, so the vault really runs it.
    assert_eq!(vault_v2::Client::new(&s.env, target).fee(), None);
    assert_eq!(
        s.timelock.try_execute(target),
        Err(Ok(TimelockError::NothingProposed.into()))
    );
}

#[test]
fn every_step_publishes_an_event() {
    let s = setup();
    let target = s.vault.address.clone();
    let wasm_hash = s.hash.clone();
    let published = || s.env.events().all().filter_by_contract(&s.timelock.address);
    s.env.mock_all_auths();

    let eta = s.timelock.propose(&target, &wasm_hash);
    let proposed = Proposed {
        target: target.clone(),
        wasm_hash: wasm_hash.clone(),
        eta,
    };
    assert_eq!(published(), [proposed.to_xdr(&s.env, &s.timelock.address)]);

    s.timelock.cancel(&target);
    let cancelled = Cancelled {
        target: target.clone(),
        wasm_hash: wasm_hash.clone(),
    };
    assert_eq!(published(), [cancelled.to_xdr(&s.env, &s.timelock.address)]);

    let eta = s.timelock.propose(&target, &wasm_hash);
    s.env.ledger().set_timestamp(eta);
    s.timelock.execute(&target);
    let executed = Executed { target, wasm_hash };
    assert_eq!(published(), [executed.to_xdr(&s.env, &s.timelock.address)]);
}

#[test]
fn a_new_proposal_restarts_the_clock() {
    let s = setup();
    propose(&s);
    s.env.ledger().set_timestamp(NOW + 200);
    assert_eq!(propose(&s), NOW + 200 + DELAY);
}

#[test]
fn a_cancelled_proposal_cannot_be_executed() {
    let s = setup();
    let eta = propose(&s);
    s.env.mock_all_auths();
    s.timelock.cancel(&s.vault.address);
    s.env.ledger().set_timestamp(eta);
    let nothing = Err(Ok(TimelockError::NothingProposed.into()));
    assert_eq!(s.timelock.try_execute(&s.vault.address), nothing);
    assert_eq!(s.timelock.try_cancel(&s.vault.address), nothing);
}

#[test]
fn a_forgotten_proposal_expires() {
    let s = setup();
    let eta = propose(&s);
    s.env.ledger().set_timestamp(eta + GRACE_PERIOD + 1);
    assert_eq!(
        s.timelock.try_execute(&s.vault.address),
        Err(Ok(TimelockError::Expired.into()))
    );
    s.env.ledger().set_timestamp(eta + GRACE_PERIOD);
    s.timelock.execute(&s.vault.address);
}

#[test]
fn only_the_admin_can_propose_and_cancel() {
    let s = setup();
    let stranger = Address::generate(&s.env);
    let target = &s.vault.address;
    let sign = |fn_name, args| {
        s.env.mock_auths(&[MockAuth {
            address: &stranger,
            invoke: &MockAuthInvoke {
                contract: &s.timelock.address,
                fn_name,
                args,
                sub_invokes: &[],
            },
        }]);
    };
    sign("propose", (target, &s.hash).into_val(&s.env));
    assert!(s.timelock.try_propose(target, &s.hash).is_err());
    assert_eq!(s.timelock.pending(target), None);

    propose(&s);
    sign("cancel", (target,).into_val(&s.env));
    assert!(s.timelock.try_cancel(target).is_err());
    assert!(s.timelock.pending(target).is_some());
}

#[test]
fn a_live_vault_can_move_behind_the_timelock() {
    let s = setup();
    let live = s.env.register(Vault, (&s.admin, Address::generate(&s.env)));
    let live = VaultClient::new(&s.env, &live);
    s.env.mock_all_auths();
    live.transfer_admin(&s.timelock.address);
    s.timelock.accept_target(&live.address);
    assert_eq!(live.admin(), s.timelock.address);

    // The old admin's signature is worth nothing now.
    s.env.mock_auths(&[MockAuth {
        address: &s.admin,
        invoke: &MockAuthInvoke {
            contract: &live.address,
            fn_name: "upgrade",
            args: (&s.hash,).into_val(&s.env),
            sub_invokes: &[],
        },
    }]);
    assert!(live.try_upgrade(&s.hash).is_err());
}

#[test]
#[should_panic(expected = "Error(Contract, #4)")]
fn a_timelock_without_a_delay_cannot_exist() {
    let env = Env::default();
    env.register(Timelock, (Address::generate(&env), 0_u64));
}

#[test]
#[should_panic(expected = "Error(Contract, #4)")]
fn the_delay_has_a_maximum() {
    let env = Env::default();
    env.register(Timelock, (Address::generate(&env), MAX_DELAY + 1));
}
