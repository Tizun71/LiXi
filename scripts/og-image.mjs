// Draws app/static/og.png, the 1200x630 preview chat apps show for a link.
//
// The picture is the app's own idea: a lacquer plaque, polished half way so the gold moon
// and the amount show through the black, beside the words on a lacquer ground. The plaque
// comes from the same drawing code the app uses (app/src/lib/lacquer-art.ts), and the text
// uses the app's fonts from node_modules/@fontsource, Latin and Vietnamese subsets together.
//
// Needs @napi-rs/canvas, which is not a project dependency. Install it in a scratch folder
// and point CANVAS_MODULE at it, then run from the repo root after pnpm install:
//   npm i --prefix /tmp/canvas @napi-rs/canvas
//   CANVAS_MODULE=/tmp/canvas/node_modules/@napi-rs/canvas/index.js \
//     node --experimental-strip-types scripts/og-image.mjs
import { readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const { createCanvas, GlobalFonts, Path2D } = await import(process.env.CANVAS_MODULE ?? "@napi-rs/canvas");
globalThis.Path2D = Path2D;
const art = await import(pathToFileURL(join(ROOT, "app/src/lib/lacquer-art.ts")).href);

function fontsource(family, weight, alias) {
  const pnpm = join(ROOT, "node_modules/.pnpm");
  const pkg = readdirSync(pnpm).find((d) => d.startsWith(`@fontsource+${family}@`));
  const files = join(pnpm, pkg, "node_modules/@fontsource", family, "files");
  for (const subset of ["latin", "vietnamese"]) {
    GlobalFonts.registerFromPath(join(files, `${family}-${subset}-${weight}-normal.woff2`), `${alias}-${subset}`);
  }
  return `${alias}-latin, ${alias}-vietnamese`;
}
const SERIF = fontsource("playfair-display", 700, "pf");
const SANS = fontsource("be-vietnam-pro", 600, "bvp");
const SANS4 = fontsource("be-vietnam-pro", 400, "bvp4");

const W = 1200, H = 630, PAD = 72;
const c = createCanvas(W, H);
const ctx = c.getContext("2d");
art.paintLacquer(ctx, W, H);
// A warm glow rising from below, as on the home page.
const glow = ctx.createRadialGradient(W * 0.72, H * 1.05, 0, W * 0.72, H * 1.05, H * 0.9);
glow.addColorStop(0, "rgba(130, 34, 18, 0.5)");
glow.addColorStop(1, "rgba(0, 0, 0, 0)");
ctx.fillStyle = glow;
ctx.fillRect(0, 0, W, H);

// The plaque, half polished, on the right.
const ph = H - 2 * 64, pw = Math.round((ph * 4) / 5);
const px = W - PAD - pw, py = 64;
const plaque = createCanvas(pw, ph);
const pctx = plaque.getContext("2d");
art.paintPlaque(pctx, pw, ph, "8,88", "tUSDC", SERIF, 0);
const coat = createCanvas(pw, ph);
const cctx = coat.getContext("2d");
art.paintPlaqueCoat(cctx, pw, ph, "Lì xì số", SERIF, 0);
// Small circles across the middle, wide enough that the whole amount shows.
const r = pw * 0.15;
for (let i = 0; i <= 110; i++) {
  const t = i / 110;
  const a = t * Math.PI * 18;
  art.polish(cctx, pw * (0.12 + 0.76 * t) + Math.cos(a) * r * 0.7, ph * (0.62 - 0.3 * t) + Math.sin(a) * r * 0.9, r, 0.75);
}
pctx.drawImage(coat, 0, 0);
ctx.save();
ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
ctx.shadowBlur = 40;
ctx.shadowOffsetY = 18;
ctx.drawImage(plaque, px, py);
ctx.restore();
ctx.strokeStyle = "rgba(232, 182, 74, 0.9)";
ctx.lineWidth = 2;
ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);

// The words on the left.
ctx.textBaseline = "alphabetic";
ctx.fillStyle = "#ffe7a8";
ctx.font = `700 112px ${SERIF}`;
ctx.fillText("Lì xì số", PAD, 250);
ctx.strokeStyle = "rgba(232, 182, 74, 0.8)";
ctx.lineWidth = 1.5;
ctx.beginPath();
ctx.moveTo(PAD, 290);
ctx.lineTo(PAD + 120, 290);
ctx.stroke();
ctx.fillStyle = "#fff3df";
ctx.font = `600 48px ${SANS}`;
ctx.fillText("Bạn nhận được lì xì!", PAD, 360);
ctx.fillStyle = "rgba(246, 231, 214, 0.82)";
ctx.font = `400 32px ${SANS4}`;
ctx.fillText("Mài lớp sơn để thấy số tiền,", PAD, 420);
ctx.fillText("mở bằng vân tay hoặc Face ID.", PAD, 462);
ctx.fillStyle = "#ffd66b";
ctx.font = `600 26px ${SANS}`;
ctx.fillText("Stellar testnet · tUSDC", PAD, H - PAD);

writeFileSync(join(ROOT, "app/static/og.png"), c.toBuffer("image/png"));
console.log("wrote app/static/og.png");
