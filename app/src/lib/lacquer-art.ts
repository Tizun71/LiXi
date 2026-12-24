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
    ? { moonX: w * 0.68, moonY: h * 0.5, moonR: Math.min(w * 0.22, h * 0.32) }
    : { moonX: w * 0.6, moonY: h * 0.32, moonR: Math.min(w * 0.36, h * 0.2) };
}

/** The colours of a lacquer ground: the base layers, the patches polishing brings up, their rim. */
type Ground = { base: [string, string, string]; patches: string[]; rim: string };
const SON: Ground = { base: ["#7a0c17", "#9c111c", "#6a0a14"], patches: ["#a8141f", "#b51a22", "#8a0e1a", "#5e0912", "#c0261f"], rim: "#e4553a" };

function ground(ctx: CanvasRenderingContext2D, w: number, h: number, r: Rand, pal: Ground = SON) {
  // Son (vermilion) laid flat over cánh gián (deep red-brown). Polishing goes through the top
  // layer unevenly, so the ground shows flat areas of slightly different reds with crisp,
  // sanded edges, not soft clouds.
  const g = ctx.createLinearGradient(0, 0, w * 0.3, h);
  g.addColorStop(0, pal.base[0]);
  g.addColorStop(0.5, pal.base[1]);
  g.addColorStop(1, pal.base[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const reds = pal.patches;
  for (let i = 0; i < 26; i++) {
    const cx = r() * w;
    const cy = r() * h;
    const rx = (0.06 + r() * 0.22) * w;
    const ry = rx * (0.3 + r() * 0.5);
    const tilt = (r() - 0.5) * 0.6;
    ctx.beginPath();
    const n = 9 + Math.floor(r() * 6);
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2;
      const f = 0.7 + r() * 0.35;
      const px = Math.cos(t) * rx * f;
      const py = Math.sin(t) * ry * f;
      ctx[k ? "lineTo" : "moveTo"](cx + px * Math.cos(tilt) - py * Math.sin(tilt), cy + px * Math.sin(tilt) + py * Math.cos(tilt));
    }
    ctx.closePath();
    ctx.globalAlpha = 0.35 + r() * 0.4;
    ctx.fillStyle = reds[Math.floor(r() * reds.length)];
    ctx.fill();
    // The sanded rim of each patch catches a little light.
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Fine scratches from the polishing stone, all running roughly the same way.
  ctx.strokeStyle = "rgba(255, 190, 160, 0.06)";
  ctx.lineWidth = 0.6;
  for (let i = 0; i < Math.floor((w * h) / 2500); i++) {
    const x = r() * w;
    const y = r() * h;
    const l = 6 + r() * 26;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + l, y + l * (0.18 + (r() - 0.5) * 0.1));
    ctx.stroke();
  }
  // Darker toward the edges, where the polish has not reached.
  const v = ctx.createRadialGradient(w * 0.6, h * 0.5, Math.min(w, h) * 0.3, w * 0.6, h * 0.5, Math.max(w, h) * 0.8);
  v.addColorStop(0, "rgba(20,0,4,0)");
  v.addColorStop(1, "rgba(20,0,4,0.55)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

/** A straight edge torn by hand: the line from a to b with small random jags along it. */
function tornEdge(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, jag: number, r: Rand) {
  const n = 6 + Math.floor(r() * 5);
  const nx = -(by - ay);
  const ny = bx - ax;
  const len = Math.hypot(nx, ny) || 1;
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    const off = k === n ? 0 : (r() - 0.5) * jag;
    ctx.lineTo(ax + (bx - ax) * t + (nx / len) * off, ay + (by - ay) * t + (ny / len) * off);
  }
}

/**
 * Leaf laid over a disc, or over any shape when one is given (then R is how far the shape
 * reaches from the centre, so the sheets cover it).
 */
function goldLeafMoon(ctx: CanvasRenderingContext2D, L: Layout, r: Rand, silver = false, shape?: Path2D) {
  const { moonX: x, moonY: y, moonR: R } = L;
  ctx.save();
  if (shape) ctx.clip(shape);
  else {
    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI * 2);
    ctx.clip();
  }
  // A dull gold bed first, so gaps between sheets read as thinner leaf, not holes.
  ctx.fillStyle = silver ? "#8b8a84" : "#a8781c";
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
  // Sheets of leaf laid by hand in rough rows: each row starts at a different place, sheets
  // differ a little in size, sit a little crooked and overlap their neighbours unevenly, and
  // their edges are torn rather than cut. Laid in a shuffled order so overlaps go both ways.
  const size = R / 2.3;
  const sheets: [number, number, number, number, number][] = [];
  for (let row = -3; row <= 3; row++) {
    const shift = (r() - 0.5) * size;
    for (let col = -4; col <= 4; col++) {
      const sw = size * (0.95 + r() * 0.25);
      const sh = size * (0.9 + r() * 0.2);
      sheets.push([x + col * size * 0.88 + shift + (r() - 0.5) * size * 0.1, y + row * size * 0.86 + (r() - 0.5) * size * 0.1, sw, sh, (r() - 0.5) * 0.09]);
    }
  }
  for (let i = sheets.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [sheets[i], sheets[j]] = [sheets[j], sheets[i]];
  }
  for (const [sx, sy, sw, sh, rot] of sheets) {
    if (Math.hypot(sx - x, sy - y) > R + size) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    const jag = size * 0.035;
    ctx.beginPath();
    ctx.moveTo(-sw / 2, -sh / 2);
    tornEdge(ctx, -sw / 2, -sh / 2, sw / 2, -sh / 2, jag, r);
    tornEdge(ctx, sw / 2, -sh / 2, sw / 2, sh / 2, jag, r);
    tornEdge(ctx, sw / 2, sh / 2, -sw / 2, sh / 2, jag, r);
    tornEdge(ctx, -sw / 2, sh / 2, -sw / 2, -sh / 2, jag, r);
    ctx.closePath();
    // Each sheet takes the light at its own angle: a few go pale, a few go deep.
    const tone = r();
    // Silver leaf (bạc) where a design calls for it, otherwise gold.
    const hi = silver ? (tone > 0.6 ? "#f6f5ef" : "#dedcd4") : tone > 0.8 ? "#fff0b8" : tone > 0.35 ? "#f6d77e" : "#e9c25e";
    const lo = silver ? (tone > 0.5 ? "#a8a69e" : "#8f8d86") : tone > 0.85 ? "#d9a63a" : tone > 0.3 ? "#c99430" : "#b47f22";
    const a = r() * Math.PI * 2;
    const g = ctx.createLinearGradient(Math.cos(a) * sw * 0.6, Math.sin(a) * sh * 0.6, -Math.cos(a) * sw * 0.6, -Math.sin(a) * sh * 0.6);
    g.addColorStop(0, hi);
    g.addColorStop(0.55 + r() * 0.2, lo);
    g.addColorStop(1, hi);
    ctx.fillStyle = g;
    ctx.shadowColor = "rgba(90, 50, 5, 0.45)";
    ctx.shadowBlur = 1.5;
    ctx.fill();
    ctx.shadowColor = "transparent";
    // A bright lip where the torn edge lifts.
    ctx.strokeStyle = "rgba(255, 246, 210, 0.35)";
    ctx.lineWidth = 0.7;
    ctx.stroke();
    // Crinkles in some sheets, where the leaf folded as it was laid.
    if (r() > 0.55) {
      ctx.strokeStyle = `rgba(${r() > 0.5 ? "255, 250, 225, 0.4" : "120, 75, 10, 0.3"})`;
      ctx.lineWidth = 0.6;
      for (let k = 0; k < 2 + Math.floor(r() * 3); k++) {
        let px = (r() - 0.5) * sw * 0.8;
        let py = (r() - 0.5) * sh * 0.8;
        const dir = r() * Math.PI;
        ctx.beginPath();
        ctx.moveTo(px, py);
        for (let m = 0; m < 5; m++) {
          px += Math.cos(dir + (r() - 0.5) * 0.9) * sw * 0.07;
          py += Math.sin(dir + (r() - 0.5) * 0.9) * sw * 0.07;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // A few small tears where the red lacquer under the leaf shows through.
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * R * 0.9;
    const tx = x + Math.cos(a) * d;
    const ty = y + Math.sin(a) * d;
    const ts = R * (0.008 + r() * 0.018);
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const b = (k / 6) * Math.PI * 2;
      const rr = ts * (0.4 + r() * 0.9);
      ctx[k ? "lineTo" : "moveTo"](tx + Math.cos(b) * rr * 1.6, ty + Math.sin(b) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = r() > 0.4 ? "#5a0d12" : "#2a0808";
    ctx.fill();
  }
  if (shape) {
    // A dark edge where lacquer meets leaf, along the shape's outline.
    ctx.strokeStyle = "rgba(70, 10, 5, 0.55)";
    ctx.lineWidth = Math.max(2, R * 0.05);
    ctx.stroke(shape);
  } else {
    const rim = ctx.createRadialGradient(x, y, R * 0.72, x, y, R);
    rim.addColorStop(0, "rgba(0,0,0,0)");
    rim.addColorStop(1, "rgba(70, 10, 5, 0.4)");
    ctx.fillStyle = rim;
    ctx.fillRect(x - R, y - R, R * 2, R * 2);
  }
  // Light caught across the leaf.
  const sheen = ctx.createLinearGradient(x - R, y - R, x + R, y + R);
  sheen.addColorStop(0.3, "rgba(255,255,255,0)");
  sheen.addColorStop(0.46, "rgba(255,248,220,0.28)");
  sheen.addColorStop(0.62, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
  ctx.restore();
}

/**
 * Crushed eggshell, as inlaid in lacquer: the shell is pressed onto wet lacquer and breaks into
 * angular pieces that stay tight against each other, with fine black lines of lacquer between,
 * like the crazing on old porcelain. Built from a jittered lattice so neighbours share edges,
 * some cells split in two, each piece pulled in a hair from its neighbours.
 */
function eggshell(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  piece: number,
  r: Rand,
  tint: [number, number, number] = [0, 0, 0],
) {
  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = "#1a0606";
  ctx.fillRect(bx, by, bw, bh);
  const cols = Math.ceil(bw / piece) + 1;
  const rows = Math.ceil(bh / piece) + 1;
  const pts: [number, number][][] = [];
  for (let j = 0; j <= rows; j++) {
    pts.push([]);
    for (let i = 0; i <= cols; i++) pts[j].push([bx + (i + (r() - 0.5) * 0.7) * piece, by + (j + (r() - 0.5) * 0.7) * piece]);
  }
  const gap = Math.max(0.5, piece * 0.07);
  const shard = (poly: [number, number][]) => {
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
    const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    ctx.beginPath();
    poly.forEach(([px, py], k) => {
      const d = Math.hypot(px - cx, py - cy) || 1;
      const f = Math.max(0, (d - gap) / d);
      ctx[k ? "lineTo" : "moveTo"](cx + (px - cx) * f, cy + (py - cy) * f);
    });
    ctx.closePath();
    // Shell varies from chalk white to ivory; a few pieces sit lower and take a little lacquer.
    const v = 214 + Math.floor(r() * 34);
    const warm = r() * 18;
    // Shell can be stained with lacquer before it is laid: a tint shifts every piece alike.
    const [tr, tg, tb] = tint;
    ctx.fillStyle =
      r() > 0.92 ? `rgb(${v - 40 + tr}, ${v - 52 + tg}, ${v - 70 + tb})` : `rgb(${v + 4 + tr}, ${v - 2 - warm * 0.3 + tg}, ${v - 18 - warm + tb})`;
    ctx.fill();
  };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = pts[j][i];
      const b = pts[j][i + 1];
      const c = pts[j + 1][i + 1];
      const d = pts[j + 1][i];
      const roll = r();
      if (roll < 0.3) {
        shard([a, b, c]);
        shard([a, c, d]);
      } else if (roll < 0.55) {
        shard([a, b, d]);
        shard([b, c, d]);
      } else shard([a, b, c, d]);
    }
  ctx.restore();
}

function blossom(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, r: Rand, tint?: [number, number, number]) {
  const petals = new Path2D();
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * Math.PI * 2;
    const px = x + Math.cos(a) * s * 0.55;
    const py = y + Math.sin(a) * s * 0.55;
    petals.ellipse(px, py, s * 0.5, s * 0.42, a, 0, Math.PI * 2);
  }
  eggshell(ctx, petals, x - s * 1.2, y - s * 1.2, s * 2.4, s * 2.4, Math.max(4, s * 0.24), r, tint);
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
  // Water low in the picture: long flat strokes of gold leaf dust and crushed eggshell, laid in
  // bands the way lacquer painters show ripples, thinning out toward the top.
  for (let i = 0; i < 26; i++) {
    const y = h * (0.8 + Math.pow(r(), 0.7) * 0.19);
    const x = r() * w * 0.9;
    const len = w * (0.08 + r() * 0.28);
    ctx.strokeStyle = r() > 0.4 ? `rgba(232, 182, 74, ${0.35 + r() * 0.35})` : `rgba(236, 224, 196, ${0.25 + r() * 0.3})`;
    ctx.lineWidth = 1 + r() * 2.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + len * 0.3, y - 3, x + len * 0.7, y + 3, x + len, y);
    ctx.stroke();
  }
  for (let i = 0; i < 520; i++) {
    const y = h * (0.78 + Math.pow(r(), 0.6) * 0.22);
    const x = r() * w;
    const s = 0.8 + r() * 2.6;
    ctx.fillStyle = r() > 0.6 ? `rgba(244, 196, 90, ${0.45 + r() * 0.45})` : `rgba(240, 228, 200, ${0.3 + r() * 0.45})`;
    ctx.beginPath();
    ctx.moveTo(x - s * 1.6, y);
    ctx.lineTo(x - s * 0.2, y - s * 0.55);
    ctx.lineTo(x + s * 1.7, y + r() * s * 0.3);
    ctx.lineTo(x + s * 0.1, y + s * 0.5);
    ctx.closePath();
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
  // A fairly firm edge, as a stone leaves: full strength over most of the patch.
  g.addColorStop(0, `rgba(0,0,0,${strength})`);
  g.addColorStop(0.84, `rgba(0,0,0,${strength})`);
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
  // Passes over the red ground and the water, worked in small circles the way a hand moves the
  // polishing stone, rather than in straight bands.
  const rr = Math.min(w, h) * 0.04;
  for (const [x0, y0, x1, y1] of [
    [0.96, 0.14, 0.5, 0.2],
    [0.94, 0.66, 0.55, 0.72],
    [0.06, 0.86, 0.96, 0.84],
    [0.96, 0.94, 0.06, 0.95],
    [0.04, 0.12, 0.3, 0.08],
  ] as const) {
    const len = Math.hypot((x1 - x0) * w, (y1 - y0) * h);
    const loops = Math.max(3, Math.round(len / (rr * 1.3)));
    const n = loops * 10;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = t * loops * Math.PI * 2;
      pts.push([w * (x0 + (x1 - x0) * t) + Math.cos(a) * rr, h * (y0 + (y1 - y0) * t) + Math.sin(a) * rr * 0.8]);
    }
  }
  return pts.map(([x, y]) => [Math.min(w, Math.max(0, x)), Math.min(h, Math.max(0, y))]);
}

const DAO: Ground = { base: ["#7c0f30", "#a3194a", "#6a0b28"], patches: ["#b8235a", "#c4306a", "#8e1238", "#5e0a22", "#d24a7a"], rim: "#f07aa0" };
const CANH_GIAN: Ground = { base: ["#3e140c", "#5a1e10", "#2e0e08"], patches: ["#6b2414", "#7a2c16", "#4a170c", "#2a0a06", "#8a3a1c"], rim: "#c46a3a" };
const XANH: Ground = { base: ["#0b2a2e", "#11393f", "#082024"], patches: ["#15474e", "#1b555c", "#0e3439", "#061a1d", "#226068"], rim: "#5fb3b8" };

/** The red seal a design carries on its coat and in its picture. */
export const PLAQUE_SEAL = ["Lộc", "Lộc", "Mùi", "Hỷ", "Vui"] as const;

/** A carved red seal with an ivory line inside and one character or word. */
function seal(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, text: string, serif: string, rot = -0.06) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = "#b3121f";
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.strokeStyle = "rgba(255, 241, 214, 0.85)";
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.strokeRect(-s / 2 + s * 0.09, -s / 2 + s * 0.09, s * 0.82, s * 0.82);
  ctx.fillStyle = "#fff1d6";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${s * (text.length > 2 ? 0.34 : 0.42)}px ${serif}`;
  ctx.fillText(text, 0, s * 0.03);
  ctx.restore();
}

/** A black lacquer twig with a gold edge, from (x0, y0) bending toward (x1, y1). */
function twig(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, width: number) {
  ctx.lineCap = "round";
  for (const [color, wdt] of [
    ["rgba(232, 182, 74, 0.7)", width + 2],
    ["#140708", width],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wdt;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2 + (y1 - y0) * 0.2, (y0 + y1) / 2 - (x1 - x0) * 0.2, x1, y1);
    ctx.stroke();
  }
}

/** The amount in black lacquer on leaf, fitted to a width, with the token's code under it. */
function writeAmount(ctx: CanvasRenderingContext2D, x: number, y: number, room: number, max: number, amount: string, code: string, serif: string) {
  if (!amount && !code) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = max;
  ctx.font = `700 ${size}px ${serif}`;
  const wide = ctx.measureText(amount).width;
  if (wide > room) {
    size *= room / wide;
    ctx.font = `700 ${size}px ${serif}`;
  }
  ctx.fillStyle = "#140608";
  ctx.shadowColor = "rgba(255, 240, 200, 0.55)";
  ctx.shadowOffsetY = 1.5;
  ctx.fillText(amount, x, y - size * 0.08);
  ctx.font = `600 ${Math.max(12, max * 0.2)}px ${serif}`;
  ctx.fillText(code, x, y + size * 0.55);
  ctx.restore();
}

/**
 * A goat in profile, facing left, standing: the outline in unit space scaled by s from its top
 * left corner. Body, neck, head and legs make one shape for the eggshell; the horns are drawn
 * apart in gold. Drawn in the plain, rounded way of folk prints (a goat on a hilltop is a
 * common Tết picture), not after any one painting.
 */
function goatShape(x: number, y: number, s: number): Path2D {
  const P = (u: number, v: number): [number, number] => [x + u * s, y + v * s];
  const g = new Path2D();
  // Body.
  g.moveTo(...P(0.24, 0.38));
  g.bezierCurveTo(...P(0.4, 0.3), ...P(0.72, 0.29), ...P(0.86, 0.33));
  g.bezierCurveTo(...P(0.97, 0.36), ...P(0.98, 0.52), ...P(0.9, 0.6));
  g.bezierCurveTo(...P(0.75, 0.66), ...P(0.42, 0.66), ...P(0.3, 0.62));
  g.bezierCurveTo(...P(0.2, 0.6), ...P(0.18, 0.46), ...P(0.24, 0.38));
  g.closePath();
  // Neck and head.
  g.moveTo(...P(0.22, 0.44));
  g.lineTo(...P(0.32, 0.36));
  g.bezierCurveTo(...P(0.27, 0.26), ...P(0.22, 0.16), ...P(0.19, 0.09));
  g.lineTo(...P(0.08, 0.06));
  g.bezierCurveTo(...P(0.03, 0.09), ...P(-0.02, 0.17), ...P(0.0, 0.22));
  g.lineTo(...P(0.06, 0.24));
  g.bezierCurveTo(...P(0.11, 0.24), ...P(0.13, 0.3), ...P(0.14, 0.36));
  g.closePath();
  // Beard.
  g.moveTo(...P(0.03, 0.22));
  g.lineTo(...P(0.09, 0.24));
  g.lineTo(...P(0.05, 0.35));
  g.closePath();
  // Ear.
  g.moveTo(...P(0.17, 0.1));
  g.bezierCurveTo(...P(0.24, 0.1), ...P(0.29, 0.13), ...P(0.3, 0.16));
  g.bezierCurveTo(...P(0.25, 0.17), ...P(0.2, 0.15), ...P(0.17, 0.13));
  g.closePath();
  // Legs, the near pair a touch forward.
  for (const [u, top] of [
    [0.27, 0.58],
    [0.35, 0.6],
    [0.77, 0.6],
    [0.85, 0.57],
  ] as const) {
    g.moveTo(...P(u, top));
    g.lineTo(...P(u + 0.045, top));
    g.lineTo(...P(u + 0.04, 0.9));
    g.lineTo(...P(u + 0.005, 0.9));
    g.closePath();
  }
  // Tail.
  g.moveTo(...P(0.92, 0.38));
  g.bezierCurveTo(...P(0.97, 0.33), ...P(1.0, 0.28), ...P(0.99, 0.25));
  g.bezierCurveTo(...P(0.95, 0.29), ...P(0.92, 0.33), ...P(0.89, 0.36));
  g.closePath();
  return g;
}

function goat(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, r: Rand) {
  const shape = goatShape(x, y, s);
  const U = (u: number) => x + u * s;
  const V = (v: number) => y + v * s;
  eggshell(ctx, shape, x - s * 0.05, y - s * 0.05, s * 1.1, s, Math.max(4, s * 0.045), r);
  ctx.save();
  ctx.clip(shape);
  // Volume as lacquer painters give it: the shell under the belly and down the legs takes a
  // wash of brown lacquer, the back and the shoulder stay bright.
  const shade = ctx.createLinearGradient(0, V(0.3), 0, V(0.9));
  shade.addColorStop(0, "rgba(60, 22, 10, 0)");
  shade.addColorStop(0.45, "rgba(60, 22, 10, 0.18)");
  shade.addColorStop(1, "rgba(60, 22, 10, 0.5)");
  ctx.fillStyle = shade;
  ctx.fillRect(x - s * 0.1, y - s * 0.1, s * 1.2, s * 1.1);
  const light = ctx.createRadialGradient(U(0.5), V(0.36), 0, U(0.5), V(0.36), s * 0.3);
  light.addColorStop(0, "rgba(255, 250, 235, 0.3)");
  light.addColorStop(1, "rgba(255, 250, 235, 0)");
  ctx.fillStyle = light;
  ctx.fillRect(x - s * 0.1, y - s * 0.1, s * 1.2, s * 1.1);
  // Fur: short hooked strokes of black lacquer, combed back along the body and down the flank.
  ctx.strokeStyle = "rgba(30, 10, 8, 0.45)";
  ctx.lineWidth = Math.max(0.6, s * 0.0045);
  ctx.lineCap = "round";
  for (let i = 0; i < 140; i++) {
    const u = 0.24 + r() * 0.7;
    const v = 0.32 + r() * 0.3;
    const len = s * (0.02 + r() * 0.025);
    const ang = 0.5 + (v - 0.32) * 2.5 + (r() - 0.5) * 0.5;
    ctx.beginPath();
    ctx.moveTo(U(u), V(v));
    ctx.quadraticCurveTo(U(u) + Math.cos(ang) * len * 0.6, V(v) + Math.sin(ang) * len * 0.3, U(u) + Math.cos(ang) * len, V(v) + Math.sin(ang) * len);
    ctx.stroke();
  }
  // Contours of shoulder and haunch.
  ctx.strokeStyle = "rgba(30, 10, 8, 0.6)";
  ctx.lineWidth = Math.max(0.8, s * 0.006);
  ctx.beginPath();
  ctx.moveTo(U(0.3), V(0.4));
  ctx.quadraticCurveTo(U(0.38), V(0.5), U(0.34), V(0.62));
  ctx.moveTo(U(0.82), V(0.36));
  ctx.quadraticCurveTo(U(0.74), V(0.48), U(0.8), V(0.62));
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "rgba(20, 6, 8, 0.9)";
  ctx.lineWidth = Math.max(1, s * 0.008);
  ctx.stroke(shape);
  // A long beard of fine strands.
  ctx.lineCap = "round";
  for (let k = 0; k < 6; k++) {
    const sx = U(0.035 + k * 0.009);
    const ex = U(0.02 + k * 0.012 + (r() - 0.5) * 0.01);
    const ey = V(0.36 + r() * 0.06);
    ctx.strokeStyle = "rgba(20, 6, 8, 0.85)";
    ctx.lineWidth = Math.max(1.2, s * 0.011);
    ctx.beginPath();
    ctx.moveTo(sx, V(0.22));
    ctx.quadraticCurveTo(sx - s * 0.01, V(0.3), ex, ey);
    ctx.stroke();
    ctx.strokeStyle = "#efe6d4";
    ctx.lineWidth = Math.max(0.6, s * 0.006);
    ctx.stroke();
  }
  // Horns sweeping back in gold leaf, ridged across.
  const horn = (dx: number, wdt: number) => {
    const p0 = [U(0.1 + dx), V(0.07)];
    const p1 = [U(0.16 + dx), V(-0.1)];
    const p2 = [U(0.36 + dx), V(-0.1)];
    const p3 = [U(0.38 + dx), V(0.06)];
    const grad = ctx.createLinearGradient(x, y, x + s * 0.4, y);
    grad.addColorStop(0, "#fff0b8");
    grad.addColorStop(0.5, "#d9a63a");
    grad.addColorStop(1, "#f6d77e");
    ctx.strokeStyle = grad;
    ctx.lineWidth = wdt;
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
    ctx.stroke();
    ctx.strokeStyle = "rgba(110, 60, 8, 0.7)";
    ctx.lineWidth = Math.max(0.6, s * 0.004);
    for (let k = 1; k < 9; k++) {
      const t = k / 9;
      const mt = 1 - t;
      const bx = mt ** 3 * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t ** 3 * p3[0];
      const by = mt ** 3 * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t ** 3 * p3[1];
      const tx = 3 * mt * mt * (p1[0] - p0[0]) + 6 * mt * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
      const ty = 3 * mt * mt * (p1[1] - p0[1]) + 6 * mt * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
      const n = Math.hypot(tx, ty) || 1;
      const half = wdt * 0.45 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.moveTo(bx - (ty / n) * half, by + (tx / n) * half);
      ctx.lineTo(bx + (ty / n) * half, by - (tx / n) * half);
      ctx.stroke();
    }
  };
  ctx.lineCap = "round";
  horn(0.03, s * 0.026);
  horn(0, s * 0.036);
  // The eye, with a point of light.
  ctx.fillStyle = "#140608";
  ctx.beginPath();
  ctx.ellipse(U(0.1), V(0.12), s * 0.016, s * 0.011, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f6d77e";
  ctx.beginPath();
  ctx.arc(U(0.104), V(0.117), s * 0.004, 0, Math.PI * 2);
  ctx.fill();
  // Nostril and mouth.
  ctx.strokeStyle = "rgba(20, 6, 8, 0.8)";
  ctx.lineWidth = Math.max(0.8, s * 0.005);
  ctx.beginPath();
  ctx.moveTo(U(0.012), V(0.19));
  ctx.lineTo(U(0.03), V(0.195));
  ctx.stroke();
  // Hooves in black lacquer.
  ctx.fillStyle = "#140608";
  for (const u of [0.27, 0.35, 0.77, 0.85]) ctx.fillRect(U(u + 0.003), V(0.86), s * 0.045, s * 0.04);
}

/** A tall candle of red lacquer with a gold rim and a flame of gold leaf. */
function candle(ctx: CanvasRenderingContext2D, x: number, y: number, cw: number, ch: number) {
  const body = ctx.createLinearGradient(x - cw / 2, 0, x + cw / 2, 0);
  body.addColorStop(0, "#7d0b16");
  body.addColorStop(0.45, "#c81a26");
  body.addColorStop(1, "#6a0912");
  ctx.fillStyle = body;
  ctx.fillRect(x - cw / 2, y, cw, ch);
  ctx.strokeStyle = "rgba(232, 182, 74, 0.85)";
  ctx.lineWidth = Math.max(1, cw * 0.06);
  ctx.strokeRect(x - cw / 2, y, cw, ch);
  // Gold bands near the top and the foot.
  ctx.fillStyle = "rgba(232, 182, 74, 0.8)";
  ctx.fillRect(x - cw / 2, y + ch * 0.12, cw, ch * 0.03);
  ctx.fillRect(x - cw / 2, y + ch * 0.85, cw, ch * 0.03);
  const glow = ctx.createRadialGradient(x, y - cw * 0.9, 0, x, y - cw * 0.9, cw * 2.2);
  glow.addColorStop(0, "rgba(255, 214, 120, 0.45)");
  glow.addColorStop(1, "rgba(255, 214, 120, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - cw * 2.5, y - cw * 3.2, cw * 5, cw * 5);
  const flame = ctx.createLinearGradient(x, y - cw * 1.8, x, y);
  flame.addColorStop(0, "#fff3c4");
  flame.addColorStop(1, "#d9a63a");
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(x, y - cw * 1.8);
  ctx.bezierCurveTo(x + cw * 0.55, y - cw * 0.9, x + cw * 0.45, y - cw * 0.1, x, y - cw * 0.05);
  ctx.bezierCurveTo(x - cw * 0.45, y - cw * 0.1, x - cw * 0.55, y - cw * 0.9, x, y - cw * 1.8);
  ctx.fill();
}

/** An eggshell shard of a given stain, for confetti. */
function shard(ctx: CanvasRenderingContext2D, cx: number, cy: number, sz: number, r: Rand, tint: [number, number, number]) {
  const p = new Path2D();
  const n = 4 + Math.floor(r() * 2);
  for (let k = 0; k < n; k++) {
    const b = (k / n) * Math.PI * 2 + r() * 0.6;
    const rr = sz * (0.6 + r() * 0.5);
    if (k) p.lineTo(cx + Math.cos(b) * rr, cy + Math.sin(b) * rr);
    else p.moveTo(cx + Math.cos(b) * rr, cy + Math.sin(b) * rr);
  }
  p.closePath();
  eggshell(ctx, p, cx - sz * 1.2, cy - sz * 1.2, sz * 2.4, sz * 2.4, Math.max(3, sz * 0.5), r, tint);
}

/**
 * The opened envelope as a small lacquer plaque, one picture per design, each with its own
 * shape of leaf where the amount is written in black lacquer:
 * - 0 mai: son ground, a full moon of gold leaf, apricot blossoms of white eggshell.
 * - 1 đào: rose son ground, a branch of peach blossom in shell stained pink across the top,
 *   the amount on a gold-leaf fan below.
 * - 2 Mùi: cánh gián ground, a goat of eggshell with gold horns on a black hill under a gold
 *   crescent, the amount on a band of gold leaf across the hill.
 * - 3 cưới: son ground, two red candles with gold flames either side of a silver-leaf diamond
 *   with the amount, as wedding papers and altars pair them, and the seal Hỷ above.
 * - 4 sinh nhật: deep green-blue lacquer, a ribbon of gold leaf across with the amount, and
 *   eggshell confetti in three stains.
 * It lies under a coat that the recipient polishes away (paintPlaqueCoat).
 */
export function paintPlaque(ctx: CanvasRenderingContext2D, w: number, h: number, amount: string, code: string, serif: string, design = 0) {
  const r = rng(1313 + design * 17);
  ground(ctx, w, h, r, [SON, DAO, CANH_GIAN, SON, XANH][design] ?? SON);
  const m = Math.min(w, h);
  if (design === 1) {
    // A peach branch across the top, then a fan of gold leaf rising from the foot.
    twig(ctx, -w * 0.02, h * 0.42, w * 0.6, h * 0.08, Math.max(3, w * 0.03));
    twig(ctx, w * 0.3, h * 0.24, w * 1.02, h * 0.3, Math.max(3, w * 0.024));
    const pink: [number, number, number] = [10, -48, -30];
    for (const [x, y, sz, rot] of [
      [w * 0.12, h * 0.33, w * 0.08, 0.2],
      [w * 0.3, h * 0.2, w * 0.1, 1.2],
      [w * 0.47, h * 0.12, w * 0.075, 2.1],
      [w * 0.62, h * 0.26, w * 0.09, 0.7],
      [w * 0.82, h * 0.29, w * 0.07, 2.6],
      [w * 0.95, h * 0.24, w * 0.05, 1.6],
      [w * 0.22, h * 0.08, w * 0.05, 0.4],
    ] as const)
      blossom(ctx, x, y, sz, rot, r, pink);
    const fx = w / 2;
    const fy = h * 0.95;
    const R = m * 0.5;
    const fan = new Path2D();
    fan.moveTo(fx - R, fy);
    fan.arc(fx, fy, R, Math.PI, Math.PI * 2);
    fan.lineTo(fx + R * 0.22, fy);
    fan.arc(fx, fy, R * 0.22, 0, Math.PI, true);
    fan.closePath();
    goldLeafMoon(ctx, { moonX: fx, moonY: fy - R * 0.5, moonR: R * 1.1 }, r, false, fan);
    // The fan's ribs.
    ctx.strokeStyle = "rgba(110, 60, 8, 0.4)";
    ctx.lineWidth = 1;
    for (let k = 1; k < 10; k++) {
      const a = Math.PI + (k / 10) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(fx + Math.cos(a) * R * 0.22, fy + Math.sin(a) * R * 0.22);
      ctx.lineTo(fx + Math.cos(a) * R, fy + Math.sin(a) * R);
      ctx.stroke();
    }
    writeAmount(ctx, fx, fy - R * 0.6, R * 1.2, R * 0.42, amount, code, serif);
  } else if (design === 2) {
    // A gold crescent, a black hill with a gilded crest, the goat on top.
    const moon = new Path2D();
    moon.arc(w * 0.8, h * 0.16, m * 0.12, 0, Math.PI * 2);
    const bite = new Path2D();
    bite.arc(w * 0.85, h * 0.13, m * 0.1, 0, Math.PI * 2);
    ctx.save();
    ctx.clip(moon);
    goldLeafMoon(ctx, { moonX: w * 0.8, moonY: h * 0.16, moonR: m * 0.12 }, r);
    ctx.fillStyle = CANH_GIAN.base[1];
    ctx.fill(bite);
    ctx.restore();
    const hill = new Path2D();
    hill.moveTo(0, h * 0.62);
    hill.bezierCurveTo(w * 0.25, h * 0.5, w * 0.55, h * 0.5, w, h * 0.6);
    hill.lineTo(w, h);
    hill.lineTo(0, h);
    hill.closePath();
    ctx.fillStyle = "#140708";
    ctx.fill(hill);
    ctx.strokeStyle = "rgba(232, 182, 74, 0.8)";
    ctx.lineWidth = Math.max(1.5, m * 0.008);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.bezierCurveTo(w * 0.25, h * 0.5, w * 0.55, h * 0.5, w, h * 0.6);
    ctx.stroke();
    goat(ctx, w * 0.2, h * 0.17, w * 0.56, r);
    const band = new Path2D();
    band.rect(w * 0.12, h * 0.66, w * 0.76, h * 0.22);
    goldLeafMoon(ctx, { moonX: w / 2, moonY: h * 0.77, moonR: w * 0.42 }, r, false, band);
    writeAmount(ctx, w / 2, h * 0.765, w * 0.64, h * 0.13, amount, code, serif);
  } else if (design === 3) {
    // Two candles either side of a silver diamond, the seal above.
    candle(ctx, w * 0.13, h * 0.3, w * 0.09, h * 0.55);
    candle(ctx, w * 0.87, h * 0.3, w * 0.09, h * 0.55);
    const cx = w / 2;
    const cy = h * 0.56;
    const d = m * 0.34;
    const diamond = new Path2D();
    diamond.moveTo(cx, cy - d);
    diamond.lineTo(cx + d, cy);
    diamond.lineTo(cx, cy + d);
    diamond.lineTo(cx - d, cy);
    diamond.closePath();
    goldLeafMoon(ctx, { moonX: cx, moonY: cy, moonR: d * 1.05 }, r, true, diamond);
    ctx.strokeStyle = "rgba(232, 182, 74, 0.85)";
    ctx.lineWidth = Math.max(1, m * 0.006);
    ctx.stroke(diamond);
    for (const [x, y, sz, rot] of [
      [w * 0.2, h * 0.92, w * 0.05, 0.6],
      [w * 0.8, h * 0.92, w * 0.05, 2],
    ] as const)
      blossom(ctx, x, y, sz, rot, r);
    writeAmount(ctx, cx, cy, d * 1.15, d * 0.42, amount, code, serif);
  } else if (design === 4) {
    // A ribbon of gold leaf bowed across the middle, swallow-tailed at both ends.
    const y0 = h * 0.5;
    const th = h * 0.2;
    const x0 = w * 0.04;
    const x1 = w * 0.96;
    const bend = h * 0.06;
    const ribbon = new Path2D();
    ribbon.moveTo(x0, y0 - th / 2);
    ribbon.quadraticCurveTo(w / 2, y0 - th / 2 - bend, x1, y0 - th / 2);
    ribbon.lineTo(x1 - w * 0.06, y0);
    ribbon.lineTo(x1, y0 + th / 2);
    ribbon.quadraticCurveTo(w / 2, y0 + th / 2 - bend, x0, y0 + th / 2);
    ribbon.lineTo(x0 + w * 0.06, y0);
    ribbon.closePath();
    goldLeafMoon(ctx, { moonX: w / 2, moonY: y0, moonR: w * 0.55 }, r, false, ribbon);
    const stains: [number, number, number][] = [
      [0, 0, 0],
      [10, -48, -30],
      [6, -20, -90],
    ];
    for (let i = 0; i < 34; i++) {
      const cx = 12 + r() * (w - 24);
      const cy = 12 + r() * (h - 24);
      // Keep clear of the ribbon and the seal.
      if (Math.abs(cy - y0 + bend * 0.5) < th * 0.75) continue;
      if (cx > w * 0.72 && cy > h * 0.8) continue;
      shard(ctx, cx, cy, w * (0.022 + r() * 0.03), r, stains[i % 3]);
    }
    writeAmount(ctx, w / 2, y0 - bend * 0.5, w * 0.62, th * 0.62, amount, code, serif);
  } else {
    const L: Layout = { moonX: w / 2, moonY: h * 0.46, moonR: m * 0.38 };
    goldLeafMoon(ctx, L, r);
    for (const [x, y, sz, rot] of [
      [w * 0.14, h * 0.12, w * 0.07, 0.3],
      [w * 0.86, h * 0.84, w * 0.08, 1.1],
      [w * 0.22, h * 0.88, w * 0.05, 2],
      [w * 0.8, h * 0.1, w * 0.045, 0.8],
    ] as const)
      blossom(ctx, x, y, sz, rot, r);
    writeAmount(ctx, L.moonX, L.moonY, L.moonR * 1.6, L.moonR * 0.78, amount, code, serif);
  }
  // Each design's seal, where nothing else sits.
  if (design === 2) seal(ctx, w * 0.12, h * 0.1, m * 0.12, PLAQUE_SEAL[2], serif);
  if (design === 3) seal(ctx, w / 2, h * 0.11, m * 0.13, PLAQUE_SEAL[3], serif, 0.04);
  if (design === 4) seal(ctx, w * 0.85, h * 0.9, m * 0.12, PLAQUE_SEAL[4], serif);
  grain(ctx, w, h, r);
}

/**
 * The coat over the plaque: black lacquer framed with a gilded line, a red seal and the words
 * that say what lies underneath. All of it is polished away together.
 */
export function paintPlaqueCoat(ctx: CanvasRenderingContext2D, w: number, h: number, words: string, serif: string, design = 0) {
  paintLacquer(ctx, w, h);
  // Depth under the black: a warm cánh gián glow coming up from below, and flakes of gold
  // sunk in the lacquer that catch the light at different depths.
  const r = rng(707);
  const glow = ctx.createRadialGradient(w * 0.45, h * 0.55, 0, w * 0.45, h * 0.55, Math.max(w, h) * 0.7);
  glow.addColorStop(0, "rgba(120, 34, 16, 0.42)");
  glow.addColorStop(0.6, "rgba(70, 16, 10, 0.2)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const fx = r() * w;
    const fy = r() * h;
    const fs = 1.5 + r() * 5;
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + r();
      const d = fs * (0.5 + r() * 0.6);
      ctx[k ? "lineTo" : "moveTo"](fx + Math.cos(a) * d, fy + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(${220 + r() * 30}, ${160 + r() * 40}, 70, ${0.12 + r() * 0.38})`;
    ctx.fill();
  }
  ctx.save();
  ctx.strokeStyle = "rgba(232, 182, 74, 0.85)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.lineWidth = 0.75;
  ctx.strokeRect(20, 20, w - 40, h - 40);
  // A gilded ring where the gold disc lies.
  const R = Math.min(w, h) * 0.38;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.46, R, 0, Math.PI * 2);
  ctx.setLineDash([2, 7]);
  ctx.strokeStyle = "rgba(232, 182, 74, 0.5)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);
  // The seal.
  const s = Math.min(w, h) * 0.2;
  ctx.translate(w / 2, h * 0.46);
  ctx.rotate(-0.06);
  ctx.fillStyle = "#b3121f";
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.strokeStyle = "rgba(255, 241, 214, 0.85)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-s / 2 + 5, -s / 2 + 5, s - 10, s - 10);
  ctx.fillStyle = "#fff1d6";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${s * 0.38}px ${serif}`;
  ctx.fillText(PLAQUE_SEAL[design] ?? "Lộc", 0, 2);
  ctx.restore();
  // The maker's line along the foot; left off a plaque too small to hold it inside the frame.
  if (w >= 200) {
    ctx.save();
    ctx.fillStyle = "rgba(255, 214, 107, 0.9)";
    ctx.textAlign = "center";
    ctx.font = `600 ${Math.max(13, w * 0.04)}px ${serif}`;
    ctx.fillText(words, w / 2, h * 0.9);
    ctx.restore();
  }
}

/** A zigzag over the whole plaque, for the polish the page does when nobody rubs. */
export function plaqueSweep(w: number, h: number): [number, number][] {
  const pts: [number, number][] = [];
  const rows = 7;
  for (let i = 0; i <= rows; i++) {
    const y = h * (0.06 + (0.88 * i) / rows);
    const [a, b] = i % 2 ? [w * 0.94, w * 0.06] : [w * 0.06, w * 0.94];
    for (let k = 0; k <= 8; k++) pts.push([a + ((b - a) * k) / 8, y + ((h * 0.88) / rows) * (k / 8)]);
  }
  return pts;
}
