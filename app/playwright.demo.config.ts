import { defineConfig, devices } from "@playwright/test";

// Records the demo video: the real app on the live site (or a local build), two phones,
// real testnet transactions. Not part of the test suite.
const external = process.env.BASE_URL || undefined;

export default defineConfig({
  testDir: "e2e-demo",
  timeout: 12 * 60_000,
  expect: { timeout: 150_000 },
  retries: 0,
  reporter: [["list"]],
  use: {
    ...devices["Pixel 7"],
    baseURL: external ?? "http://localhost:4173",
    locale: "en-US",
    actionTimeout: 60_000,
  },
  webServer: external
    ? undefined
    : { command: "node build/index.js", env: { PORT: "4173" }, url: "http://localhost:4173", reuseExistingServer: true, timeout: 60_000 },
});
