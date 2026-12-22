#![cfg(test)]
extern crate std;

use super::*;
use ed25519_dalek::{Signer, SigningKey};
use soroban_sdk::{
    testutils::{
        storage::{Instance as _, Persistent as _},
        Address as _, Ledger,
    },
    token::{StellarAssetClient, TokenClient},
    Address, Bytes, BytesN, Env, String, Vec,
};

const USDC: i128 = 10_000_000; // 1 USDC in stroops
const T0: u64 = 1_765_800_000;
const DAY: u64 = 24 * 60 * 60;

struct Setup {
    env: Env,
    contract: Address,
    client: RedEnvelopeClient<'static>,
    token: TokenClient<'static>,
    sender: Address,
}

fn setup() -> Setup {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(T0);

    let issuer = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(issuer);
    let token_addr = sac.address();
    let contract = env.register(RedEnvelope, (token_addr.clone(), 1u64));
    let client = RedEnvelopeClient::new(&env, &contract);
    let token = TokenClient::new(&env, &token_addr);

    let sender = Address::generate(&env);
    StellarAssetClient::new(&env, &token_addr).mint(&sender, &(1_000 * USDC));

    Setup {
        env,
        contract,
        client,
        token,
        sender,
    }
}

fn key(seed: u8) -> SigningKey {
    SigningKey::from_bytes(&[seed; 32])
}

fn pubkey(env: &Env, k: &SigningKey) -> BytesN<32> {
    BytesN::from_array(env, &k.verifying_key().to_bytes())
}

fn shares(env: &Env, v: &[i128]) -> Vec<i128> {
    let mut out = Vec::new(env);
    for s in v {
        out.push_back(*s);
    }
    out
}

fn sign(s: &Setup, k: &SigningKey, id: u64, recipient: &Address) -> BytesN<64> {
    let d = s.client.claim_digest(&id, recipient);
    BytesN::from_array(&s.env, &k.sign(&d.to_array()).to_bytes())
}

fn create(s: &Setup, k: &SigningKey, v: &[i128], random: bool) -> u64 {
    s.client.create(
        &s.sender,
        &shares(&s.env, v),
        &random,
        &pubkey(&s.env, k),
        &0,
        &(T0 + DAY),
        &Bytes::from_array(&s.env, &[7u8; 40]),
        &1,
    )
}

fn try_create_with(
    s: &Setup,
    v: &[i128],
    expires_at: u64,
    greeting_len: usize,
) -> Result<u64, Error> {
    let g = Bytes::from_slice(&s.env, &std::vec![0u8; greeting_len]);
    match s.client.try_create(
        &s.sender,
        &shares(&s.env, v),
        &false,
        &pubkey(&s.env, &key(1)),
        &0,
        &expires_at,
        &g,
        &0,
    ) {
        Ok(Ok(id)) => Ok(id),
        Err(Ok(e)) => Err(e),
        other => panic!("unexpected result: {other:?}"),
    }
}

fn try_claim(s: &Setup, id: u64, who: &Address, sig: &BytesN<64>) -> Result<i128, Error> {
    match s.client.try_claim(&id, who, sig) {
        Ok(Ok(a)) => Ok(a),
        Err(Ok(e)) => Err(e),
        other => panic!("unexpected result: {other:?}"),
    }
}

// ---------------------------------------------------------------- create

#[test]
fn create_single_ok() {
    let s = setup();
    let id = create(&s, &key(1), &[888 * USDC / 100], false);
    assert_eq!(id, 1);
    assert_eq!(s.token.balance(&s.contract), 888 * USDC / 100);
    assert_eq!(s.token.balance(&s.sender), 1_000 * USDC - 888 * USDC / 100);

    let e = s.client.get(&id);
    assert_eq!(e.sender, s.sender);
    assert_eq!(e.total, 888 * USDC / 100);
    assert_eq!(e.count, 1);
    assert_eq!(e.status, Status::Open);
    assert_eq!(e.expires_at, T0 + DAY);
    assert_eq!(e.created_at, T0);
    assert_eq!(e.design, 1);
    assert!(e.claims.is_empty());
    assert_eq!(s.client.next_id(), 2);
    assert_eq!(create(&s, &key(2), &[USDC], false), 2);
}

