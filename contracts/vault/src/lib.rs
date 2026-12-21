//! Keyholder demo fixture: a minimal token vault.
//!
//! Builds:
//! - default: `upgrade()` lets the admin replace the code (single-key fixture, v1).
//! - `--features v2`: also `set_fee()`, an admin-only parameter setter (v2 of the same vault).
//! - `--features immutable`: no `upgrade()`, so the code can never change.
#![no_std]

use soroban_sdk::{contract, contractimpl, contracttype, token, Address, Env};

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    Token,
    FeeBps,
    Balance(Address),
}

#[contract]
pub struct Vault;

fn admin(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Admin).expect("admin not set")
}

fn token_client(env: &Env) -> token::Client<'_> {
    let token: Address = env.storage().instance().get(&DataKey::Token).expect("token not set");
    token::Client::new(env, &token)
}

#[contractimpl]
impl Vault {
    pub fn __constructor(env: Env, admin: Address, token: Address) {
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Token, &token);
    }

    pub fn admin(env: Env) -> Address {
        admin(&env)
    }

    pub fn balance(env: Env, user: Address) -> i128 {
        env.storage().persistent().get(&DataKey::Balance(user)).unwrap_or(0)
    }

    pub fn deposit(env: Env, from: Address, amount: i128) {
        from.require_auth();
        assert!(amount > 0, "amount must be positive");
        token_client(&env).transfer(&from, &env.current_contract_address(), &amount);
        let key = DataKey::Balance(from);
        let current: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        env.storage().persistent().set(&key, &(current + amount));
    }

    /// `to` is a plain Address, so payouts to M/W (muxed) addresses are rejected.
    /// Keyholder's readiness check reports this.
    pub fn withdraw(env: Env, from: Address, to: Address, amount: i128) {
        from.require_auth();
        let key = DataKey::Balance(from);
        let current: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        assert!(amount > 0 && amount <= current, "insufficient balance");
        env.storage().persistent().set(&key, &(current - amount));
        token_client(&env).transfer(&env.current_contract_address(), &to, &amount);
    }

    pub fn set_admin(env: Env, new_admin: Address) {
        admin(&env).require_auth();
        env.storage().instance().set(&DataKey::Admin, &new_admin);
    }
}

#[cfg(not(feature = "immutable"))]
#[contractimpl]
impl Vault {
    /// Replaces this contract's code. Only the admin can call it.
    pub fn upgrade(env: Env, new_wasm_hash: soroban_sdk::BytesN<32>) {
        admin(&env).require_auth();
        env.deployer().update_current_contract(soroban_sdk::ContractExecutable::Wasm(new_wasm_hash));
    }
}

#[cfg(feature = "v2")]
#[contractimpl]
impl Vault {
    /// v2 only: admin sets a withdrawal fee in basis points.
    pub fn set_fee(env: Env, fee_bps: u32) {
        admin(&env).require_auth();
        assert!(fee_bps <= 1_000, "fee above 10%");
        env.storage().instance().set(&DataKey::FeeBps, &fee_bps);
    }

    pub fn fee(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::FeeBps).unwrap_or(0)
    }
}

#[cfg(test)]
mod test;
