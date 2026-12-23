// A Tết painting in the manner of Vietnamese sơn mài (lacquer), drawn in code: a vermilion and
// cánh gián ground, a moon of gold leaf laid sheet by sheet, an apricot (mai) branch in black
// lacquer whose blossoms are inlaid crushed eggshell, and a scatter of eggshell on the water.
// Everything is our own drawing; nothing is copied from a painting. A seeded random keeps the
// picture the same on every visit and every device.

type Rand = () => number;

function rng(seed: number): Rand {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where the main shapes sit, so the page can place its words around them. */
export type Layout = { moonX: number; moonY: number; moonR: number };

export function layoutFor(w: number, h: number): Layout {
  const wide = w > h * 1.1;
  return wide
    ? { moonX: w * 0.7, moonY: h * 0.42, moonR: Math.min(w * 0.24, h * 0.36) }
    : { moonX: w * 0.62, moonY: h * 0.3, moonR: Math.min(w * 0.36, h * 0.22) };
}

function ground(ctx: CanvasRenderingContext2D, w: number, h: number, r: Rand) {
  // Layers of son (vermilion) over cánh gián (deep red-brown), darker toward the edges where
  // the polish has not reached.
  const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
  g.addColorStop(0, "#3a0710");
  g.addColorStop(0.45, "#8e0f1d");
  g.addColorStop(0.75, "#a8141f");
  g.addColorStop(1, "#4a0811");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Clouds of lighter son where earlier layers show through, as polishing reveals them.
  for (let i = 0; i < 14; i++) {
    const x = r() * w;
    const y = r() * h;
    const rad = (0.12 + r() * 0.3) * Math.max(w, h);
    const c = ctx.createRadialGradient(x, y, 0, x, y, rad);
    c.addColorStop(0, `rgba(${200 + r() * 40}, ${30 + r() * 30}, ${30 + r() * 20}, ${0.12 + r() * 0.12})`);
    c.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, w, h);
  }
}

