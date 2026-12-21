extern crate std;

use proptest::prelude::*;
use soroban_sdk::{
    testutils::{
        storage::Persistent as _, Address as _, AuthorizedFunction, AuthorizedInvocation,
        EnvTestConfig, Events as _, Ledger as _, MockAuth, MockAuthInvoke, MuxedAddress as _,
    },
    token::{StellarAssetClient, TokenClient},
    Address, Env, Event as _, IntoVal, MuxedAddress, Symbol,
};

use crate::{Deposit, Vault, VaultClient, VaultError, Withdraw};

const DAY: u32 = common::ttl::DAY;

struct Setup<'a> {
    env: Env,
    admin: Address,
    user: Address,
    token: TokenClient<'a>,
    vault: VaultClient<'a>,
}

/// A vault for a new token, and a user who owns 1,000 of it. Every signature is given.
fn setup<'a>() -> Setup<'a> {
    setup_in(Env::default())
}

fn setup_in<'a>(env: Env) -> Setup<'a> {
    env.mock_all_auths();
    let admin = Address::generate(&env);
    let user = Address::generate(&env);
    let asset = env.register_stellar_asset_contract_v2(Address::generate(&env));
    StellarAssetClient::new(&env, &asset.address()).mint(&user, &1_000);
    let vault = env.register(Vault, (&admin, asset.address()));
    Setup {
        token: TokenClient::new(&env, &asset.address()),
        vault: VaultClient::new(&env, &vault),
        env,
        admin,
        user,
    }
}

#[test]
fn the_constructor_stores_the_admin_and_the_token() {
    let s = setup();
    assert_eq!(s.vault.admin(), s.admin);
    assert_eq!(s.vault.token(), s.token.address);
    assert_eq!(s.vault.balance(&s.user), 0);
}

#[test]
fn a_deposit_moves_tokens_and_needs_the_user_to_sign_both_steps() {
    let s = setup();
    s.vault.deposit(&s.user, &400);

    // One signature covers the deposit and the token transfer inside it.
    let transfer = AuthorizedInvocation {
        function: AuthorizedFunction::Contract((
            s.token.address.clone(),
            Symbol::new(&s.env, "transfer"),
            (&s.user, &s.vault.address, 400_i128).into_val(&s.env),
        )),
        sub_invocations: std::vec![],
    };
    let deposit = AuthorizedInvocation {
        function: AuthorizedFunction::Contract((
            s.vault.address.clone(),
            Symbol::new(&s.env, "deposit"),
            (&s.user, 400_i128).into_val(&s.env),
        )),
        sub_invocations: std::vec![transfer],
    };
    assert_eq!(s.env.auths(), std::vec![(s.user.clone(), deposit)]);

    assert_eq!(s.vault.balance(&s.user), 400);
    assert_eq!(s.token.balance(&s.user), 600);
    assert_eq!(s.token.balance(&s.vault.address), 400);
}

#[test]
fn deposits_and_withdrawals_publish_the_new_balance() {
    let s = setup();
    s.vault.deposit(&s.user, &400);
    let event = Deposit {
        user: s.user.clone(),
        amount: 400,
        balance: 400,
    };
    assert_eq!(
        s.env.events().all().filter_by_contract(&s.vault.address),
        [event.to_xdr(&s.env, &s.vault.address)]
    );

    s.vault.withdraw(&s.user, &s.user, &150);
    let event = Withdraw {
        user: s.user.clone(),
        to: s.user.clone(),
        amount: 150,
        fee: 0,
        balance: 250,
    };
    assert_eq!(
        s.env.events().all().filter_by_contract(&s.vault.address),
        [event.to_xdr(&s.env, &s.vault.address)]
    );
}

#[test]
fn a_withdrawal_can_pay_a_muxed_address() {
    let s = setup();
    let exchange = Address::generate(&s.env);
    let customer: MuxedAddress = MuxedAddress::new(exchange.clone(), 42);
    s.vault.deposit(&s.user, &400);
    s.vault.withdraw(&s.user, &customer, &400);
    assert_eq!(s.token.balance(&exchange), 400);
    assert_eq!(s.vault.balance(&s.user), 0);
}

