# Lì xì số: Lunar New Year red envelopes on Stellar

[![CI](https://github.com/Tizun71/LiXi/actions/workflows/ci.yml/badge.svg)](https://github.com/Tizun71/LiXi/actions/workflows/ci.yml) [![End-to-end on testnet](https://github.com/Tizun71/LiXi/actions/workflows/e2e-testnet.yml/badge.svg)](https://github.com/Tizun71/LiXi/actions/workflows/e2e-testnet.yml)

Put digital dollars in a red envelope and send it as a link in any chat app. The other person opens it with a fingerprint or Face ID. They don't need a wallet app, a seed phrase or any XLM.

**[Try it live](https://lixi-so.vercel.app)** · [Watch the demo (1 min 42 s)](https://github.com/Tizun71/LiXi/blob/demo-video-out/lixi-so-demo.mp4) · [Contract on stellar.expert](https://stellar.expert/explorer/testnet/contract/CBWGSESKHFQZEKV24L4UP4O6FQXFNIQOIMZACZE4QVKXMQRU4I4V4A3K)

![Bob opens Alice's link, makes a passkey wallet, and polishes the lacquer away to find 5.86 tUSDC](docs/media/claim.gif)

Bob had no wallet when he tapped Alice's link. The page's own timer shows 13.3 seconds from there to 5.86 tUSDC in a wallet he controls. (Recorded on the live site by an automated browser with virtual passkeys and real testnet transactions. The clip above is sped up.)

*Lì xì*, said "lee see", is the Vietnamese New Year custom of giving money in red envelopes. *Lì xì số* means "digital lì xì". We built it for **Stellar Hacks: Full Orbit**. It runs on Stellar testnet with test dollars (tUSDC).

## Try it in two minutes

1. Open [lixi-so.vercel.app](https://lixi-so.vercel.app) in Safari or Chrome, on a phone if you can, and create a passkey wallet.
2. Press **Get 20 test tUSDC**, fill an envelope and seal it.
3. Open the link on a second phone or in a private window, make another wallet there and claim the money.

To run it yourself, you need Node 22.12 or newer and pnpm 10 (`corepack enable` gives you pnpm):

```bash
pnpm demo
```

This installs the locked dependencies, builds the app and serves it at **http://localhost:3000** against the contracts already on testnet. It needs no environment variables and no keys. Use `localhost`, not the machine's IP address, because passkeys only work on `localhost` or HTTPS.

## For judges: where to look

| Question | Where to check |
| --- | --- |
| Does it work? | The [live app](https://lixi-so.vercel.app), or `pnpm demo`. On every push, CI runs that same command on a clean checkout and checks that the app reads the live contracts. A [browser test](https://github.com/Tizun71/LiXi/actions/runs/52496177906) sends, claims and reclaims real testnet money with nothing mocked. |
| What is new? | [Envelopes the contract keeps shut until midnight, and a link that works like cash but can't be redirected](#what-is-new-here) |
| Who would use it? | [Vietnamese families abroad, at Tết](#who-it-is-for) |
| Is the code sound? | A [contract](contracts/red_envelope/src/lib.rs) with no admin and no upgrade path, 34 contract tests, 42 app tests, and [live proof of reserves](https://lixi-so.vercel.app/proof) |

## Who it is for

Vietnamese people already give lì xì by phone. One major e-wallet provider counted [more than 150 million digital envelopes](https://vietnamnews.vn/economy/1766014/digital-lucky-money-shaping-up-amid-tet-traditions.html) during Tết 2025, double the year before.

We built Lì xì số for the relatives who live abroad. [Over 6 million Vietnamese](https://vietnamnet.vn/en/vietnam-ready-for-lunar-new-year-remittance-inflows-2480086.html) live in more than 130 countries and territories. Remittances to Vietnam [passed $16 billion in 2025](https://vietnamnet.vn/en/vietnam-ready-for-lunar-new-year-remittance-inflows-2480086.html), with a yearly rush before Tết, and Ho Chi Minh City alone received [$10.3 billion](https://e.vnexpress.net/news/business/economy/remittances-to-hcmc-exceed-10-3b-in-2025-5009038.html). An aunt in California can fill an envelope with dollars, drop the link in the family chat, and let the kids race for the biggest share.

The next Tết falls on 6 February 2027. The app also has wedding and birthday envelopes for the rest of the year.

## What is new here

![Four screens: filling an envelope, a timed envelope counting down, the printable paper envelope, and the proof of reserves page](docs/media/screens.jpg)

### Envelopes that open at midnight

The sender can lock an envelope until midnight tonight or any moment within 30 days. From 7 January that includes New Year's Eve in Vietnam. The recipient sees a countdown. The contract refuses every claim before that time, so nobody can open it early, including us.

### A link or a paper card is the envelope

The sender can also print the link as a QR card and slip it into a real red envelope (`/sent/<id>/print`). Whoever holds the card can open it, the same as cash. A grandparent can hand it over in person.

### The recipient starts with nothing

The recipient makes a passkey wallet on the spot, or uses the one they have, and our server pays the network fees. Zalo and Messenger open links in web views where passkeys often fail, so the app detects them and walks people to Safari or Chrome.

### Group envelopes with a lucky split

Friends grab random shares from one link. The board refreshes every five seconds and the luckiest share wears the crown. To see your own amount, you rub black lacquer off a gold-leaf plaque, in the style of Vietnamese *sơn mài* painting.

## How a claim works

Bob has no XLM, so our server submits his claim for him. A dishonest server, or anyone who sees the request, could try to swap in their own address. To stop that, the link's key signs Bob's address, and the contract rejects a claim whose address was changed.

```mermaid
sequenceDiagram
    participant A as Alice's browser
    participant S as App server (pays fees)
    participant C as RedEnvelope contract
    participant B as Bob's browser
    A->>A: Make a random secret, derive the claim key
    A->>S: create(shares, public claim key, opening time), signed by her passkey
    S->>C: Submit and pay the fee
    Note over C: Holds the tUSDC in escrow
    A-->>B: Link or QR, with the secret in the URL fragment
    B->>B: Make a passkey wallet, sign a digest naming that wallet
    B->>S: envelope id, wallet address, signature
    S->>C: claim(id, recipient, signature)
    C->>C: Check signature, time and earlier claims
    C-->>B: One share, paid to the wallet that was signed for
```

The digest is `sha256("LIXI-CLAIM-v1" ‖ network_id ‖ contract ‖ envelope_id ‖ recipient)`, signed with ed25519. A signature for one envelope, contract or network is useless on another.

- The secret sits after the `#` in `https://…/o/42#k=<secret>`. Browsers do not send that part of a URL to any server.
- Money leaves the contract in two ways only: a link holder claims a share, or the sender takes back what is unopened, which they can do at any time.
- Each wallet can claim once per envelope, enforced on chain. If the network drops the answer to a claim, the server reads the contract before telling anyone it failed.
- The greeting is encrypted with AES-GCM under a key derived from the same secret (HKDF), so the chain stores only ciphertext.
- The server pays fees only for deploying the expected smart account code, `create` and `reclaim` on our contracts, and tUSDC `transfer`. Claims and the faucet have their own endpoints. The fee accounts hold no tUSDC, only XLM for fees.

## Why Stellar

Soroban can verify a passkey signature on chain, so Face ID controls the wallet directly. Wallets are OpenZeppelin smart accounts, made through [smart-account-kit](https://github.com/stellar/smart-account-kit).

Authorization is separate from the transaction's source account. Alice signs what should happen, our server pays for it, and she never needs XLM.

The contract holds dollars through the standard Stellar Asset Contract. Deploying with `TOKEN=CIRCLE` uses Circle's testnet USDC with no change to the contract code.

Stellar also has a cash exit: wallets such as LOBSTR can already pay out USDC as cash through MoneyGram. Our [`/cashout`](https://lixi-so.vercel.app/cashout) page explains that route.

## Check it on chain

On 29 December 2026 the [proof page](https://lixi-so.vercel.app/proof) read all 166 envelopes made so far, our automated tests included. The contracts held 31.83 tUSDC and owed open envelopes 31.83 tUSDC. The page recomputes both figures from the chain every 30 seconds.

| Contract | Address |
| --- | --- |
| RedEnvelope (envelopes #1000 and up) | [`CBWGSESKHFQZEKV24L4UP4O6FQXFNIQOIMZACZE4QVKXMQRU4I4V4A3K`](https://stellar.expert/explorer/testnet/contract/CBWGSESKHFQZEKV24L4UP4O6FQXFNIQOIMZACZE4QVKXMQRU4I4V4A3K) |
| RedEnvelope, first deployment of 21 December (envelopes #1 to #999, still read) | [`CCYHN4YQKBHI3SAIVI3P77JVIBWQFXA75VNZEBKYIWNWGHWISH3TFNSN`](https://stellar.expert/explorer/testnet/contract/CCYHN4YQKBHI3SAIVI3P77JVIBWQFXA75VNZEBKYIWNWGHWISH3TFNSN) |
| tUSDC (Stellar Asset Contract) | [`CBIQIKL63Z2SPYLQZRBQCIHZTMA4IGHFVPFTJTLG7HQSUVRNLPKOCANS`](https://stellar.expert/explorer/testnet/contract/CBIQIKL63Z2SPYLQZRBQCIHZTMA4IGHFVPFTJTLG7HQSUVRNLPKOCANS) |
| tUSDC faucet | [`CANLAMDIS6YFWY4SGQ5AKJH63DAZE7FBLPFL2YHLXYQZNZ3FUTV6QYEZ`](https://stellar.expert/explorer/testnet/contract/CANLAMDIS6YFWY4SGQ5AKJH63DAZE7FBLPFL2YHLXYQZNZ3FUTV6QYEZ) |

The **Deploy to testnet** workflow deployed the current RedEnvelope on 22 December 2026 and then ran these transactions against it:

| Step | Transaction |
| --- | --- |
| Create envelope #1000 (shares of 5 and 3 tUSDC, random pick) | [`dc868149…1303`](https://stellar.expert/explorer/testnet/tx/dc86814951aca109667daf27f76fcfba04a11b0e332e75e81ec84226d2ba1303) |
| Claim one share (5 tUSDC) with the link signature | [`6fc09a79…f9f1`](https://stellar.expert/explorer/testnet/tx/6fc09a791ade525438ae0e8274917ff77beb2d5769dee340aed9abf4c56ef9f1) |
| Reclaim the rest (3 tUSDC) | [`712a8944…3de1`](https://stellar.expert/explorer/testnet/tx/712a8944b4a6312a155d71bb5bbb61db1b4a73c36c333b6b6b7bf2c03baf3de1) |
| Create timed envelope #1001, locked for 25 seconds | [`376916dd…2bee`](https://stellar.expert/explorer/testnet/tx/376916dd0c53a1eac789772e33c75339334cfd67b4d715f89e57e2150fd62bee) |
| A claim before the time is refused by the contract (`NotYetOpen`), then succeeds after it | [`824482c4…83ab`](https://stellar.expert/explorer/testnet/tx/824482c4c2be28bcdabe4a3d682d61abb8677e3abc5238dea5e7350fdbab83ab) |

One of the contract tests is a property test. It runs random sequences of creates, claims and reclaims, and checks that the contract's balance always equals the shares still unclaimed. Rust and TypeScript both check the claim digest against the same [test vectors](test-vectors/claim_digest.json).

## What is real, and what is not yet

| Part | State |
| --- | --- |
| RedEnvelope contract: escrow, claim with the link key, lucky split, timed opening, reclaim | Real, on testnet. **Not audited** |
| Passkey wallets, sponsored fees, faucet, claim, passing money on, proof of reserves | Real testnet transactions |
| Money | **Test dollars (tUSDC)** minted by our faucet contract |
| Value in đồng | An estimate from a public exchange-rate API, shown as "≈" |
| Cashing out to đồng | **Not built.** [`/cashout`](https://lixi-so.vercel.app/cashout) explains the MoneyGram route and the Vietnamese rules on trading crypto |
| Mainnet | Not deployed |

Anyone holding a link can claim one share, so send links privately. The one-claim limit is per wallet, so a person who makes several wallets could take several shares of a group envelope.

Next comes a contract audit, then mainnet with USDC. After that we want a cash-out button inside the app, following Stellar's SEP-24 standard. Using MoneyGram there means registering as a partner.

## Contracts

`contracts/red_envelope` (soroban-sdk 30):

| Function | Who | What |
| --- | --- | --- |
| `create(sender, shares, random, claim_key, opens_at, expires_at, greeting, design) -> u64` | sender (`require_auth`) | Pulls the total from the sender, stores the envelope, returns its id. `opens_at` at or before now opens it at once |
| `claim(id, recipient, signature) -> i128` | anyone with a valid link signature | Pays one share (random pick when `random`) to `recipient`, only between `opens_at` and `expires_at` |
| `reclaim(id) -> i128` | sender | Returns everything unclaimed and closes the envelope |
| `get(id)`, `claim_digest(id, recipient)`, `token()`, `next_id()` | read-only | |

Limits: 1 to 50 shares, at least 0.01 per share, at most 1,000 per envelope, expiry within 30 days and after the opening time, 256-byte greeting.

The constructor takes the token and the first envelope id, so a new deployment continues the numbering of the one before it. The app reads ids below that number from the older contract, so links already sent keep working. The proof page checks each contract's reserves separately.

`contracts/test_usd_faucet` mints 20 tUSDC per address per day. It is the admin of the tUSDC asset contract, so the deploy leaves no faucet secret anywhere.

## Develop

Contract work also needs Rust with the `wasm32v1-none` target and [Stellar CLI](https://developers.stellar.org/docs/tools/cli) 30.

```bash
pnpm install
pnpm test:contracts      # 34 contract tests, including a property test
pnpm test                # 42 app unit tests, including the contract's digest test vectors
pnpm deploy:testnet      # deploy tUSDC, faucet and RedEnvelope with throwaway keys
pnpm smoke:testnet       # create → claim → reclaim on testnet
pnpm dev                 # http://localhost:5173
```

```
contracts/red_envelope     escrow contract and tests
contracts/test_usd_faucet  test-dollar faucet
contracts/wasm             built contracts used by the deploy script
deployments/testnet.json   every address and deploy transaction
scripts/                   deploy, smoke test, wasm copy
test-vectors/              claim digest vectors shared by Rust and TypeScript
app/                       SvelteKit web app
  src/lib/lixi             amounts, share splitting, link secret, digest, contract client
  src/lib/server           fee payer, sponsorship allowlist, rate limit
  src/routes/api           relayer, claim, faucet, stats and proof endpoints
```

<details>
<summary>Deploying your own contracts</summary>

`pnpm deploy:testnet` makes your own copy and rewrites `deployments/testnet.json`. It needs only Node, because it uses the Wasm files committed in `contracts/wasm`. Rebuild those with `pnpm build:contracts`.

You can also run the **Deploy to testnet** workflow from the GitHub Actions tab. It deploys, runs the smoke test and commits `deployments/testnet.json`. Its default input, `KEEP`, deploys only a new RedEnvelope on the current token and keeps older envelopes readable. `tUSDC` starts over with a new token and faucet, and `CIRCLE` uses Circle's testnet USDC.

</details>

<details>
<summary>End-to-end test on testnet</summary>

`app/e2e/flow.spec.ts` drives the real app in Chromium with two virtual passkey devices against the deployed contracts. The sender makes a wallet, takes test dollars from the faucet and seals a two-share lucky envelope. The recipient opens the link on the other device, makes a wallet and claims. The sender sees the claim on the board, takes back the rest and opens the paper envelope page.

A second test seals a timed envelope two to three minutes ahead, checks that the recipient sees a countdown and no claim button, and claims once it opens.

```bash
pnpm build
pnpm --filter lixi-so-app exec playwright install chromium
pnpm --filter lixi-so-app e2e
```

The **End-to-end on testnet** workflow runs the whole suite by hand from the Actions tab in about seven minutes.

</details>

<details>
<summary>Configuration</summary>

| Variable | Needed | Meaning |
| --- | --- | --- |
| `FEE_PAYER_SECRET` | optional on testnet | Root account for fees. The relayer derives its channel accounts from it, funds each with 5 XLM and tops it up when it runs low. Without it, on testnet, each channel is a throwaway Friendbot-funded account. |
| `FEE_PAYER_CHANNELS` | optional | How many fee payer accounts submit side by side, 1 to 16 (default 4). One Stellar account has one sequence number, so each channel runs one transaction at a time and channels run in parallel. |

Run the production build with `pnpm build && pnpm start` (port 3000, or set `PORT`).

</details>

<details>
<summary>Deploying to Vercel</summary>

Import the repository in Vercel, set **Root Directory** to `app`, and keep the framework preset SvelteKit. The build switches to `@sveltejs/adapter-vercel` when Vercel sets `VERCEL=1`; local builds still produce a Node server. Set `FEE_PAYER_SECRET` in the project's environment variables so every serverless instance pays fees from the same funded account.

Pick the production domain before anyone creates a wallet. Passkeys are bound to the domain, so wallets made on one domain can't sign in on another.

</details>

## Tiếng Việt

Lì xì số cho phép bạn bỏ đô la số vào bao lì xì rồi gửi bằng một đường link. Người nhận mở bao bằng vân tay hoặc Face ID, không cần cài ví và không cần nhớ cụm từ bí mật.

Bạn có thể hẹn giờ cho bao, ví dụ đúng giao thừa. Người nhận thấy đồng hồ đếm ngược, và chính hợp đồng từ chối mọi lượt mở trước giờ đó. Bạn cũng có thể in mã QR ra thẻ và bỏ vào bao lì xì giấy.

Tiền nằm trong hợp đồng trên Stellar cho đến khi có người mở hoặc người gửi lấy lại. Chìa khóa mở bao nằm sau dấu `#` trong link nên không bao giờ đi qua máy chủ. Bản demo chạy trên testnet với đô la thử, dùng ngay tại [lixi-so.vercel.app](https://lixi-so.vercel.app).

## License

[MIT](LICENSE)
