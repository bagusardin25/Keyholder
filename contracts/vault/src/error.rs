use soroban_sdk::contracterror;

/// Why a call on the vault failed.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum VaultError {
    /// Amounts must be above zero.
    InvalidAmount = 1,
    /// The user has less in the vault than the call takes out.
    InsufficientBalance = 2,
    /// The fee is above the maximum written in the code.
    FeeTooHigh = 3,
}
