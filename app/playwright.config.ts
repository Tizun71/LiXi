import { defineConfig, devices } from "@playwright/test";

// End-to-end run against Stellar testnet: real contracts, real passkey wallets
// (Chromium's virtual authenticator), real fee sponsoring. Slow by nature.
// BASE_URL points the run at a deployed site (the live app) instead of a local build.
const external = process.env.BASE_URL || undefined;

export default defineConfig({
  testDir: "e2e",
  timeout: 6 * 60_000,
  expect: { timeout: 120_000 },
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    ...devices["Pixel 7"],
    baseURL: external ?? "http://localhost:4173",
    locale: "en-US",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: external
    ? undefined
    : {
        command: "node build/index.js",
        env: { PORT: "4173" },
        url: "http://localhost:4173",
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
