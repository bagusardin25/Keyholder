use soroban_sdk::{contractevent, Address, BytesN, String};

/// A tag points to new code. Every contract on the tag runs it from its next call on.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Published {
    /// The tag that changed.
    #[topic]
    pub tag: String,
    /// Hash of the new code.
    pub wasm_hash: BytesN<32>,
}

/// A vault that runs from a tag was created.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultDeployed {
    /// The tag it runs from.
    #[topic]
    pub tag: String,
    /// The new vault.
    #[topic]
    pub vault: Address,
}
