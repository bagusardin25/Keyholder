use soroban_sdk::{contractevent, Address, BytesN};

/// New code was proposed for `target`. Watch this event to know about an upgrade before it happens.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Proposed {
    /// The contract whose code will change.
    #[topic]
    pub target: Address,
    /// Hash of the new code.
    pub wasm_hash: BytesN<32>,
    /// Ledger time, in seconds, from which anyone can execute the proposal.
    pub eta: u64,
}

/// The admin withdrew a proposal.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Cancelled {
    /// The contract that keeps its code.
    #[topic]
    pub target: Address,
    /// Hash of the code that was proposed.
    pub wasm_hash: BytesN<32>,
}

/// A proposal was carried out: `target` runs the new code from its next call on.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Executed {
    /// The contract whose code changed.
    #[topic]
    pub target: Address,
    /// Hash of the new code.
    pub wasm_hash: BytesN<32>,
}
