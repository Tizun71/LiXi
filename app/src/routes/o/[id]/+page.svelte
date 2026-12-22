<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/state";
  import { replaceState } from "$app/navigation";
  import Envelope3D from "#lib/components/Envelope3D.svelte";
  import WalletPanel from "#lib/components/WalletPanel.svelte";
  import ClaimBoard from "#lib/components/ClaimBoard.svelte";
  import VndHint from "#lib/components/VndHint.svelte";
  import Petals from "#lib/components/Petals.svelte";
  import { celebrate, prime } from "#lib/chime.ts";
  import { i18n, t, errorText } from "#lib/i18n.svelte.ts";
  import { wallet } from "#lib/wallet.svelte.ts";
  import { CONTRACTS, LIMITS, NETWORK, TOKEN } from "#lib/config.ts";
  import { formatAmount, toPlain } from "#lib/lixi/amount.ts";
  import { toHex } from "#lib/lixi/bytes.ts";
  import { claimDigest } from "#lib/lixi/digest.ts";
  import { errorCode, getEnvelope, type Envelope } from "#lib/lixi/contract.ts";
  import { claimKeypair, decryptGreeting, seedFromHash } from "#lib/lixi/seed.ts";

  const id = page.params.id ?? "";
  let env = $state<Envelope | null>(null);
  let seed: Uint8Array | null = null;
  let greeting = $state("");
  let error = $state("");
  let busy = $state(false);
  let status = $state<"" | "sending" | "retrying" | "checking">("");
  let amount = $state<bigint | null>(null);
  let hash = $state("");
  // Seconds from opening the link to the money landing: the number the demo is about.
  let seconds = $state<string | null>(null);
  const openedAt = typeof performance === "undefined" ? 0 : performance.now();

  const mine = $derived(env && wallet.address ? env.claims.find((c) => c.who === wallet.address) : undefined);
  const closedReason = $derived.by(() => {
    if (!env || amount !== null || mine) return "";
    if (env.status !== "Open") return "not_open";
    if (env.expiresAt * 1000 < Date.now()) return "expired";
    return "";
  });

  onMount(async () => {
    seed = seedFromHash(location.hash);
    if (!seed) {
      error = t("bad_link");
      return;
    }
    if (!/^\d+$/.test(id)) {
      error = errorText("not_found");
      return;
    }
    try {
      env = await getEnvelope(BigInt(id));
    } catch (e) {
      error = errorText(errorCode(e));
      return;
    }
    if (toHex(claimKeypair(seed).rawPublicKey()) !== toHex(env.claimKey)) {
      error = t("wrong_link");
      env = null;
      return;
    }
    greeting = (await decryptGreeting(seed, env.greeting)) ?? "";
  });

  /** Asks the server to submit the claim, trying again once if the connection drops. */
  async function submitClaim(signature: string, recipient: string): Promise<any> {
    const send = () =>
      fetch("/api/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, recipient, signature }),
      }).then((r) => r.json());
    try {
      return await send();
    } catch {
      status = "retrying";
      await new Promise((r) => setTimeout(r, 1500));
      return await send();
    }
  }

  /** The share this wallet already has on chain, if any: the truth after any error. */
  async function shareOnChain(who: string): Promise<{ amount: bigint } | null> {
    try {
      const fresh = await getEnvelope(BigInt(id));
      env = fresh;
      return fresh.claims.find((c) => c.who === who) ?? null;
    } catch {
      return null;
    }
  }

  function landed(value: bigint, txHash: string | null) {
    amount = value;
    hash = txHash ?? "";
    // In time with the coins bursting out of the envelope.
    setTimeout(celebrate, 1300);
    seconds = ((performance.now() - openedAt) / 1000).toLocaleString(i18n.lang === "vi" ? "vi-VN" : "en-US", {
      maximumFractionDigits: 1,
    });
    // The key has done its job: keep it out of the address bar and history.
    void replaceState(location.pathname, page.state);
    // Show this claim on the board straight away instead of at the next poll.
    void getEnvelope(BigInt(id)).then((e) => (env = e)).catch(() => {});
    void wallet.refresh();
  }

  async function claim() {
    if (!seed || !env || !wallet.address) return;
    const who = wallet.address;
    prime();
    busy = true;
    status = "sending";
    error = "";
    try {
      const digest = claimDigest(NETWORK.passphrase, CONTRACTS.lixi, env.id, who);
      const signature = toHex(claimKeypair(seed).sign(digest));
      const body = await submitClaim(signature, who).catch(() => null);
      if (body?.success) return landed(BigInt(body.amount), body.hash);
      // Before showing an error, look at the chain: the claim may have landed anyway.
      status = "checking";
      const mineNow = await shareOnChain(who);
      if (mineNow) return landed(mineNow.amount, null);
      error = errorText(body?.code ?? "network");
    } catch {
      error = errorText("unknown");
    } finally {
      busy = false;
      status = "";
    }
  }

  const shown = $derived(amount ?? mine?.amount ?? null);
  // Split what you got three ways when each part stays above the minimum share.
  const passOnCount = $derived(shown === null ? 1 : Math.max(1, Math.min(3, Number(shown / LIMITS.minShare))));

  // Once you have your share of a group envelope, watch the others grab theirs.
  $effect(() => {
    if (shown === null || !env || env.count < 2) return;
    const timer = setInterval(async () => {
      try {
        env = await getEnvelope(BigInt(id));
      } catch {
        // Keep the last board; the next tick tries again.
      }
    }, 5000);
    return () => clearInterval(timer);
  });
