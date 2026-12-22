# Lì xì số · Lunar New Year red envelopes on Stellar

[![CI](https://github.com/Tizun71/LiXi/actions/workflows/ci.yml/badge.svg)](https://github.com/Tizun71/LiXi/actions/workflows/ci.yml) [![End-to-end on testnet](https://github.com/Tizun71/LiXi/actions/workflows/e2e-testnet.yml/badge.svg)](https://github.com/Tizun71/LiXi/actions/workflows/e2e-testnet.yml)

**Lì xì** is the Vietnamese New Year tradition of giving money in red envelopes. *Lì xì số* ("digital lì xì") lets you put digital dollars in an envelope, send it as a link over any chat app, and have friends and family open it with a fingerprint or Face ID. Nobody installs a wallet app, writes down a seed phrase or buys XLM for fees.

**Live demo: [lixi-so.vercel.app](https://lixi-so.vercel.app)** · open it on a phone, create a passkey wallet, tap the faucet and send yourself a lì xì.

Built for **Stellar Hacks: Full Orbit**. The demo runs on Stellar **testnet** with test dollars (tUSDC).

## How to run

You need Node 22.12 or newer and pnpm 10 (`corepack enable` gives you pnpm). Then, from a fresh clone:

```bash
pnpm demo
```

That installs the locked dependencies, builds the app and serves it at **http://localhost:3000**, wired to the contracts already deployed on testnet (listed under [On testnet](#on-testnet)). No environment variables and no keys are needed: on testnet the server pays network fees from throwaway accounts funded by Friendbot. Open it in Chrome or Safari, create a passkey wallet, press **Get 20 test tUSDC**, send an envelope, then open the link in a private window (a second passkey) to claim it. Passkeys need `localhost` or HTTPS, so open `localhost`, not the machine's IP address.

The CI workflow's `demo` job runs this same command on a clean checkout on every push and checks that the pages load and that `/api/stats` reads the live contracts.

### What is real, and what is still a test

| Part | State |
| --- | --- |
| RedEnvelope contract: escrow, claim with the link key, lucky split, timed opening, reclaim | Real, on testnet, no admin key. 32 contract tests including a property test |
| Passkey wallets, sponsored fees, faucet, claim, send on, proof of reserves | Real testnet transactions; the end-to-end test drives them in a browser |
| Money | **Test dollars (tUSDC)** minted by our faucet contract, not real USDC. `TOKEN=CIRCLE` deploys on Circle's testnet USDC instead |
| Cashing out to đồng | **Not built.** [`/cashout`](https://lixi-so.vercel.app/cashout) explains the real-USDC path (MoneyGram through a Stellar wallet) and what an in-app SEP-24 button needs |
| Value in đồng | An estimate from a public exchange-rate API, shown as "≈" |
| Mainnet | Not deployed. The contract is unaudited |

## Why it matters

Red envelopes are the most-sent gift of the Lunar New Year, and families abroad send a large share of them home: remittances to Ho Chi Minh City alone passed [$10.3 billion in 2025](https://e.vnexpress.net/news/business/economy/remittances-to-hcmc-exceed-10-3b-in-2025-5009038.html), and they surge every year before Tết. Lì xì số gives that habit a Stellar-native form: dollars in an envelope that anyone can open from a chat message or a paper card, in seconds, with no app and no crypto knowledge.

## What's different

- **A link or a paper card is the envelope.** The sender can print the QR on a card for a real red envelope (`/sent/<id>/print`). Whoever holds the card can open it, the same as cash.
- **Recipients need nothing.** A passkey wallet is made on the spot, fees are sponsored, and the open page times the whole thing from link to money.
- **Front-running proof claims.** The link's key signs a digest that names the recipient, so neither the relayer nor anyone who sees the request can redirect a payout.
- **Lì xì giao thừa: envelopes that open on time.** The sender can lock an envelope until midnight tonight, New Year's Eve (Vietnam time) or any moment within 30 days. The recipient sees a countdown, and the contract itself refuses every claim before that time, so nobody (us included) can open it early.
- **Group "lucky" envelopes, live.** Friends grab shares from one link, the board updates every few seconds and the luckiest share wears the crown 👑.
- **Built for chat apps.** Zalo and Messenger open links in web views where passkeys often fail, so the app spots them and walks people to Safari or Chrome.

## How it works

1. **Fill the envelope.** The sender picks a total, how many envelopes, an equal or "lucky" (random) split, a design and a greeting. A passkey smart wallet signs one transaction that moves the money into the `RedEnvelope` contract.
2. **Send the link.** The link looks like `https://…/o/42#k=<secret>`. The secret after `#` never reaches any server: browsers do not send URL fragments.
3. **Open it.** The recipient taps the link, creates a passkey wallet in a few seconds (or uses the one they have), and the envelope opens with the amount. Unopened money can be taken back by the sender at any time, and expiry stops new claims.

## Why it is safe to send money as a link

- **Escrow in a contract, not on a server.** Money sits in `RedEnvelope` until claimed or reclaimed. The contract has no admin and no upgrade path.
- **The link holds an ed25519 key, not the money.** `create` stores only the public half. To claim, the recipient's browser signs
  `sha256("LIXI-CLAIM-v1" ‖ network_id ‖ contract ‖ envelope_id ‖ recipient)` with the key from the fragment.
  The signature names the recipient, so whoever relays it (our server) cannot redirect the payout, and a signature for one envelope or network cannot be replayed on another.
- **One claim per wallet per envelope**, enforced on chain.
- **The greeting is end-to-end encrypted** with AES-GCM under a key derived (HKDF) from the same link secret, so the chain only stores ciphertext.
- **Passkeys instead of seed phrases.** Wallets are OpenZeppelin smart accounts controlled by a WebAuthn (secp256r1) passkey, through [smart-account-kit](https://github.com/stellar/smart-account-kit).
- **Fees are sponsored, narrowly.** The app's `/api/send` endpoint pays fees only for: deploying a smart account from the expected Wasm hash, `create`/`reclaim` on our contract, and token `transfer`. The fee-payer account never authorizes contract calls, so a request can cost it fees and nothing else.

Anyone holding a link can claim one share, the same as anyone holding a paper envelope. Send links privately.

## Architecture

```
 Browser (SvelteKit, three.js)                    Stellar testnet (Soroban)
 ┌───────────────────────────────┐              ┌──────────────────────────────┐
 │ passkey smart account (C…)    │──create────▶ │ RedEnvelope                  │
 │ link secret → claim key       │  reclaim     │  escrow, shares, claim sig   │
 │ greeting AES-GCM              │              │  check, expiry, reclaim      │
 └───────────┬───────────────────┘              │ tUSDC Stellar Asset Contract │
             │ {func, auth} / {id, recipient,   │ TestUsdFaucet (SAC admin)    │
             │  signature}                      └──────────────▲───────────────┘
 ┌───────────▼───────────────────┐                             │
 │ SvelteKit server              │─── fee payer submits ───────┘
 │ /api/send   relayer (allowlist)│
 │ /api/claim  claim submitter   │
 │ /api/faucet test dollars      │
 └───────────────────────────────┘
```

## Contracts

`contracts/red_envelope` (soroban-sdk 30):

| Function | Who | What |
| --- | --- | --- |
| `create(sender, shares, random, claim_key, opens_at, expires_at, greeting, design) -> u64` | sender (`require_auth`) | Pulls the total from the sender, stores the envelope, returns its id. `opens_at` at or before now opens it at once |
| `claim(id, recipient, signature) -> i128` | anyone with a valid link signature | Pays one share (random pick when `random`) to `recipient`, only between `opens_at` and `expires_at` |
| `reclaim(id) -> i128` | sender | Returns everything unclaimed and closes the envelope |
| `get(id)`, `claim_digest(id, recipient)`, `token()`, `next_id()` | read-only | |

Limits: 1 to 50 shares, at least 0.01 per share, at most 1,000 per envelope, expiry within 30 days and after the opening time, 256-byte greeting.

The constructor takes the token and the first envelope id, so a new deployment continues the numbering of the one before it. The app reads ids below that number from the older contract, so links already sent keep working, and the proof page checks every contract's reserves separately.

`contracts/test_usd_faucet` mints 20 tUSDC per address per day. It is the admin of the tUSDC asset contract, so the deploy leaves no faucet secret anywhere.

### On testnet

RedEnvelope with timed envelopes was deployed on 22 December 2026 by the **Deploy to testnet** workflow, on the same tUSDC as before. All addresses are also in [`deployments/testnet.json`](deployments/testnet.json).

| Contract | Address |
| --- | --- |
| RedEnvelope (envelopes #1000 and up) | [`CBWGSESKHFQZEKV24L4UP4O6FQXFNIQOIMZACZE4QVKXMQRU4I4V4A3K`](https://stellar.expert/explorer/testnet/contract/CBWGSESKHFQZEKV24L4UP4O6FQXFNIQOIMZACZE4QVKXMQRU4I4V4A3K) |
| RedEnvelope, first deployment of 21 December (envelopes #1 to #999, still read) | [`CCYHN4YQKBHI3SAIVI3P77JVIBWQFXA75VNZEBKYIWNWGHWISH3TFNSN`](https://stellar.expert/explorer/testnet/contract/CCYHN4YQKBHI3SAIVI3P77JVIBWQFXA75VNZEBKYIWNWGHWISH3TFNSN) |
| tUSDC (Stellar Asset Contract) | [`CBIQIKL63Z2SPYLQZRBQCIHZTMA4IGHFVPFTJTLG7HQSUVRNLPKOCANS`](https://stellar.expert/explorer/testnet/contract/CBIQIKL63Z2SPYLQZRBQCIHZTMA4IGHFVPFTJTLG7HQSUVRNLPKOCANS) |
| tUSDC faucet | [`CANLAMDIS6YFWY4SGQ5AKJH63DAZE7FBLPFL2YHLXYQZNZ3FUTV6QYEZ`](https://stellar.expert/explorer/testnet/contract/CANLAMDIS6YFWY4SGQ5AKJH63DAZE7FBLPFL2YHLXYQZNZ3FUTV6QYEZ) |

The workflow's smoke test then ran these on chain:

| Step | Transaction |
| --- | --- |
| Create envelope #1000 (shares of 5 and 3 tUSDC, random pick) | [`dc868149…1303`](https://stellar.expert/explorer/testnet/tx/dc86814951aca109667daf27f76fcfba04a11b0e332e75e81ec84226d2ba1303) |
| Claim one share (5 tUSDC) with the link signature | [`6fc09a79…f9f1`](https://stellar.expert/explorer/testnet/tx/6fc09a791ade525438ae0e8274917ff77beb2d5769dee340aed9abf4c56ef9f1) |
| Reclaim the rest (3 tUSDC) | [`712a8944…3de1`](https://stellar.expert/explorer/testnet/tx/712a8944b4a6312a155d71bb5bbb61db1b4a73c36c333b6b6b7bf2c03baf3de1) |
| Create timed envelope #1001, locked for 25 seconds | [`376916dd…2bee`](https://stellar.expert/explorer/testnet/tx/376916dd0c53a1eac789772e33c75339334cfd67b4d715f89e57e2150fd62bee) |
| A claim before the time is refused by the contract (`NotYetOpen`), then succeeds after it | [`824482c4…83ab`](https://stellar.expert/explorer/testnet/tx/824482c4c2be28bcdabe4a3d682d61abb8677e3abc5238dea5e7350fdbab83ab) |

## Develop

Requirements: Node 22.12+, pnpm 10, and for contracts Rust with the `wasm32v1-none` target and [Stellar CLI](https://developers.stellar.org/docs/tools/cli) 30.

```bash
pnpm install
pnpm test:contracts      # 32 contract tests, including a property test
pnpm test                # app unit tests, including the contract's digest test vectors
pnpm deploy:testnet      # deploy tUSDC, faucet and RedEnvelope with throwaway keys
pnpm smoke:testnet       # create → claim → reclaim on testnet
pnpm dev                 # http://localhost:5173
```

You don't need to deploy anything to try the app: `pnpm demo` uses the live testnet contracts. `pnpm deploy:testnet` makes your own copy and rewrites `deployments/testnet.json`; it needs only Node: it uses the Wasm files committed in `contracts/wasm`. Rebuild them with `pnpm build:contracts`. You can also run the **Deploy to testnet** workflow from the GitHub Actions tab, which deploys, runs the smoke test and commits `deployments/testnet.json`. Its default input, `KEEP`, deploys only a new RedEnvelope on the current token and keeps older envelopes readable; `tUSDC` starts over with a new token and faucet.

Passkeys need a secure context: use `localhost` or HTTPS.

### End-to-end test on testnet

`app/e2e/flow.spec.ts` drives the real app in Chromium with two virtual passkey devices against the deployed contracts: the sender makes a wallet, takes test dollars from the faucet and seals a two-share lucky envelope; the recipient opens the link on the other device, makes a wallet and claims; the sender sees the claim on the board, takes back the rest and opens the paper envelope page. Nothing is mocked: wallets, fees and payouts are real testnet transactions.

```bash
pnpm build
pnpm --filter lixi-so-app exec playwright install chromium
pnpm --filter lixi-so-app e2e
```

A second test seals a timed envelope two to three minutes ahead, checks that the recipient sees a countdown and no claim button, and claims once it opens. The **End-to-end on testnet** workflow runs both by hand from the Actions tab in about four minutes.

### Configuration

| Variable | Needed | Meaning |
| --- | --- | --- |
| `FEE_PAYER_SECRET` | optional on testnet | Root account for fees. The relayer derives its channel accounts from it and funds each with 5 XLM once. Without it, on testnet, each channel is a throwaway Friendbot-funded account. |
| `FEE_PAYER_CHANNELS` | optional | How many fee payer accounts submit side by side, 1 to 16 (default 4). One Stellar account has one sequence number, so each channel runs one transaction at a time and channels run in parallel. |

Run the production build with `pnpm build && pnpm start` (port 3000, or set `PORT`).

### Deploy to Vercel

Import the repository in Vercel, set **Root Directory** to `app`, and keep the framework preset SvelteKit. The build switches to `@sveltejs/adapter-vercel` when Vercel sets `VERCEL=1`; local builds still produce a Node server. Set `FEE_PAYER_SECRET` in the project's environment variables so every serverless instance pays fees from the same funded account.

Pick the production domain before anyone creates a wallet: passkeys are bound to the domain, so wallets made on one domain can't sign in on another.

## Layout

```
contracts/red_envelope     escrow contract and tests
contracts/test_usd_faucet  test-dollar faucet
contracts/wasm             built contracts used by the deploy script
scripts/                   deploy, smoke test, wasm copy
test-vectors/              claim digest vectors shared by Rust and TypeScript
app/                       SvelteKit web app
  src/lib/lixi             amounts, share splitting, link secret, digest, contract client
  src/lib/server           fee payer, sponsorship allowlist, rate limit
  src/routes/api           relayer, claim and faucet endpoints
```

## Tiếng Việt

Lì xì số cho phép bạn bỏ đô la số vào bao lì xì, gửi bằng một đường link, và người nhận mở bao bằng vân tay hoặc Face ID. Bạn có thể hẹn giờ cho bao, ví dụ đúng giao thừa: người nhận thấy đồng hồ đếm ngược, và chính hợp đồng từ chối mọi lượt mở trước giờ đó. Tiền nằm trong hợp đồng trên Stellar cho đến khi có người mở hoặc người gửi lấy lại. Chìa khóa mở bao nằm sau dấu `#` trong link nên không bao giờ đi qua máy chủ. Bản demo chạy trên testnet với đô la thử.

## License

MIT
