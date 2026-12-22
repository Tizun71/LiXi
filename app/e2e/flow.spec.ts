import { expect, test, type BrowserContext, type Page } from "@playwright/test";

/** Gives a page its own passkey device, the way a phone has a platform authenticator. */
async function withPasskeys(context: BrowserContext, page: Page) {
  // Surface the page's own errors in the CI log.
  const tag = `[${(await context.pages()).length}:${Date.now() % 100000}]`;
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") console.log(tag, m.type(), m.text());
  });
  page.on("pageerror", (e) => console.log(tag, "pageerror", e.message));
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
}

/** Makes a passkey wallet in the wallet panel; `ready` is what the page shows once it exists. */
async function createWallet(page: Page, name: string, ready = page.getByText("Balance")) {
  await page.getByPlaceholder("Minh").fill(name);
  await page.getByRole("button", { name: "Create a passkey wallet" }).click();
  await expect(ready).toBeVisible();
}

test("send a lucky group envelope, open it on another device, take back the rest", async ({ browser }, info) => {
  // Each shot is attached to the report and also saved under shots/ (first screen and full page).
  const shot = async (page: Page, name: string) => {
    await page.screenshot({ path: `shots/${name}-screen.png` });
    const body = await page.screenshot({ fullPage: true, path: `shots/${name}-full.png` });
    await info.attach(name, { body, contentType: "image/png" });
  };

  // Sender: wallet, test dollars, envelope.
  const alice = await browser.newContext();
  const a = await alice.newPage();
  await withPasskeys(alice, a);
  await a.goto("/");
  await a.waitForTimeout(1500);
  await shot(a, "0-landing");
  await a.waitForTimeout(3200);
  await shot(a, "0b-landing-opened");
  await a.goto("/wallet");
  await createWallet(a, "Alice");
  await a.getByRole("button", { name: /Get .* test tUSDC/ }).click();
  await expect(a.getByText(/Received .* tUSDC/)).toBeVisible();
  await shot(a, "1-sender-wallet");

  await a.goto("/send");
  await expect(a.getByText("Balance")).toBeVisible();
  await a.locator('input[inputmode="decimal"]').fill("10");
  await a.locator('input[type="number"]').fill("2");
  await a.getByRole("radio", { name: "Lucky split" }).check();
  await a.locator("textarea").fill("Chúc mừng năm mới!");
  await shot(a, "2-send-form");
  await a.getByRole("button", { name: /Seal and get the link/ }).click();
  await a.waitForURL(/\/sent\/\d+/, { timeout: 180_000 });
  const link = await a.getByLabel("Link").inputValue();
  expect(link).toMatch(/\/o\/\d+#k=/);
  await shot(a, "3-share-link");

  // Recipient on a fresh device: opens the link, makes a wallet, claims.
  const bob = await browser.newContext();
  const b = await bob.newPage();
  await withPasskeys(bob, b);
  await b.goto(link);
  await expect(b.getByText("Chúc mừng năm mới!")).toBeVisible();
  await b.waitForTimeout(1000);
  await shot(b, "3b-recipient-opens-link");
  // On the open page the panel gives way to the claim button once the wallet exists.
  const claimButton = b.getByRole("button", { name: /Receive into my wallet/ });
  await createWallet(b, "Bob", claimButton);
  // Meanwhile the sender's page shows a short note when the claim lands (picture only, not a check).
  const senderToast = a
    .getByText(/Someone just opened it/)
    .waitFor({ timeout: 40_000 })
    .then(() => a.screenshot({ path: "shots/5b-sender-toast.png" }))
    .catch(() => {});
  await claimButton.click();
  await expect(b.getByText(/You got .* tUSDC/)).toBeVisible();
  await b.waitForTimeout(900);
  await shot(b, "3c-envelope-opening");
  await b.waitForTimeout(900);
  await shot(b, "3d-card-pops");
  await b.waitForTimeout(1200);
  await expect(b.getByText(/From opening the link to money in your wallet/)).toBeVisible();
  // The share's value in đồng, from today's rate.
  await expect(b.getByText(/≈\s*[\d.]+ ₫/)).toBeVisible();
  await expect(b).not.toHaveURL(/#k=/);
  await shot(b, "4-recipient-claimed");

  // The way to đồng, one tap from the claimed amount.
  await expect(b.getByRole("link", { name: "How do I turn this into đồng?" })).toHaveAttribute("href", "/cashout");

  // The pass-it-on link carries the share into a new lucky envelope for three.
  await expect(b.getByRole("link", { name: /Pass the luck on/ })).toHaveAttribute("href", /\/send\?amount=[\d.]+&count=\d&lucky=\d/);

  // A picture of the opened envelope to share: no share sheet in a headless browser, so it downloads.
  const download = b.waitForEvent("download");
  await b.getByRole("button", { name: "Save a picture to share" }).click();
  await (await download).saveAs("shots/4c-share-picture.png");
  await expect(b.getByRole("img", { name: "I just got lucky money" })).toBeVisible();
  await shot(b, "4b-share-picture-saved");

  // The recipient thanks the sender: the button opens the send form addressed to them.
  await b.getByRole("link", { name: "Send some back" }).click();
  await b.waitForURL(/\/wallet\?to=C/);
  await b.locator('.sendon input[inputmode="decimal"]').fill("0.01");
  await b.getByRole("button", { name: "Send", exact: true }).click();
  await expect(b.getByText(/Sent 0[.,]01 tUSDC/)).toBeVisible();
  await shot(b, "5-recipient-sent-back");

  await senderToast;
  // Sender sees the claim on the board and takes back the other share.
  await expect(a.getByText("Who grabbed what")).toBeVisible({ timeout: 60_000 });
  await a.getByRole("button", { name: "Take back what's unopened" }).click();
  await expect(a.getByText(/Took back .* tUSDC/)).toBeVisible();
  await shot(a, "6-sender-reclaimed");

  // The paper envelope page renders its QR.
  await a.goto(new URL(link).pathname.replace("/o/", "/sent/") + "/print" + new URL(link).hash);
  await expect(a.getByRole("img", { name: "QR" })).toBeVisible();
  await shot(a, "7-paper-envelope");

  // The landing page's live numbers come from the same contract.
  const stats = await (await a.request.get("/api/stats")).json();
  expect(stats.success).toBe(true);
  expect(stats.envelopes).toBeGreaterThanOrEqual(1);
  expect(stats.opened).toBeGreaterThanOrEqual(1);
  await a.goto("/");
  await expect(a.getByText("Live on Stellar testnet:")).toBeVisible();
  await shot(a, "8-landing-live");

  // Proof of reserves: the contract holds at least what open envelopes still owe.
  const reserves = await (await a.request.get("/api/proof")).json();
  expect(reserves.success).toBe(true);
  expect(BigInt(reserves.balance) >= BigInt(reserves.owed)).toBe(true);
  await a.goto("/proof");
  await expect(a.getByText("The contract holds enough to pay every open envelope")).toBeVisible();
  await shot(a, "9-proof");

  await a.goto("/cashout");
  await expect(a.getByText(/lists Vietnam among the countries with MoneyGram cash out only/)).toBeVisible();
  await shot(a, "9b-cashout");

  await alice.close();
  await bob.close();
});

test("a timed envelope stays shut until its time, then opens", async ({ browser }, info) => {
  const shot = async (page: Page, name: string) => {
    await page.screenshot({ path: `shots/${name}-screen.png` });
    const body = await page.screenshot({ fullPage: true, path: `shots/${name}-full.png` });
    await info.attach(name, { body, contentType: "image/png" });
  };

  const alice = await browser.newContext();
  const a = await alice.newPage();
  await withPasskeys(alice, a);
  // Envelopes for other occasions on the landing page.
  await a.goto("/");
  for (const [name, file] of [["Wedding", "13-design-wedding"], ["Birthday", "14-design-birthday"]]) {
    await a.getByRole("button", { name, exact: true }).click();
    await a.waitForTimeout(4500);
    await shot(a, file);
  }
  await a.goto("/wallet");
  await createWallet(a, "Alice");
  await a.getByRole("button", { name: /Get .* test tUSDC/ }).click();
  await expect(a.getByText(/Received .* tUSDC/)).toBeVisible();

  await a.goto("/send");
  await expect(a.getByText("Balance")).toBeVisible();
  await a.locator('input[inputmode="decimal"]').fill("1");
  await a.locator('select[name="opens"]').selectOption("custom");
  // Two to three minutes ahead, in the browser's own time zone, to the minute (datetime-local).
  const opens = await a.evaluate(() => {
    const d = new Date(Date.now() + 180_000);
    d.setSeconds(0, 0);
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  });
  await a.locator('input[type="datetime-local"]').fill(opens);
  await expect(a.getByText(/refuses every claim before this time/)).toBeVisible();
  await shot(a, "10-send-timed");
  await a.getByRole("button", { name: /Seal and get the link/ }).click();
  await a.waitForURL(/\/sent\/\d+/, { timeout: 180_000 });
  await expect(a.getByText(/Opens .*Expires/)).toBeVisible();
  const link = await a.getByLabel("Link").inputValue();

  const bob = await browser.newContext();
  const b = await bob.newPage();
  await withPasskeys(bob, b);
  await b.goto(link);
  await expect(b.getByText(/Timed envelope, opens/)).toBeVisible();
  await createWallet(b, "Bob", b.getByText(/Your wallet is ready/));
  // Locked: a countdown and no claim button.
  await expect(b.locator(".digits")).toHaveAttribute("aria-label", /^\d\d:\d\d:\d\d$/);
  await expect(b.getByRole("button", { name: /Receive into my wallet/ })).toHaveCount(0);
  await shot(b, "11-timed-countdown");

  // When the time comes the button appears and the claim goes through on chain.
  const claimButton = b.getByRole("button", { name: /Receive into my wallet/ });
  await expect(claimButton).toBeVisible({ timeout: 240_000 });
  // Fireworks over the sky at the moment it opens.
  await b.waitForTimeout(700);
  await shot(b, "11b-timed-fireworks");
  await claimButton.click();
  await expect(b.getByText(/You got 1 tUSDC/)).toBeVisible();
  await shot(b, "12-timed-claimed");

  await alice.close();
  await bob.close();
});

test("first screens on a phone and a desktop", async ({ browser }, info) => {
  for (const [label, options] of [
    ["phone", {}],
    ["phone-still", { reducedMotion: "reduce" }],
    ["desktop", { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 }],
  ] as const) {
    const ctx = await browser.newContext(options);
    const p = await ctx.newPage();
    await p.goto("/");
    // Wait for the live numbers and the feed of recent claims.
    await expect(p.getByText("Live on Stellar testnet:")).toBeVisible();
    await p.waitForTimeout(4500);
    const body = await p.screenshot({ path: `shots/20-${label}-landing.png` });
    await info.attach(`${label}-landing`, { body, contentType: "image/png" });
    await p.screenshot({ fullPage: true, path: `shots/21-${label}-landing-full.png` });
    for (const path of ["/send", "/cashout", "/proof", "/no-such-page"]) {
      await p.goto(path);
      await p.waitForTimeout(1500);
      await p.screenshot({ path: `shots/22-${label}${path.replace("/", "-")}.png` });
    }
    if (label === "desktop") {
      // The send page's preview opens the envelope with the amount each person gets.
      await p.goto("/send");
      await p.getByRole("button", { name: "Preview what they will see" }).click();
      await p.waitForTimeout(2500);
      await p.screenshot({ path: `shots/23-desktop-send-preview.png` });
      // Keyboard focus on the night sky: tab to the main button.
      await p.goto("/");
      await p.getByRole("link", { name: "Send lucky money" }).first().focus();
      await p.keyboard.press("Tab");
      await p.keyboard.press("Shift+Tab");
      await p.screenshot({ path: `shots/24-desktop-focus.png` });
    }
    await ctx.close();
  }
});
