// @ts-nocheck
// The paper Christmas railway. Construction paper, card, toothpicks and yarn at dusk.
// Each racer is a little steam train riding a track built from its contribution graph: one tie per day, in that day's green.
// Far sheets slide fastest; the track and front bank slide slowest.
import type { RaceFrame } from "../types";
import { SQUARE_GREENS, contributionLevel } from "../lib/raceMath";

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let DPR = 1, VW = 0, VH = 0;

function rng(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const hash = (i, s = 0) => rng(i * 9973 + s * 7919 + 17)();
const nz = (x, s = 0) => (Math.sin(x + s * 1.7) + .5 * Math.sin(x * 2.3 + s * 3.1) + .25 * Math.sin(x * 5.1 + s * 7.3)) / 1.75;
const makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
const blob = (fn) => { const p = new Path2D(); fn(p); return p; };
const ell = (x, y, rx, ry, rot = 0) => blob(p => p.ellipse(x, y, rx, ry, rot, 0, TAU));
const toPath = (pts, close = true) => { const p = new Path2D(); pts.forEach((q, i) => i ? p.lineTo(q.x, q.y) : p.moveTo(q.x, q.y)); if (close) p.closePath(); return p; };

// ---------- materials ----------
// Construction paper: soft mottling and a few short fibers, never grit.
function noiseTex(size, { mottle, fibers, alpha, seed }) {
  const c = makeCanvas(size, size), g = c.getContext('2d'), r = rng(seed);
  const wrap = (fn) => { for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) fn(ox, oy); };
  for (let i = 0; i < mottle; i++) {
    const x = r() * size, y = r() * size, rad = size * (.06 + r() * .16), light = r() < .5;
    const col = light ? '255,255,255' : '60,40,25', a = alpha * (.5 + r());
    wrap((ox, oy) => {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
      gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
    });
  }
  g.lineCap = 'round';
  for (let i = 0; i < fibers; i++) {
    const x = r() * size, y = r() * size, a = r() * TAU, l = 2 + r() * 6, light = r() < .6;
    g.strokeStyle = light ? `rgba(255,255,255,${alpha * 2.2})` : `rgba(50,32,18,${alpha * 1.3})`;
    g.lineWidth = .4 + r() * .5;
    wrap((ox, oy) => {
      g.beginPath(); g.moveTo(x + ox, y + oy);
      g.quadraticCurveTo(x + ox + Math.cos(a + .8) * l * .5, y + oy + Math.sin(a + .8) * l * .5, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l);
      g.stroke();
    });
  }
  return c;
}
const TEX = {};
const texSpec = {
  paper: { mottle: 22, fibers: 120, alpha: .035, seed: 5 },
  card: { mottle: 30, fibers: 260, alpha: .06, seed: 7 },
};
const patCache = new WeakMap();
function pat(g, name) {
  let m = patCache.get(g); if (!m) patCache.set(g, m = {});
  if (!m[name]) m[name] = g.createPattern(TEX[name] ||= noiseTex(256, texSpec[name]), 'repeat');
  return m[name];
}
// Live pattern fills are very slow on some GPUs, so per-frame texture goes through a
// clip and one draw of a pre-tiled sheet instead.
const BIG = {};
function texFill(g, path, name, ox = 0, oy = 0) {
  const w = Math.max(VW, g.canvas.width / DPR) + 260, h = Math.max(VH, g.canvas.height / DPR) + 260;
  let b = BIG[name];
  if (!b || b.width < w || b.height < h) {
    b = BIG[name] = makeCanvas(Math.ceil(Math.max(w, b?.width || 0)), Math.ceil(Math.max(h, b?.height || 0)));
    const o = b.getContext('2d'); o.fillStyle = o.createPattern(TEX[name] ||= noiseTex(256, texSpec[name]), 'repeat'); o.fillRect(0, 0, b.width, b.height);
  }
  g.save(); g.clip(path); g.setTransform(DPR, 0, 0, DPR, 0, 0); g.drawImage(b, -(((ox % 256) + 256) % 256), -(((oy % 256) + 256) % 256)); g.restore();
}

// Sprites are baked once. While baking, paper pieces may cast soft blurred shadows;
// live pieces use a cheap offset shadow instead.
const sprites = new Map();
let SOFT = 0;
function cached(k, fn) {
  let v = sprites.get(k);
  if (!v) { SOFT++; try { v = fn(); } finally { SOFT--; } sprites.set(k, v); }
  return v;
}

// one cut piece of construction paper glued onto whatever is under it
function paper(g, path, col, lift = 1.6, rim = .5) {
  if (SOFT) {
    const tr = g.getTransform(), m = Math.hypot(tr.a, tr.b);
    g.save();
    g.shadowColor = 'rgba(30,34,66,.3)'; g.shadowBlur = lift * 1.3 * m; g.shadowOffsetX = lift * .4 * m; g.shadowOffsetY = lift * .8 * m;
    g.fillStyle = col; g.fill(path);
    g.restore();
  } else {
    g.save(); g.translate(lift * .4, lift * .8); g.fillStyle = 'rgba(30,34,66,.2)'; g.fill(path); g.restore();
    g.fillStyle = col; g.fill(path);
  }
  if (SOFT) { g.fillStyle = pat(g, 'paper'); g.fill(path); }
  if (rim) { g.lineWidth = rim; g.strokeStyle = 'rgba(255,255,255,.3)'; g.stroke(path); }
}
const felt = (g, p, col) => paper(g, p, col, 2.2, 0);

// Scissor and torn edges. Original vertices stay exact so tiles still meet.
function cutPts(pts, { amp = 0, seg = 8, jag = 0, seed = 1, closed = false } = {}) {
  const r = rng(seed), out = [], n = pts.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L, k = Math.max(1, Math.ceil(L / seg)), ph = r() * TAU, wv = amp * (r() - .5) * 2;
    out.push({ x: a.x, y: a.y });
    for (let j = 1; j < k; j++) {
      const f = j / k, env = Math.sin(f * Math.PI);
      const o = wv * env + amp * .35 * Math.sin(f * Math.PI * 3 + ph) * env + jag * (r() - .5);
      out.push({ x: a.x + dx * f + nx * o, y: a.y + dy * f + ny * o });
    }
  }
  if (!closed) out.push({ x: pts[n - 1].x, y: pts[n - 1].y });
  return out;
}
// copy a tile-wide edge to the tiles on either side so it wraps without a seam
function wrap3(pts, Wt) {
  const out = [];
  for (const k of [-1, 0, 1]) pts.forEach((p, i) => { if (k < 1 && i === pts.length - 1) return; out.push({ x: p.x + k * Wt, y: p.y }); });
  return out;
}
function polyDown(edge, bottom) {
  const p = toPath(edge, false);
  p.lineTo(edge[edge.length - 1].x, bottom); p.lineTo(edge[0].x, bottom); p.closePath();
  return p;
}
function yOn(pts, x) {
  for (let i = 1; i < pts.length; i++) if (pts[i].x >= x) {
    const a = pts[i - 1], b = pts[i];
    return lerp(a.y, b.y, (x - a.x) / ((b.x - a.x) || 1));
  }
  return pts[pts.length - 1].y;
}

// ---------- palette & config ----------
const C = {
  paper: '#fbf8f1', white: '#fdfbf6', coral: '#F97066', red: '#e0533f', mustard: '#f2b84b', blue: '#3f7fc9',
  navy: '#2c3a5e', kraft: '#c9955c', kraftD: '#a8743f', stick: '#e2c08c', water: '#5aa7dc', course: '#e6eef7', yarn: '#e8604f',
  green: '#3f9a5c', gold: '#f2c14e', steel: '#5b6478', glow: '#ffd977',
};
const PINES = [['#2e7d55', '#43a06a'], ['#22695c', '#33897a'], ['#4f8f3c', '#6aac52']];
const BULBS = [C.coral, C.gold, '#6cb6ff', '#8fdc5c', C.white];
// speeds in screen-heights per second; far things move fastest on purpose
const SPEED = { fg: .16, bank: .12, near: .27, mid: .41, far: .56, sky: .7 };
const CFG = { theta: 12, top: .36, dc: .16, amp: [.055, .022], lam: [1.35, 3.1], half: .095, dBank: .37, S: .072, spread: .13, anchor: .5 };
const CREEK = { P: 4.7, ph: 2.3 };

// course half-width in screen heights; widened for big fields
let HALF = CFG.half;
// each engine is painted in the player's color, with an animal engineer picked by seat
const KINDS = ['fox', 'hare', 'bear', 'badger'];
const FUR = { fox: '#e9772f', hare: '#d4bfa0', bear: '#8b5a3a', badger: '#ece8e0' };

// ---------- mountain sheets ----------
const LAYERS = {
  far: {
    tile: 1, res: .75, blur: 1.2, ranges: [
      { peaks: 4, pk: [.05, .14], vl: [.22, .28], v0: .25, col: '#d5e0f2', shade: '#c0cee8', cap: .065, rim: .004, jag: .003, seed: 21 },
      { peaks: 5, pk: [.12, .2], vl: [.27, .33], v0: .3, col: '#b7c8ea', shade: '#a2b5de', cap: .05, rim: .003, jag: .0028, seed: 24 },
    ],
  },
  mid: {
    tile: 2, res: .9, blur: .5, ranges: [
      { peaks: 9, pk: [.17, .27], vl: [.33, .39], v0: .36, col: '#7f9fd4', shade: '#6987c2', cap: .055, rim: .003, jag: .0024, seed: 44, groves: { n: 16, size: .013, cols: ['#4d6cab', '#5a7bbb'] } },
    ],
  },
  near: {
    tile: 2, res: 1, blur: 0, ranges: [
      { hills: 7, pk: [.29, .41], v0: .52, col: '#4e8d75', shade: '#417c66', jag: .0012, amp: .002, seed: 77, snow: true, groves: { n: 22, size: .02, cols: ['#2d6650', '#357459'] }, villages: true },
    ],
  },
};

function peakRidge(Wt, H, o) {
  const r = rng(o.seed), n = o.peaks, step = Wt / n, vx = [], vy = [];
  for (let i = 0; i <= n; i++) {
    vx.push(i === 0 ? 0 : i === n ? Wt : i * step + (r() - .5) * step * .14);
    vy.push(i === 0 || i === n ? o.v0 * H : lerp(o.vl[0], o.vl[1], r()) * H);
  }
  const pts = [], peaks = [], valleys = [];
  for (let i = 0; i < n; i++) {
    valleys.push(pts.length); pts.push({ x: vx[i], y: vy[i] });
    const cx = lerp(vx[i], vx[i + 1], .5 + (r() - .5) * .3), py = lerp(o.pk[0], o.pk[1], r()) * H;
    if (r() < .7) { const f = .4 + r() * .25; pts.push({ x: lerp(vx[i], cx, f), y: lerp(vy[i], py, f) - H * (.006 + r() * .02) }); }
    peaks.push(pts.length); pts.push({ x: cx, y: py });
    if (r() < .6) { const f = .3 + r() * .25; pts.push({ x: lerp(cx, vx[i + 1], f), y: lerp(py, vy[i + 1], f) + H * (.004 + r() * .012) }); }
  }
  valleys.push(pts.length); pts.push({ x: Wt, y: vy[n] });
  return { pts, peaks, valleys };
}

function hillRidge(Wt, H, o) {
  const r = rng(o.seed), base = o.v0 * H, bumps = [];
  for (let i = 0; i < o.hills; i++) bumps.push({ c: (i + .5 + (r() - .5) * .4) / o.hills * Wt, w: Wt / o.hills * (.6 + r() * .35), top: lerp(o.pk[0], o.pk[1], r()) * H });
  const n = Math.round(Wt / (H * .01)), pts = [];
  for (let i = 0; i <= n; i++) {
    const x = i / n * Wt; let y = base;
    for (const b of bumps) {
      const dx = ((x - b.c) % Wt + Wt * 1.5) % Wt - Wt / 2;
      if (Math.abs(dx) < b.w) y = Math.min(y, base - (base - b.top) * Math.pow((Math.cos(dx / b.w * Math.PI) + 1) / 2, .75));
    }
    pts.push({ x, y });
  }
  pts[n].y = pts[0].y;
  const peaks = [], valleys = [];
  for (let i = 1; i < n; i++) {
    if (pts[i].y < pts[i - 1].y && pts[i].y <= pts[i + 1].y) peaks.push(i);
    if (pts[i].y > pts[i - 1].y && pts[i].y >= pts[i + 1].y) valleys.push(i);
  }
  return { pts, peaks, valleys };
}

// a tiny pinking-shear tree, added to a shared path
function miniTree(p, x, y, h) {
  const w = h * .36;
  p.moveTo(x, y - h);
  p.lineTo(x + w * .55, y - h * .45); p.lineTo(x + w * .3, y - h * .47);
  p.lineTo(x + w, y - h * .08); p.lineTo(x + w * .5, y); p.lineTo(x, y - h * .06); p.lineTo(x - w * .5, y);
  p.lineTo(x - w, y - h * .08); p.lineTo(x - w * .3, y - h * .47); p.lineTo(x - w * .55, y - h * .45);
  p.closePath();
}

