// Envelopes this device sent, with their link seeds, so the sender can share the link again
// and reclaim. Kept in IndexedDB on this device only.
import { createStore, get, set } from "idb-keyval";

export type SentEnvelope = { id: string; seed: string; createdAt: number; sender: string; total: string; count: number };

const store = () => createStore("lixi-so", "sent");

export async function listSent(): Promise<SentEnvelope[]> {
  return ((await get<SentEnvelope[]>("list", store())) ?? []).sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveSent(e: SentEnvelope): Promise<void> {
  const list = (await get<SentEnvelope[]>("list", store())) ?? [];
  await set("list", [e, ...list.filter((x) => x.id !== e.id)], store());
}

export async function findSent(id: string): Promise<SentEnvelope | undefined> {
  return ((await get<SentEnvelope[]>("list", store())) ?? []).find((x) => x.id === id);
}
