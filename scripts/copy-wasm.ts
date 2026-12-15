// Copies the optimized contract builds from target/ into contracts/wasm/ (committed),
// so deploying needs only Node, not a Rust toolchain.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { ROOT } from "./lib.ts";

const targetDir = process.env.CARGO_TARGET_DIR ?? join(ROOT, "target");
const out = join(ROOT, "contracts", "wasm");
mkdirSync(out, { recursive: true });
for (const name of ["red_envelope", "test_usd_faucet"]) {
  const src = join(targetDir, "wasm32v1-none", "release", `${name}.wasm`);
  if (!existsSync(src)) throw new Error(`missing ${src}; run "stellar contract build" first`);
  copyFileSync(src, join(out, `${name}.wasm`));
  const hash = createHash("sha256").update(readFileSync(src)).digest("hex");
  console.log(`${name}.wasm  sha256 ${hash}`);
}
