//! What Keyholder's demo contracts share. This crate is a library, not a contract.
//!
//! - [`admin`]: one admin address, handed over in two steps.
//! - [`ttl`]: how long stored data is kept alive.
#![no_std]

pub mod admin;
#[cfg(test)]
mod test;
pub mod ttl;
