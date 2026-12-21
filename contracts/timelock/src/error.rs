use soroban_sdk::contracterror;

/// Why a call on the timelock failed.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum TimelockError {
    /// Nothing is proposed for this target.
    NothingProposed = 1,
    /// The delay has not passed yet.
    TooEarly = 2,
    /// The proposal was not executed in time. It has to be proposed again.
    Expired = 3,
    /// The delay must be between one second and the maximum written in the code.
    InvalidDelay = 4,
}