function chalet(g, x, y, s, roof, seed) {
  const r = rng(seed), w = s * (1 + r() * .5), h = s * (.6 + r() * .25);
  paper(g, blob(p => p.rect(x - w / 2, y - h, w, h)), r() < .5 ? '#f3e3c6' : '#e9c99a', 1, 0);
  g.fillStyle = '#ffd36b';
  for (let k = 0; k < (w > s * 1.2 ? 2 : 1); k++) g.fillRect(x - w * .3 + k * w * .35, y - h * .62, s * .16, s * .16);
  g.fillStyle = '#8a5a3a'; g.fillRect(x + w * .22, y - h * .45, s * .14, h * .45);
  g.fillStyle = '#6b4b3a'; g.fillRect(x + w * .18, y - h - s * .5, s * .12, s * .3);
  const rf = toPath([{ x: x - w * .62, y: y - h + s * .05 }, { x, y: y - h - s * .55 }, { x: x + w * .62, y: y - h + s * .05 }]);
  paper(g, rf, roof, 1, 0);
  const sn = toPath([{ x: x - w * .5, y: y - h - s * .04 }, { x, y: y - h - s * .55 }, { x: x + w * .5, y: y - h - s * .04 }, { x: x + w * .2, y: y - h - s * .14 }, { x: x - w * .15, y: y - h - s * .06 }]);
  g.fillStyle = C.white; g.fill(sn);
}

function drawRange(g, Wt, H, R, meta) {
  const { pts, peaks, valleys } = R.hills ? hillRidge(Wt, H, R) : peakRidge(Wt, H, R);
  const bottom = H + 30, seg = H * .006;
  const edge = wrap3(cutPts(pts, { seg, jag: R.jag * H, amp: (R.amp || 0) * H, seed: R.seed }), Wt);
  const face = polyDown(edge, bottom);
  g.save(); g.filter = `blur(${H * .008}px)`; g.translate(H * .012, H * .005); g.fillStyle = 'rgba(22,30,70,.28)'; g.fill(face); g.restore();
  if (R.rim) {
    const rimE = wrap3(cutPts(pts, { seg, jag: R.jag * H * 1.7, seed: R.seed + 9 }), Wt).map(p => ({ x: p.x, y: p.y - R.rim * H }));
    g.fillStyle = C.white; g.fill(polyDown(rimE, bottom));
  }
  g.fillStyle = R.col; g.fill(face); g.fillStyle = pat(g, 'paper'); g.fill(face);

  g.save(); g.clip(face);
  const r = rng(R.seed * 7 + 1);
  for (const k of [-1, 0, 1]) {
    const ox = k * Wt;
    // a darker sheet glued over the shaded side of each peak
    for (let q = 0; q < peaks.length; q++) {
      const j = peaks[q], vj = valleys.find(v => v > j) ?? pts.length - 1, p = pts[j];
      const foot = { x: lerp(p.x, pts[vj].x, R.hills ? .1 : .28) + ox, y: bottom };
      const fold = cutPts([foot, { x: p.x + ox, y: p.y }], { seg, jag: R.jag * H * .8, amp: H * .004, seed: R.seed + q * 13 });
      for (let m = j + 1; m <= vj; m++) fold.push({ x: pts[m].x + ox, y: pts[m].y - 2 });
      fold.push({ x: pts[vj].x + ox, y: bottom });
      paper(g, toPath(fold), R.shade, .8, 0);
    }
    if (R.cap) {
      for (let q = 0; q < peaks.length; q++) {
        const j = peaks[q], p = pts[j], a = pts[j - 1] || pts[j], b = pts[j + 1] || pts[j], rr = rng(R.seed * 31 + q * 7);
        const capH = R.cap * H * (.75 + rr() * .5);
        const fL = clamp(capH / Math.max(1, a.y - p.y), .2, .9), fR = clamp(capH / Math.max(1, b.y - p.y), .2, .9);
        const L = { x: lerp(p.x, a.x, fL) + ox, y: lerp(p.y, a.y, fL) }, Rr = { x: lerp(p.x, b.x, fR) + ox, y: lerp(p.y, b.y, fR) };
        const capPts = [{ x: L.x - 3, y: L.y + 1 }, { x: p.x + ox, y: p.y - 3 }, { x: Rr.x + 3, y: Rr.y + 1 }];
        const m = 5 + Math.floor(rr() * 4);
        for (let z = m - 1; z > 0; z--) capPts.push({ x: lerp(L.x, Rr.x, z / m), y: lerp(L.y, Rr.y, z / m) + (z % 2 ? capH * (.2 + .35 * rr()) : -capH * (.05 + .1 * rr())) });
        const cap = toPath(cutPts(capPts, { seg: seg * .8, jag: R.jag * H * 1.2, seed: R.seed + q, closed: true }));
        paper(g, cap, C.white, 1.4, 0);
        g.save(); g.clip(cap);
        g.fillStyle = 'rgba(120,146,205,.22)';
        g.fill(toPath([{ x: p.x + ox, y: p.y - 4 }, { x: lerp(L.x, Rr.x, .62), y: p.y + capH * 2 }, { x: Rr.x + 40, y: p.y + capH * 2 }, { x: Rr.x + 40, y: p.y - 4 }]));
        g.restore();
      }
    }
  }
  if (R.snow) {
    // a torn white blanket of snow over every hilltop
    const lower = pts.map(p => ({ x: p.x, y: p.y + H * (.04 + .018 * Math.sin(p.x / Wt * TAU * 5 + 1) + .01 * Math.sin(p.x / Wt * TAU * 13)) }));
    const low = wrap3(cutPts(lower, { seg, jag: H * .004, seed: R.seed + 5 }), Wt);
    const top = edge.map(p => ({ x: p.x, y: p.y - 4 }));
    const sn = toPath([...top, ...low.reverse()]);
    paper(g, sn, C.white, 1.6, 0);
  }
  if (R.groves) {
    const trees = new Path2D(), lit = new Path2D(), gr = rng(R.seed + 3), snowD = R.snow ? .07 : .02;
    for (let c = 0; c < R.groves.n; c++) {
      const cx = gr() * Wt, cnt = 5 + Math.floor(gr() * 10);
      for (let q = 0; q < cnt; q++) {
        const x = cx + (gr() - .5) * H * .09, ry = yOn(pts, ((x % Wt) + Wt) % Wt);
        const y = ry + H * (snowD + gr() * .06), h = H * R.groves.size * (.7 + gr() * .6);
        for (const k of [-1, 0, 1]) { miniTree(trees, x + k * Wt, y, h); lit.rect(x + k * Wt - h * .1, y - h * .9, h * .1, h * .8); }
      }
    }
    paper(g, trees, R.groves.cols[0], 1, 0);
    g.save(); g.clip(trees); g.fillStyle = R.groves.cols[1]; g.fill(lit); g.restore();
  }
  if (R.villages) {
    // chalets in the valleys, a gondola up one hill, a tiny ski run down another
    const roofs = [C.coral, C.red, C.blue, C.mustard];
    valleys.slice(0, 4).forEach((vi, q) => {
      const v = pts[vi], vr = rng(R.seed + q * 11);
      for (let h = 0; h < 6; h++) {
        const x = v.x + (vr() - .5) * H * .16, y = yOn(pts, clamp(x, 0, Wt)) + H * (.09 + vr() * .05);
        for (const k of [-1, 0, 1]) chalet(g, x + k * Wt, y, H * .014, roofs[(h + q) % 4], R.seed + q * 50 + h);
      }
    });
    if (peaks.length > 2 && valleys.length > 1) {
      const top = pts[peaks[1]], vb = pts[valleys[0]];
      const A = { x: vb.x + H * .02, y: yOn(pts, vb.x + H * .02) + H * .1 }, B = { x: top.x - H * .01, y: top.y + H * .012 };
      meta.lift = { A, B, sag: H * .012 };
      for (const k of [-1, 0, 1]) {
        const ox = k * Wt;
        g.strokeStyle = '#2c3a5e'; g.lineWidth = Math.max(.8, H * .0012);
        g.beginPath(); g.moveTo(A.x + ox, A.y - H * .02);
        g.quadraticCurveTo((A.x + B.x) / 2 + ox, (A.y + B.y) / 2 - H * .02 + H * .024, B.x + ox, B.y - H * .02); g.stroke();
        for (const f of [.3, .62]) {
          const x = lerp(A.x, B.x, f) + ox, y = yOn(pts, clamp(lerp(A.x, B.x, f), 0, Wt)) + H * .01;
          const cy = lerp(A.y, B.y, f) - H * .02 + H * .012 * 4 * f * (1 - f);
          g.strokeStyle = '#6b4b3a'; g.lineWidth = Math.max(1.2, H * .002); g.beginPath(); g.moveTo(x, y); g.lineTo(x, cy - 2); g.stroke();
        }
        for (const S of [A, B]) paper(g, blob(p => p.rect(S.x + ox - H * .012, S.y - H * .02, H * .024, H * .016)), C.coral, 1, 0);
      }
      const hill = pts[peaks[peaks.length - 2]], foot = pts[valleys[valleys.length - 1]];
      const run = [];
      for (let z = 0; z <= 6; z++) { const f = z / 6; run.push({ x: lerp(hill.x, foot.x, f * .7) + (z % 2 ? -1 : 1) * H * .02 * f, y: lerp(hill.y + H * .01, yOn(pts, lerp(hill.x, foot.x, .7)) + H * .1, f) }); }
      for (const k of [-1, 0, 1]) {
        g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = H * .004; g.lineJoin = 'round';
        g.beginPath(); run.forEach((p, i) => i ? g.lineTo(p.x + k * Wt, p.y) : g.moveTo(p.x + k * Wt, p.y)); g.stroke();
        run.forEach((p, i) => { if (!i) return; g.fillStyle = i % 2 ? C.coral : C.blue; g.beginPath(); g.arc(p.x + k * Wt + H * .006, p.y, H * .002, 0, TAU); g.fill(); });
      }
    }
  }
  g.restore();
}

function mountainSprite(name, W, H) {
  const L = LAYERS[name], Wt = Math.round(W * L.tile);
  return cached(`mt-${name}-${W | 0}x${H | 0}-${DPR}`, () => {
    const res = Math.min(DPR, L.res), c = makeCanvas(Math.ceil(Wt * res), Math.ceil(H * res)), g = c.getContext('2d'), meta = {};
    g.scale(res, res);
    for (const R of L.ranges) drawRange(g, Wt, H, R, meta);
    if (!L.blur) return { img: c, Wt, meta };
    const c2 = makeCanvas(c.width, c.height), g2 = c2.getContext('2d');
    g2.filter = `blur(${L.blur * res}px)`; g2.drawImage(c, 0, 0);
    return { img: c2, Wt, meta };
  });
}

function layerMountain(name, g, W, H, t) {
  const m = mountainSprite(name, W, H), off = SPEED[name] * H * t, x0 = -(((off % m.Wt) + m.Wt) % m.Wt);
  for (let x = x0; x < W; x += m.Wt) g.drawImage(m.img, x, 0, m.Wt, H);
  const lift = m.meta.lift;
  if (!lift) return;
  // gondola cabins creep up the cable
  for (let x = x0 - m.Wt; x < W + m.Wt; x += m.Wt) {
    for (let q = 0; q < 5; q++) {
      const f = (t * .035 + q / 5) % 1, cx = lerp(lift.A.x, lift.B.x, f) + x;
      if (cx < -20 || cx > W + 20) continue;
      const cy = lerp(lift.A.y, lift.B.y, f) - H * .02 + lift.sag * 4 * f * (1 - f), s = H * .007;
      g.strokeStyle = '#2c3a5e'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + s * .8); g.stroke();
      g.fillStyle = 'rgba(30,34,66,.25)'; g.fillRect(cx - s * .5 + 1, cy + s * .8 + 1.5, s, s * .85);
      g.fillStyle = q % 2 ? C.mustard : C.coral; g.fillRect(cx - s * .5, cy + s * .8, s, s * .85);
      g.fillStyle = '#cfe8f7'; g.fillRect(cx - s * .3, cy + s * .95, s * .6, s * .3);
    }
  }
}

// ---------- generic baked sprites ----------
// fn draws around an anchor at (0,0) inside a box from (-ax,-ay) of size w x h
function sprite(key, w, h, ax, ay, fn, res = DPR) {
  return cached(`${key}@${res}`, () => {
    const pad = Math.ceil(Math.max(w, h) * .12) + 4;
    const c = makeCanvas(Math.ceil((w + pad * 2) * res), Math.ceil((h + pad * 2) * res)), g = c.getContext('2d');
    g.scale(res, res); g.translate(pad + ax, pad + ay); fn(g);
    return { img: c, x: -(pad + ax), y: -(pad + ay), w: w + pad * 2, h: h + pad * 2 };
  });
}
const put = (g, s, x, y, k = 1) => g.drawImage(s.img, x + s.x * k, y + s.y * k, s.w * k, s.h * k);

