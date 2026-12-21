use soroban_sdk::{contractevent, Address};

/// A user put tokens into the vault.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Deposit {
    /// Whose balance grew.
    #[topic]
    pub user: Address,
    /// Tokens moved into the vault.
    pub amount: i128,
    /// The user's balance after the call.
    pub balance: i128,
}

/// A user took tokens out of the vault.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Withdraw {
    /// Whose balance shrank.
    #[topic]
    pub user: Address,
    /// Who received the tokens.
    #[topic]
    pub to: Address,
    /// Tokens taken from the user's balance, the fee included.
    pub amount: i128,
    /// The part of `amount` that went to the fee recipient.
    pub fee: i128,
    /// The user's balance after the call.
    pub balance: i128,
}