#[test]
fn create_requires_sender_auth() {
    let s = setup();
    s.env.set_auths(&[]);
    let res = s.client.try_create(
        &s.sender,
        &shares(&s.env, &[USDC]),
        &false,
        &pubkey(&s.env, &key(1)),
        &0,
        &(T0 + DAY),
        &Bytes::new(&s.env),
        &0,
    );
    assert!(res.is_err());
    assert_eq!(s.token.balance(&s.contract), 0);
}

#[test]
fn create_records_sender_auth() {
    let s = setup();
    create(&s, &key(1), &[USDC], false);
    let auths = s.env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, s.sender);
}

#[test]
fn create_rejects_bad_shares() {
    let s = setup();
    let exp = T0 + DAY;
    assert_eq!(try_create_with(&s, &[], exp, 0), Err(Error::InvalidShares));
    assert_eq!(
        try_create_with(&s, &[-USDC], exp, 0),
        Err(Error::ShareTooSmall)
    );
    assert_eq!(try_create_with(&s, &[0], exp, 0), Err(Error::ShareTooSmall));
    assert_eq!(
        try_create_with(&s, &[MIN_SHARE - 1], exp, 0),
        Err(Error::ShareTooSmall)
    );
    assert_eq!(
        try_create_with(&s, &[MIN_SHARE; 51], exp, 0),
        Err(Error::TooManyShares)
    );
    assert_eq!(
        try_create_with(&s, &[MAX_TOTAL / 2 + 1, MAX_TOTAL / 2], exp, 0),
        Err(Error::TotalTooLarge)
    );
    assert_eq!(
        try_create_with(&s, &[i128::MAX, i128::MAX], exp, 0),
        Err(Error::Overflow)
    );
    // Boundaries are accepted.
    assert!(try_create_with(&s, &[MIN_SHARE; 50], exp, 0).is_ok());
}

#[test]
fn create_rejects_bad_expiry() {
    let s = setup();
    assert_eq!(
        try_create_with(&s, &[USDC], T0, 0),
        Err(Error::InvalidExpiry)
    );
    assert_eq!(
        try_create_with(&s, &[USDC], T0 - 1, 0),
        Err(Error::InvalidExpiry)
    );
    assert_eq!(
        try_create_with(&s, &[USDC], T0 + MAX_LIFETIME + 1, 0),
        Err(Error::InvalidExpiry)
    );
    assert!(try_create_with(&s, &[USDC], T0 + MAX_LIFETIME, 0).is_ok());
}

#[test]
fn create_rejects_long_greeting() {
    let s = setup();
    assert_eq!(
        try_create_with(&s, &[USDC], T0 + DAY, 257),
        Err(Error::GreetingTooLong)
    );
    assert!(try_create_with(&s, &[USDC], T0 + DAY, 256).is_ok());
}

#[test]
fn create_without_funds_fails() {
    let s = setup();
    let poor = Address::generate(&s.env);
    let res = s.client.try_create(
        &poor,
        &shares(&s.env, &[USDC]),
        &false,
        &pubkey(&s.env, &key(1)),
        &0,
        &(T0 + DAY),
        &Bytes::new(&s.env),
        &0,
    );
    assert!(res.is_err());
    assert_eq!(s.client.next_id(), 1);
}

#[test]
fn get_unknown_is_not_found() {
    let s = setup();
    assert_eq!(s.client.try_get(&42), Err(Ok(Error::NotFound)));
}

// ---------------------------------------------------------------- claim

#[test]
fn claim_ok_signature() {
    let s = setup();
    let k = key(1);
    let id = create(&s, &k, &[5 * USDC], false);
    let bob = Address::generate(&s.env);
    let sig = sign(&s, &k, id, &bob);

    // Claim needs no authorization from anyone.
    s.env.set_auths(&[]);
    assert_eq!(s.client.claim(&id, &bob, &sig), 5 * USDC);
    assert!(s.env.auths().is_empty());

    assert_eq!(s.token.balance(&bob), 5 * USDC);
    assert_eq!(s.token.balance(&s.contract), 0);
    let e = s.client.get(&id);
    assert_eq!(e.status, Status::Done);
    assert_eq!(e.claims.len(), 1);
    assert_eq!(e.claims.get(0).unwrap().who, bob);
    assert_eq!(e.claims.get(0).unwrap().amount, 5 * USDC);
}

