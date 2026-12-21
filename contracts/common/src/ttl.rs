//! Lifetimes of stored data, following the default policies in Stellar's storage guide:
//! <https://developers.stellar.org/docs/build/guides/storage/storage-strategies#default-policies>
//!
//! Nothing on Stellar extends a lifetime by itself. An entry whose lifetime ends is archived, and
//! the next caller pays to restore it.

use soroban_sdk::{Env, IntoVal, Val};

/// Ledgers in a day, at the network's target of one ledger every five seconds.
pub const DAY: u32 = 17_280;

/// Data the contract cannot work without is extended once this much of the longest lifetime has passed.
const LONG_GAP: u32 = 30 * DAY;

/// A record of one user is extended to this lifetime when that user's calls touch it.
const RECORD_TARGET: u32 = 30 * DAY;
/// A record is extended only when less than this is left, so an active user rarely pays for it.
const RECORD_THRESHOLD: u32 = 23 * DAY;

/// `(threshold, target)` for data the contract cannot work without.
///
/// Both come from the same reading of the network's maximum. A constant threshold would fail every
/// call if validators voted the maximum below it.
pub fn long(env: &Env) -> (u32, u32) {
    let max = env.storage().max_ttl();
    (max.saturating_sub(LONG_GAP), max)
}

/// Keeps the contract's instance and its code alive.
pub fn extend_instance(env: &Env) {
    let (threshold, target) = long(env);
    env.storage().instance().extend_ttl(threshold, target);
}

/// Keeps one user's persistent record alive.
pub fn extend_record<K: IntoVal<Env, Val>>(env: &Env, key: &K) {
    let target = RECORD_TARGET.min(env.storage().max_ttl());
    env.storage()
        .persistent()
        .extend_ttl(key, RECORD_THRESHOLD.min(target), target);
}