function goldLeafMoon(ctx: CanvasRenderingContext2D, L: Layout, r: Rand) {
  const { moonX: x, moonY: y, moonR: R } = L;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.clip();
  // Square sheets of gold leaf, each a slightly different gold, laid in overlapping rows.
  const size = R / 3.2;
  for (let row = -4; row <= 4; row++) {
    for (let col = -4; col <= 4; col++) {
      const sx = x + col * size * 0.92 + (r() - 0.5) * size * 0.12;
      const sy = y + row * size * 0.92 + (r() - 0.5) * size * 0.12;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate((r() - 0.5) * 0.06);
      const tone = r();
      const g = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
      g.addColorStop(0, tone > 0.5 ? "#fbe7a1" : "#f4d47a");
      g.addColorStop(0.5, tone > 0.3 ? "#e9b949" : "#dcaa3c");
      g.addColorStop(1, tone > 0.6 ? "#c58f27" : "#b98222");
      ctx.fillStyle = g;
      ctx.fillRect(-size / 2, -size / 2, size, size);
      // Seams where sheets meet.
      ctx.strokeStyle = "rgba(120, 72, 10, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(-size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }
  // Fine cracks in the leaf, and a soft dark rim where lacquer meets gold.
  ctx.strokeStyle = "rgba(110, 60, 8, 0.35)";
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 70; i++) {
    let cx = x + (r() - 0.5) * 2 * R;
    let cy = y + (r() - 0.5) * 2 * R;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let k = 0; k < 4; k++) {
      cx += (r() - 0.5) * R * 0.18;
      cy += (r() - 0.5) * R * 0.18;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  const rim = ctx.createRadialGradient(x, y, R * 0.7, x, y, R);
  rim.addColorStop(0, "rgba(0,0,0,0)");
  rim.addColorStop(1, "rgba(70, 10, 5, 0.45)");
  ctx.fillStyle = rim;
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
  // Light caught on the leaf.
  const sheen = ctx.createLinearGradient(x - R, y - R, x + R, y + R);
  sheen.addColorStop(0.3, "rgba(255,255,255,0)");
  sheen.addColorStop(0.45, "rgba(255,248,220,0.35)");
  sheen.addColorStop(0.6, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
  ctx.restore();
}

/** Crushed eggshell: small irregular pieces with dark gaps between them, filling a path. */
function eggshell(ctx: CanvasRenderingContext2D, path: Path2D, bx: number, by: number, bw: number, bh: number, piece: number, r: Rand) {
  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = "rgba(40, 8, 8, 0.85)";
  ctx.fillRect(bx, by, bw, bh);
  for (let y = by; y < by + bh; y += piece * 0.85) {
    for (let x = bx; x < bx + bw; x += piece * 0.85) {
      const n = 5 + Math.floor(r() * 3);
      const cx = x + (r() - 0.5) * piece * 0.3;
      const cy = y + (r() - 0.5) * piece * 0.3;
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + r() * 0.5;
        const rad = piece * (0.32 + r() * 0.16);
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      const v = 222 + Math.floor(r() * 26);
      ctx.fillStyle = `rgb(${v + 6}, ${v - 4}, ${v - 26})`;
      ctx.fill();
    }
  }
  ctx.restore();
}

function blossom(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, r: Rand) {
  const petals = new Path2D();
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * Math.PI * 2;
    const px = x + Math.cos(a) * s * 0.55;
    const py = y + Math.sin(a) * s * 0.55;
    petals.ellipse(px, py, s * 0.5, s * 0.42, a, 0, Math.PI * 2);
  }
  eggshell(ctx, petals, x - s * 1.2, y - s * 1.2, s * 2.4, s * 2.4, Math.max(3, s * 0.18), r);
  // Gold stamens.
  ctx.fillStyle = "#c98d16";
  ctx.beginPath();
  ctx.arc(x, y, s * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f4d47a";
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rot;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * s * 0.3, y + Math.sin(a) * s * 0.3, s * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }
}

function branch(ctx: CanvasRenderingContext2D, w: number, h: number, L: Layout, r: Rand) {
  // One main branch from the lower left rising across the moon, with two side shoots,
  // in black lacquer that tapers like a brush stroke.
  const unit = Math.min(w, h);
  const stroke = (pts: [number, number][], width: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const t = i / (pts.length - 1);
      ctx.lineWidth = width * (1 - t * 0.75);
      ctx.beginPath();
      ctx.moveTo(pts[i][0], pts[i][1]);
      ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
      ctx.stroke();
    }
  };
  const curve = (x0: number, y0: number, x1: number, y1: number, bend: number, n = 28): [number, number][] => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = x0 + (x1 - x0) * t + Math.sin(t * Math.PI) * bend * 0.4;
      const y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * bend + Math.sin(t * 9) * unit * 0.004;
      pts.push([x, y]);
    }
    return pts;
  };
  ctx.strokeStyle = "#140507";
  ctx.lineCap = "round";
  const main = curve(L.moonX - L.moonR * 2.4, h * 1.02, L.moonX + L.moonR * 1.15, L.moonY - L.moonR * 0.75, unit * 0.12);
  stroke(main, unit * 0.034);
  const a = main[Math.floor(main.length * 0.45)];
  const shoot1 = curve(a[0], a[1], a[0] + L.moonR * 0.9, a[1] + L.moonR * 0.35, -unit * 0.05, 16);
  stroke(shoot1, unit * 0.016);
  const b = main[Math.floor(main.length * 0.7)];
  const shoot2 = curve(b[0], b[1], b[0] - L.moonR * 0.25, b[1] - L.moonR * 0.75, unit * 0.04, 14);
  stroke(shoot2, unit * 0.012);
  // A thin gold edge where light catches the lacquer of the branch.
  ctx.strokeStyle = "rgba(244, 194, 91, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  main.forEach(([x, y], i) => (i ? ctx.lineTo(x - 2, y - 2) : ctx.moveTo(x - 2, y - 2)));
  ctx.stroke();

  // Blossoms along the branches, larger near the moon, and buds at the tips.
  const spots = [
    ...[0.35, 0.52, 0.62, 0.78, 0.9, 1].map((t) => main[Math.floor((main.length - 1) * t)]),
    ...[0.6, 1].map((t) => shoot1[Math.floor((shoot1.length - 1) * t)]),
    ...[0.55, 1].map((t) => shoot2[Math.floor((shoot2.length - 1) * t)]),
  ];
  spots.forEach(([x, y], i) => {
    const s = unit * (0.028 + r() * 0.022) * (i % 3 === 2 ? 0.7 : 1);
    blossom(ctx, x + (r() - 0.5) * s, y + (r() - 0.5) * s, s, r() * Math.PI, r);
  });
}