#[test]
fn claim_signature_bound_to_recipient() {
    let s = setup();
    let k = key(1);
    let id = create(&s, &k, &[USDC], false);
    let alice = Address::generate(&s.env);
    let mallory = Address::generate(&s.env);
    let sig_for_alice = sign(&s, &k, id, &alice);

    // A front-runner who copies Alice's signature cannot redirect the money.
    assert!(s.client.try_claim(&id, &mallory, &sig_for_alice).is_err());
    assert_eq!(s.token.balance(&mallory), 0);
    // Alice still gets it.
    assert_eq!(s.client.claim(&id, &alice, &sig_for_alice), USDC);
}

#[test]
fn claim_signature_bound_to_id() {
    let s = setup();
    let k = key(1);
    let id1 = create(&s, &k, &[USDC], false);
    let id2 = create(&s, &k, &[USDC], false);
    let bob = Address::generate(&s.env);
    let sig1 = sign(&s, &k, id1, &bob);
    assert!(s.client.try_claim(&id2, &bob, &sig1).is_err());
    assert_eq!(s.client.claim(&id1, &bob, &sig1), USDC);
}

#[test]
fn claim_wrong_key_rejected() {
    let s = setup();
    let id = create(&s, &key(1), &[USDC], false);
    let bob = Address::generate(&s.env);
    let forged = sign(&s, &key(9), id, &bob);
    assert!(s.client.try_claim(&id, &bob, &forged).is_err());
    assert_eq!(s.client.get(&id).status, Status::Open);
}

#[test]
fn claim_twice_same_wallet() {
    let s = setup();
    let k = key(1);
    let id = create(&s, &k, &[USDC, USDC], false);
    let bob = Address::generate(&s.env);
    let sig = sign(&s, &k, id, &bob);
    assert_eq!(try_claim(&s, id, &bob, &sig), Ok(USDC));
    assert_eq!(try_claim(&s, id, &bob, &sig), Err(Error::AlreadyClaimed));
}

#[test]
fn claim_after_expiry() {
    let s = setup();
    let k = key(1);
    let id = create(&s, &k, &[USDC], false);
    let bob = Address::generate(&s.env);
    let sig = sign(&s, &k, id, &bob);
    s.env.ledger().set_timestamp(T0 + DAY);
    assert_eq!(try_claim(&s, id, &bob, &sig), Err(Error::Expired));
}

fn create_timed(s: &Setup, k: &SigningKey, opens_at: u64) -> u64 {
    s.client.create(
        &s.sender,
        &shares(&s.env, &[USDC, 2 * USDC]),
        &false,
        &pubkey(&s.env, k),
        &opens_at,
        &(T0 + 2 * DAY),
        &Bytes::new(&s.env),
        &0,
    )
}

#[test]
fn timed_envelope_waits_for_its_time() {
    let s = setup();
    let k = key(1);
    let opens = T0 + DAY / 2;
    let id = create_timed(&s, &k, opens);
    assert_eq!(s.client.get(&id).opens_at, opens);
    let bob = Address::generate(&s.env);
    let sig = sign(&s, &k, id, &bob);

    assert_eq!(try_claim(&s, id, &bob, &sig), Err(Error::NotYetOpen));
    s.env.ledger().set_timestamp(opens - 1);
    assert_eq!(try_claim(&s, id, &bob, &sig), Err(Error::NotYetOpen));
    assert_eq!(s.token.balance(&bob), 0);

    s.env.ledger().set_timestamp(opens);
    assert_eq!(try_claim(&s, id, &bob, &sig), Ok(USDC));
}

#[test]
fn timed_envelope_can_be_reclaimed_before_it_opens() {
    let s = setup();
    let id = create_timed(&s, &key(1), T0 + DAY);
    assert_eq!(s.client.reclaim(&id), 3 * USDC);
    assert_eq!(s.token.balance(&s.contract), 0);
}

#[test]
fn past_open_time_means_open_now() {
    let s = setup();
    let id = create_timed(&s, &key(1), 0);
    assert_eq!(s.client.get(&id).opens_at, T0);
    let id = create_timed(&s, &key(2), T0 - 5);
    assert_eq!(s.client.get(&id).opens_at, T0);
}

