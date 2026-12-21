//! Keyholder demo: the owner of a fleet of contracts (CAP-85, Protocol 28).
//!
//! The owner stores Wasm hashes under tags. A contract deployed from a tag stores no code of its
//! own: it runs whatever the tag points to. One `publish` therefore changes the code of every
//! contract on that tag, and nothing in those contracts shows it.
#![no_std]

mod contract;
mod error;
mod events;
#[cfg(test)]
mod test;

pub use contract::{FleetOwner, FleetOwnerClient};
pub use error::FleetError;
pub use events::{Published, VaultDeployed};
