//! Keyholder demo fixture: a CAP-85 fleet owner (Protocol 28).
//!
//! The owner stores Wasm hashes under tags. Contracts deployed from a tag store no code of
//! their own: they run whatever the tag points to. One `publish` call therefore changes the
//! code of every contract on that tag, and nothing in those contracts shows it.
#![no_std]

use soroban_sdk::{contract, contractimpl, contracttype, Address, BytesN, ContractExecutable, ContractExecutableRef, Env, String};

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
}

#[contract]
pub struct FleetOwner;

fn admin(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Admin).expect("admin not set")
}

#[contractimpl]
impl FleetOwner {
    pub fn __constructor(env: Env, admin: Address) {
        env.storage().instance().set(&DataKey::Admin, &admin);
    }

    pub fn admin(env: Env) -> Address {
        admin(&env)
    }

    /// Wasm hash that contracts on `tag` run now.
    pub fn current(env: Env, tag: String) -> Option<BytesN<32>> {
        env.executable_refs().get(&tag)
    }

    /// Points `tag` at new code, for every contract that runs from it.
    pub fn publish(env: Env, tag: String, wasm_hash: BytesN<32>) {
        admin(&env).require_auth();
        env.executable_refs().set(&tag, &wasm_hash);
    }

    /// Deploys a vault that runs from `tag`. `vault_admin` runs the vault but cannot change its code.
    pub fn deploy_vault(env: Env, tag: String, salt: BytesN<32>, vault_admin: Address, token: Address) -> Address {
        admin(&env).require_auth();
        let owner = env.current_contract_address();
        env.deployer()
            .with_current_contract(salt)
            .deploy_contract(ContractExecutable::ExternalRef(ContractExecutableRef { owner, tag }), (vault_admin, token))
    }
}

#[cfg(test)]
mod test;
