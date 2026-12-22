#![no_std]
//! # Li Xi So: red envelopes on Stellar
//!
//! A sender locks USDC in an *envelope* made of one or more *shares*. The envelope
//! is opened with a link that carries a random 32-byte seed. The seed derives an
//! ed25519 key whose public half (`claim_key`) is stored on chain.
//!
//! To claim, the holder of the link signs a digest that commits to the network,
//! this contract, the envelope id **and the recipient address**. Anyone may submit
//! that signature (a fee-sponsoring relayer does), but the money can only go to
//! the recipient that was signed for. Front-running a claim transaction therefore
//! cannot redirect the funds.
//!
//! There is no admin and no upgrade path. The token is fixed at construction.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, xdr::ToXdr, Address,
    Bytes, BytesN, Env, Vec,
};

/// At most this many shares (recipients) per envelope.
pub const MAX_SHARES: u32 = 50;
/// Smallest share: 0.01 USDC (USDC on Stellar has 7 decimals).
pub const MIN_SHARE: i128 = 100_000;
/// Largest envelope: 1,000 USDC. This is an unaudited testnet demo.
pub const MAX_TOTAL: i128 = 10_000_000_000;
/// Encrypted greeting limit, in bytes.
pub const MAX_GREETING: u32 = 256;
/// Longest time an envelope can stay open: 30 days.
pub const MAX_LIFETIME: u64 = 30 * 24 * 60 * 60;
/// Domain separator for claim signatures.
pub const CLAIM_DOMAIN: &[u8] = b"LIXI-CLAIM-v1";

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotFound = 1,
    NotOpen = 2,
    Expired = 3,
    AlreadyClaimed = 4,
    InvalidShares = 5,
    ShareTooSmall = 6,
    TooManyShares = 7,
    TotalTooLarge = 8,
    InvalidExpiry = 9,
    GreetingTooLong = 10,
    Overflow = 11,
    /// The envelope is timed and its opening time has not come yet.
    NotYetOpen = 12,
    /// `opens_at` must come before `expires_at`, and within the maximum lifetime.
    InvalidOpenTime = 13,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Status {
    Open,
    Done,
    Reclaimed,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ClaimRecord {
    pub who: Address,
    pub amount: i128,
    pub at: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Envelope {
    pub sender: Address,
    /// Total locked at creation.
    pub total: i128,
    /// Number of shares at creation.
    pub count: u32,
    /// Shares not yet handed out.
    pub shares: Vec<i128>,
    /// `true`: each claim draws a random remaining share ("lucky" mode).
    pub random: bool,
    /// ed25519 public key derived from the link seed.
    pub claim_key: BytesN<32>,
    pub created_at: u64,
    /// Claims are refused before this time ("timed" envelopes, e.g. for New Year's Eve).
    /// Equal to `created_at` for an envelope that opens at once.
    pub opens_at: u64,
    pub expires_at: u64,
    /// AES-GCM encrypted greeting (nonce || ciphertext || tag). Opaque to the contract.
    pub greeting: Bytes,
    /// Envelope artwork id, for the UI only.
    pub design: u32,
    pub claims: Vec<ClaimRecord>,
    pub status: Status,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Token,
    NextId,
    Envelope(u64),
}

#[contractevent(topics = ["created"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Created {
    #[topic]
    pub id: u64,
    pub sender: Address,
    pub total: i128,
    pub count: u32,
    pub opens_at: u64,
    pub expires_at: u64,
}

#[contractevent(topics = ["claimed"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Claimed {
    #[topic]
    pub id: u64,
    pub recipient: Address,
    pub amount: i128,
    pub shares_left: u32,
}

#[contractevent(topics = ["reclaimed"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Reclaimed {
    #[topic]
    pub id: u64,
    pub sender: Address,
    pub amount: i128,
}

#[contract]
pub struct RedEnvelope;