#[test]
fn open_time_must_come_before_expiry() {
    let s = setup();
    let k = key(1);
    let try_open = |opens_at: u64| match s.client.try_create(
        &s.sender,
        &shares(&s.env, &[USDC]),
        &false,
        &pubkey(&s.env, &k),
        &opens_at,
        &(T0 + DAY),
        &Bytes::new(&s.env),
        &0,
    ) {
        Ok(Ok(id)) => Ok(id),
        Err(Ok(e)) => Err(e),
        other => panic!("unexpected result: {other:?}"),
    };
    assert_eq!(try_open(T0 + DAY), Err(Error::InvalidOpenTime));
    assert_eq!(try_open(T0 + 2 * DAY), Err(Error::InvalidOpenTime));
    assert!(try_open(T0 + DAY - 1).is_ok());
    assert_eq!(s.token.balance(&s.contract), USDC);
}

#[test]
fn numbering_can_continue_from_an_earlier_deployment() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(T0);
    let issuer = Address::generate(&env);
    let token = env.register_stellar_asset_contract_v2(issuer).address();
    let c = env.register(RedEnvelope, (token.clone(), 1000u64));
    let client = RedEnvelopeClient::new(&env, &c);
    assert_eq!(client.next_id(), 1000);
    let zero = env.register(RedEnvelope, (token, 0u64));
    assert_eq!(RedEnvelopeClient::new(&env, &zero).next_id(), 1);
}

#[test]
fn claim_after_done() {
    let s = setup();
    let k = key(1);
    let id = create(&s, &k, &[USDC], false);
    let a = Address::generate(&s.env);
    let b = Address::generate(&s.env);
    let sa = sign(&s, &k, id, &a);
    let sb = sign(&s, &k, id, &b);
    assert_eq!(try_claim(&s, id, &a, &sa), Ok(USDC));
    assert_eq!(try_claim(&s, id, &b, &sb), Err(Error::NotOpen));
}

#[test]
fn claim_unknown_envelope() {
    let s = setup();
    let bob = Address::generate(&s.env);
    let sig = BytesN::from_array(&s.env, &[0u8; 64]);
    assert_eq!(try_claim(&s, 7, &bob, &sig), Err(Error::NotFound));
}

#[test]
fn self_claim_allowed() {
    let s = setup();
    let k = key(1);
    let id = create(&s, &k, &[USDC], false);
    let sender = s.sender.clone();
    let sig = sign(&s, &k, id, &sender);
    assert_eq!(s.client.claim(&id, &sender, &sig), USDC);
    assert_eq!(s.token.balance(&sender), 1_000 * USDC);
}

#[test]
fn claim_to_contract_address() {
    // Passkey smart accounts have C... addresses.
    let s = setup();
    let k = key(1);
    let id = create(&s, &k, &[USDC], false);
    let wallet = Address::generate(&s.env); // generate() yields a contract address
    let sig = sign(&s, &k, id, &wallet);
    assert_eq!(s.client.claim(&id, &wallet, &sig), USDC);
}

// ---------------------------------------------------------------- groups

#[test]
fn group_equal_all_claimed() {
    let s = setup();
    let k = key(1);
    let id = create(&s, &k, &[2 * USDC; 5], false);
    let mut total = 0;
    for i in 0..5 {
        let who = Address::generate(&s.env);
        let sig = sign(&s, &k, id, &who);
        total += s.client.claim(&id, &who, &sig);
        let e = s.client.get(&id);
        assert_eq!(e.shares.len(), 4 - i);
        assert_eq!(e.claims.len(), i + 1);
    }
    assert_eq!(total, 10 * USDC);
    assert_eq!(s.token.balance(&s.contract), 0);
    assert_eq!(s.client.get(&id).status, Status::Done);
}

#[test]
fn group_random_sum_invariant() {
    let s = setup();
    let k = key(1);
    let parts = [
        MIN_SHARE,
        3 * USDC,
        7 * USDC / 10,
        USDC,
        2 * USDC,
        13 * USDC / 100,
    ];
    let total: i128 = parts.iter().sum();
    let id = create(&s, &k, &parts, true);
    let mut paid = 0;
    let mut seen = std::vec::Vec::new();
    for _ in 0..parts.len() {
        let who = Address::generate(&s.env);
        let sig = sign(&s, &k, id, &who);
        let amount = s.client.claim(&id, &who, &sig);
        seen.push(amount);
        paid += amount;
        let left: i128 = s.client.get(&id).shares.iter().sum();
        assert_eq!(paid + left, total);
        assert_eq!(s.token.balance(&s.contract), left);
    }
    // Every share was paid exactly once.
    let mut a = parts.to_vec();
    a.sort();
    seen.sort();
    assert_eq!(a, seen);
}