// ---------- sky ----------
function skySheet(W, H) {
  return cached(`sky-${W | 0}x${H | 0}`, () => {
    const res = Math.min(DPR, .75), c = makeCanvas(Math.ceil(W * res), Math.ceil(H * .62 * res)), g = c.getContext('2d');
    g.scale(res, res);
    g.fillStyle = '#26305c'; g.fillRect(0, 0, W, H); g.fillStyle = pat(g, 'paper'); g.fillRect(0, 0, W, H);
    [[.17, '#323d70'], [.27, '#4a5389'], [.37, '#7270a8'], [.47, '#b394bd']].forEach(([y, col], i) => {
      const base = [], n = 7;
      for (let k = 0; k <= n; k++) base.push({ x: k / n * W, y: H * (y + .012 * Math.sin(k * 1.9 + i * 2)) });
      base[n].y = base[0].y;
      const edge = wrap3(cutPts(base, { seg: H * .006, jag: H * .0035, amp: H * .006, seed: 90 + i }), W);
      paper(g, polyDown(edge, H), col, 1.2, 0);
    });
    return { img: c, W, h: H * .62 };
  });
}

function cloudSprite(w, seed) {
  const h = w * .5;
  return sprite(`cloud${seed}-${w | 0}`, w, h, w / 2, h, g => {
    const r = rng(seed * 13 + 5), pts = [], n = 6;
    const bumps = [];
    for (let i = 0; i < n; i++) bumps.push({ x: lerp(-w * .38, w * .38, i / (n - 1)), r: w * (.11 + r() * .08) * (i === 2 || i === 3 ? 1.45 : 1) });
    pts.push({ x: -w * .48, y: -h * .08 });
    for (const b of bumps) for (let a = Math.PI; a <= TAU + .01; a += .45) pts.push({ x: b.x + Math.cos(a) * b.r, y: -h * .2 + Math.sin(a) * b.r });
    pts.push({ x: w * .48, y: -h * .08 }, { x: w * .3, y: 0 }, { x: -w * .3, y: 0 });
    const top = pts.filter(p => p.y < -h * .15 || Math.abs(p.x) > w * .4);
    const body = toPath(cutPts([...top, { x: w * .3, y: 0 }, { x: -w * .3, y: 0 }], { seg: w * .025, jag: w * .006, seed, closed: true }));
    paper(g, body, '#e9e3f3', w * .02, 0);
    g.save(); g.clip(body); g.fillStyle = '#c4bcdf';
    g.fill(toPath(cutPts([{ x: -w, y: -h * .16 }, { x: w, y: -h * .2 }, { x: w, y: h }, { x: -w, y: h }], { seg: w * .03, jag: w * .008, seed: seed + 1, closed: true })));
    g.restore();
  });
}

function moonSprite(r) {
  return sprite(`moon${r | 0}`, r * 4, r * 4, r * 2, r * 2, g => {
    const gl = g.createRadialGradient(0, 0, r * .8, 0, 0, r * 2);
    gl.addColorStop(0, 'rgba(255,244,214,.35)'); gl.addColorStop(1, 'rgba(255,244,214,0)');
    g.fillStyle = gl; g.fillRect(-r * 2, -r * 2, r * 4, r * 4);
    const disc = toPath(cutPts(Array.from({ length: 14 }, (_, i) => ({ x: Math.cos(i / 14 * TAU) * r, y: Math.sin(i / 14 * TAU) * r })), { seg: r * .12, jag: r * .03, seed: 8, closed: true }));
    paper(g, disc, '#fbf1d2', r * .05, 0);
    g.save(); g.clip(disc);
    for (const [x, y, s] of [[-.35, -.2, .22], [.25, .3, .16], [.4, -.35, .1], [-.1, .45, .12]]) { g.fillStyle = '#efdfb4'; g.fill(ell(x * r, y * r, s * r, s * r * .9)); }
    g.fillStyle = 'rgba(160,150,200,.18)'; g.fill(ell(r * .45, r * .1, r * .8, r * 1.1));
    g.restore();
  });
}

function starSprite(r) {
  return sprite(`star${r | 0}`, r * 2.4, r * 2.4, r * 1.2, r * 1.2, g => {
    const pts = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i / 10 * TAU, l = i % 2 ? r * .45 : r; pts.push({ x: Math.cos(a) * l, y: Math.sin(a) * l }); }
    paper(g, toPath(pts), C.gold, r * .08, 0);
    paper(g, toPath(pts.map(p => ({ x: p.x * .45 - r * .05, y: p.y * .45 - r * .05 }))), '#ffe9a3', r * .03, 0);
  });
}

// Santa's sleigh, pulled left by two paper reindeer
function sleighSprite(s) {
  return sprite(`sleigh${s | 0}`, s * 2.4, s * 1.1, s * 1.5, s * .8, g => {
    g.strokeStyle = '#6b4b3a'; g.lineWidth = s * .02;
    g.beginPath(); g.moveTo(s * .05, -s * .2); g.lineTo(-s * .55, -s * .28); g.moveTo(-s * .62, -s * .28); g.lineTo(-s * 1.05, -s * .3); g.stroke();
    for (const [x, nose] of [[-1.15, 1], [-.7, 0]]) {
      const X = x * s;
      g.strokeStyle = '#7a5236'; g.lineWidth = s * .035; g.lineCap = 'round';
      g.beginPath();
      for (const dx of [-.12, -.04, .08, .15]) { g.moveTo(X + dx * s, -s * .2); g.lineTo(X + dx * s + (dx < 0 ? -.05 : .05) * s, -s * .06); }
      g.stroke();
      paper(g, ell(X, -s * .24, s * .2, s * .085, -.05), C.kraft, s * .02, 0);
      paper(g, ell(X - s * .2, -s * .37, s * .075, s * .06, -.4), C.kraft, s * .02, 0);
      g.strokeStyle = '#5a3d29'; g.lineWidth = s * .018;
      g.beginPath(); g.moveTo(X - s * .18, -s * .42); g.lineTo(X - s * .12, -s * .55); g.lineTo(X - s * .06, -s * .58); g.moveTo(X - s * .14, -s * .5); g.lineTo(X - s * .22, -s * .56); g.stroke();
      g.fillStyle = nose ? '#ff4a3d' : '#3b2a20'; g.beginPath(); g.arc(X - s * .28, -s * .36, s * (nose ? .03 : .018), 0, TAU); g.fill();
    }
    paper(g, ell(s * .62, -s * .42, s * .2, s * .18), '#9a6b45', s * .02, 0);
    paper(g, ell(s * .3, -s * .42, s * .12, s * .13), C.red, s * .02, 0);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(s * .25, -s * .5, s * .06, 0, TAU); g.fill();
    paper(g, toPath([{ x: s * .2, y: -s * .56 }, { x: s * .38, y: -s * .58 }, { x: s * .32, y: -s * .74 }]), C.red, s * .01, 0);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(s * .32, -s * .75, s * .03, 0, TAU); g.fill();
    const body = blob(p => { p.moveTo(s * .02, -s * .34); p.quadraticCurveTo(-s * .12, -s * .36, -s * .1, -s * .22); p.quadraticCurveTo(-s * .02, -s * .12, s * .1, -s * .08); p.lineTo(s * .85, -s * .08); p.lineTo(s * .88, -s * .4); p.quadraticCurveTo(s * .6, -s * .28, s * .3, -s * .3); p.closePath(); });
    paper(g, body, C.red, s * .03, 0);
    g.save(); g.clip(body); g.fillStyle = C.gold; g.fillRect(0, -s * .15, s, s * .025); g.restore();
    g.strokeStyle = C.gold; g.lineWidth = s * .03; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-s * .16, -s * .06); g.quadraticCurveTo(-s * .1, s * .01, s * .05, s * .01); g.lineTo(s * .9, s * .01);
    g.moveTo(s * .2, -s * .08); g.lineTo(s * .2, s * .01); g.moveTo(s * .7, -s * .08); g.lineTo(s * .7, s * .01); g.stroke();
  });
}

function layerSky(g, W, H, t) {
  const sk = skySheet(W, H), off = (SPEED.sky * .35 * H * t) % W;
  g.fillStyle = '#b394bd'; g.fillRect(0, H * .5, W, H * .5);
  for (let x = -off; x < W; x += W) g.drawImage(sk.img, x, 0, W, sk.h);
  // moon, stars and clouds hang from threads above the stage
  const hangs = (x, y) => { g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y); g.stroke(); };
  const sspan = W + H * .2;
  for (let i = 0; i < 10; i++) {
    const r = Math.round(H * (.007 + hash(i, 72) * .007)), y = H * (.025 + hash(i, 71) * .15);
    const x = ((hash(i, 70) * sspan - SPEED.sky * .1 * H * t) % sspan + sspan) % sspan - H * .1, tw = 1 + .14 * Math.sin(t * 2.2 + i * 1.7);
    hangs(x, y - r); g.save(); g.translate(x, y); g.rotate(Math.sin(t * .7 + i) * .15); g.scale(tw, tw); put(g, starSprite(r), 0, 0); g.restore();
  }
  const sr = H * .05, sx = W * .8, sy = H * .11 + Math.sin(t * .6) * H * .003;
  hangs(sx, sy - sr); put(g, moonSprite(sr), sx, sy);
  const span = W + H * .6;
  for (let i = 0; i < 5; i++) {
    const w = H * (.11 + hash(i, 3) * .09), y = H * (.08 + hash(i, 4) * .14) + Math.sin(t * .8 + i) * H * .003;
    const x = ((hash(i, 5) * span - SPEED.sky * H * t * (.5 + hash(i, 6) * .3)) % span + span) % span - H * .3;
    hangs(x, y - w * .45); put(g, cloudSprite(w, i % 4), x, y);
  }
  const bs = H * .06, bw = W + bs * 4, bx = ((W * .25 - H * .03 * t) % bw + bw) % bw - bs * 1.5, by = H * (.2 + .02 * Math.sin(t * .4));
  put(g, sleighSprite(bs), bx, by);
}

