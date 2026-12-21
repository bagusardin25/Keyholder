//! Keyholder demo: a timelock for contract upgrades.
//!
//! Make this contract the admin of an upgradable contract. An upgrade then takes two calls: the
//! timelock's admin proposes a new Wasm hash, and once the delay has passed anyone can execute
//! exactly that proposal. Users see the change coming and have time to leave.
//!
//! The timelock can only upgrade its targets. It has no function to call anything else on them,
//! and none to change its own delay or code, so the wait cannot be shortened.
#![no_std]

mod contract;
mod error;
mod events;
mod storage;
#[cfg(test)]
mod test;

pub use contract::{Timelock, TimelockClient, GRACE_PERIOD, MAX_DELAY};
pub use error::TimelockError;
pub use events::{Cancelled, Executed, Proposed};
pub use storage::Proposal;
