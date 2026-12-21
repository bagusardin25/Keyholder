//! Version 1.1: a withdrawal fee.
//!
//! No migration is needed after an upgrade from 1.0: a vault with no stored fee charges none.

use soroban_sdk::{contractevent, contracttype, panic_with_error, Address, Env};

use crate::VaultError;

/// 10%. The admin cannot go above it without new code.
pub const MAX_FEE_BPS: u32 = 1_000;
const BPS: i128 = 10_000;

#[contracttype]
#[derive(Clone)]
enum FeeKey {
    /// Instance: the current [`Fee`].
    Fee,
}

/// What a withdrawal costs, and who gets it.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Fee {
    /// Hundredths of a percent of the amount withdrawn.
    pub bps: u32,
    /// Who receives the fee.
    pub recipient: Address,
}

/// The admin changed the fee.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct FeeSet {
    /// Who receives the fee.
    #[topic]
    pub recipient: Address,
    /// Hundredths of a percent.
    pub bps: u32,
}

pub fn get(env: &Env) -> Option<Fee> {
    env.storage().instance().get(&FeeKey::Fee)
}

pub fn set(env: &Env, fee: &Fee) {
    if fee.bps > MAX_FEE_BPS {
        panic_with_error!(env, VaultError::FeeTooHigh);
    }
    env.storage().instance().set(&FeeKey::Fee, fee);
}

/// The fee on `amount`, rounded down in the user's favour.
pub fn on(fee: &Fee, amount: i128) -> i128 {
    amount * i128::from(fee.bps) / BPS
}
