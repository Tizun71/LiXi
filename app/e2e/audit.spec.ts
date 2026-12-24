import { test } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

// One-off UI audit for a review: axe-core accessibility rules plus a few measured checks
// (tap target size, small text, horizontal scroll, layout shift, headings, reduced motion).
// Records shots/audit.json; it fails on nothing.
const PAGES = ["/", "/send", "/wallet", "/cashout", "/proof"];
const SIZES = { phone: { width: 412, height: 915 }, desktop: { width: 1440, height: 900 } };

test("ui audit", async ({ browser }) => {
  test.setTimeout(10 * 60_000);
  const out: Record<string, unknown> = {};
  for (const [label, viewport] of Object.entries(SIZES)) {
    for (const reduce of [false, true]) {
      const ctx = await browser.newContext({ bypassCSP: true, viewport, reducedMotion: reduce ? "reduce" : "no-preference", hasTouch: label === "phone", isMobile: label === "phone", locale: "en-US" });
      for (const path of PAGES) {
        if (reduce && path !== "/") continue;
        const page = await ctx.newPage();
        await page.addInitScript(() => {
          (window as any).__cls = 0;
          new PerformanceObserver((l) => {
            for (const e of l.getEntries() as any[]) if (!e.hadRecentInput) (window as any).__cls += e.value;
          }).observe({ type: "layout-shift", buffered: true });
        });
        await page.goto(path, { waitUntil: "load" });
        await page.waitForTimeout(4000);
        await page.addScriptTag({ url: "https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.2/axe.min.js" });
        const r = await page.evaluate(async (reduce) => {
          const axe = await (window as any).axe.run(document, { resultTypes: ["violations"] });
          const violations = axe.violations.map((v: any) => ({
            id: v.id, impact: v.impact, help: v.help, n: v.nodes.length,
            nodes: v.nodes.slice(0, 4).map((n: any) => ({ target: n.target.join(" "), summary: (n.failureSummary || "").slice(0, 220) })),
          }));
          const vw = document.documentElement.clientWidth;
          const overflowX = document.documentElement.scrollWidth - vw;
          const wide = [...document.querySelectorAll("body *")]
            .filter((e) => { const b = e.getBoundingClientRect(); return b.right > vw + 1 && getComputedStyle(e).position !== "fixed"; })
            .slice(0, 5).map((e) => e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.split(" ")[0] : ""));
          const targets = [...document.querySelectorAll("a[href], button, input, select, textarea, summary, label:has(input)")]
            .filter((e) => { const s = getComputedStyle(e); const b = e.getBoundingClientRect(); return s.visibility !== "hidden" && s.display !== "none" && b.width > 0 && b.height > 0 && !e.closest(".sr-only"); })
            .map((e) => { const b = e.getBoundingClientRect(); return { el: e.tagName.toLowerCase(), text: (e.textContent || (e as HTMLInputElement).value || e.getAttribute("aria-label") || "").trim().slice(0, 40), w: Math.round(b.width), h: Math.round(b.height) }; });
          const small24 = targets.filter((t) => t.w < 24 || t.h < 24);
          const small44 = targets.filter((t) => t.w < 44 || t.h < 44);
          const texts: Record<string, number> = {};
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          let node: Node | null;
          const tiny: string[] = [];
          while ((node = walker.nextNode())) {
            const t = node.textContent?.trim(); const el = node.parentElement;
            if (!t || !el) continue;
            const s = getComputedStyle(el); if (s.display === "none" || s.visibility === "hidden" || el.closest(".sr-only,[aria-hidden=true]")) continue;
            const px = Math.round(parseFloat(s.fontSize)); texts[px] = (texts[px] || 0) + 1;
            if (px < 12 && tiny.length < 8) tiny.push(`${px}px: ${t.slice(0, 40)}`);
          }
          const headings = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) => h.tagName + " " + (h.textContent || "").trim().slice(0, 40));
          const running = document.getAnimations().filter((a) => a.playState === "running").length;
          const skip = !!document.querySelector('a[href="#main"], a[href^="#"][class*="skip"]');
          const meta = document.querySelector('meta[name="viewport"]')?.getAttribute("content");
          const imgsNoAlt = [...document.querySelectorAll("img:not([alt])")].length;
          const canvases = [...document.querySelectorAll("canvas")].map((c) => ({ aria: c.getAttribute("aria-label") || c.getAttribute("aria-hidden") || c.getAttribute("role") || "none" }));
          return { violations, overflowX, wide, targets: targets.length, small24, small44: small44.length, small44Sample: small44.slice(0, 8), fontSizes: texts, tiny, headings, running, skip, meta, imgsNoAlt, canvases, cls: (window as any).__cls, lang: document.documentElement.lang, title: document.title, reduce };
        }, reduce);
        out[`${label}${reduce ? "-reduced" : ""} ${path}`] = r;
        await page.close();
      }
      await ctx.close();
    }
  }
  mkdirSync("shots", { recursive: true });
  writeFileSync("shots/audit.json", JSON.stringify(out, null, 2));
});