/// About one day of ledgers at ~5 s each.
const DAY_LEDGERS: u32 = 17_280;
/// How long state is kept alive: an envelope lives at most 30 days, and its sender may take
/// back the rest after it expires, so 60 days covers both. Rent is paid for this window only,
/// not for the network's maximum, which can cost more than a transaction may pay.
const KEEP_LEDGERS: u32 = 60 * DAY_LEDGERS;
/// Extend only once less than this is left, so most calls pay no rent at all.
const RENEW_BELOW: u32 = 30 * DAY_LEDGERS;

fn keep(env: &Env) -> (u32, u32) {
    let max = env.storage().max_ttl();
    (RENEW_BELOW.min(max - 1), KEEP_LEDGERS.min(max))
}

fn bump_instance(env: &Env) {
    let (below, to) = keep(env);
    env.storage().instance().extend_ttl(below, to);
}

fn bump_envelope(env: &Env, id: u64) {
    let (below, to) = keep(env);
    env.storage()
        .persistent()
        .extend_ttl(&DataKey::Envelope(id), below, to);
}

fn load(env: &Env, id: u64) -> Result<Envelope, Error> {
    env.storage()
        .persistent()
        .get(&DataKey::Envelope(id))
        .ok_or(Error::NotFound)
}

fn save(env: &Env, id: u64, e: &Envelope) {
    env.storage().persistent().set(&DataKey::Envelope(id), e);
    bump_envelope(env, id);
}

fn token_client(env: &Env) -> token::Client<'_> {
    let addr: Address = env.storage().instance().get(&DataKey::Token).unwrap();
    token::Client::new(env, &addr)
}

fn sum(shares: &Vec<i128>) -> Result<i128, Error> {
    let mut total: i128 = 0;
    for s in shares.iter() {
        total = total.checked_add(s).ok_or(Error::Overflow)?;
    }
    Ok(total)
}

/// The digest a claim signature must cover. Public so off-chain code can be checked
/// against it (see `test-vectors/claim_digest.json`).
pub fn digest(env: &Env, contract: &Address, id: u64, recipient: &Address) -> BytesN<32> {
    let mut b = Bytes::from_slice(env, CLAIM_DOMAIN);
    b.append(&Bytes::from_array(
        env,
        &env.ledger().network_id().to_array(),
    ));
    b.append(&contract.clone().to_xdr(env));
    b.append(&id.to_xdr(env));
    b.append(&recipient.clone().to_xdr(env));
    env.crypto().sha256(&b).into()
}

#[contractimpl]
impl RedEnvelope {
    /// `first_id` lets a new deployment continue the numbering of an earlier one, so that
    /// an envelope id names one envelope across both.
    pub fn __constructor(env: Env, token: Address, first_id: u64) {
        env.storage().instance().set(&DataKey::Token, &token);
        env.storage()
            .instance()
            .set(&DataKey::NextId, &first_id.max(1));
        bump_instance(&env);
    }

    /// Lock `sum(shares)` of the token from `sender` into a new envelope.
    /// `opens_at` is the earliest time a claim is accepted; a time at or before now opens
    /// it at once. Returns the envelope id.
    #[allow(clippy::too_many_arguments)]
    pub fn create(
        env: Env,
        sender: Address,
        shares: Vec<i128>,
        random: bool,
        claim_key: BytesN<32>,
        opens_at: u64,
        expires_at: u64,
        greeting: Bytes,
        design: u32,
    ) -> Result<u64, Error> {
        sender.require_auth();

        let count = shares.len();
        if count == 0 {
            return Err(Error::InvalidShares);
        }
        if count > MAX_SHARES {
            return Err(Error::TooManyShares);
        }
        for s in shares.iter() {
            if s < MIN_SHARE {
                return Err(Error::ShareTooSmall);
            }
        }
        let total = sum(&shares)?;
        if total > MAX_TOTAL {
            return Err(Error::TotalTooLarge);
        }

        let now = env.ledger().timestamp();
        if expires_at <= now || expires_at > now.saturating_add(MAX_LIFETIME) {
            return Err(Error::InvalidExpiry);
        }
        let opens_at = opens_at.max(now);
        if opens_at >= expires_at {
            return Err(Error::InvalidOpenTime);
        }
        if greeting.len() > MAX_GREETING {
            return Err(Error::GreetingTooLong);
        }

        let id: u64 = env.storage().instance().get(&DataKey::NextId).unwrap_or(1);
        env.storage()
            .instance()
            .set(&DataKey::NextId, &id.checked_add(1).ok_or(Error::Overflow)?);
        bump_instance(&env);

        let envelope = Envelope {
            sender: sender.clone(),
            total,
            count,
            shares,
            random,
            claim_key,
            created_at: now,
            opens_at,
            expires_at,
            greeting,
            design,
            claims: Vec::new(&env),
            status: Status::Open,
        };
        save(&env, id, &envelope);

        token_client(&env).transfer(&sender, env.current_contract_address(), &total);

        Created {
            id,
            sender,
            total,
            count,
            opens_at,
            expires_at,
        }
        .publish(&env);
        Ok(id)
    }

