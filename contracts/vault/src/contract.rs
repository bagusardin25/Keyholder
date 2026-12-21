use common::{admin, ttl};
use soroban_sdk::{
    contract, contractimpl, contractmeta, panic_with_error, token::TokenClient, Address, Env,
    MuxedAddress,
};
#[cfg(feature = "upgradeable")]
use soroban_sdk::{BytesN, ContractExecutable};

#[cfg(feature = "fee")]
use crate::fee::{self, Fee, FeeSet};
use crate::{storage, Deposit, VaultError, Withdraw};

// SEP-49: the version belongs in the metadata, under `binver`.
#[cfg(not(feature = "fee"))]
contractmeta!(key = "binver", val = "1.0.0");
#[cfg(feature = "fee")]
contractmeta!(key = "binver", val = "1.1.0");
contractmeta!(
    key = "Description",
    val = "Keyholder demo: a vault that holds one token for many users"
);

/// The vault contract.
#[contract]
pub struct Vault;

#[contractimpl]
impl Vault {
    /// Sets the admin and the one token this vault holds. The token cannot be changed later.
    pub fn __constructor(env: Env, admin: Address, token: Address) {
        admin::init(&env, &admin);
        storage::set_token(&env, &token);
    }

    /// The address that holds the admin role.
    pub fn admin(env: Env) -> Address {
        admin::get(&env)
    }

    /// The address that was named as the next admin and has not accepted yet.
    pub fn pending_admin(env: Env) -> Option<Address> {
        admin::pending(&env)
    }

    /// The token this vault holds.
    pub fn token(env: Env) -> Address {
        storage::token(&env)
    }

    /// How much `user` can withdraw.
    pub fn balance(env: Env, user: Address) -> i128 {
        storage::balance(&env, &user)
    }

    /// Moves `amount` tokens from `from` into the vault.
    pub fn deposit(env: Env, from: Address, amount: i128) {
        from.require_auth();
        require_positive(&env, amount);
        let balance = storage::balance(&env, &from) + amount;
        storage::set_balance(&env, &from, balance);
        ttl::extend_instance(&env);
        token(&env).transfer(&from, env.current_contract_address(), &amount);
        Deposit {
            user: from,
            amount,
            balance,
        }
        .publish(&env);
    }

    /// Takes `amount` from the balance of `from` and pays it to `to`, less the fee if there is one.
    /// `to` may be a muxed address (M…, or W… since Protocol 30), so exchanges can be paid directly.
    pub fn withdraw(env: Env, from: Address, to: MuxedAddress, amount: i128) {
        from.require_auth();
        require_positive(&env, amount);
        let balance = storage::balance(&env, &from) - amount;
        if balance < 0 {
            panic_with_error!(&env, VaultError::InsufficientBalance);
        }
        storage::set_balance(&env, &from, balance);
        ttl::extend_instance(&env);
        let fee = charge_fee(&env, amount);
        token(&env).transfer(&env.current_contract_address(), &to, &(amount - fee));
        Withdraw {
            user: from,
            to: to.address(),
            amount,
            fee,
            balance,
        }
        .publish(&env);
    }

    /// Names the next admin. Only the admin. The role moves when that address calls `accept_admin`.
    pub fn transfer_admin(env: Env, new_admin: Address) {
        admin::start_transfer(&env, new_admin);
        ttl::extend_instance(&env);
    }

    /// Takes the admin role. Only the address named in `transfer_admin`.
    pub fn accept_admin(env: Env) {
        admin::accept_transfer(&env);
        ttl::extend_instance(&env);
    }
}

#[cfg(feature = "upgradeable")]
#[contractimpl]
impl Vault {
    /// Replaces this contract's code. Only the admin. The network publishes the event for it.
    pub fn upgrade(env: Env, new_wasm_hash: BytesN<32>) {
        admin::require(&env);
        env.deployer()
            .update_current_contract(ContractExecutable::Wasm(new_wasm_hash));
        // After the change, so that the rent goes to the new code and not to the old one.
        ttl::extend_instance(&env);
    }
}

#[cfg(feature = "fee")]
#[contractimpl]
impl Vault {
    /// Sets the withdrawal fee. Only the admin. It applies from the next withdrawal on.
    pub fn set_fee(env: Env, bps: u32, recipient: Address) {
        admin::require(&env);
        let terms = Fee { bps, recipient };
        fee::set(&env, &terms);
        ttl::extend_instance(&env);
        FeeSet {
            recipient: terms.recipient,
            bps,
        }
        .publish(&env);
    }

    /// The current fee, or nothing if the admin never set one.
    pub fn fee(env: Env) -> Option<Fee> {
        fee::get(&env)
    }
}

fn token(env: &Env) -> TokenClient<'_> {
    TokenClient::new(env, &storage::token(env))
}

fn require_positive(env: &Env, amount: i128) {
    if amount <= 0 {
        panic_with_error!(env, VaultError::InvalidAmount);
    }
}

/// Pays the fee on `amount` to its recipient and returns it.
#[cfg(feature = "fee")]
fn charge_fee(env: &Env, amount: i128) -> i128 {
    let Some(terms) = fee::get(env) else {
        return 0;
    };
    let fee = fee::on(&terms, amount);
    if fee > 0 {
        token(env).transfer(&env.current_contract_address(), &terms.recipient, &fee);
    }
    fee
}

#[cfg(not(feature = "fee"))]
fn charge_fee(_env: &Env, _amount: i128) -> i128 {
    0
}
