//! Every read and write of the timelock's own storage. The admin role is stored by [`common::admin`].

use common::ttl;
use soroban_sdk::{contracttype, Address, BytesN, Env};

#[contracttype]
#[derive(Clone)]
enum DataKey {
    /// Instance: seconds between a proposal and its earliest execution. Set once, in the constructor.
    Delay,
    /// Persistent, one entry per target: its [`Proposal`].
    Proposal(Address),
}

/// New code that waits for its time.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Proposal {
    /// Hash of the new code.
    pub wasm_hash: BytesN<32>,
    /// Ledger time, in seconds, from which anyone can execute the proposal.
    pub eta: u64,
}

pub fn set_delay(env: &Env, delay: u64) {
    env.storage().instance().set(&DataKey::Delay, &delay);
}

pub fn delay(env: &Env) -> u64 {
    // The constructor always stores it, and nothing removes it.
    env.storage().instance().get(&DataKey::Delay).unwrap()
}

pub fn proposal(env: &Env, target: &Address) -> Option<Proposal> {
    let key = DataKey::Proposal(target.clone());
    env.storage().persistent().get(&key)
}

/// Persistent, not temporary: a proposal that disappeared early would look as if it was cancelled.
pub fn set_proposal(env: &Env, target: &Address, proposal: &Proposal) {
    let key = DataKey::Proposal(target.clone());
    let (threshold, lifetime) = ttl::long(env);
    env.storage().persistent().set(&key, proposal);
    env.storage()
        .persistent()
        .extend_ttl(&key, threshold, lifetime);
}

pub fn remove_proposal(env: &Env, target: &Address) {
    let key = DataKey::Proposal(target.clone());
    env.storage().persistent().remove(&key);
}