</script>

<svelte:head><title>{t("open_title")} · Lì xì số</title></svelte:head>

<Petals />

<section class="open">
  <div class="scene">
    <Envelope3D
      design={env?.design ?? 0}
      opened={shown !== null}
      line1={shown !== null ? formatAmount(shown) : ""}
      line2={`${TOKEN.code} · Lì xì số`}
      label={t("open_title")}
    />
  </div>
  <div class="side">
    <h1>{shown !== null ? t("claimed", { amount: formatAmount(shown), code: TOKEN.code }) : t("open_title")}</h1>
    {#if shown !== null}<VndHint units={shown} />{/if}
    {#if seconds}<p class="timer">⏱ {t("claimed_in", { seconds })}</p>{/if}
    {#if greeting}<blockquote>“{greeting}”</blockquote>{/if}
    {#if error}
      <p class="error" role="alert">{error}</p>
    {:else if closedReason}
      <p class="error">{errorText(closedReason)}</p>
    {:else if env && shown === null}
      {#if wallet.address}
        <button class="btn gold block big" onclick={claim} disabled={busy}>
          {busy ? t(status === "retrying" ? "claim_retrying" : status === "checking" ? "claim_checking" : "claiming") : `🧧 ${t("claim")}`}
        </button>
      {:else}
        <WalletPanel intro={t("need_wallet_claim")} showFaucet={false} />
      {/if}
    {/if}
    {#if shown !== null && env && env.count > 1}
      <ClaimBoard {env} me={wallet.address} />
    {/if}
    {#if shown !== null}
      <div class="after">
        {#if hash}
          <a href={`https://stellar.expert/explorer/testnet/tx/${hash}`} target="_blank" rel="noopener">{t("view_tx")}</a>
        {/if}
        <a class="btn" href={`/send?amount=${toPlain(shown)}&count=${passOnCount}&lucky=${passOnCount > 1 ? 1 : 0}`}>
          🧧 {passOnCount > 1 ? t("pass_on", { n: passOnCount }) : t("pass_on_one")}
        </a>
        {#if env && wallet.address && env.sender !== wallet.address}
          <a class="btn ghost" href={`/wallet?to=${env.sender}&amount=${toPlain(shown < 10_000_000n ? shown : 10_000_000n)}`}>{t("thank_back")}</a>
        {/if}
      </div>
    {/if}
  </div>
</section>

<style>
  .open {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px;
    align-items: center;
  }
  .scene {
    height: 560px;
  }
  .side {
    display: grid;
    gap: 16px;
  }
  blockquote {
    margin: 0;
    font: italic 600 1.3rem var(--serif);
    color: var(--red-deep);
    border-left: 4px solid var(--gold);
    padding-left: 14px;
  }
  .timer {
    margin: 0;
    font-weight: 600;
    color: var(--muted);
  }
  .big {
    min-height: 58px;
    font-size: 1.1rem;
  }
  .after {
    display: flex;
    gap: 16px;
    align-items: center;
    flex-wrap: wrap;
  }
  @media (max-width: 820px) {
    .open {
      grid-template-columns: 1fr;
    }
    .scene {
      height: 400px;
    }
  }
</style>
