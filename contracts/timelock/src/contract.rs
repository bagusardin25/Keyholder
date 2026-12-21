use common::{admin, ttl};
use soroban_sdk::{
    contract, contractclient, contractimpl, contractmeta, panic_with_error, Address, BytesN, Env,
};

use crate::{storage, Cancelled, Executed, Proposal, Proposed, TimelockError};

contractmeta!(key = "binver", val = "1.0.0");
contractmeta!(
    key = "Description",
    val = "Keyholder demo: an upgrade timelock that holds the admin role of other contracts"
);

const DAY: u64 = 24 * 60 * 60;

/// The longest delay a timelock can be created with, in seconds.
pub const MAX_DELAY: u64 = 30 * DAY;

/// How long after its time a proposal can still be executed, in seconds. Without an end, an old and
/// forgotten proposal could be executed by anyone, years later.
pub const GRACE_PERIOD: u64 = 14 * DAY;

/// What this timelock calls on its targets.
#[allow(dead_code)] // only the generated client is used
#[contractclient(name = "TargetClient")]
trait Target {
    fn upgrade(env: Env, new_wasm_hash: BytesN<32>);
    fn accept_admin(env: Env);
}

/// The timelock contract.
#[contract]
pub struct Timelock;

#[contractimpl]
impl Timelock {
    /// Sets the admin, and the delay in seconds. The delay cannot be changed later.
    pub fn __constructor(env: Env, admin: Address, delay: u64) {
        if delay == 0 || delay > MAX_DELAY {
            panic_with_error!(&env, TimelockError::InvalidDelay);
        }
        admin::init(&env, &admin);
        storage::set_delay(&env, delay);
    }

    /// The address that may propose and cancel.
    pub fn admin(env: Env) -> Address {
        admin::get(&env)
    }

    /// The address that was named as the next admin and has not accepted yet.
    pub fn pending_admin(env: Env) -> Option<Address> {
        admin::pending(&env)
    }

    /// Seconds between a proposal and its earliest execution.
    pub fn delay(env: Env) -> u64 {
        storage::delay(&env)
    }

    /// The proposal that waits for `target`, if there is one.
    pub fn pending(env: Env, target: Address) -> Option<Proposal> {
        storage::proposal(&env, &target)
    }

    /// Starts the clock for new code on `target` and returns the time it can be executed. Only the
    /// admin. A new proposal replaces the old one and starts over.
    pub fn propose(env: Env, target: Address, wasm_hash: BytesN<32>) -> u64 {
        admin::require(&env);
        let eta = env.ledger().timestamp() + storage::delay(&env);
        let proposal = Proposal { wasm_hash, eta };
        storage::set_proposal(&env, &target, &proposal);
        ttl::extend_instance(&env);
        Proposed {
            target,
            wasm_hash: proposal.wasm_hash,
            eta,
        }
        .publish(&env);
        eta
    }

    /// Withdraws the proposal for `target`. Only the admin.
    pub fn cancel(env: Env, target: Address) {
        admin::require(&env);
        let Proposal { wasm_hash, .. } = proposal(&env, &target);
        storage::remove_proposal(&env, &target);
        ttl::extend_instance(&env);
        Cancelled { target, wasm_hash }.publish(&env);
    }

    /// Carries out the proposal for `target` once its delay has passed. Open to anyone: the hash
    /// was fixed when it was proposed.
    pub fn execute(env: Env, target: Address) {
        let Proposal { wasm_hash, eta } = proposal(&env, &target);
        let now = env.ledger().timestamp();
        if now < eta {
            panic_with_error!(&env, TimelockError::TooEarly);
        }
        if now > eta + GRACE_PERIOD {
            panic_with_error!(&env, TimelockError::Expired);
        }
        storage::remove_proposal(&env, &target);
        ttl::extend_instance(&env);
        TargetClient::new(&env, &target).upgrade(&wasm_hash);
        Executed { target, wasm_hash }.publish(&env);
    }

    /// Takes the admin role of `target`, after its admin named this timelock as the next one. Only
    /// the admin. This is how a contract that is already live moves behind the timelock.
    pub fn accept_target(env: Env, target: Address) {
        admin::require(&env);
        ttl::extend_instance(&env);
        TargetClient::new(&env, &target).accept_admin();
    }

    /// Names the next admin of this timelock. Only the admin.
    pub fn transfer_admin(env: Env, new_admin: Address) {
        admin::start_transfer(&env, new_admin);
        ttl::extend_instance(&env);
    }

    /// Takes the admin role of this timelock. Only the address named in `transfer_admin`.
    pub fn accept_admin(env: Env) {
        admin::accept_transfer(&env);
        ttl::extend_instance(&env);
    }
}

fn proposal(env: &Env, target: &Address) -> Proposal {
    storage::proposal(env, target)
        .unwrap_or_else(|| panic_with_error!(env, TimelockError::NothingProposed))
}
