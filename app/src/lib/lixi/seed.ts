// The link secret. A 32-byte seed lives only in the URL fragment (#k=...), which browsers never
// send to a server. From it we derive:
//   - the claim key: an ed25519 keypair whose public half is stored in the envelope, and
//   - the greeting key: an AES-GCM key that encrypts the greeting stored on chain.
import { Keypair } from "@stellar/stellar-sdk";
import { concat, fromBase64Url, toBase64Url } from "./bytes";

export const SEED_BYTES = 32;
const NONCE_BYTES = 12;
const GREETING_INFO = new TextEncoder().encode("LIXI-GREETING-v1");

export function newSeed(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(SEED_BYTES));
}

export const encodeSeed = toBase64Url;

export function decodeSeed(text: string): Uint8Array {
  const seed = fromBase64Url(text);
  if (seed.length !== SEED_BYTES) throw new Error("bad seed length");
  return seed;
}

/** Reads the seed from a location hash such as "#k=...". */
export function seedFromHash(hash: string): Uint8Array | null {
  const k = new URLSearchParams(hash.replace(/^#/, "")).get("k");
  if (!k) return null;
  try {
    return decodeSeed(k);
  } catch {
    return null;
  }
}

export function claimKeypair(seed: Uint8Array): Keypair {
  return Keypair.fromRawEd25519Seed(Buffer.from(seed));
}

async function greetingKey(seed: Uint8Array): Promise<CryptoKey> {
  const ikm = await crypto.subtle.importKey("raw", seed as BufferSource, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: GREETING_INFO },
    ikm,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** Max greeting length in UTF-8 bytes, so nonce + ciphertext + tag fit in 256 bytes. */
export const MAX_GREETING_TEXT_BYTES = 256 - NONCE_BYTES - 16;

export async function encryptGreeting(seed: Uint8Array, text: string): Promise<Uint8Array> {
  const plain = new TextEncoder().encode(text);
  if (plain.length > MAX_GREETING_TEXT_BYTES) throw new Error("greeting too long");
  if (plain.length === 0) return new Uint8Array();
  const nonce = crypto.getRandomValues(new Uint8Array(NONCE_BYTES));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, await greetingKey(seed), plain);
  return concat(nonce, new Uint8Array(ct));
}

export async function decryptGreeting(seed: Uint8Array, payload: Uint8Array): Promise<string | null> {
  if (payload.length === 0) return "";
  if (payload.length <= NONCE_BYTES + 16) return null;
  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: payload.subarray(0, NONCE_BYTES) },
      await greetingKey(seed),
      payload.subarray(NONCE_BYTES),
    );
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}
