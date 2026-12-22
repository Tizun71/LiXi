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

function rings(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: Colors) {
  // Two wedding rings, linked, with a small diamond on one.
  ctx.lineWidth = r * 0.22;
  ctx.strokeStyle = c.trim;
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + d * r * 0.55, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y - r * 1.55);
  ctx.lineTo(x - r * 0.25, y - r * 1.2);
  ctx.lineTo(x - r * 0.55, y - r * 0.95);
  ctx.lineTo(x - r * 0.85, y - r * 1.2);
  ctx.closePath();
  ctx.fill();
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s, y - s * 0.3, x - s * 0.4, y - s, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.4, y - s, x + s, y - s * 0.3, x, y + s * 0.35);
  ctx.fill();
}

function balloon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, string: string) {
  ctx.strokeStyle = string;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + r * 1.25);
  ctx.quadraticCurveTo(x + r * 0.4, y + r * 2, x - r * 0.1, y + r * 2.8);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.15, y + r * 1.32);
  ctx.lineTo(x + r * 0.15, y + r * 1.32);
  ctx.lineTo(x, y + r * 1.15);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.ellipse(x - r * 0.35, y - r * 0.45, r * 0.18, r * 0.3, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

function cake(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, body: string, flame: string) {
  ctx.fillStyle = body;
  ctx.fillRect(x - s * 0.5, y - s * 0.05, s, s * 0.42);
  ctx.fillRect(x - s * 0.36, y - s * 0.3, s * 0.72, s * 0.27);
  ctx.fillRect(x - s * 0.04, y - s * 0.52, s * 0.08, s * 0.2);
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.6, s * 0.06, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Fine paper fibre: a few thousand faint specks, the same every time (seeded). */
function grain(ctx: CanvasRenderingContext2D, w: number, h: number, light: string, dark: string) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < (w * h) / 90; i++) {
    ctx.fillStyle = rnd() > 0.5 ? light : dark;
    ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.5, 1);
  }
}

/** Gold foil: a metallic gradient with a bright band, for borders and seals. */
function foil(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, base: string) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "#b8862b");
  g.addColorStop(0.35, base);
  g.addColorStop(0.5, "#fff1b8");
  g.addColorStop(0.65, base);
  g.addColorStop(1, "#a8761f");
  return g;
}

/** Front face of the envelope: border, motif and the gold seal. Size 512 × 716 (same ratio as the mesh). */
export function drawFront(canvas: HTMLCanvasElement, design: number, en = false) {
  const { colors, key, seal, wish, wishEn } = DESIGNS[design] ?? DESIGNS[0];
  canvas.width = 512;
  canvas.height = 716;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 512, 716);
  g.addColorStop(0, colors.body);
  g.addColorStop(1, colors.flap);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 716);
  grain(ctx, 512, 716, "rgba(255,255,255,0.05)", "rgba(0,0,0,0.07)");
  // Pressed foil frame: a dark line under the gold reads as embossing.
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(60,0,10,0.35)";
  ctx.strokeRect(23, 24, 468, 672);
  ctx.strokeStyle = foil(ctx, 0, 0, 512, 716, colors.trim);
  ctx.strokeRect(22, 22, 468, 672);
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 440, 644);
  drawMotif(ctx, key, colors);
  // seal, with a soft shadow so it sits on the paper
  ctx.save();
  ctx.shadowColor = "rgba(60,0,10,0.45)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = foil(ctx, 178, 282, 334, 438, colors.trim);
  ctx.beginPath();
  ctx.arc(256, 360, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = colors.flap;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 360, 64, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = colors.body;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (seal === "cake") {
    cake(ctx, 256, 372, 90, colors.body, "#e8590c");
  } else {
    // Short seals (囍) fill the coin; a word (Phúc) gets a size that fits inside it.
    let size = 84;
    ctx.font = `bold ${size}px 'Playfair Display', serif`;
    while (size > 30 && ctx.measureText(seal).width > 112) {
      size -= 4;
      ctx.font = `bold ${size}px 'Playfair Display', serif`;
    }
    ctx.fillText(seal, 256, 364);
  }
  ctx.fillStyle = colors.trim;
  ctx.font = "600 44px 'Playfair Display', serif";
  ctx.fillText("Lì xì", 256, 560);
  ctx.font = "500 22px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(wish, 256, en ? 600 : 612);
  if (en) {
    // The Vietnamese stays the design; a small English line says what it means.
    ctx.globalAlpha = 0.8;
    ctx.font = "italic 400 19px 'Be Vietnam Pro', sans-serif";
    ctx.fillText(wishEn, 256, 632);
    ctx.globalAlpha = 1;
  }
}

function drawMotif(ctx: CanvasRenderingContext2D, key: string, c: Colors) {
  if (key === "mui") {
    goat(ctx, 256, 170, 130, c.trim);
    return;
  }
  if (key === "cuoi") {
    rings(ctx, 256, 175, 48, c);
    for (const [x, y, s] of [
      [100, 120, 26],
      [412, 120, 26],
      [150, 220, 16],
      [362, 220, 16],
    ]) {
      drawHeart(ctx, x, y, s, c.accent);
    }
    return;
  }
  if (key === "sinhnhat") {
    const colours = ["#ff6b6b", "#ffd43b", "#69db7c", "#74c0fc", "#f783ac"];
    for (const [i, [x, y, r]] of [
      [110, 120, 34],
      [190, 90, 30],
      [270, 125, 36],
      [350, 92, 30],
      [420, 130, 28],
    ].entries()) {
      balloon(ctx, x, y, r, colours[i], c.trim);
    }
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
export function drawCard(canvas: HTMLCanvasElement, design: number, line1: string, line2: string, en = false) {
  const { colors, coin, wish, wishEn } = DESIGNS[design] ?? DESIGNS[0];
  canvas.width = 460;
  canvas.height = 600;
  const ctx = canvas.getContext("2d")!;
  const bg = ctx.createRadialGradient(230, 280, 40, 230, 300, 380);
  bg.addColorStop(0, "#fffdf6");
  bg.addColorStop(1, "#fbe9c2");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 460, 600);
  grain(ctx, 460, 600, "rgba(255,255,255,0.35)", "rgba(120,80,20,0.06)");
  ctx.lineWidth = 8;
  ctx.strokeStyle = "rgba(140,90,20,0.25)";
  ctx.strokeRect(15, 16, 432, 572);
  ctx.strokeStyle = foil(ctx, 0, 0, 460, 600, colors.trim);
  ctx.strokeRect(14, 14, 432, 572);
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 400, 540);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Gold "Lộc" coin at the top.
  ctx.save();
  ctx.shadowColor = "rgba(120,70,0,0.35)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = foil(ctx, 178, 68, 282, 172, colors.trim);
  ctx.beginPath();
  ctx.arc(230, 120, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = colors.body;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(230, 120, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = colors.body;
  ctx.font = "700 38px 'Playfair Display', serif";
  ctx.fillText(coin, 230, 122);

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
  ctx.fillStyle = colors.flap;
  ctx.font = "700 22px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(wish, 230, en ? 505 : 520, 380);
  if (en) {
    ctx.globalAlpha = 0.85;
    ctx.font = "italic 400 20px 'Be Vietnam Pro', sans-serif";
    ctx.fillText(wishEn, 230, 538, 380);
    ctx.globalAlpha = 1;
  }
}