// ---------------------------------------------------------------- reclaim

#[test]
fn reclaim_partial() {
    let s = setup();
    let k = key(1);
    let id = create(&s, &k, &[USDC; 5], false);
    for _ in 0..2 {
        let who = Address::generate(&s.env);
        let sig = sign(&s, &k, id, &who);
        s.client.claim(&id, &who, &sig);
    }
    let before = s.token.balance(&s.sender);
    assert_eq!(s.client.reclaim(&id), 3 * USDC);
    assert_eq!(s.token.balance(&s.sender), before + 3 * USDC);
    assert_eq!(s.token.balance(&s.contract), 0);
    let e = s.client.get(&id);
    assert_eq!(e.status, Status::Reclaimed);
    assert!(e.shares.is_empty());
    assert_eq!(s.client.try_reclaim(&id), Err(Ok(Error::NotOpen)));
}

#[test]
fn reclaim_after_expiry() {
    let s = setup();
    let id = create(&s, &key(1), &[USDC], false);
    s.env.ledger().set_timestamp(T0 + 10 * DAY);
    assert_eq!(s.client.reclaim(&id), USDC);
}

#[test]
fn reclaim_only_sender() {
    let s = setup();
    let id = create(&s, &key(1), &[USDC], false);
    s.env.set_auths(&[]);
    assert!(s.client.try_reclaim(&id).is_err());
    assert_eq!(s.token.balance(&s.contract), USDC);

    s.env.mock_all_auths();
    s.client.reclaim(&id);
    let auths = s.env.auths();
    assert_eq!(auths[0].0, s.sender);
}

#[test]
fn claim_after_reclaim() {
    let s = setup();
    let k = key(1);
    let id = create(&s, &k, &[USDC], false);
    s.client.reclaim(&id);
    let bob = Address::generate(&s.env);
    let sig = sign(&s, &k, id, &bob);
    assert_eq!(try_claim(&s, id, &bob, &sig), Err(Error::NotOpen));
}

// ---------------------------------------------------------------- multi-envelope isolation

#[test]
fn envelopes_are_isolated() {
    let s = setup();
    let (k1, k2) = (key(1), key(2));
    let id1 = create(&s, &k1, &[USDC; 3], false);
    let id2 = create(&s, &k2, &[2 * USDC], false);
    s.client.reclaim(&id1);
    let bob = Address::generate(&s.env);
    let sig = sign(&s, &k2, id2, &bob);
    assert_eq!(s.client.claim(&id2, &bob, &sig), 2 * USDC);
    assert_eq!(s.token.balance(&s.contract), 0);
}

// ---------------------------------------------------------------- cross-language digest vector

/// Fixes network id, contract address, id and recipients, then checks the digest
/// against `test-vectors/claim_digest.json`, which the TypeScript side also checks.
/// Run with `UPDATE_VECTORS=1` to regenerate the file.
#[test]
fn claim_digest_vector() {
    const PASSPHRASE: &str = "Test SDF Network ; September 2015";
    const CONTRACT: &str = "CAIRCEIRCEIRCEIRCEIRCEIRCEIRCEIRCEIRCEIRCEIRCEIRCEIRDB3V";
    let recipients = [
        "CARCEIRCEIRCEIRCEIRCEIRCEIRCEIRCEIRCEIRCEIRCEIRCEIRCEVQO",
        "GAL4W6P3FNASB4VR5RS6IGMNNYELFDUBH7VQDZFEACBZXBPBQCAM5QIF",
    ];
    let ids: [u64; 2] = [1, 4_294_967_297];
    let seed = [0x42u8; 32];

    let env = Env::default();
    let nid = env
        .crypto()
        .sha256(&Bytes::from_slice(&env, PASSPHRASE.as_bytes()))
        .to_array();
    env.ledger().set_network_id(nid);
    let token = Address::generate(&env);
    let contract = Address::from_string(&String::from_str(&env, CONTRACT));
    env.register_at(&contract, RedEnvelope, (token, 1u64));
    let client = RedEnvelopeClient::new(&env, &contract);
    let sk = SigningKey::from_bytes(&seed);

    let mut cases = std::vec::Vec::new();
    for r in recipients {
        for id in ids {
            let who = Address::from_string(&String::from_str(&env, r));
            let d = client.claim_digest(&id, &who).to_array();
            let sig = sk.sign(&d).to_bytes();
            cases.push(std::format!(
                "    {{ \"id\": \"{id}\", \"recipient\": \"{r}\", \"digest\": \"{}\", \"signature\": \"{}\" }}",
                hex(&d),
                hex(&sig)
            ));
        }
    }
    let json = std::format!(
        "{{\n  \"network_passphrase\": \"{PASSPHRASE}\",\n  \"contract\": \"{CONTRACT}\",\n  \"seed\": \"{}\",\n  \"public_key\": \"{}\",\n  \"cases\": [\n{}\n  ]\n}}\n",
        hex(&seed),
        hex(&sk.verifying_key().to_bytes()),
        cases.join(",\n")
    );

    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../test-vectors/claim_digest.json");
    if std::env::var("UPDATE_VECTORS").is_ok() {
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(&path, &json).unwrap();
    }
    let committed = std::fs::read_to_string(&path)
        .expect("test-vectors/claim_digest.json missing; run with UPDATE_VECTORS=1");
    assert_eq!(
        committed, json,
        "claim digest changed; the web app would break"
    );
}

