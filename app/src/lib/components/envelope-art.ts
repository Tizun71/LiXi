// 2D canvas art for the envelope faces, used as three.js textures and as the no-WebGL fallback.
import { DESIGNS } from "../config";

type Colors = (typeof DESIGNS)[number]["colors"];

function blossom(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, petal: string, heart: string) {
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.36, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = heart;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function goat(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  // A simple stylised goat head: face, two curled horns, ears.
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = s * 0.07;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.1, s * 0.28, s * 0.38, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + d * s * 0.32, y - s * 0.3, s * 0.2, d > 0 ? Math.PI : 0, d > 0 ? Math.PI * 2.6 : -Math.PI * 1.6, d < 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x + d * s * 0.42, y, s * 0.16, s * 0.07, d * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.48);
  ctx.lineTo(x, y + s * 0.68);
  ctx.stroke();
}

/** Front face of the envelope: border, motif and the gold seal. Size 512 × 716 (same ratio as the mesh). */
export function drawFront(canvas: HTMLCanvasElement, design: number) {
  const { colors, key } = DESIGNS[design] ?? DESIGNS[0];
  canvas.width = 512;
  canvas.height = 716;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 512, 716);
  g.addColorStop(0, colors.body);
  g.addColorStop(1, colors.flap);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 716);
  ctx.strokeStyle = colors.trim;
  ctx.lineWidth = 6;
  ctx.strokeRect(22, 22, 468, 672);
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 440, 644);
  drawMotif(ctx, key, colors);
  // seal
  ctx.fillStyle = colors.trim;
  ctx.beginPath();
  ctx.arc(256, 360, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = colors.flap;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 360, 64, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = colors.body;
  ctx.font = "bold 84px 'Playfair Display', serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("福", 256, 364);
  ctx.fillStyle = colors.trim;
  ctx.font = "600 44px 'Playfair Display', serif";
  ctx.fillText("Lì xì", 256, 560);
  ctx.font = "500 22px 'Be Vietnam Pro', sans-serif";
  ctx.fillText("AN KHANG · THỊNH VƯỢNG", 256, 612);
}

function drawMotif(ctx: CanvasRenderingContext2D, key: string, c: Colors) {
  if (key === "mui") {
    goat(ctx, 256, 170, 130, c.trim);
    return;
  }
  // a branch with blossoms across the top
  ctx.strokeStyle = "rgba(40,20,10,0.55)";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(40, 120);
  ctx.quadraticCurveTo(200, 60, 470, 150);
  ctx.moveTo(180, 82);
  ctx.quadraticCurveTo(230, 150, 210, 210);
  ctx.stroke();
  const petal = key === "dao" ? "#ffd0de" : c.accent;
  const heart = key === "dao" ? "#c2185b" : "#d9480f";
  for (const [x, y, r] of [
    [90, 104, 30],
    [150, 82, 24],
    [300, 92, 34],
    [395, 125, 26],
    [215, 200, 28],
    [450, 148, 18],
  ]) {
    blossom(ctx, x, y, r, petal, heart);
  }
}

/** Inner card that slides out: shows the amount once opened. */
export function drawCard(canvas: HTMLCanvasElement, design: number, line1: string, line2: string) {
  const { colors } = DESIGNS[design] ?? DESIGNS[0];
  canvas.width = 460;
  canvas.height = 600;
  const ctx = canvas.getContext("2d")!;
  const bg = ctx.createRadialGradient(230, 280, 40, 230, 300, 380);
  bg.addColorStop(0, "#fffdf6");
  bg.addColorStop(1, "#fbe9c2");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 460, 600);
  ctx.strokeStyle = colors.trim;
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 432, 572);
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 400, 540);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Gold "Lộc" coin at the top.
  ctx.fillStyle = colors.trim;
  ctx.beginPath();
  ctx.arc(230, 120, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = colors.body;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(230, 120, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = colors.body;
  ctx.font = "700 38px 'Playfair Display', serif";
  ctx.fillText("Lộc", 230, 122);

  // The amount, as large as it fits.
  let size = 120;
  ctx.font = `700 ${size}px 'Playfair Display', serif`;
  while (size > 48 && ctx.measureText(line1).width > 380) {
    size -= 6;
    ctx.font = `700 ${size}px 'Playfair Display', serif`;
  }
  ctx.fillText(line1, 230, 290);
  ctx.font = "500 30px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(line2, 230, 375, 380);
  ctx.fillStyle = colors.trim;
  ctx.font = "700 22px 'Be Vietnam Pro', sans-serif";
  ctx.fillText("AN KHANG · THỊNH VƯỢNG", 230, 520, 380);
}
