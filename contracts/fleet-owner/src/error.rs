use soroban_sdk::contracterror;

/// Why a call on the fleet owner failed.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum FleetError {
    /// No code was published under this tag.
    UnknownTag = 1,
}