fn hex(b: &[u8]) -> std::string::String {
    b.iter().map(|x| std::format!("{x:02x}")).collect()
}

// ---------------------------------------------------------------- property test

mod props {
    use super::*;
    use proptest::prelude::*;

    #[derive(Debug, Clone)]
    enum Op {
        Create {
            parts: std::vec::Vec<i128>,
            random: bool,
        },
        Claim {
            env_idx: usize,
        },
        Reclaim {
            env_idx: usize,
        },
    }

    fn op() -> impl Strategy<Value = Op> {
        prop_oneof![
            (
                prop::collection::vec(MIN_SHARE..(20 * USDC), 1..8),
                any::<bool>()
            )
                .prop_map(|(parts, random)| Op::Create { parts, random }),
            (0usize..8).prop_map(|env_idx| Op::Claim { env_idx }),
            (0usize..8).prop_map(|env_idx| Op::Reclaim { env_idx }),
        ]
    }

    proptest! {
        #![proptest_config(ProptestConfig { cases: 48, .. ProptestConfig::default() })]

        /// Contract balance always equals the sum of unclaimed shares of open envelopes,
        /// and money is neither created nor lost.
        #[test]
        fn balance_matches_open_shares(ops in prop::collection::vec(op(), 1..25)) {
            let s = setup();
            let k = key(1);
            let start = s.token.balance(&s.sender);
            let mut ids: std::vec::Vec<u64> = std::vec::Vec::new();
            let mut paid_out: i128 = 0;

            for o in ops {
                match o {
                    Op::Create { parts, random } => {
                        ids.push(create(&s, &k, &parts, random));
                    }
                    Op::Claim { env_idx } if !ids.is_empty() => {
                        let id = ids[env_idx % ids.len()];
                        let who = Address::generate(&s.env);
                        let sig = sign(&s, &k, id, &who);
                        if let Ok(Ok(a)) = s.client.try_claim(&id, &who, &sig) {
                            paid_out += a;
                        }
                    }
                    Op::Reclaim { env_idx } if !ids.is_empty() => {
                        let id = ids[env_idx % ids.len()];
                        let _ = s.client.try_reclaim(&id);
                    }
                    _ => {}
                }

                let mut open: i128 = 0;
                for id in &ids {
                    let e = s.client.get(id);
                    let left: i128 = e.shares.iter().sum();
                    if e.status == Status::Open {
                        open += left;
                    } else {
                        prop_assert_eq!(left, 0);
                    }
                }
                prop_assert_eq!(s.token.balance(&s.contract), open);
                prop_assert_eq!(s.token.balance(&s.sender) + open + paid_out, start);
            }
        }
    }
}

#[test]
fn state_is_kept_for_sixty_days_not_the_network_maximum() {
    let s = setup();
    let k = key(41);
    let id = create(&s, &k, &[USDC], false);
    let (envelope_ttl, instance_ttl) = s.env.as_contract(&s.contract, || {
        (
            s.env.storage().persistent().get_ttl(&DataKey::Envelope(id)),
            s.env.storage().instance().get_ttl(),
        )
    });
    assert_eq!(envelope_ttl, KEEP_LEDGERS);
    assert_eq!(instance_ttl, KEEP_LEDGERS);
    assert!(KEEP_LEDGERS < s.env.storage().max_ttl());
}
