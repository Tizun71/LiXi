// A picture to share after opening an envelope: the lacquer plaque just polished, the amount
// on its leaf, framed on black lacquer, sized for a phone story or a chat. It shows only the
// amount and the design: no address, no link key and no greeting, since the greeting is
// private to people holding the link.
import { paintLacquer, paintPlaque, paintPlaqueCoat, polish } from "./lacquer-art";

const W = 1080;
const H = 1350;

export function drawShareCard(
  canvas: HTMLCanvasElement,
  opts: { design: number; amount: string; code: string; title: string; footer: string; en: boolean },
): void {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const serif = '"Playfair Display", Georgia, serif';

  paintLacquer(ctx, W, H);
  const glow = ctx.createRadialGradient(W / 2, H * 0.62, 60, W / 2, H * 0.62, 760);
  glow.addColorStop(0, "rgba(120, 34, 16, 0.45)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  // A thin gilded frame, double, inside the edge.
  ctx.strokeStyle = "rgba(232, 182, 74, 0.8)";
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(50, 50, W - 100, H - 100);

  // Title in gold leaf.
  ctx.textAlign = "center";
  const gold = ctx.createLinearGradient(0, 90, 0, 170);
  gold.addColorStop(0, "#fff3c4");
  gold.addColorStop(0.5, "#f4c25b");
  gold.addColorStop(1, "#c98d16");
  ctx.fillStyle = gold;
  ctx.font = `700 66px ${serif}`;
  ctx.fillText(opts.title, W / 2, 160);

  // The plaque, polished, with a little lacquer left at its corners as if just finished.
  const pw = 720;
  const ph = 900;
  const plaque = document.createElement("canvas");
  plaque.width = pw;
  plaque.height = ph;
  const pctx = plaque.getContext("2d")!;
  paintPlaque(pctx, pw, ph, opts.amount, opts.code, serif, opts.design);
  const coat = document.createElement("canvas");
  coat.width = pw;
  coat.height = ph;
  const cctx = coat.getContext("2d")!;
  paintPlaqueCoat(cctx, pw, ph, "", serif, opts.design);
  for (let i = 0; i <= 160; i++) {
    const t = i / 160;
    const a = t * Math.PI * 2 * 9;
    polish(cctx, pw / 2 + Math.cos(t * Math.PI * 2) * pw * 0.3 + Math.cos(a) * 60, ph / 2 + Math.sin(t * Math.PI * 2) * ph * 0.3 + Math.sin(a) * 60, 150, 0.9);
  }
  polish(cctx, pw / 2, ph / 2, pw * 0.45, 1);
  pctx.drawImage(coat, 0, 0);
  const px = (W - pw) / 2;
  const py = 230;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 20;
  ctx.drawImage(plaque, px, py);
  ctx.restore();
  ctx.strokeStyle = "rgba(232, 182, 74, 0.7)";
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);

  // Footer: where it came from.
  ctx.fillStyle = "rgba(255,231,168,0.9)";
  ctx.font = '600 34px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(opts.footer, W / 2, H - 84);
}

/** Shares the picture as a file where the device can, otherwise downloads it. */
export async function shareCard(canvas: HTMLCanvasElement, fileName: string, text: string): Promise<"shared" | "saved"> {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"),
  );
  const file = new File([blob], fileName, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "shared";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "saved";
}
