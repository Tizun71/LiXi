import nodeAdapter from "@sveltejs/adapter-node";
import vercelAdapter from "@sveltejs/adapter-vercel";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vitest/config";

// Vercel sets VERCEL=1 during its builds; everywhere else we build a Node server.
const adapter = process.env.VERCEL ? vercelAdapter({ runtime: "nodejs22.x" }) : nodeAdapter();

export default defineConfig({
  plugins: [
    sveltekit({
      adapter,
      csp: {
        mode: "auto",
        directives: {
          "default-src": ["self"],
          "script-src": ["self", "wasm-unsafe-eval"],
          "style-src": ["self", "unsafe-inline"],
          "img-src": ["self", "data:", "blob:"],
          "font-src": ["self"],
          "connect-src": [
            "self",
            "https://soroban-testnet.stellar.org",
            "https://horizon-testnet.stellar.org",
            "https://friendbot.stellar.org",
            "https://testnet.mercurydata.app",
            "https://smart-account-relayer-proxy.sdf-ecosystem.workers.dev",
          ],
          "frame-ancestors": ["none"],
          "base-uri": ["self"],
          "form-action": ["self"],
        },
      },
    }),
  ],
  server: { fs: { allow: [".."] } },
  test: { include: ["src/**/*.test.ts"], environment: "node" },
});
