//! Keyholder demo: a vault that holds one token for many users.
//!
//! The same source gives four builds, so that Keyholder has contracts with known answers to read:
//!
//! | Features | Who can change the code | Fee |
//! |---|---|---|
//! | `upgradeable` (default) | the admin | none |
//! | `upgradeable`, `fee` | the admin | set by the admin |
//! | none | nobody | none |
//! | `fee` | nobody | set by the admin |
#![no_std]

mod contract;
mod error;
mod events;
#[cfg(feature = "fee")]
mod fee;
mod storage;
#[cfg(test)]
mod test;

pub use contract::{Vault, VaultClient};
pub use error::VaultError;
pub use events::{Deposit, Withdraw};
#[cfg(feature = "fee")]
pub use fee::{Fee, FeeSet, MAX_FEE_BPS};