    /// Pay one share of envelope `id` to `recipient`.
    ///
    /// Needs no authorization from anyone: `signature` must be an ed25519 signature
    /// by the envelope's `claim_key` over `claim_digest(id, recipient)`. An invalid
    /// signature aborts the transaction.
    pub fn claim(
        env: Env,
        id: u64,
        recipient: Address,
        signature: BytesN<64>,
    ) -> Result<i128, Error> {
        let mut e = load(&env, id)?;
        if e.status != Status::Open {
            return Err(Error::NotOpen);
        }
        let now = env.ledger().timestamp();
        if now >= e.expires_at {
            return Err(Error::Expired);
        }
        if now < e.opens_at {
            return Err(Error::NotYetOpen);
        }
        if e.claims.iter().any(|c| c.who == recipient) {
            return Err(Error::AlreadyClaimed);
        }

        let d = digest(&env, &env.current_contract_address(), id, &recipient);
        env.crypto()
            .ed25519_verify(&e.claim_key, &Bytes::from(d), &signature);

        let len = e.shares.len();
        if len == 0 {
            // Unreachable while Open, kept as a guard.
            return Err(Error::NotOpen);
        }
        let idx: u32 = if e.random && len > 1 {
            env.prng().gen_range::<u64>(0..=u64::from(len - 1)) as u32
        } else {
            0
        };
        let amount = e.shares.get(idx).unwrap();
        e.shares.remove(idx);
        e.claims.push_back(ClaimRecord {
            who: recipient.clone(),
            amount,
            at: now,
        });
        if e.shares.is_empty() {
            e.status = Status::Done;
        }
        let shares_left = e.shares.len();
        save(&env, id, &e);
        bump_instance(&env);

        token_client(&env).transfer(&env.current_contract_address(), &recipient, &amount);

        Claimed {
            id,
            recipient,
            amount,
            shares_left,
        }
        .publish(&env);
        Ok(amount)
    }

    /// Return everything not yet claimed to the sender and close the envelope.
    /// Allowed at any time while the envelope is open, before or after expiry.
    pub fn reclaim(env: Env, id: u64) -> Result<i128, Error> {
        let mut e = load(&env, id)?;
        e.sender.require_auth();
        if e.status != Status::Open {
            return Err(Error::NotOpen);
        }
        let amount = sum(&e.shares)?;
        e.shares = Vec::new(&env);
        e.status = Status::Reclaimed;
        save(&env, id, &e);

        if amount > 0 {
            token_client(&env).transfer(&env.current_contract_address(), &e.sender, &amount);
        }
        Reclaimed {
            id,
            sender: e.sender,
            amount,
        }
        .publish(&env);
        Ok(amount)
    }

    pub fn get(env: Env, id: u64) -> Result<Envelope, Error> {
        load(&env, id)
    }

    /// The message a claim signature must cover.
    pub fn claim_digest(env: Env, id: u64, recipient: Address) -> BytesN<32> {
        digest(&env, &env.current_contract_address(), id, &recipient)
    }

    pub fn token(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Token).unwrap()
    }

    /// Id that the next envelope will get.
    pub fn next_id(env: Env) -> u64 {
        env.storage().instance().get(&DataKey::NextId).unwrap_or(1)
    }
}

#[cfg(test)]
mod test;
