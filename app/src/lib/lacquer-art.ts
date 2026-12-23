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

function goldLeafMoon(ctx: CanvasRenderingContext2D, L: Layout, r: Rand, silver = false) {
  const { moonX: x, moonY: y, moonR: R } = L;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.clip();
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
  const rim = ctx.createRadialGradient(x, y, R * 0.72, x, y, R);
  rim.addColorStop(0, "rgba(0,0,0,0)");
  rim.addColorStop(1, "rgba(70, 10, 5, 0.4)");
  ctx.fillStyle = rim;
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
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

/** Cloud scrolls (mây) in silver leaf: a curl at each end of a gentle wave. */
function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  const g = ctx.createLinearGradient(x - s, y - s, x + s, y + s);
  g.addColorStop(0, "#f2f1ea");
  g.addColorStop(0.5, "#a9a7a0");
  g.addColorStop(1, "#e3e1d9");
  ctx.strokeStyle = g;
  ctx.lineWidth = Math.max(2, s * 0.12);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(x - s * 0.6, y, s * 0.3, Math.PI * 0.1, Math.PI * 1.9, true);
  ctx.moveTo(x - s * 0.3, y + s * 0.08);
  ctx.bezierCurveTo(x - s * 0.1, y - s * 0.4, x + s * 0.3, y + s * 0.4, x + s * 0.55, y - s * 0.05);
  ctx.arc(x + s * 0.85, y - s * 0.05, s * 0.3, Math.PI, Math.PI * 2.8);
  ctx.stroke();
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

/**
 * The opened envelope as a small lacquer plaque: a disc of leaf with the amount written across
 * it in black lacquer, on a ground and with motifs that belong to the design the sender chose.
 * - 0 mai: son ground, gold disc, apricot blossoms of white eggshell.
 * - 1 đào: rose son ground, gold disc, a twig of peach blossoms in shell stained pink.
 * - 2 Mùi: cánh gián ground, gold disc, cloud scrolls in silver leaf, the year's seal.
 * - 3 cưới: son ground, a silver disc behind the gold one, as two lives joined, and the seal Hỷ.
 * - 4 sinh nhật: deep green-blue lacquer, gold disc, eggshell confetti in three stains.
 * It lies under a coat that the recipient polishes away (paintPlaqueCoat).
 */
export function paintPlaque(ctx: CanvasRenderingContext2D, w: number, h: number, amount: string, code: string, serif: string, design = 0) {
  const r = rng(1313 + design * 17);
  ground(ctx, w, h, r, [SON, DAO, CANH_GIAN, SON, XANH][design] ?? SON);
  const L: Layout = { moonX: w / 2, moonY: h * 0.46, moonR: Math.min(w, h) * 0.38 };
  if (design === 3) goldLeafMoon(ctx, { moonX: w * 0.62, moonY: h * 0.36, moonR: L.moonR * 0.82 }, r, true);
  if (design === 2) {
    cloud(ctx, w * 0.24, h * 0.1, w * 0.2);
    cloud(ctx, w * 0.7, h * 0.88, w * 0.22);
    cloud(ctx, w * 0.86, h * 0.14, w * 0.12);
  }
  if (design === 1) {
    twig(ctx, w * 0.0, h * 0.95, w * 0.46, h * 0.73, Math.max(3, w * 0.03));
    twig(ctx, w * 1.0, h * 0.04, w * 0.68, h * 0.2, Math.max(3, w * 0.026));
  }
  goldLeafMoon(ctx, design === 3 ? { ...L, moonX: w * 0.44, moonY: h * 0.5, moonR: L.moonR * 0.92 } : L, r);
  const D = design === 3 ? { x: w * 0.44, y: h * 0.5, R: L.moonR * 0.92 } : { x: L.moonX, y: L.moonY, R: L.moonR };
  // The amount in black lacquer on the gold, sized to fill the disc.
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = D.R * 0.78;
  ctx.font = `700 ${size}px ${serif}`;
  const room = D.R * 1.6;
  const wide = ctx.measureText(amount).width;
  if (wide > room) {
    size *= room / wide;
    ctx.font = `700 ${size}px ${serif}`;
  }
  ctx.fillStyle = "#140608";
  ctx.shadowColor = "rgba(255, 240, 200, 0.55)";
  ctx.shadowOffsetY = 1.5;
  ctx.fillText(amount, D.x, D.y - size * 0.08);
  ctx.font = `600 ${Math.max(14, D.R * 0.16)}px ${serif}`;
  ctx.fillText(code, D.x, D.y + size * 0.55);
  ctx.restore();
  if (design === 0 || design === 3) {
    for (const [x, y, s, rot] of [
      [w * 0.14, h * 0.12, w * 0.07, 0.3],
      [w * 0.86, h * 0.84, w * 0.08, 1.1],
      [w * 0.22, h * 0.88, w * 0.05, 2],
      ...(design === 0 ? ([[w * 0.8, h * 0.1, w * 0.045, 0.8]] as const) : []),
    ] as const)
      blossom(ctx, x, y, s, rot, r);
  }
  if (design === 1) {
    const pink: [number, number, number] = [10, -48, -30];
    for (const [x, y, s, rot] of [
      [w * 0.3, h * 0.8, w * 0.1, 0.2],
      [w * 0.12, h * 0.87, w * 0.075, 1.4],
      [w * 0.44, h * 0.74, w * 0.065, 2.2],
      [w * 0.74, h * 0.17, w * 0.09, 0.9],
      [w * 0.9, h * 0.09, w * 0.06, 2.6],
    ] as const)
      blossom(ctx, x, y, s, rot, r, pink);
  }
  if (design === 4) {
    const stains: [number, number, number][] = [
      [0, 0, 0],
      [10, -48, -30],
      [6, -20, -90],
    ];
    for (let i = 0; i < 30; i++) {
      // Confetti around the disc, never over the amount.
      const a = r() * Math.PI * 2;
      const d = D.R * (1.1 + r() * 0.5);
      const cx = Math.min(w - 12, Math.max(12, D.x + Math.cos(a) * d));
      const cy = Math.min(h - 12, Math.max(12, D.y + Math.sin(a) * d * 1.15));
      const sz = w * (0.026 + r() * 0.032);
      const shard = new Path2D();
      const n = 4 + Math.floor(r() * 2);
      for (let k = 0; k < n; k++) {
        const b = (k / n) * Math.PI * 2 + r() * 0.6;
        const rr = sz * (0.6 + r() * 0.5);
        if (k) shard.lineTo(cx + Math.cos(b) * rr, cy + Math.sin(b) * rr);
        else shard.moveTo(cx + Math.cos(b) * rr, cy + Math.sin(b) * rr);
      }
      shard.closePath();
      eggshell(ctx, shard, cx - sz * 1.2, cy - sz * 1.2, sz * 2.4, sz * 2.4, Math.max(3, sz * 0.5), r, stains[i % 3]);
    }
  }
  const sealText = PLAQUE_SEAL[design];
  if (design >= 2) seal(ctx, w * 0.84, h * 0.9, Math.min(w, h) * 0.13, sealText, serif);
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
  ctx.save();
  ctx.fillStyle = "rgba(255, 214, 107, 0.9)";
  ctx.textAlign = "center";
  ctx.font = `600 ${Math.max(13, w * 0.04)}px ${serif}`;
  ctx.fillText(words, w / 2, h * 0.9);
  ctx.restore();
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
