use super::*;
use soroban_sdk::testutils::Address as _;

fn setup(env: &Env) -> (Address, Address, VaultClient<'_>) {
    env.mock_all_auths();
    let admin = Address::generate(env);
    let issuer = Address::generate(env);
    let sac = env.register_stellar_asset_contract_v2(issuer);
    let id = env.register(Vault, (admin.clone(), sac.address()));
    (admin, sac.address(), VaultClient::new(env, &id))
}

#[test]
fn deposit_and_withdraw() {
    let env = Env::default();
    let (_admin, token, vault) = setup(&env);
    let user = Address::generate(&env);
    token::StellarAssetClient::new(&env, &token).mint(&user, &1_000);
    vault.deposit(&user, &400);
    assert_eq!(vault.balance(&user), 400);
    vault.withdraw(&user, &user, &150);
    assert_eq!(vault.balance(&user), 250);
    assert_eq!(token::Client::new(&env, &token).balance(&user), 750);
}

#[test]
fn admin_can_be_changed() {
    let env = Env::default();
    let (_admin, _token, vault) = setup(&env);
    let next = Address::generate(&env);
    vault.set_admin(&next);
    assert_eq!(vault.admin(), next);
}

#[test]
#[should_panic]
fn withdraw_more_than_balance_fails() {
    let env = Env::default();
    let (_admin, _token, vault) = setup(&env);
    let user = Address::generate(&env);
    vault.withdraw(&user, &user, &1);
}
