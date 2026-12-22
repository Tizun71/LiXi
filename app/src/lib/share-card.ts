// A picture to share after opening an envelope: the night sky, the envelope and the card with
// the amount, sized for a phone story or a chat. It shows only the amount and the design: no
// address, no link key and no greeting, since the greeting is private to people holding the link.
import { drawCard, drawFront } from "./components/envelope-art";

const W = 1080;
const H = 1350;

export function drawShareCard(
  canvas: HTMLCanvasElement,
  opts: { design: number; amount: string; code: string; title: string; footer: string; en: boolean },
): void {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Night sky with a warm glow at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#120509");
  sky.addColorStop(0.6, "#2a0811");
  sky.addColorStop(1, "#4a0d17");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, H + 380, 200, W / 2, H + 380, 900);
  glow.addColorStop(0, "rgba(255,190,90,0.55)");
  glow.addColorStop(0.55, "rgba(200,60,40,0.18)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,214,107,0.75)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(W / 2, H + 520, 980, 720, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  // Fixed stars, so every picture looks the same.
  let seed = 7;
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(255,240,210,${0.25 + rand() * 0.6})`;
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H * 0.62, rand() * 2.2 + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Title at the top.
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff3df";
  ctx.font = '700 64px "Playfair Display", Georgia, serif';
  ctx.fillText(opts.title, W / 2, 150);

  // The envelope, slightly turned, with the card rising out of it.
  const front = document.createElement("canvas");
  drawFront(front, opts.design, opts.en);
  const card = document.createElement("canvas");
  drawCard(card, opts.design, opts.amount, `${opts.code} · Lì xì số`, opts.en);
  const cx = W / 2;
  ctx.save();
  ctx.translate(cx + 40, 760);
  ctx.rotate(0.06);
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 20;
  ctx.drawImage(front, -256 * 0.72, -120, 512 * 0.72, 716 * 0.72);
  ctx.restore();
  ctx.save();
  ctx.translate(cx - 20, 590);
  ctx.rotate(-0.04);
  ctx.shadowColor = "rgba(40,0,8,0.55)";
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 24;
  ctx.drawImage(card, -230 * 1.05, -300 * 1.05, 460 * 1.05, 600 * 1.05);
  ctx.restore();

  // Footer: where it came from.
  ctx.fillStyle = "rgba(255,231,168,0.9)";
  ctx.font = '600 34px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(opts.footer, W / 2, H - 64);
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
