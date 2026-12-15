#![no_std]
//! Testnet-only faucet for the demo dollar ("tUSDC").
//!
//! The faucet contract is the *admin* of a Stellar Asset Contract. Anyone can call
//! `drip(to)` and receive a fixed amount, at most once per `cooldown` seconds per
//! address. Because minting happens on chain, the web app needs no faucet secret:
//! judges can clone the repo and get test money with zero configuration.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token::StellarAssetClient,
    Address, Env,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    TooSoon = 1,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Token,
    Amount,
    Cooldown,
    Last(Address),
}

#[contractevent(topics = ["drip"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Drip {
    #[topic]
    pub to: Address,
    pub amount: i128,
}

#[contract]
pub struct TestUsdFaucet;

#[contractimpl]
impl TestUsdFaucet {
    pub fn __constructor(env: Env, token: Address, amount: i128, cooldown: u64) {
        let s = env.storage().instance();
        s.set(&DataKey::Token, &token);
        s.set(&DataKey::Amount, &amount);
        s.set(&DataKey::Cooldown, &cooldown);
        let max = env.storage().max_ttl();
        s.extend_ttl(max - 1, max);
    }

    /// Mint `amount` test dollars to `to`. Fails with `TooSoon` inside the cooldown.
    pub fn drip(env: Env, to: Address) -> Result<i128, Error> {
        let s = env.storage().instance();
        let token: Address = s.get(&DataKey::Token).unwrap();
        let amount: i128 = s.get(&DataKey::Amount).unwrap();
        let cooldown: u64 = s.get(&DataKey::Cooldown).unwrap();
        let max = env.storage().max_ttl();
        s.extend_ttl(max - 1, max);

        let now = env.ledger().timestamp();
        let key = DataKey::Last(to.clone());
        let t = env.storage().temporary();
        if let Some(last) = t.get::<_, u64>(&key) {
            if now < last.saturating_add(cooldown) {
                return Err(Error::TooSoon);
            }
        }
        t.set(&key, &now);
        // ~2 days of ledgers at 5s; enough to cover a 24h cooldown.
        t.extend_ttl(&key, 34_560, 34_560);

        StellarAssetClient::new(&env, &token).mint(&to, &amount);
        Drip { to, amount }.publish(&env);
        Ok(amount)
    }

    /// Seconds until `to` may call `drip` again (0 = now).
    pub fn wait(env: Env, to: Address) -> u64 {
        let cooldown: u64 = env.storage().instance().get(&DataKey::Cooldown).unwrap();
        let now = env.ledger().timestamp();
        match env.storage().temporary().get::<_, u64>(&DataKey::Last(to)) {
            Some(last) if now < last.saturating_add(cooldown) => last + cooldown - now,
            _ => 0,
        }
    }

    pub fn token(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Token).unwrap()
    }

    pub fn amount(env: Env) -> i128 {
        env.storage().instance().get(&DataKey::Amount).unwrap()
    }
}

#[cfg(test)]
mod test {
    extern crate std;
    use super::*;
    use soroban_sdk::{
        testutils::{Address as _, Ledger},
        token::TokenClient,
    };

    fn setup() -> (Env, TestUsdFaucetClient<'static>, TokenClient<'static>) {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().set_timestamp(1_000_000);
        let issuer = Address::generate(&env);
        let sac = env.register_stellar_asset_contract_v2(issuer);
        let faucet = env.register(TestUsdFaucet, (sac.address(), 200_000_000i128, 86_400u64));
        StellarAssetClient::new(&env, &sac.address()).set_admin(&faucet);
        let client = TestUsdFaucetClient::new(&env, &faucet);
        let token = TokenClient::new(&env, &sac.address());
        (env, client, token)
    }

    #[test]
    fn drip_mints_once_per_cooldown() {
        let (env, f, token) = setup();
        let alice = Address::generate(&env);
        // Minting must work without anyone's signature: the faucet is the admin.
        env.set_auths(&[]);
        assert_eq!(f.drip(&alice), 200_000_000);
        assert_eq!(token.balance(&alice), 200_000_000);
        assert_eq!(f.try_drip(&alice), Err(Ok(Error::TooSoon)));
        assert_eq!(f.wait(&alice), 86_400);

        env.ledger().set_timestamp(1_000_000 + 86_400);
        assert_eq!(f.wait(&alice), 0);
        f.drip(&alice);
        assert_eq!(token.balance(&alice), 400_000_000);
    }

    #[test]
    fn addresses_are_independent() {
        let (env, f, token) = setup();
        let a = Address::generate(&env);
        let b = Address::generate(&env);
        f.drip(&a);
        f.drip(&b);
        assert_eq!(token.balance(&b), 200_000_000);
        assert_eq!(f.amount(), 200_000_000);
        assert_eq!(f.token(), token.address);
    }
}
