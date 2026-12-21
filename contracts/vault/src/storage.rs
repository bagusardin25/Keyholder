//! Every read and write of the vault's own storage. The admin role is stored by [`common::admin`].

use common::ttl;
use soroban_sdk::{contracttype, Address, Env};

#[contracttype]
#[derive(Clone)]
enum DataKey {
    /// Instance: the token this vault holds. Set once, in the constructor.
    Token,
    /// Persistent, one entry per user: tokens the vault owes that user.
    Balance(Address),
}

pub fn set_token(env: &Env, token: &Address) {
    env.storage().instance().set(&DataKey::Token, token);
}

pub fn token(env: &Env) -> Address {
    // The constructor always stores it, and nothing removes it.
    env.storage().instance().get(&DataKey::Token).unwrap()
}

/// A user without an entry has a balance of zero.
pub fn balance(env: &Env, user: &Address) -> i128 {
    let key = DataKey::Balance(user.clone());
    env.storage().persistent().get(&key).unwrap_or(0)
}

/// Stores a balance and extends its lifetime. A zero balance is removed, so nobody pays rent for it.
pub fn set_balance(env: &Env, user: &Address, balance: i128) {
    let key = DataKey::Balance(user.clone());
    if balance == 0 {
        env.storage().persistent().remove(&key);
    } else {
        env.storage().persistent().set(&key, &balance);
        ttl::extend_record(env, &key);
    }
}