function water(ctx: CanvasRenderingContext2D, w: number, h: number, r: Rand) {
  // A band of eggshell and gold dust low in the picture, like light on water.
  for (let i = 0; i < 220; i++) {
    const x = r() * w;
    const y = h * (0.82 + r() * 0.18);
    const s = 1 + r() * 3.5;
    ctx.fillStyle = r() > 0.75 ? `rgba(244, 196, 90, ${0.5 + r() * 0.4})` : `rgba(240, 228, 200, ${0.35 + r() * 0.4})`;
    ctx.beginPath();
    ctx.ellipse(x, y, s * 1.8, s * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, r: Rand) {
  const n = Math.floor((w * h) / 900);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.05)";
    ctx.fillRect(r() * w, r() * h, 1.5, 1.5);
  }
}

/** Paints the picture under the lacquer, in CSS pixels on a canvas already scaled for the screen. */
export function paintArt(ctx: CanvasRenderingContext2D, w: number, h: number): Layout {
  const r = rng(2027);
  const L = layoutFor(w, h);
  ground(ctx, w, h, r);
  goldLeafMoon(ctx, L, r);
  water(ctx, w, h, r);
  branch(ctx, w, h, L, r);
  grain(ctx, w, h, r);
  return L;
}

/** The black lacquer (sơn then) on top, with a faint sheen and specks of gold dust in it. */
export function paintLacquer(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const r = rng(88);
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#0c0507");
  g.addColorStop(0.55, "#170a0d");
  g.addColorStop(1, "#0a0405");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const sheen = ctx.createLinearGradient(0, h * 0.1, w, h * 0.6);
  sheen.addColorStop(0.35, "rgba(255,255,255,0)");
  sheen.addColorStop(0.5, "rgba(255,230,200,0.05)");
  sheen.addColorStop(0.65, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < Math.floor((w * h) / 6000); i++) {
    ctx.fillStyle = `rgba(232, 182, 74, ${0.15 + r() * 0.35})`;
    ctx.fillRect(r() * w, r() * h, 1 + r(), 1 + r());
  }
}

/** One stamp of the polishing stone: removes a soft round patch of lacquer. */
export function polish(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, strength: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `rgba(0,0,0,${strength})`);
  g.addColorStop(0.6, `rgba(0,0,0,${strength * 0.6})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

/** The path of the first polish the page does by itself: a sweep across the moon and the branch. */
export function introPath(w: number, h: number, L: Layout): [number, number][] {
  const pts: [number, number][] = [];
  const n = 150;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    // A spiral from the middle of the moon out to its rim, tight enough that the whole disc
    // comes up, then a stroke down the branch.
    const a = t * Math.PI * 2 * 3.2 - 0.6;
    const rad = L.moonR * (0.08 + 0.92 * t);
    pts.push([L.moonX + Math.cos(a) * rad, L.moonY + Math.sin(a) * rad]);
  }
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    pts.push([L.moonX - L.moonR * (0.6 + t * 1.8), L.moonY + L.moonR * (0.5 + t * 1.4)]);
  }
  return pts.map(([x, y]) => [Math.min(w, Math.max(0, x)), Math.min(h, Math.max(0, y))]);
}