// falling paper snow, in front of everything; it freezes in place when motion is reduced
function snowfall(g, W, H, t) {
  const dots = new Path2D(), n = Math.round(clamp(W * H / 9000, 40, 160));
  for (let i = 0; i < n; i++) {
    const r = H * (.0018 + hash(i, 80) * .0026), sp = H * (.03 + hash(i, 81) * .04);
    const y = ((hash(i, 82) * (H + 20) + t * sp) % (H + 20)) - 10;
    const x = ((hash(i, 83) * W + Math.sin(t * .8 + i) * H * .012 - t * H * .01) % W + W) % W;
    dots.moveTo(x + r, y); dots.arc(x, y, r, 0, TAU);
  }
  g.fillStyle = 'rgba(255,255,255,.82)'; g.fill(dots);
}
// ---------- paper props ----------
function pineShape(g, h, pal, seed, xmas = false) {
  const r = rng(seed), w = h * (.5 + r() * .12), tiers = 3 + (r() < .5 ? 1 : 0);
  paper(g, blob(p => p.rect(-h * .035, -h * .17, h * .07, h * .17)), '#8a5a3a', h * .02, 0);
  let peak = 0;
  for (let i = 0; i < tiers; i++) {
    const k = i / tiers, yb = -h * (.12 + k * .66), top = yb - h * (.42 - k * .08), wd = w / 2 * (1 - k * .5);
    peak = top;
    const pts = [{ x: 0, y: top }, { x: wd, y: yb }], n = Math.max(4, Math.round(wd * 2 / (h * .05)));
    for (let q = 1; q < n; q++) pts.push({ x: lerp(wd, -wd, q / n), y: yb + (q % 2 ? -h * .035 : h * .004) });
    pts.push({ x: -wd, y: yb });
    const tier = toPath(cutPts(pts, { seg: h * .05, jag: h * .007, seed: seed + i, closed: true }));
    paper(g, tier, pal[0], h * .03, 0);
    g.save(); g.clip(tier); g.fillStyle = pal[1];
    g.fill(toPath(cutPts([{ x: 0, y: top - 2 }, { x: -wd * 1.2, y: yb + 4 }, { x: -wd * .05, y: yb + 4 }], { seg: h * .05, jag: h * .01, seed: seed + 40 + i, closed: true })));
    g.restore();
    const cs = h * .1 * (1 - k * .25), hw = wd * cs / (yb - top);
    const cap = [{ x: 0, y: top - 1 }, { x: hw * 1.08, y: top + cs }, { x: hw * .45, y: top + cs * .72 }, { x: 0, y: top + cs * 1.05 }, { x: -hw * .4, y: top + cs * .68 }, { x: -hw * 1.08, y: top + cs * .95 }];
    paper(g, toPath(cutPts(cap, { seg: h * .02, jag: h * .008, seed: seed * 3 + i, closed: true })), C.white, h * .012, 0);
    if (xmas) {
      const nb = Math.max(2, Math.round(wd / (h * .07)));
      for (let q = 0; q < nb; q++) {
        const x = lerp(-wd * .75, wd * .75, nb > 1 ? q / (nb - 1) : .5), y = yb - h * (.03 + .025 * Math.sin(q * 2.1 + i));
        g.fillStyle = BULBS[(q + i * 2 + seed) % BULBS.length]; g.beginPath(); g.arc(x, y, h * .022, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(x - h * .007, y - h * .007, h * .007, 0, TAU); g.fill();
      }
    }
  }
  if (xmas) {
    const pts = [], R = h * .07;
    for (let q = 0; q < 10; q++) { const a = -Math.PI / 2 + q / 10 * TAU, l = q % 2 ? R * .45 : R; pts.push({ x: Math.cos(a) * l, y: peak + Math.sin(a) * l }); }
    paper(g, toPath(pts), C.gold, h * .015, 0);
  }
}
const pineSprite = (h, v) => sprite(`pine${h | 0}-${v}`, h * .7, h * 1.1, h * .35, h * 1.05, g => pineShape(g, h, PINES[v % 3], 300 + v * 17, v % 2 === 0));

// a wrapped present with a ribbon and bow
function presentSprite(w, v) {
  return sprite(`gift${w | 0}-${v}`, w * 1.1, w * 1.2, w * .55, w * .95, g => {
    const box = [C.red, C.blue, C.gold, C.green, '#8a6cc4'][v % 5], rib = v % 5 === 2 ? C.red : v % 5 === 1 ? C.gold : C.white;
    const h = w * (.6 + (v % 3) * .12), b = blob(p => p.rect(-w / 2, -h, w, h));
    paper(g, b, box, w * .05, 0);
    g.save(); g.clip(b); g.fillStyle = 'rgba(0,0,20,.14)'; g.fillRect(w * .15, -h, w, h); g.restore();
    const lid = blob(p => p.rect(-w * .55, -h - w * .05, w * 1.1, w * .14));
    paper(g, lid, box, w * .03, 0);
    g.fillStyle = rib; g.fillRect(-w * .07, -h - w * .05, w * .14, h + w * .05); g.fillRect(-w * .55, -h + w * .02, w * 1.1, w * .06);
    for (const s of [-1, 1]) paper(g, ell(s * w * .14, -h - w * .12, w * .14, w * .08, s * .5), rib, w * .02, 0);
    g.fillStyle = rib; g.beginPath(); g.arc(0, -h - w * .08, w * .05, 0, TAU); g.fill();
  });
}

function driftSprite(w, v) {
  return sprite(`drift${w | 0}-${v}`, w, w * .45, w / 2, w * .3, g => {
    const r = rng(400 + v), h = w * (.22 + r() * .12), pts = [{ x: -w / 2, y: 0 }];
    for (let k = 1; k < 5; k++) pts.push({ x: lerp(-w / 2, w / 2, k / 5), y: -h * (Math.sin(k / 5 * Math.PI) * (.7 + r() * .4)) });
    pts.push({ x: w / 2, y: 0 }, { x: w * .3, y: w * .06 }, { x: -w * .3, y: w * .06 });
    const d = toPath(cutPts(pts, { seg: w * .05, jag: w * .015, amp: w * .02, seed: 400 + v, closed: true }));
    paper(g, d, C.white, w * .04, 0);
    g.save(); g.clip(d); g.fillStyle = 'rgba(140,170,215,.35)';
    g.fill(toPath(cutPts([{ x: -w * .1, y: -h }, { x: w * .6, y: -h }, { x: w * .6, y: w * .1 }, { x: w * .05, y: w * .1 }], { seg: w * .05, jag: w * .02, seed: 410 + v, closed: true })));
    g.restore();
  });
}

// critters on popsicle sticks, drawn in a 100-unit box, stick base at 0
function critter(g, kind, col) {
  g.fillStyle = 'rgba(30,34,66,.2)'; g.fillRect(-3, -60, 8, 61);
  paper(g, blob(p => p.roundRect(-4, -62, 8, 62, 4)), C.stick, 1.5, 0);
  const eyes = (y, dx, r = 3.2) => { g.fillStyle = '#1b1c26'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * dx, y, r, 0, TAU); g.fill(); } g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * dx - r * .3, y - r * .35, r * .32, 0, TAU); g.fill(); } };
  if (kind === 'penguin') {
    paper(g, ell(0, -92, 24, 32), '#2c3a5e');
    paper(g, ell(0, -86, 16, 24), C.white, 1, 0);
    for (const s of [-1, 1]) paper(g, ell(s * 24, -104, 7, 17, s * -.7), '#2c3a5e');
    paper(g, toPath([{ x: -5, y: -100 }, { x: 5, y: -100 }, { x: 0, y: -92 }]), C.mustard, 1, 0);
    eyes(-106, 8);
    for (const s of [-1, 1]) paper(g, ell(s * 9, -61, 8, 4), C.mustard, 1, 0);
  } else if (kind === 'owl') {
    for (const s of [-1, 1]) paper(g, toPath([{ x: s * 10, y: -112 }, { x: s * 24, y: -126 }, { x: s * 22, y: -104 }]), '#9a6b45');
    paper(g, ell(0, -90, 25, 30), '#b5834f');
    paper(g, ell(0, -80, 15, 18), '#ead7b4', 1, 0);
    for (const s of [-1, 1]) paper(g, ell(s * 10, -103, 11, 11), '#f6ecd8', 1, 0);
    eyes(-103, 10, 4.5);
    paper(g, toPath([{ x: -4, y: -96 }, { x: 4, y: -96 }, { x: 0, y: -89 }]), C.mustard, 1, 0);
    for (const s of [-1, 1]) paper(g, ell(s * 24, -88, 8, 18, s * .3), '#9a6b45');
  } else {
    for (const s of [-1, 1]) { paper(g, ell(s * 9, -128, 7, 22, s * .2), col); paper(g, ell(s * 9, -126, 3.5, 15, s * .2), '#f1b3b5', 1, 0); }
    paper(g, ell(0, -88, 21, 25), col);
    paper(g, ell(0, -102, 18, 16), col);
    eyes(-104, 7);
    g.fillStyle = '#e88a95'; g.beginPath(); g.ellipse(0, -97, 3, 2.2, 0, 0, TAU); g.fill();
    for (const s of [-1, 1]) paper(g, ell(s * 20, -98, 6, 12, s * -.8), col);
  }
  // a tiny paper pennant on a toothpick
  g.strokeStyle = '#c9a26a'; g.lineWidth = 2; g.beginPath(); g.moveTo(24, -84); g.lineTo(34, -138); g.stroke();
  paper(g, toPath([{ x: 33, y: -138 }, { x: 56, y: -130 }, { x: 31, y: -122 }]), kind === 'owl' ? C.mustard : C.coral, 1, 0);
}
const CRITTERS = [['penguin', '#2c3a5e'], ['owl', '#b5834f'], ['bunny', '#fbf8f1'], ['bunny', '#d9c3a3']];
const critterSprite = (h, v) => sprite(`crit${h | 0}-${v}`, h * .8, h * 1.45, h * .4, h * 1.4, g => { g.scale(h / 100, h / 100); critter(g, ...CRITTERS[v]); });

// a soft halo behind a light bulb
const glowSprite = (r, c) => sprite(`glow${r}-${c}`, r * 2, r * 2, r, r, g => {
  const gl = g.createRadialGradient(0, 0, 0, 0, 0, r);
  gl.addColorStop(0, BULBS[c] + '99'); gl.addColorStop(1, BULBS[c] + '00');
  g.fillStyle = gl; g.fillRect(-r, -r, r * 2, r * 2);
});

