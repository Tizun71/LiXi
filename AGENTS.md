# Notes for contributors and coding agents

- How to run: `pnpm demo` (Node 22.12+, pnpm 10) installs, builds and serves the app on http://localhost:3000 against the live testnet contracts. No env vars needed.
- Contracts: `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt`. Build Wasm with `pnpm build:contracts` (Stellar CLI 30) and commit `contracts/wasm`.
- The claim digest is defined twice, in `contracts/red_envelope/src/lib.rs` and `app/src/lib/lixi/digest.ts`. Change both together and regenerate `test-vectors/claim_digest.json` with `UPDATE_VECTORS=1 cargo test claim_digest_vector`.
- App: SvelteKit 3. Imports from `src/lib` use `#lib/...` with explicit `.ts` extensions; server env vars are declared in `app/src/env.ts`.
- Browser code must not use Node's `Buffer`; stellar-sdk 17 works with `Uint8Array`.
- Never commit secrets. Testnet deploys use throwaway keys; `deployments/testnet.json` holds only public ids.
- Contract limits live in `contracts/red_envelope/src/lib.rs` and are mirrored in `app/src/lib/config.ts`.
