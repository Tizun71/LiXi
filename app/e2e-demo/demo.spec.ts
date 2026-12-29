import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

// Two phones side by side: Alice sends, Bob opens. Every step is the real app on Stellar
// testnet; captions are added afterwards from the marks written here.
// The recording is the viewport at one pixel per CSS pixel, so the viewport is the video size.
const VIDEO = { width: 440, height: 900 };

async function withPasskeys(context: BrowserContext, page: Page) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
}

test("demo video", async ({ browser }) => {
  mkdirSync("demo-out", { recursive: true });
  const alice = await browser.newContext({ viewport: VIDEO, recordVideo: { dir: "demo-out/alice", size: VIDEO } });
  const bob = await browser.newContext({ viewport: VIDEO, recordVideo: { dir: "demo-out/bob", size: VIDEO } });
  const a = await alice.newPage();
  const b = await bob.newPage();
  const t0 = Date.now();
  await withPasskeys(alice, a);
  await withPasskeys(bob, b);
  const marks: { t: number; text: string }[] = [];
  const mark = (text: string) => {
    marks.push({ t: (Date.now() - t0) / 1000, text });
    console.log(`[demo] ${((Date.now() - t0) / 1000).toFixed(1)}s ${text}`);
  };
  const pause = (ms: number) => a.waitForTimeout(ms);
  // Long waits on the network are cut out of the video afterwards, keeping a second of each.
  const cuts: [number, number][] = [];
  const now = () => (Date.now() - t0) / 1000;
  async function trimmed<T>(p: Promise<T>): Promise<T> {
    const s = now();
    const r = await p;
    const e = now();
    if (e - s > 4) cuts.push([s + 1.5, e - 1]);
    return r;
  }

  mark("Two phones, the real app on Stellar testnet");
  await a.goto("/");
  await b.goto("/");
  await pause(6500);

  mark("Alice makes a passkey wallet. No app, no seed phrase.");
  await a.goto("/wallet");
  await a.getByPlaceholder("Minh").fill("");
  await a.getByPlaceholder("Minh").pressSequentially("Alice", { delay: 120 });
  await a.getByRole("button", { name: "Create a passkey wallet" }).click();
  await expect(a.getByText("Balance")).toBeVisible();
  await pause(1500);

  mark("She takes 20 test dollars (tUSDC) from the faucet contract.");
  await a.getByRole("button", { name: /Get .* test tUSDC/ }).click();
  await trimmed(expect(a.getByText(/Received .* tUSDC/)).toBeVisible());
  await pause(2500);

  mark("A lucky envelope: 10 tUSDC in 3 random shares, with a greeting.");
  await a.goto("/send");
  await expect(a.getByText("Balance")).toBeVisible();
  const total = a.locator('input[inputmode="decimal"]');
  await total.fill("");
  await total.pressSequentially("10", { delay: 200 });
  await a.locator('input[type="number"]').fill("3");
  await a.getByRole("radio", { name: "Lucky split" }).check();
  await a.locator("textarea").fill("");
  await a.locator("textarea").pressSequentially("Chúc mừng năm mới! An khang thịnh vượng", { delay: 45 });
  await pause(1500);

  mark("One passkey prompt moves the money into the RedEnvelope contract.");
  await a.getByRole("button", { name: /Seal and get the link/ }).click();
  await trimmed(a.waitForURL(/\/sent\/\d+/, { timeout: 180_000 }));
  const link = await a.getByLabel("Link").inputValue();
  await pause(1000);
  mark("Alice gets a link for any chat app, and a QR she can print.");
  await pause(5000);

  mark("Bob taps the link. Its key sits after #, so it never reaches a server.");
  await b.goto(link);
  await expect(b.getByText(/Chúc mừng năm mới/)).toBeVisible();
  await pause(3500);

  mark("He makes his own passkey wallet in a few seconds.");
  const claim = b.getByRole("button", { name: /Receive into my wallet/ });
  await b.getByPlaceholder("Minh").fill("");
  await b.getByPlaceholder("Minh").pressSequentially("Bob", { delay: 120 });
  await b.getByRole("button", { name: "Create a passkey wallet" }).click();
  await expect(claim).toBeVisible();
  await pause(1500);

  mark("He rubs the black lacquer away to see his share in gold leaf.");
  await claim.click();
  // The plaque starts taking a polish once the share has landed.
  const plaque = b.locator(".plaque.rubbing").first();
  await trimmed(plaque.waitFor({ timeout: 150_000 }).catch(() => {}));
  await plaque.scrollIntoViewIfNeeded({ timeout: 8000 }).catch(() => {});
  const box = await plaque.boundingBox();
  console.log("[demo] plaque box", JSON.stringify(box));
  if (box) {
    for (let pass = 0; pass < 6; pass++) {
      const y = box.y + box.height * (0.25 + 0.1 * pass);
      await b.mouse.move(box.x + box.width * 0.1, y);
      await b.mouse.down();
      await b.mouse.move(box.x + box.width * 0.9, y + 8, { steps: 18 });
      await b.mouse.move(box.x + box.width * 0.1, y + 16, { steps: 18 });
      await b.mouse.up();
    }
  }
  await expect(b.getByText(/You got .* tUSDC/)).toBeVisible();
  await pause(3000);

  mark("The money is in Bob's wallet. The page timed it from link to money.");
  await b.getByText(/From opening the link to money in your wallet/).scrollIntoViewIfNeeded({ timeout: 8000 }).catch(() => {});
  await pause(4500);

  mark("Alice sees who grabbed what on her board, live.");
  await trimmed(expect(a.getByText("Who grabbed what")).toBeVisible({ timeout: 90_000 }));
  await a.getByText("Who grabbed what").scrollIntoViewIfNeeded({ timeout: 8000 }).catch(() => {});
  await pause(4500);

  mark("She takes back the shares nobody opened, straight from the contract.");
  await a.getByRole("button", { name: "Take back what's unopened" }).click();
  await trimmed(expect(a.getByText(/Took back .* tUSDC/)).toBeVisible());
  await pause(3000);

  mark("The envelope can also be printed on a card for a real red envelope.");
  await a.goto(new URL(link).pathname.replace("/o/", "/sent/") + "/print" + new URL(link).hash);
  await expect(a.getByRole("img", { name: "QR" })).toBeVisible();
  await pause(5000);

  mark("Proof of reserves: the contract holds enough to pay every open envelope.");
  await a.goto("/proof");
  await trimmed(expect(a.getByText("The contract holds enough to pay every open envelope")).toBeVisible());
  await pause(5500);

  mark("Not built yet: cash-out to đồng. This page explains the MoneyGram path.");
  await b.goto("/cashout");
  await pause(5500);

  mark("");
  const end = (Date.now() - t0) / 1000;
  const aliceVideo = a.video();
  const bobVideo = b.video();
  await alice.close();
  await bob.close();
  writeFileSync(
    "demo-out/marks.json",
    JSON.stringify({ end, marks, cuts, alice: await aliceVideo?.path(), bob: await bobVideo?.path() }, null, 2),
  );
});
