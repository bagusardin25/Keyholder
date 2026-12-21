//! Keyholder demo fixture: a minimal upgrade timelock.
//!
//! Make this contract the admin of an upgradable contract. An upgrade then takes two calls:
//! the timelock's admin proposes a new Wasm hash, and once the delay has passed anyone can
//! execute exactly that proposal. Users see the change coming before it happens.
#![no_std]

use soroban_sdk::{contract, contractclient, contracterror, contractimpl, contracttype, Address, BytesN, Env};

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    /// Seconds between a proposal and the earliest execution.
    Delay,
    /// Pending proposal for one target contract.
    Pending(Address),
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Proposal {
    pub wasm_hash: BytesN<32>,
    /// Ledger time (seconds) from which the proposal can be executed.
    pub eta: u64,
}

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq)]
#[repr(u32)]
pub enum Error {
    NothingProposed = 1,
    TooEarly = 2,
}

/// The one function this timelock calls on its targets.
#[contractclient(name = "UpgradableClient")]
pub trait Upgradable {
    fn upgrade(env: Env, new_wasm_hash: BytesN<32>);
}

#[contract]
pub struct Timelock;

fn admin(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Admin).expect("admin not set")
}

#[contractimpl]
impl Timelock {
    pub fn __constructor(env: Env, admin: Address, delay: u64) {
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Delay, &delay);
    }

    pub fn admin(env: Env) -> Address {
        admin(&env)
    }

    pub fn delay(env: Env) -> u64 {
        env.storage().instance().get(&DataKey::Delay).expect("delay not set")
    }

    pub fn pending(env: Env, target: Address) -> Option<Proposal> {
        env.storage().persistent().get(&DataKey::Pending(target))
    }

    /// Starts the clock for `target`. A new proposal replaces the old one and starts over.
    pub fn propose(env: Env, target: Address, wasm_hash: BytesN<32>) -> u64 {
        admin(&env).require_auth();
        let eta = env.ledger().timestamp() + Self::delay(env.clone());
        env.storage().persistent().set(&DataKey::Pending(target), &Proposal { wasm_hash, eta });
        eta
    }

    pub fn cancel(env: Env, target: Address) {
        admin(&env).require_auth();
        env.storage().persistent().remove(&DataKey::Pending(target));
    }

    /// Runs a proposal whose delay has passed. Open to anyone: the hash is already fixed.
    pub fn execute(env: Env, target: Address) -> Result<(), Error> {
        let key = DataKey::Pending(target.clone());
        let proposal: Proposal = env.storage().persistent().get(&key).ok_or(Error::NothingProposed)?;
        if env.ledger().timestamp() < proposal.eta {
            return Err(Error::TooEarly);
        }
        env.storage().persistent().remove(&key);
        UpgradableClient::new(&env, &target).upgrade(&proposal.wasm_hash);
        Ok(())
    }
}

#[cfg(test)]
mod test;
