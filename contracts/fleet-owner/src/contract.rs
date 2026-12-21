use common::{admin, ttl};
use soroban_sdk::{
    contract, contractimpl, contractmeta, panic_with_error, Address, BytesN, ContractExecutable,
    ContractExecutableRef, Env, String,
};

use crate::{FleetError, Published, VaultDeployed};

contractmeta!(key = "binver", val = "1.0.0");
contractmeta!(
    key = "Description",
    val = "Keyholder demo: owns the executable reference that a fleet of vaults runs from"
);

/// The fleet owner contract.
#[contract]
pub struct FleetOwner;

#[contractimpl]
impl FleetOwner {
    /// Sets the admin.
    pub fn __constructor(env: Env, admin: Address) {
        admin::init(&env, &admin);
    }

    /// The address that may publish code and deploy vaults.
    pub fn admin(env: Env) -> Address {
        admin::get(&env)
    }

    /// The address that was named as the next admin and has not accepted yet.
    pub fn pending_admin(env: Env) -> Option<Address> {
        admin::pending(&env)
    }

    /// Hash of the code that contracts on `tag` run now.
    pub fn current(env: Env, tag: String) -> Option<BytesN<32>> {
        env.executable_refs().get(&tag)
    }

    /// Points `tag` at new code, for every contract that runs from it. Only the admin. The network
    /// refuses a hash whose Wasm was not uploaded before.
    pub fn publish(env: Env, tag: String, wasm_hash: BytesN<32>) {
        admin::require(&env);
        env.executable_refs().set(&tag, &wasm_hash);
        // The whole fleet stops when this entry is archived, so it gets the longest lifetime.
        let (threshold, lifetime) = ttl::long(&env);
        env.executable_refs().extend_ttl(&tag, threshold, lifetime);
        ttl::extend_instance(&env);
        Published { tag, wasm_hash }.publish(&env);
    }

    /// Creates a vault that runs from `tag`, and returns its address. Only the admin.
    /// `vault_admin` runs the vault but cannot change its code.
    pub fn deploy_vault(
        env: Env,
        tag: String,
        salt: BytesN<32>,
        vault_admin: Address,
        token: Address,
    ) -> Address {
        admin::require(&env);
        if !env.executable_refs().has(&tag) {
            panic_with_error!(&env, FleetError::UnknownTag);
        }
        let executable = ContractExecutable::ExternalRef(ContractExecutableRef {
            owner: env.current_contract_address(),
            tag: tag.clone(),
        });
        let vault = env
            .deployer()
            .with_current_contract(salt)
            .deploy_contract(executable, (vault_admin, token));
        ttl::extend_instance(&env);
        VaultDeployed {
            tag,
            vault: vault.clone(),
        }
        .publish(&env);
        vault
    }

    /// Names the next admin. Only the admin. The role moves when that address calls `accept_admin`.
    pub fn transfer_admin(env: Env, new_admin: Address) {
        admin::start_transfer(&env, new_admin);
        ttl::extend_instance(&env);
    }

    /// Takes the admin role. Only the address named in `transfer_admin`.
    pub fn accept_admin(env: Env) {
        admin::accept_transfer(&env);
        ttl::extend_instance(&env);
    }
}