#[test]
fn nobody_can_withdraw_for_someone_else() {
    let s = setup();
    s.vault.deposit(&s.user, &400);
    let thief = Address::generate(&s.env);
    s.env.mock_auths(&[MockAuth {
        address: &thief,
        invoke: &MockAuthInvoke {
            contract: &s.vault.address,
            fn_name: "withdraw",
            args: (&s.user, &thief, 400_i128).into_val(&s.env),
            sub_invokes: &[],
        },
    }]);
    assert!(s.vault.try_withdraw(&s.user, &thief, &400).is_err());
    assert_eq!(s.vault.balance(&s.user), 400);
}

#[test]
fn wrong_amounts_are_refused() {
    let s = setup();
    s.vault.deposit(&s.user, &400);
    for amount in [0, -1] {
        let refused = Err(Ok(VaultError::InvalidAmount.into()));
        assert_eq!(s.vault.try_deposit(&s.user, &amount), refused);
        assert_eq!(s.vault.try_withdraw(&s.user, &s.user, &amount), refused);
    }
    assert_eq!(
        s.vault.try_withdraw(&s.user, &s.user, &401),
        Err(Ok(VaultError::InsufficientBalance.into()))
    );
    assert_eq!(s.vault.balance(&s.user), 400);
}

#[test]
fn a_balance_is_kept_alive_and_removed_when_empty() {
    let s = setup();
    s.env.ledger().set_max_entry_ttl(180 * DAY);
    s.env.ledger().set_min_persistent_entry_ttl(7 * DAY);
    s.vault.deposit(&s.user, &400);

    // Spelled out here on purpose: a new version of the vault must still find this key.
    let key = (Symbol::new(&s.env, "Balance"), s.user.clone());
    s.env.as_contract(&s.vault.address, || {
        assert_eq!(s.env.storage().persistent().get_ttl(&key), 30 * DAY);
    });

    s.vault.withdraw(&s.user, &s.user, &400);
    s.env.as_contract(&s.vault.address, || {
        assert!(!s.env.storage().persistent().has(&key));
    });
}

#[cfg(feature = "upgradeable")]
mod upgrade {
    use super::*;
    use soroban_sdk::testutils::Deployer as _;

    mod v1 {
        soroban_sdk::contractimport!(file = "../../fixtures/wasm/vault_v1.wasm");
    }
    mod v2 {
        soroban_sdk::contractimport!(file = "../../fixtures/wasm/vault_v2.wasm");
    }

    #[test]
    fn only_the_admin_can_upgrade() {
        let s = setup();
        let hash = s.env.deployer().upload_contract_wasm(v2::WASM);
        let upgrade = MockAuthInvoke {
            contract: &s.vault.address,
            fn_name: "upgrade",
            args: (&hash,).into_val(&s.env),
            sub_invokes: &[],
        };
        s.env.mock_auths(&[MockAuth {
            address: &s.user,
            invoke: &upgrade,
        }]);
        assert!(s.vault.try_upgrade(&hash).is_err());
        s.env.mock_auths(&[MockAuth {
            address: &s.admin,
            invoke: &upgrade,
        }]);
        s.vault.upgrade(&hash);
    }

