import { test } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

// How fast the home page comes up on a phone: once on the runner's own network, once on a
// throttled mobile connection with a slower CPU, both with an empty cache. Records numbers
// for the report (shots/perf.json); it does not fail on them.
test("home page load on a phone", async ({ browser }) => {
  const results: Record<string, unknown> = {};
  for (const [label, throttle] of [
    ["fast", null],
    ["slow-4g", { latency: 150, down: 1.6e6 / 8, up: 750e3 / 8, cpu: 4 }],
  ] as const) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    if (throttle) {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: throttle.latency,
        downloadThroughput: throttle.down,
        uploadThroughput: throttle.up,
      });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle.cpu });
    }
    const start = Date.now();
    await page.goto("/", { waitUntil: "load" });
    await page.getByRole("link", { name: "Send lucky money" }).first().waitFor();
    const ctaVisible = Date.now() - start;
    const timing = await page.evaluate(async () => {
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
      const lcp = await new Promise<number>((resolve) => {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          resolve(entries[entries.length - 1]?.startTime ?? 0);
        }).observe({ type: "largest-contentful-paint", buffered: true });
        setTimeout(() => resolve(0), 3000);
      });
      const bytes = performance
        .getEntriesByType("resource")
        .reduce((sum, r) => sum + ((r as PerformanceResourceTiming).transferSize || 0), nav.transferSize || 0);
      return {
        ttfb: Math.round(nav.responseStart),
        domContentLoaded: Math.round(nav.domContentLoadedEventEnd),
        load: Math.round(nav.loadEventEnd),
        lcp: Math.round(lcp),
        kilobytes: Math.round(bytes / 1024),
      };
    });
    results[label] = { ...timing, ctaVisible };
    console.log(label, JSON.stringify(results[label]));
    await ctx.close();
  }
  mkdirSync("shots", { recursive: true });
  writeFileSync("shots/perf.json", JSON.stringify(results, null, 2));
});
