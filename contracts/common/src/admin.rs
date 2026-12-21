//! One admin address, handed over in two steps: the admin names a successor, and the successor
//! accepts. A mistyped address therefore cannot take the role, because it can never accept.

use soroban_sdk::{contracterror, contractevent, contracttype, panic_with_error, Address, Env};

/// Instance storage keys of this module.
#[contracttype]
#[derive(Clone)]
enum AdminKey {
    /// The address that holds the role.
    Admin,
    /// The address that may accept it.
    PendingAdmin,
}

/// Codes start at 100, so they never meet the codes of the contract that uses this module.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum AdminError {
    /// The contract has no admin. A contract that calls [`init`] in its constructor never returns this.
    AdminNotSet = 100,
    /// Nobody was named as the next admin.
    NoPendingAdmin = 101,
}

/// The admin named a successor, who has not accepted yet.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AdminTransferStarted {
    /// The current admin.
    #[topic]
    pub admin: Address,
    /// The address that may accept the role.
    #[topic]
    pub new_admin: Address,
}

/// The successor accepted. From here on only `new_admin` holds the role.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AdminTransferred {
    /// The admin until now.
    #[topic]
    pub previous_admin: Address,
    /// The admin from now on.
    #[topic]
    pub new_admin: Address,
}

/// Stores the first admin. Call it in the constructor only: it checks no authorization.
pub fn init(env: &Env, admin: &Address) {
    env.storage().instance().set(&AdminKey::Admin, admin);
}

/// The address that holds the role.
pub fn get(env: &Env) -> Address {
    env.storage()
        .instance()
        .get(&AdminKey::Admin)
        .unwrap_or_else(|| panic_with_error!(env, AdminError::AdminNotSet))
}

/// The address that may accept the role, if the admin named one.
pub fn pending(env: &Env) -> Option<Address> {
    env.storage().instance().get(&AdminKey::PendingAdmin)
}

/// Fails unless the admin authorized this call. Returns the admin.
pub fn require(env: &Env) -> Address {
    let admin = get(env);
    admin.require_auth();
    admin
}

/// Step one, by the admin: names the successor. Naming another one replaces the first.
pub fn start_transfer(env: &Env, new_admin: Address) {
    let admin = require(env);
    env.storage()
        .instance()
        .set(&AdminKey::PendingAdmin, &new_admin);
    AdminTransferStarted { admin, new_admin }.publish(env);
}

/// Step two, by the successor: takes the role.
pub fn accept_transfer(env: &Env) {
    let new_admin =
        pending(env).unwrap_or_else(|| panic_with_error!(env, AdminError::NoPendingAdmin));
    new_admin.require_auth();
    let previous_admin = get(env);
    env.storage().instance().set(&AdminKey::Admin, &new_admin);
    env.storage().instance().remove(&AdminKey::PendingAdmin);
    AdminTransferred {
        previous_admin,
        new_admin,
    }
    .publish(env);
}