    /// Runs the committed Wasm files, as they are on testnet, and not the code in this crate.
    #[test]
    fn balances_survive_the_upgrade_and_the_fee_starts_only_when_set() {
        let s = setup();
        s.env.ledger().set_max_entry_ttl(180 * DAY);
        let id = s
            .env
            .register(v1::WASM, (s.admin.clone(), s.token.address.clone()));
        let old = v1::Client::new(&s.env, &id);
        old.deposit(&s.user, &400);

        let hash = s.env.deployer().upload_contract_wasm(v2::WASM);
        old.upgrade(&hash);
        // The upgrade pays for the lifetime of the new code.
        assert_eq!(s.env.deployer().get_contract_code_ttl(&id), 180 * DAY);

        let new = v2::Client::new(&s.env, &id);
        assert_eq!(new.balance(&s.user), 400);
        assert_eq!(new.fee(), None);
        new.withdraw(&s.user, &s.user, &100);
        assert_eq!(s.token.balance(&s.user), 700);

        new.set_fee(&500, &s.admin);
        new.withdraw(&s.user, &s.user, &100);
        assert_eq!(s.token.balance(&s.user), 795);
        assert_eq!(s.token.balance(&s.admin), 5);
        // The new version can still be upgraded.
        new.upgrade(&hash);
    }
}

#[cfg(feature = "fee")]
mod fee {
    use super::*;
    use crate::{Fee, FeeSet, MAX_FEE_BPS};

    #[test]
    fn the_fee_goes_to_its_recipient_and_is_rounded_for_the_user() {
        let s = setup();
        let recipient = Address::generate(&s.env);
        s.vault.deposit(&s.user, &1_000);
        s.vault.set_fee(&250, &recipient);
        let event = FeeSet {
            recipient: recipient.clone(),
            bps: 250,
        };
        assert_eq!(
            s.env.events().all(),
            [event.to_xdr(&s.env, &s.vault.address)]
        );
        assert_eq!(
            s.vault.fee(),
            Some(Fee {
                bps: 250,
                recipient: recipient.clone()
            })
        );

        // 2.5% of 999 is 24.975.
        s.vault.withdraw(&s.user, &s.user, &999);
        assert_eq!(s.token.balance(&recipient), 24);
        assert_eq!(s.token.balance(&s.user), 975);
        assert_eq!(s.vault.balance(&s.user), 1);
    }

    #[test]
    fn the_fee_has_a_ceiling_and_belongs_to_the_admin() {
        let s = setup();
        assert_eq!(
            s.vault.try_set_fee(&(MAX_FEE_BPS + 1), &s.admin),
            Err(Ok(VaultError::FeeTooHigh.into()))
        );
        s.env.mock_auths(&[MockAuth {
            address: &s.user,
            invoke: &MockAuthInvoke {
                contract: &s.vault.address,
                fn_name: "set_fee",
                args: (0_u32, &s.user).into_val(&s.env),
                sub_invokes: &[],
            },
        }]);
        assert!(s.vault.try_set_fee(&0, &s.user).is_err());
        assert_eq!(s.vault.fee(), None);
    }
}

proptest! {
    #![proptest_config(ProptestConfig { cases: 32, failure_persistence: None, ..ProptestConfig::default() })]

    /// Whatever users do, the vault holds exactly what it owes, and no token appears or is lost.
    #[test]
    fn the_vault_always_holds_what_it_owes(
        calls in prop::collection::vec((0..3_usize, any::<bool>(), -5..700_i128), 1..12)
    ) {
        let config = EnvTestConfig { capture_snapshot_at_drop: false };
        let s = setup_in(Env::new_with_config(config));
        let mint = StellarAssetClient::new(&s.env, &s.token.address);
        let users = [s.user.clone(), Address::generate(&s.env), Address::generate(&s.env)];
        mint.mint(&users[1], &1_000);
        mint.mint(&users[2], &1_000);

        for (who, deposit, amount) in calls {
            let user = &users[who];
            // A refused call must change nothing, so its result does not matter here.
            if deposit {
                let _ = s.vault.try_deposit(user, &amount);
            } else {
                let _ = s.vault.try_withdraw(user, user, &amount);
            }
            let owed: i128 = users.iter().map(|u| s.vault.balance(u)).sum();
            prop_assert_eq!(s.token.balance(&s.vault.address), owed);
        }
        for u in &users {
            prop_assert!(s.vault.balance(u) >= 0);
            prop_assert_eq!(s.token.balance(u) + s.vault.balance(u), 1_000);
        }
    }
}