function bannerSprite(w, h, label = 'FINISH', col = C.coral) {
  return sprite(`banner${label}${w | 0}`, w, h, w / 2, h / 2, g => {
    const b = toPath(cutPts([{ x: -w / 2, y: -h / 2 }, { x: w / 2, y: -h / 2 }, { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 }], { seg: h * .12, jag: h * .02, seed: 61, closed: true }));
    paper(g, b, col, h * .08, 0);
    const sq = h * .14, cols = Math.ceil(w / sq);
    for (const yy of [-h / 2 + sq * .4, h / 2 - sq * 1.4]) for (let k = 0; k < cols; k++) {
      g.fillStyle = k % 2 ? C.white : C.navy; g.fillRect(-w / 2 + k * sq + sq * .1, yy, sq * .8, sq);
    }
    g.font = `900 ${h * .42}px ui-rounded, "Segoe UI", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(80,20,20,.3)'; g.fillText(label, h * .03, h * .06);
    g.fillStyle = C.white; g.fillText(label, 0, h * .02);
    g.fillStyle = pat(g, 'paper'); g.fill(b);
  });
}

// ---------- paper trains (wheels on the rail at y 0, facing +x, origin at the engine's middle) ----------
const TR = { x: -110, y: -92, w: 196, h: 98 };
const GIFTS = [[C.red, C.gold], [C.blue, C.white], [C.gold, C.red], [C.green, C.white], ['#8a6cc4', C.gold], [C.coral, C.white]];
function trainPart(R, res) {
  return cached(`tr-${R.key}-${res.toFixed(2)}`, () => {
    const c = makeCanvas(Math.ceil(TR.w * res), Math.ceil(TR.h * res)), g = c.getContext('2d');
    g.scale(res, res); g.translate(-TR.x, -TR.y);
    trainBody(g, R);
    return c;
  });
}
const rect = (x, y, w, h, r = 0) => blob(p => r ? p.roundRect(x, y, w, h, r) : p.rect(x, y, w, h));
function gift(g, x, y, w, h, [box, rib]) {
  const b = rect(x, y - h, w, h, 1);
  paper(g, b, box, 1.2, 0);
  g.save(); g.clip(b); g.fillStyle = 'rgba(0,0,30,.14)'; g.fillRect(x + w * .62, y - h, w, h); g.restore();
  g.fillStyle = rib; g.fillRect(x + w * .42, y - h, w * .16, h); g.fillRect(x, y - h * .62, w, h * .14);
  for (const s of [-1, 1]) paper(g, ell(x + w / 2 + s * 3.2, y - h - 2.4, 3.6, 2.2, s * .5), rib, .6, 0);
}
function trainBody(g, R) {
  const col = R.color, seat = R.seat || 0;
  // flatcar full of presents, coupled behind the engine
  g.fillStyle = C.navy; g.fillRect(-52, -13, 12, 4);
  paper(g, rect(-102, -17, 54, 9, 1.5), C.navy, 1.2, 0);
  paper(g, rect(-104, -21, 58, 5, 1), C.kraft, 1, 0);
  const a = GIFTS[seat % 6], b = GIFTS[(seat + 2) % 6], c = GIFTS[(seat + 4) % 6];
  gift(g, -100, -21, 20, 16, a);
  gift(g, -77, -21, 24, 24, b);
  gift(g, -96, -37, 12, 10, c);
  // chassis
  paper(g, rect(-46, -18, 104, 10, 2), C.navy, 1.4, 0);
  // cowcatcher
  paper(g, toPath([{ x: 54, y: -18 }, { x: 60, y: -18 }, { x: 75, y: -2 }, { x: 54, y: -2 }]), C.red, 1, 0);
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1.2; g.beginPath();
  for (const x of [58, 63, 68]) { g.moveTo(x, -17); g.lineTo(x + 3, -3); }
  g.stroke();
  // boiler
  const boiler = rect(-2, -46, 58, 30, 10);
  paper(g, boiler, col, 1.6, 0);
  g.save(); g.clip(boiler);
  g.fillStyle = 'rgba(0,0,30,.2)'; g.fillRect(-2, -25, 60, 10);
  g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-2, -44, 60, 5);
  g.fillStyle = C.gold; g.fillRect(14, -46, 3, 30); g.fillRect(33, -46, 3, 30);
  g.restore();
  paper(g, ell(56, -31, 5, 15), C.navy, 1, 0);
  // wreath with a red bow on the boiler
  g.strokeStyle = '#2f8a4c'; g.lineWidth = 3.4; g.beginPath(); g.arc(45, -31, 6.5, 0, TAU); g.stroke();
  g.fillStyle = C.red; for (const [x, y] of [[41, -36], [49, -27], [43, -25]]) { g.beginPath(); g.arc(x, y, 1.2, 0, TAU); g.fill(); }
  paper(g, toPath([{ x: 45, y: -24 }, { x: 40, y: -21 }, { x: 40, y: -27 }]), C.red, .5, 0);
  paper(g, toPath([{ x: 45, y: -24 }, { x: 50, y: -21 }, { x: 50, y: -27 }]), C.red, .5, 0);
  // dome, stack and lamp
  paper(g, blob(p => { p.moveTo(14, -45); p.quadraticCurveTo(14, -54, 21, -54); p.quadraticCurveTo(28, -54, 28, -45); p.closePath(); }), C.gold, 1, 0);
  paper(g, toPath([{ x: 37, y: -45 }, { x: 47, y: -45 }, { x: 51, y: -64 }, { x: 33, y: -64 }]), C.navy, 1.2, 0);
  paper(g, rect(31, -70, 22, 6, 2), C.navy, 1, 0);
  paper(g, toPath(cutPts([{ x: 31, y: -70 }, { x: 53, y: -70 }, { x: 52, y: -73 }, { x: 32, y: -73 }], { seg: 4, jag: .8, seed: 11, closed: true })), C.white, .6, 0);
  const lg = g.createRadialGradient(60, -50, 0, 60, -50, 16);
  lg.addColorStop(0, 'rgba(255,230,140,.75)'); lg.addColorStop(1, 'rgba(255,230,140,0)');
  g.fillStyle = lg; g.fillRect(44, -66, 32, 32);
  paper(g, rect(48, -54, 9, 8, 2), C.navy, .8, 0);
  g.fillStyle = C.glow; g.beginPath(); g.arc(57, -50, 3, 0, TAU); g.fill();
  // cab, with the engineer at the window
  const cab = rect(-44, -70, 46, 56, 3);
  paper(g, cab, col, 1.8, 0);
  g.save(); g.clip(cab); g.fillStyle = 'rgba(0,0,30,.2)'; g.fillRect(-44, -24, 50, 12); g.fillStyle = C.gold; g.fillRect(-44, -27, 50, 2.5); g.restore();
  const win = rect(-34, -63, 26, 23, 4);
  g.fillStyle = '#ffd36b'; g.fill(win);
  g.save(); g.clip(win); engineer(g, R, -20, -46); g.restore();
  g.strokeStyle = C.navy; g.lineWidth = 2.4; g.stroke(win);
  g.fillStyle = C.navy; g.fillRect(-22, -63, 2, 23);
  paper(g, rect(-50, -78, 58, 9, 3), C.navy, 1.4, 0);
  paper(g, toPath(cutPts([{ x: -51, y: -78 }, { x: 9, y: -78 }, { x: 7, y: -82 }, { x: -49, y: -82 }], { seg: 5, jag: 1.2, seed: 7, closed: true })), C.white, .8, 0);
}
// a little animal engineer in a Santa hat
function engineer(g, R, hx, hy) {
  const fur = R.fur;
  if (R.kind === 'hare') for (const x of [-4, 4]) { felt(g, ell(hx + x, hy - 11, 2.6, 7, x * .06), fur); }
  else if (R.kind === 'fox') for (const x of [-6, 6]) felt(g, toPath([{ x: hx + x - 3, y: hy - 5 }, { x: hx + x * 1.2, y: hy - 13 }, { x: hx + x + 3, y: hy - 5 }]), fur);
  else for (const x of [-7, 7]) felt(g, ell(hx + x, hy - 6, 3.2, 3.2), R.kind === 'badger' ? '#8d8f98' : fur);
  const head = ell(hx, hy, 8.5, 8);
  felt(g, head, fur);
  if (R.kind === 'badger') { g.save(); g.clip(head); g.fillStyle = '#2a2b33'; for (const x of [-4, 4]) g.fill(ell(hx + x, hy - 1, 2.4, 9)); g.restore(); }
  g.fillStyle = R.kind === 'fox' ? '#fbf4e8' : R.kind === 'bear' ? '#d9b28a' : '#f6f0e6';
  g.fill(ell(hx + 5, hy + 3, 5, 3.4));
  g.fillStyle = R.kind === 'hare' ? '#e88a95' : '#23202a'; g.beginPath(); g.arc(hx + 9, hy + 2, 1.5, 0, TAU); g.fill();
  g.fillStyle = '#1b1c26'; for (const x of [hx + 1, hx + 6]) { g.beginPath(); g.arc(x, hy - 1, 1.3, 0, TAU); g.fill(); }
  g.fillStyle = 'rgba(244,120,120,.4)'; g.beginPath(); g.arc(hx - 1, hy + 3.5, 1.8, 0, TAU); g.fill();
  paper(g, toPath([{ x: hx - 9, y: hy - 5 }, { x: hx + 8, y: hy - 6 }, { x: hx - 7, y: hy - 18 }]), C.red, .8, 0);
  paper(g, rect(hx - 10, hy - 7.5, 19, 4, 2), C.white, .5, 0);
  g.fillStyle = C.white; g.beginPath(); g.arc(hx - 8, hy - 17, 2.4, 0, TAU); g.fill();
}
function wheel(g, x, y, r, a) {
  g.fillStyle = 'rgba(20,20,40,.25)'; g.beginPath(); g.arc(x + .8, y + 1, r, 0, TAU); g.fill();
  g.fillStyle = C.red; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.fillStyle = '#b8402f'; g.beginPath(); g.arc(x, y, r * .72, 0, TAU); g.fill();
  g.strokeStyle = C.red; g.lineWidth = Math.max(1, r * .16); g.beginPath();
  for (let k = 0; k < 6; k++) { const q = a + k * TAU / 6; g.moveTo(x, y); g.lineTo(x + Math.cos(q) * r * .72, y + Math.sin(q) * r * .72); }
  g.stroke();
  g.fillStyle = C.gold; g.beginPath(); g.arc(x, y, r * .26, 0, TAU); g.fill();
}
function drawTrain(g, R, spin, res) {
  g.drawImage(trainPart(R, res), TR.x, TR.y, TR.w, TR.h);
  for (const x of [-92, -58]) wheel(g, x, -6, 6, spin * 11 / 6);
  wheel(g, 48, -6, 6, spin * 11 / 6);
  for (const x of [-27, -2, 23]) wheel(g, x, -11, 11, spin);
  const pin = x => ({ x: x + Math.cos(spin) * 6, y: -11 + Math.sin(spin) * 6 });
  const A = pin(-27), B = pin(23);
  g.strokeStyle = C.gold; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.moveTo(B.x, B.y); g.lineTo(40, -18); g.stroke();
  g.fillStyle = C.navy; for (const p of [A, pin(-2), B]) { g.beginPath(); g.arc(p.x, p.y, 1.6, 0, TAU); g.fill(); }
}
const trainLook = (seat, color) => {
  const kind = KINDS[seat % 4];
  return { key: `${kind}-${color}-${seat % 6}`, kind, fur: FUR[kind], color, seat };
};
// ---------- slope geometry ----------
// s runs down the slope, d runs across it toward the viewer, w = s + scroll is world position
function geom(W, H) {
  const th = CFG.theta * Math.PI / 180, u = { x: Math.cos(th), y: Math.sin(th) }, n = { x: -u.y, y: u.x }, y0 = CFG.top * H;
  const pt = (s, d) => ({ x: u.x * s + n.x * d, y: y0 + u.y * s + n.y * d });
  const sAt = (x, d) => (x - n.x * d) / u.x;
  const a0 = CFG.amp[0] * H, a1 = CFG.amp[1] * H, k0 = TAU / (CFG.lam[0] * H), k1 = TAU / (CFG.lam[1] * H), half = HALF * H;
  const cD = w => H * CFG.dc + a0 * Math.sin(w * k0) + a1 * Math.sin(w * k1 + 1.3);
  const cK = w => a0 * k0 * Math.cos(w * k0) + a1 * k1 * Math.cos(w * k1 + 1.3);
  const eB = w => cD(w) - half + H * .0016 * nz(w / H * 26, 1);
  const eF = w => cD(w) + half + H * .0016 * nz(w / H * 26, 2);
  return { W, H, u, n, pt, sAt, cD, cK, eB, eF, half, dBank: CFG.dBank * H, sMin: -.5 * H, sMax: W / u.x + .4 * H };
}
function* along(scroll, step, sMin, sMax, phase = 0) {
  for (let i = Math.ceil((sMin + scroll - phase) / step); ; i++) { const s = i * step + phase - scroll; if (s > sMax) return; yield [i, s]; }
}
const band = (G, d1, d2) => toPath([G.pt(G.sMin - G.H, d1), G.pt(G.sMax + G.H, d1), G.pt(G.sMax + G.H, d2), G.pt(G.sMin - G.H, d2)]);

// trains stay on the rails
const GROUND = { h: 0, sl: 0 };
const air = () => GROUND;
const laneOf = (G, w, laneD) => G.cD(w) + laneD * G.half * .78;
const gaugeOf = (H, n) => Math.min(H * .008, H * HALF * 1.33 / Math.max(1, n - 1) * .45);
const nearCreek = (w, H, m) => { const P = CREEK.P * H, x = ((w - CREEK.ph * H) % P + P) % P; return Math.min(x, P - x) < m * H; };
// ---------- the race plane ----------
// one state per canvas, so the live race and a video export never share spray or tracks
let state = null;
const FONT = (wt, px) => `${wt} ${px}px ui-rounded, "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif`;

function racerPos(G, R, scroll) {
  const w = R.w;
  return { s: w - scroll, w, d: laneOf(G, w, R.laneD), k: G.cK(w), a: air() };
}

function tagSize(g, name, n, H) {
  const fs = Math.max(10, H * .014);
  g.font = FONT(700, fs); const w1 = g.measureText(name).width;
  g.font = FONT(800, fs); const w2 = g.measureText(n).width;
  return { fs, w1, w: w1 + w2 + fs * 2.6, h: fs * 1.9 };
}
function tag(g, x, y, ax, ay, name, n, lead, H) {
  const { fs, w1, w, h } = tagSize(g, name, n, H), left = x - w / 2, top = y - h / 2;
  g.strokeStyle = 'rgba(70,60,50,.5)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x, y + h / 2); g.quadraticCurveTo(x, (y + ay) / 2 + 6, ax, ay); g.stroke();
  const p = blob(q => q.roundRect(left, top, w, h, h * .22));
  g.save(); g.translate(1.2, 2); g.fillStyle = 'rgba(40,30,20,.22)'; g.fill(p); g.restore();
  g.fillStyle = lead ? '#ffe08a' : C.paper; g.fill(p); texFill(g, p, 'paper');
  g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillStyle = '#3b2f22'; g.font = FONT(700, fs); g.fillText(name, left + fs * .8, y + 1);
  g.fillStyle = '#2f7a44'; g.font = FONT(800, fs); g.fillText(n, left + fs * 1.6 + w1, y + 1);
}

function layerRace(g, W, H, t, dt, race) {
  const G = geom(W, H), { pt, cD, cK, eB, eF, half } = G, scroll = race.scroll;
  const smp = [];
  for (const [i, s] of along(scroll, H * .012, G.sMin, G.sMax)) { const w = s + scroll; smp.push({ i, s, w, c: cD(w), b: eB(w), f: eF(w), k: cK(w) }); }
  const first = smp[0], last = smp[smp.length - 1];
  const scrollTex = (path, name) => texFill(g, path, name, G.u.x * scroll, G.u.y * scroll);
  const line = (pts) => { const p = new Path2D(); pts.forEach((q, i) => i ? p.lineTo(q.x, q.y) : p.moveTo(q.x, q.y)); return p; };

  // the slope is one big torn sheet resting on the hills
  const a0 = pt(0, -H * .05), a1 = pt(0, 0);
  let gr = g.createLinearGradient(a0.x, a0.y, a1.x, a1.y); gr.addColorStop(0, 'rgba(25,35,70,0)'); gr.addColorStop(1, 'rgba(25,35,70,.3)');
  g.fillStyle = gr; g.fill(band(G, -H * .05, 0));
  const topEdge = smp.map(q => pt(q.s, H * .004 * nz(q.w / H * 40, 3) - H * .003));
  const sheet = toPath([...topEdge, pt(last.s, G.dBank + H * .3), pt(first.s, G.dBank + H * .3)]);
  g.save(); g.translate(H * .003, H * .006); g.fillStyle = 'rgba(30,34,66,.22)'; g.fill(sheet); g.restore();
  const s0 = pt(0, 0), s1 = pt(0, G.dBank);
  gr = g.createLinearGradient(s0.x, s0.y, s1.x, s1.y); gr.addColorStop(0, '#f8f6fb'); gr.addColorStop(1, '#cdd3ea');
  g.fillStyle = gr; g.fill(sheet); scrollTex(sheet, 'paper');
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.stroke(line(topEdge));

  // creeks cut through the sheet
  const creeks = [];
  for (const [j, s] of along(scroll, CREEK.P * H, G.sMin - H * .1, G.sMax + H * .1, CREEK.ph * H)) {
    const L = [], Rr = [], wid = H * .01;
    for (let d = -H * .006; d <= G.dBank + H * .03; d += H * .008) { const o = H * .012 * Math.sin(d / H * 28 + j); L.push(pt(s + o - wid, d)); Rr.push(pt(s + o + wid, d)); }
    const water = toPath([...L, ...Rr.slice().reverse()]);
    creeks.push({ s, w: s + scroll, water });
    g.fillStyle = '#3f86c0'; g.fill(water);
    g.save(); g.clip(water);
    g.save(); g.translate(H * .004, H * .004); g.fillStyle = C.water; g.fill(water); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(1, H * .0016); g.setLineDash([H * .008, H * .02]); g.lineDashOffset = -t * H * .05;
    g.stroke(line(L.map((p, k) => ({ x: lerp(p.x, Rr[k].x, .45), y: lerp(p.y, Rr[k].y, .45) })))); g.setLineDash([]);
    g.restore();
    for (const [side, E] of [[-1, L], [1, Rr]]) {
      const inner = E.map(p => ({ x: p.x - side * H * .0035, y: p.y }));
      const strip = toPath([...cutPts(E, { seg: H * .006, jag: H * .002, seed: j * 7 + side }), ...cutPts(inner, { seg: H * .006, jag: H * .003, seed: j * 9 + side }).reverse()]);
      g.fillStyle = C.white; g.fill(strip);
    }
  }

  // the rail bed: a ribbon of paler paper laid on the snow
  const back = smp.map(q => pt(q.s, q.b)), front = smp.map(q => pt(q.s, q.f));
  const course = toPath([...back, ...front.slice().reverse()]);
  g.save(); g.translate(H * .002, H * .004); g.fillStyle = 'rgba(30,34,66,.16)'; g.fill(course); g.restore();
  g.fillStyle = '#ecebf3'; g.fill(course); scrollTex(course, 'paper');
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1.5; g.stroke(line(back));
  g.strokeStyle = 'rgba(110,140,190,.45)'; g.lineWidth = 1.2; g.stroke(line(front));

  // start line and finish line
  const wStart = race.wStart, sStart = wStart - scroll, wFin = race.wFin, sFin = wFin - scroll, finIn = sFin > G.sMin && sFin < G.sMax;
  if (sStart > G.sMin && sStart < G.sMax) {
    g.strokeStyle = C.coral; g.lineWidth = Math.max(2, H * .004); g.lineCap = 'round';
    g.stroke(line([pt(sStart, eB(wStart) + H * .002), pt(sStart, eF(wStart) - H * .002)]));
  }
  if (finIn) {
    const sq = H * .007, b0 = eB(wFin), f0 = eF(wFin), rows = Math.ceil((f0 - b0) / sq);
    for (let r = 0; r < rows; r++) for (let c = 0; c < 2; c++) {
      g.fillStyle = (r + c) % 2 ? C.navy : C.white;
      g.fill(toPath([pt(sFin + c * sq, b0 + r * sq), pt(sFin + (c + 1) * sq, b0 + r * sq), pt(sFin + (c + 1) * sq, b0 + (r + 1) * sq), pt(sFin + c * sq, b0 + (r + 1) * sq)]));
    }
  }

  // popsicle-stick bridges over the creeks
  for (const cr of creeks) {
    g.save(); g.clip(course); g.fillStyle = '#3f86c0'; g.fill(cr.water); g.restore();
    const span = H * .064, n0 = 8;
    for (let q = 0; q < n0; q++) {
      const ss = cr.s - span / 2 + (q + .5) * span / n0, pw = span / n0 * .8, ww = ss + scroll;
      const pl = toPath([pt(ss - pw / 2, eB(ww) - H * .005), pt(ss + pw / 2, eB(ww) - H * .005), pt(ss + pw / 2, eF(ww) + H * .005), pt(ss - pw / 2, eF(ww) + H * .005)]);
      paper(g, pl, q % 3 ? C.stick : '#d6ae74', H * .0025, 0);
    }
  }

  // every lane is a little railway built from that racer's contribution graph: one tie per day, already laid
  const lanes = race.lanes, gauge = gaugeOf(H, lanes.length), tieS = H * .0034, tieD = gauge * .95;
  const ties = [], wLo = scroll + G.sMin - H * .02, wHi = scroll + G.sMax + H * .02;
  if (race.track) {
    const w0 = race.wStart, step = (race.wFin - w0) / TIES;
    const k0 = Math.floor((wLo - w0) / step), k1 = Math.ceil((wHi - w0) / step);
    for (const tr of race.track) for (let k = k0; k <= k1; k++) ties.push({ w: w0 + (k + .5) * step, laneD: tr.laneD, lv: k < 0 || k >= TIES ? 5 : tr.lv[k] });
  } else if (race.deco) {
    // the quiet scenes get a made-up year of ties so the track reads before anyone races
    const step = H * .021;
    lanes.forEach((laneD, l) => {
      const off = l * H * .006;
      for (let k = Math.floor((wLo - off) / step); k <= Math.ceil((wHi - off) / step); k++) {
        const h = hash(k, 90 + l), lv = h < .3 ? 0 : h < .55 ? 1 : h < .78 ? 2 : h < .93 ? 3 : 4;
        ties.push({ w: k * step + off, laneD, lv });
      }
    });
  }
  const bed = new Path2D();
  for (const L of lanes) {
    const a = smp.map(q => pt(q.s, q.c + L * half * .78 - gauge * 1.25)), b = smp.map(q => pt(q.s, q.c + L * half * .78 + gauge * 1.25));
    a.forEach((p, j) => j ? bed.lineTo(p.x, p.y) : bed.moveTo(p.x, p.y));
    for (let j = b.length - 1; j >= 0; j--) bed.lineTo(b[j].x, b[j].y);
    bed.closePath();
  }
  g.fillStyle = 'rgba(120,112,150,.16)'; g.fill(bed);
  const ink = [new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D()], shade = new Path2D();
  for (const q of ties) {
    const s = q.w - scroll; if (s > G.sMax + H * .02) continue;
    const d = cD(q.w) + q.laneD * half * .78;
    const pts = [[-tieS, -tieD], [tieS, -tieD], [tieS, tieD], [-tieS, tieD]].map(([x, y]) => pt(s + x, d + y));
    pts.forEach((p, j) => j ? ink[q.lv].lineTo(p.x, p.y) : ink[q.lv].moveTo(p.x, p.y)); ink[q.lv].closePath();
    pts.forEach((p, j) => j ? shade.lineTo(p.x + tieS * .3, p.y + tieS * .45) : shade.moveTo(p.x + tieS * .3, p.y + tieS * .45)); shade.closePath();
  }
  g.fillStyle = 'rgba(30,34,66,.22)'; g.fill(shade);
  g.fillStyle = '#d9d7e2'; g.fill(ink[0]);
  for (let lv = 1; lv < 5; lv++) { g.fillStyle = SQUARE_GREENS[lv]; g.fill(ink[lv]); }
  g.fillStyle = '#a5866b'; g.fill(ink[5]);
  const rails = new Path2D(), shine = new Path2D();
  for (const L of lanes) for (const side of [-1, 1]) {
    smp.forEach((q, j) => { const p = pt(q.s, q.c + L * half * .78 + side * gauge * .62); j ? rails.lineTo(p.x, p.y) : rails.moveTo(p.x, p.y); });
    smp.forEach((q, j) => { const p = pt(q.s, q.c + L * half * .78 + side * gauge * .62); j ? shine.lineTo(p.x, p.y - H * .0008) : shine.moveTo(p.x, p.y - H * .0008); });
  }
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(30,34,66,.25)'; g.lineWidth = Math.max(1.4, H * .0024); g.save(); g.translate(0, H * .001); g.stroke(rails); g.restore();
  g.strokeStyle = C.steel; g.lineWidth = Math.max(1.2, H * .0019); g.stroke(rails);
  g.strokeStyle = 'rgba(220,226,240,.85)'; g.lineWidth = Math.max(.6, H * .0007); g.stroke(shine);
  // scenery placed on a fixed world grid so it scrolls with the snow
  const back3 = [], front3 = [], spot = (side, w, c, m) => {
    const lo = side ? c + half + m : H * .025, hi = side ? G.dBank - H * .02 : c - half - m;
    return hi > lo ? [lo, hi] : null;
  };
  for (const [i, s] of along(scroll, H * .06, G.sMin, G.sMax + H * .25)) {
    const w = s + scroll; if (nearCreek(w, H, .07)) continue;
    for (const side of [0, 1]) {
      if (hash(i, 10 + side) < .3) continue;
      const rg = spot(side, w, cD(w), H * .045); if (!rg) continue;
      const sz = Math.floor(hash(i, 15 + side) * 4), h = Math.round(H * (.05 + .013 * sz) * (side ? .75 : 1));
      (side ? front3 : back3).push({ d: lerp(rg[0], rg[1], hash(i, 12 + side)), s: s + (hash(i, 14) - .5) * H * .03, spr: pineSprite(h, Math.floor(hash(i, 16 + side) * 3) + sz * 3), sh: h * .22 });
    }
  }
  for (const [i, s] of along(scroll, H * .075, G.sMin, G.sMax + H * .1, H * .03)) {
    const w = s + scroll; if (nearCreek(w, H, .04)) continue;
    for (const side of [0, 1]) {
      if (hash(i, 30 + side) < .25) continue;
      const rg = spot(side, w, cD(w), H * .012); if (!rg) continue;
      const rock = hash(i, 33 + side) < .3, wd = Math.round(H * (.022 + .01 * Math.floor(hash(i, 34 + side) * 3))), v = Math.floor(hash(i, 35 + side) * 4);
      (side ? front3 : back3).push({ d: lerp(rg[0], rg[1], hash(i, 36 + side)), s, spr: rock ? presentSprite(Math.round(wd * .7), (((v + i) % 5) + 5) % 5) : driftSprite(wd, v), sh: 0 });
    }
  }
  for (const [i, s] of along(scroll, H * .85, G.sMin, G.sMax + H * .1, H * .4)) {
    const w = s + scroll; if (nearCreek(w, H, .1)) continue;
    const n = 3 + (hash(i, 40) < .5 ? 1 : 0), side = cD(w) - half < H * .075 ? 1 : 0;
    for (let k = 0; k < n; k++) {
      const ss = s + k * H * .022, ww = ss + scroll, d = side ? eF(ww) + H * .03 + (k % 2) * H * .006 : eB(ww) - H * .026 - (k % 2) * H * .006;
      const hop = Math.abs(Math.sin(t * 5 + k * 1.3 + i)) * H * .006;
      (side ? front3 : back3).push({ d, s: ss, spr: critterSprite(Math.round(H * .026), (((i + k) % 4) + 4) % 4), lift: hop, sh: H * .006 });
    }
  }
  const drawItems = list => {
    list.sort((a, b) => a.d - b.d);
    for (const it of list) {
      const p = pt(it.s, it.d);
      if (it.sh) { g.fillStyle = 'rgba(40,60,110,.16)'; g.beginPath(); g.ellipse(p.x + it.sh * .3, p.y, it.sh, it.sh * .22, 0, 0, TAU); g.fill(); }
      put(g, it.spr, p.x, p.y - (it.lift || 0));
    }
  };
  drawItems(back3);

  // toothpick fences strung with twinkling Christmas lights
  const fence = (dOf, off, rails) => {
    const posts = [], ph = H * .022, sw = Math.max(1.5, H * .0022);
    for (const q of smp) if (q.i % 4 === 0 && !nearCreek(q.w, H, .045)) posts.push({ i: q.i, p: pt(q.s, dOf(q) + off) });
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(30,34,66,.18)'; g.lineWidth = sw;
    g.beginPath(); for (const { p } of posts) { g.moveTo(p.x + 1.5, p.y + 1); g.lineTo(p.x + ph * .25, p.y + ph * .08); } g.stroke();
    g.strokeStyle = C.stick; g.lineWidth = sw;
    g.beginPath(); for (const { p } of posts) { g.moveTo(p.x, p.y); g.lineTo(p.x, p.y - ph); } g.stroke();
    g.strokeStyle = '#3d3a55'; g.lineWidth = Math.max(1, H * .0012);
    const bulbs = BULBS.map(() => []), glow = [];
    g.beginPath();
    for (let k = 1; k < posts.length; k++) {
      const a = posts[k - 1], b = posts[k]; if (b.i - a.i > 4) continue;
      const mx = (a.p.x + b.p.x) / 2, my = (a.p.y + b.p.y) / 2 - ph * .8 + ph * .35;
      g.moveTo(a.p.x, a.p.y - ph * .9); g.quadraticCurveTo(mx, my + ph * .2, b.p.x, b.p.y - ph * .9);
      for (let f = 1; f < 5; f++) {
        const tt = f / 5, x = lerp(a.p.x, b.p.x, tt), y = lerp(a.p.y, b.p.y, tt) - ph * .9 + 4 * tt * (1 - tt) * ph * .3 + ph * .12;
        const c = (((a.i / 4 + f) % BULBS.length) + BULBS.length) % BULBS.length, on = Math.sin(t * 2.4 + a.i * .9 + f * 2.1) > -.4;
        bulbs[c].push(x, y); if (on) glow.push(x, y, c);
      }
    }
    g.stroke();
    const br = Math.max(1.4, H * .0022);
    for (let z = 0; z < glow.length; z += 3) put(g, glowSprite(Math.round(br * 4), glow[z + 2]), glow[z], glow[z + 1]);
    bulbs.forEach((v, k) => {
      const bp = new Path2D();
      for (let z = 0; z < v.length; z += 2) { bp.moveTo(v[z] + br, v[z + 1] + br * .4); bp.ellipse(v[z], v[z + 1] + br * .4, br * .8, br * 1.15, 0, 0, TAU); }
      g.fillStyle = BULBS[k]; g.fill(bp);
    });
    for (const cr of creeks) {
      const s0 = cr.s - H * .036, s1 = cr.s + H * .036, at = s => ({ b: eB(s + scroll), f: eF(s + scroll) });
      const d0 = dOf(at(s0)) + off * .4, d1 = dOf(at(s1)) + off * .4, A = pt(s0, d0), B = pt(s1, d1);
      g.strokeStyle = C.stick; g.lineWidth = sw;
      g.beginPath(); for (const p of [A, B, pt(cr.s, (d0 + d1) / 2)]) { g.moveTo(p.x, p.y); g.lineTo(p.x, p.y - ph * .75); } g.moveTo(A.x, A.y - ph * .7); g.lineTo(B.x, B.y - ph * .7); g.stroke();
    }
  };
  fence(q => q.b, -H * .012);

  // banners strung between two tall poles on the far edge, facing the camera
  const arch = (sB, wB, label, col) => {
    if (!(sB > G.sMin - H * .2 && sB < G.sMax + H * .2)) return null;
    const bw = H * .2, bh = H * .046, ph = H * .1, th = Math.atan2(G.u.y, G.u.x);
    const pA = pt(sB - bw * .55, eB(wB - bw * .55) - H * .012), pB = pt(sB + bw * .55, eB(wB + bw * .55) - H * .012);
    const mid = { x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 - ph + bh * .55 };
    g.lineCap = 'round';
    for (const p of [pA, pB]) {
      g.fillStyle = 'rgba(40,60,110,.18)'; g.beginPath(); g.ellipse(p.x + H * .004, p.y, H * .008, H * .002, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(30,34,66,.2)'; g.lineWidth = Math.max(3, H * .0055); g.beginPath(); g.moveTo(p.x + 2, p.y); g.lineTo(p.x + 2, p.y - ph + 2); g.stroke();
      // candy-cane poles
      const cane = new Path2D(), hr = H * .009, dir = p === pA ? -1 : 1;
      cane.moveTo(p.x, p.y); cane.lineTo(p.x, p.y - ph); cane.arc(p.x + dir * hr, p.y - ph, hr, Math.PI * (dir > 0 ? 1 : 0), Math.PI * (dir > 0 ? 2 : 1), dir < 0);
      g.lineWidth = Math.max(3, H * .0055); g.strokeStyle = C.white; g.stroke(cane);
      g.save(); g.setLineDash([H * .006, H * .006]); g.strokeStyle = C.red; g.stroke(cane); g.restore();
    }
    g.save(); g.translate(mid.x, mid.y); g.rotate(th + Math.sin(t * 1.4) * .012); put(g, bannerSprite(Math.round(bw), Math.round(bh), label, col), 0, 0); g.restore();
    const bbw = bw * Math.cos(th) + bh * Math.sin(th), bbh = bh * Math.cos(th) + bw * Math.sin(th);
    return { x: mid.x, y: mid.y, w: bbw, h: bbh };
  };
  const banner = arch(sFin, wFin, 'NORTH POLE', C.red), startArch = arch(sStart, wStart, 'ALL ABOARD', C.green);
  const avoid = [banner, startArch].filter(Boolean);

  // trains, sorted back to front
  const rs = race.racers.map((R, i) => ({ i, R, ...racerPos(G, R, scroll) }));
  rs.sort((a, b) => a.d - b.d);
  const sc = H * CFG.S / 100, res = clamp(sc * DPR * 1.6, .4, 2), th = Math.atan2(G.u.y, G.u.x);
  const steam = state.steam ||= [], acc = state.acc ||= [];
  for (const r of rs) {
    const p = pt(r.s, r.d), k = r.k;
    g.fillStyle = 'rgba(40,40,90,.2)'; g.beginPath(); g.ellipse(p.x - 14 * sc * G.u.x, p.y + H * .001, 92 * sc, 7 * sc, th, 0, TAU); g.fill();
    const ang = Math.atan2(G.u.y + G.n.y * k, G.u.x + G.n.x * k);
    g.save(); g.translate(p.x, p.y); g.rotate(ang); g.scale(sc, sc);
    drawTrain(g, r.R, r.w / (11 * sc), res);
    g.restore();
    // steam from the stack: a steady chuff, more when it's moving fast
    if (dt > 0) {
      acc[r.i] = (acc[r.i] || 0) + (1.2 + 5 * Math.min(1.2, r.R.speedK)) * dt;
      while (acc[r.i] >= 1) { acc[r.i]--; steam.push({ w: r.w + 42 * sc, d: r.d, h: 72 * sc, age: 0, k: .8 + Math.random() * .4, vw: -H * (.01 + Math.random() * .02) }); }
    }
  }
  // busier days blow bigger puffs
  if (dt > 0) for (const dr of race.drops || []) {
    const R = race.racers[dr.i]; if (!R || !dr.lv) continue;
    for (let z = 0; z < dr.lv; z++) steam.push({ w: R.w + 42 * sc, d: laneOf(G, R.w, R.laneD), h: 72 * sc, age: 0, k: .7 + dr.lv * .22 + Math.random() * .2, vw: -H * (.01 + Math.random() * .03) });
  }
  if (steam.length > 420) steam.splice(0, steam.length - 420);
  const puffs = [new Path2D(), new Path2D(), new Path2D()], psh = new Path2D();
  state.steam = steam.filter(q => {
    q.age += dt / 1.7; if (q.age >= 1) return false;
    q.w += q.vw * dt; q.h += H * .045 * dt * (1 - q.age * .6);
    const p = pt(q.w - scroll, q.d), rr = H * lerp(.0035, .012, Math.sqrt(q.age)) * q.k, y = p.y - q.h, b = q.age < .45 ? 0 : q.age < .75 ? 1 : 2;
    puffs[b].moveTo(p.x + rr, y); puffs[b].arc(p.x, y, rr, 0, TAU);
    psh.moveTo(p.x + rr + rr * .25, y + rr * .3); psh.arc(p.x + rr * .25, y + rr * .3, rr, 0, TAU);
    return true;
  });
  g.fillStyle = 'rgba(70,70,120,.14)'; g.fill(psh);
  [1, .7, .38].forEach((al, b) => { g.globalAlpha = al; g.fillStyle = '#f7f3ec'; g.fill(puffs[b]); });
  g.globalAlpha = 1;
  // front fence, finish banner, front scenery
  fence(q => q.f, H * .014);
  drawItems(front3);

  // confetti once the leader crosses
  const lead = Math.max(...rs.map(r => r.s));
  if (banner && lead > sFin && dt > 0 && state.confetti.length < 260) {
    for (let z = 0; z < 4; z++) state.confetti.push({ x: banner.x + (Math.random() - .5) * banner.w, y: banner.y, vx: (Math.random() - .5) * H * .25, vy: -H * (.1 + Math.random() * .25), rot: Math.random() * TAU, vr: (Math.random() - .5) * 10, col: [C.coral, C.mustard, C.blue, '#85E13A', C.white][z % 5], s: H * (.005 + Math.random() * .004), life: 1 });
  }
  state.confetti = state.confetti.filter(c => {
    c.vy += H * .5 * dt; c.vx *= .99; c.x += (c.vx - race.camVel * G.u.x) * dt; c.y += Math.min(c.vy, H * .18) * dt; c.rot += c.vr * dt; c.life -= dt * .35;
    if (c.life <= 0 || c.y > H) return false;
    g.save(); g.translate(c.x, c.y); g.rotate(c.rot); g.scale(1, Math.cos(c.rot * 1.7)); g.fillStyle = c.col; g.fillRect(-c.s / 2, -c.s * .35, c.s, c.s * .7); g.restore();
    return true;
  });

  // name tags on threads, kept clear of the banners and of each other
  const placed = [];
  race.out = rs.map(r => { const p = pt(r.s, r.d); return { i: r.i, x: p.x, y: p.y - r.a.h }; });
  state.tags = () => rs.filter(r => r.R.tag).sort((a, b) => pt(a.s, a.d).x - pt(b.s, b.d).x).forEach(r => {
    const p = pt(r.s, r.d), ay = p.y - r.a.h - H * CFG.S * 1.25, sz = tagSize(g, r.R.name, r.R.n, H);
    let x = clamp(p.x + H * .01, sz.w / 2 + 4, W - sz.w / 2 - 4), y = ay - H * .035;
    const hit = (b) => Math.abs(x - b.x) < (sz.w + b.w) / 2 + 4 && Math.abs(y - b.y) < (sz.h + b.h) / 2 + 3;
    const ban = avoid.find(hit);
    if (ban) x = ban.x + Math.sign(p.x - ban.x || 1) * ((ban.w + sz.w) / 2 + 6);
    for (let z = 0; z < 8; z++) {
      const b = placed.find(hit) || avoid.find(hit);
      if (!b) break;
      y = b.y - (b.h + sz.h) / 2 - 4;
    }
    placed.push({ x, y, w: sz.w, h: sz.h });
    tag(g, x, y, p.x + H * .012, ay + H * .008, r.R.name, r.R.n, r.R.lead, H);
  });
}

// ---------- front bank: corrugated card under a lumpy snow sheet ----------
function layerBank(g, W, H, t) {
  const G = geom(W, H), { pt } = G, scroll = SPEED.bank * H * t, d0 = G.dBank;
  const a = pt(0, d0 - H * .04), b = pt(0, d0);
  let gr = g.createLinearGradient(a.x, a.y, b.x, b.y); gr.addColorStop(0, 'rgba(25,35,70,0)'); gr.addColorStop(1, 'rgba(25,35,70,.3)');
  g.fillStyle = gr; g.fill(band(G, d0 - H * .04, d0));
  const face = band(G, d0, d0 + H * .7), f0 = pt(0, d0), f1 = pt(0, d0 + H * .3);
  gr = g.createLinearGradient(f0.x, f0.y, f1.x, f1.y); gr.addColorStop(0, C.kraft); gr.addColorStop(1, '#a9733f');
  g.fillStyle = gr; g.fill(face);
  texFill(g, face, 'card', G.u.x * scroll, G.u.y * scroll);
  // the wavy flute you see on a torn cardboard edge
  const fl = new Path2D(), step = H * .007;
  let k0 = true;
  for (const [i, s] of along(scroll, step, G.sMin, G.sMax)) { const p = pt(s, d0 + H * (i % 2 ? .026 : .038)); k0 ? fl.moveTo(p.x, p.y) : fl.lineTo(p.x, p.y); k0 = false; }
  g.strokeStyle = 'rgba(110,70,35,.4)'; g.lineWidth = 1.3; g.stroke(fl);
  g.fillStyle = 'rgba(110,70,35,.22)'; g.fill(band(G, d0 + H * .041, d0 + H * .044));
  // lumpy snow sheet on top
  const top = [], low = [];
  for (const [, s] of along(scroll, H * .01, G.sMin, G.sMax)) {
    const w = (s + scroll) / H;
    top.push(pt(s, d0 - H * (.008 + .007 * nz(w * 9, 4) + .003 * nz(w * 31, 5))));
    low.push(pt(s, d0 + H * (.017 + .006 * nz(w * 13, 6) + .004 * Math.max(0, Math.sin(w * 47)))));
  }
  const snow = toPath([...top, ...low.reverse()]);
  g.save(); g.translate(H * .002, H * .006); g.fillStyle = 'rgba(60,45,30,.28)'; g.fill(snow); g.restore();
  g.fillStyle = '#fdfbf6'; g.fill(snow);
  texFill(g, snow, 'paper', G.u.x * scroll, G.u.y * scroll);
  // big paper pines right up against the lens
  for (const [i, s] of along(scroll, H * .42, G.sMin - H * .25, G.sMax + H * .2, H * .1)) {
    const h = Math.round(H * (.15 + .03 * Math.floor(hash(i, 50) * 4))), p = pt(s + (hash(i, 51) - .5) * H * .14, d0 + H * .004);
    g.fillStyle = 'rgba(40,40,70,.18)'; g.beginPath(); g.ellipse(p.x + h * .08, p.y, h * .22, h * .035, 0, 0, TAU); g.fill();
    put(g, pineSprite(h, 30 + ((i % 6) + 6) % 6), p.x, p.y);
  }
}

function lighting(g, W, H) {
  const L = cached(`light-${W | 0}x${H | 0}`, () => {
    const c = makeCanvas(Math.ceil(W / 2), Math.ceil(H / 2)), o = c.getContext('2d');
    o.scale(.5, .5);
    o.fillStyle = 'rgba(30,30,90,.1)'; o.fillRect(0, 0, W, H);
    const lg = o.createRadialGradient(W * .8, H * .11, 0, W * .8, H * .11, W * .7);
    lg.addColorStop(0, 'rgba(255,240,200,.14)'); lg.addColorStop(1, 'rgba(255,240,200,0)');
    o.fillStyle = lg; o.fillRect(0, 0, W, H);
    const vg = o.createRadialGradient(W / 2, H * .5, Math.min(W, H) * .4, W / 2, H * .5, Math.max(W, H) * .85);
    vg.addColorStop(0, 'rgba(20,20,60,0)'); vg.addColorStop(1, 'rgba(20,20,60,.32)');
    o.fillStyle = vg; o.fillRect(0, 0, W, H);
    return c;
  });
  g.drawImage(L, 0, 0, W, H);
}


// ---------- quiet scenes for the lobby, podium and video cards ----------
const backdrops = new WeakMap();
export interface PaperBackdropOptions {
  width: number;
  height: number;
  timeMs?: number;
  reducedMotion?: boolean;
  at?: 'course' | 'finish';
}
export function drawPaperBackdrop(g, o) {
  const { width: W, height: H, timeMs = 0, reducedMotion = false, at = 'course' } = o;
  if (!(W > 8 && H > 8)) return;
  const m = g.getTransform();
  DPR = Math.hypot(m.a, m.b) || 1; VW = W; VH = H;
  HALF = CFG.half;
  const Hs = Math.min(H, W * (W < H ? 1.75 : 1.3)), oy = (H - Hs) * .6;
  const sig = `${W | 0}x${H | 0}@${DPR}:${at}`;
  let st = backdrops.get(g.canvas);
  if (!st || st.sig !== sig || timeMs < st.time) {
    if (st && st.sig !== sig) sprites.clear();
    st = { sig, parts: [], confetti: [], hist: [], wasAir: [], prevW: [], vel: [], time: timeMs, clock: 0, T: 0, tAnim: timeMs / 1000, tags: null };
    backdrops.set(g.canvas, st);
  }
  if (sprites.size > 1200) sprites.clear();
  state = st;
  const dt = reducedMotion ? 0 : clamp((timeMs - st.time) / 1000, 0, .05);
  st.time = timeMs; st.tAnim += dt; st.clock += dt;
  const G = geom(W, Hs), w0 = START_W * Hs, wFin = w0 + COURSE * Hs, Wvis = W / G.u.x;
  let scroll;
  if (at === 'finish') {
    scroll = wFin - .55 * Wvis;
    st.T += dt * .25;
  } else {
    // an empty course drifting past the start gate, slow enough to read as calm
    const drift = .05;
    scroll = w0 - .45 * Wvis + drift * Hs * st.clock;
    st.T += dt * drift / SPEED.fg;
  }
  const race = { scroll, camVel: 0, wStart: w0, wFin: at === 'finish' ? wFin : Infinity, racers: [], out: [], lanes: [-.85, -.28, .28, .85], deco: true };
  layerSky(g, W, H, st.T);
  g.save(); g.translate(0, oy);
  layerMountain('far', g, W, Hs, st.T);
  layerMountain('mid', g, W, Hs, st.T);
  layerMountain('near', g, W, Hs, st.T);
  layerRace(g, W, Hs, st.tAnim, dt, race);
  layerBank(g, W, Hs, st.T);
  g.restore();
  lighting(g, W, H);
  snowfall(g, W, H, st.tAnim);
  const T = st.T;
  return { sky: SPEED.sky * .35 * T, far: SPEED.far * T, mid: SPEED.mid * T, near: SPEED.near * T, course: scroll / Hs, bank: SPEED.bank * T };
}

// one train on a short stretch of track, for the podium and the lobby
export function drawPaperSkierAt(g, x, y, size, color, seat = 0, timeMs = 0) {
  const m = g.getTransform();
  DPR = Math.hypot(m.a, m.b) || 1;
  const sc = size / 172, t = timeMs / 1000;
  g.save(); g.translate(x + 15 * sc, y); g.scale(sc, sc);
  g.fillStyle = 'rgba(40,40,90,.2)'; g.beginPath(); g.ellipse(-12, 3, 98, 6, 0, 0, TAU); g.fill();
  g.fillStyle = '#6b4a35'; for (let k = -110; k <= 80; k += 14) g.fillRect(k, 0, 8, 4);
  g.fillStyle = C.steel; g.fillRect(-114, -1, 196, 2.6);
  drawTrain(g, trainLook(seat, color), t * 2, clamp(sc * DPR, .4, 3));
  for (let k = 0; k < 4; k++) {
    const a = (t * .6 + k / 4) % 1;
    g.globalAlpha = 1 - a; g.fillStyle = '#f7f3ec';
    g.beginPath(); g.arc(42 - a * 30, -78 - a * 40, 4 + a * 10, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  g.restore();
}
export function drawPaperSkier(g, o) {
  const { width: W, height: H, color, seat = 0, timeMs = 0 } = o;
  g.clearRect(0, 0, W, H);
  if (!(W > 4 && H > 4)) return;
  const sc = Math.min(W / 190, H / 140);
  drawPaperSkierAt(g, W / 2, H - 8 * sc, 172 * sc, color, seat, timeMs);
}
// ---------- the race, driven by real contribution data ----------
const states = new WeakMap();
const START_W = .1, COURSE = 4.8, COAST = .31;
const maxCounts = new WeakMap();
const maxCount = player => {
  let m = maxCounts.get(player);
  if (m === undefined) { m = player.days.reduce((a, d) => Math.max(a, d.count), 0); maxCounts.set(player, m); }
  return m;
};
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// the course always has the same number of ties; short ranges stretch a day over several, long ones keep each stretch's best day
const TIES = 366;
const trackOf = new WeakMap();
const tieLevels = player => {
  let lv = trackOf.get(player);
  if (!lv) {
    const days = player.days, N = days.length, max = maxCount(player);
    lv = new Uint8Array(TIES);
    if (N) for (let k = 0; k < TIES; k++) {
      const d0 = Math.floor(k * N / TIES), d1 = Math.max(d0 + 1, Math.floor((k + 1) * N / TIES));
      let c = 0; for (let d = d0; d < d1 && d < N; d++) c = Math.max(c, days[d].count);
      lv[k] = contributionLevel(c, max);
    }
    trackOf.set(player, lv);
  }
  return lv;
};

export interface PaperRaceOptions {
  width: number;
  height: number;
  frame: RaceFrame;
  runout?: number;
  reducedMotion?: boolean;
  compact?: boolean;
  timeMs?: number;
  formatCount?: (n: number) => string;
}
export interface PaperRaceDebug {
  racers: Array<{ login: string; x: number; y: number; world: number; shown: number; rank: number }>;
  layers: Record<string, number>;
  start: number;
  finish: number;
}

export function drawPaperRace(g, o) {
  const { width: W, height: H, frame, runout = 0, reducedMotion = false, compact = false, timeMs = 0, formatCount = String } = o;
  if (!(W > 8 && H > 8)) return null;
  const m = g.getTransform();
  DPR = Math.hypot(m.a, m.b) || 1; VW = W; VH = H;
  const n = frame.players.length, p = frame.raceProgress;
  // tall screens show the same stage, a little lower, with more sky above it
  const Hs = Math.min(H, W * (W < H ? 1.75 : 1.3)), oy = (H - Hs) * .6;
  const sig = `${W | 0}x${H | 0}@${DPR}`;
  let st = states.get(g.canvas);
  const rewound = st && (timeMs < st.time || p < st.p - 1e-6 || (p === st.p && runout < st.runout - 1e-6));
  if (!st || st.sig !== sig || rewound) {
    if (st && st.sig !== sig) sprites.clear();
    st = { sig, parts: [], confetti: [], hist: [], wasAir: [], prevW: [], vel: [], time: timeMs, p, runout, T: 0, tAnim: timeMs / 1000, scroll: null, tags: null };
    states.set(g.canvas, st);
  }
  if (sprites.size > 1200) sprites.clear();
  state = st;
  const dtRaw = clamp((timeMs - st.time) / 1000, 0, .05), dt = reducedMotion ? 0 : dtRaw;
  st.time = timeMs; st.p = p; st.runout = runout;
  st.tAnim += dt;
  const t = st.tAnim;
  HALF = Math.min(.11, CFG.half + .004 * Math.max(0, n - 4));

  // world positions: progress maps onto the course; after the gun everyone glides over the line
  const G = geom(W, Hs), L = COURSE * Hs, w0 = START_W * Hs, e = 1 - (1 - runout) ** 2;
  const actual = frame.players.map(fp => w0 + L * (fp.progress + .9 * e * (1 - fp.progress)) + COAST * Hs * e);
  const wLead = Math.max(...actual), Wvis = W / G.u.x, A = .5 * Wvis;
  // big gaps are squeezed so the whole field stays on screen; nobody ever slides backward
  // small gaps are stretched and kept at least a body length apart so the pack reads as a race
  const gain = lerp(1.25, 1, e), minGap = Math.min(.07, .25 / Math.max(1, n - 1)) * Hs * smooth(p / .04);
  const target = actual.map(w => wLead - A * Math.tanh(gain * (wLead - w) / A));
  // skiers gently push apart by about a body length; it's continuous, so a pass is a smooth slide, not a lurch
  const soft = Math.max(1e-6, minGap * .6);
  const push = actual.map((a, i) => actual.reduce((sum, b, j) => j === i ? sum : sum + .5 * minGap * Math.tanh((a - b) / soft), 0));
  const pushLead = Math.max(...push);
  push.forEach((r, i) => { target[i] += r - pushLead; });
  const fresh = !st.off || st.off.length !== n || !st.prevA;
  if (fresh) st.off = target.map((w, i) => w - actual[i]);
  const ease = 1 - Math.exp(-dtRaw * 2);
  const disp = actual.map((w, i) => {
    st.off[i] = lerp(st.off[i], target[i] - w, ease);
    let d = w + st.off[i];
    if (!fresh && st.prevD?.[i] !== undefined) {
      // always keep at least half the skier's real pace, so the squeeze never freezes anyone
      const floor = st.prevD[i] + .5 * Math.max(0, w - st.prevA[i]);
      if (d < floor) { d = floor; st.off[i] = d - w; }
    }
    return d;
  });
  // as each calendar day passes, note each racer's level so busier days puff bigger steam
  const drops = [], di = frame.dayIndex ?? 0;
  if (st.day === undefined) st.day = p > 0 ? di : -1;
  if (di > st.day) {
    const span = di - st.day;
    frame.players.forEach((fp, i) => {
      const days = fp.player.days, max = maxCount(fp.player);
      const from = st.prevD?.[i] ?? disp[i];
      for (let dd = st.day + 1; dd <= di; dd++) {
        if (!days[dd]) continue;
        drops.push({ i, w: lerp(from, disp[i], (dd - st.day) / span), lv: contributionLevel(days[dd].count, max) });
      }
    });
    st.day = di;
  }
  st.prevD = disp.slice();
  st.prevA = actual.slice();
  const spread = wLead - Math.min(...disp);
  let scroll = wLead - (lerp(.3, .5, smooth(p / .15)) * Wvis + spread / 2);
  if (st.scroll !== null) scroll = Math.max(scroll, st.scroll);
  const camVel = st.scroll !== null && dtRaw > 0 ? (scroll - st.scroll) / dtRaw : 0;
  // the scenery clock follows the camera, so far sheets always slide faster than the snow
  if (!reducedMotion) st.T += (st.scroll !== null ? (scroll - st.scroll) / Hs / SPEED.fg : 0) + (p === 0 ? dtRaw * .25 : 0);
  st.scroll = scroll;
  const T = st.T;

  const showAll = !(compact && n > 4);
  const racers = frame.players.map((fp, i) => {
    const seat = fp.lane ?? i, lane0 = n > 1 ? lerp(-.85, .85, i / (n - 1)) : 0;
    const w = disp[i];
    if (dtRaw > 0 && st.prevW[i] !== undefined) { const v = (w - st.prevW[i]) / dtRaw; st.vel[i] = lerp(st.vel[i] ?? v, v, .12); }
    st.prevW[i] = w;
    return {
      ...trainLook(seat, fp.player.color), name: fp.player.login, n: formatCount(fp.total),
      lead: p > 0 && fp.rank === 1, tag: showAll || fp.rank <= 3, w, laneD: lane0,
      speedK: clamp((st.vel[i] ?? 0) / (SPEED.fg * Hs), 0, 1.6),
    };
  });
  const track = racers.map((r, i) => ({ laneD: r.laneD, lv: tieLevels(frame.players[i].player) }));
  const race = { scroll, camVel, wStart: w0, wFin: w0 + L, racers, drops, track, out: [], lanes: racers.map(r => r.laneD) };

  layerSky(g, W, H, T);
  g.save(); g.translate(0, oy);
  layerMountain('far', g, W, Hs, T);
  layerMountain('mid', g, W, Hs, T);
  layerMountain('near', g, W, Hs, T);
  layerRace(g, W, Hs, t, dt, race);
  layerBank(g, W, Hs, T);
  state.tags?.();
  g.restore();
  lighting(g, W, H);
  snowfall(g, W, H, t);

  return {
    racers: race.out.map(r => ({ login: frame.players[r.i].player.login, x: r.x, y: r.y + oy, world: actual[r.i] / Hs, shown: disp[r.i] / Hs, rank: frame.players[r.i].rank })),
    layers: { sky: SPEED.sky * .35 * T, far: SPEED.far * T, mid: SPEED.mid * T, near: SPEED.near * T, course: scroll / Hs, bank: SPEED.bank * T },
    start: (w0 - scroll) * G.u.x,
    finish: (w0 + L - scroll) * G.u.x,
  };
}
