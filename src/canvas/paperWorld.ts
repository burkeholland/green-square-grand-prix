// @ts-nocheck
// The paper downhill. Ported from the approved handmade prototype: construction paper,
// card, toothpicks and yarn. Far sheets slide fastest; the course and front bank slide slowest.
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
};
const PINES = [['#2e7d55', '#43a06a'], ['#22695c', '#33897a'], ['#4f8f3c', '#6aac52']];
// speeds in screen-heights per second; far things move fastest on purpose
const SPEED = { fg: .16, bank: .12, near: .27, mid: .41, far: .56, sky: .7 };
const CFG = { theta: 12, top: .36, dc: .16, amp: [.055, .022], lam: [1.35, 3.1], half: .04, dBank: .37, S: .045, spread: .13, anchor: .5 };
const RAMP = { P: 3.3, ph: 1.2, Lr: .07, hr: .02, Lf: .22, pk: .021 };
const CREEK = { P: 4.7, ph: 2.3 };

// course half-width in screen heights; widened for big fields
let HALF = CFG.half;
// racers are dressed from the player list: animal by seat, jacket and skis in the player's color
const KINDS = ['fox', 'hare', 'bear', 'badger'];
const FUR = { fox: '#e9772f', hare: '#d4bfa0', bear: '#8b5a3a', badger: '#ece8e0' };
const SCARVES = [['#4c8fd6', '#eef3f8'], ['#f2a33a', '#fff3d6'], ['#7cc24a', '#e9f6dc'], ['#F97066', '#ffe1dc'], ['#f2b84b', '#fff6dc'], ['#8a6cc4', '#efe8fb']];
const PANTS = ['#2c3a5e', '#33506e', '#25304a'];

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
    g.fillStyle = '#78bde6'; g.fillRect(0, 0, W, H); g.fillStyle = pat(g, 'paper'); g.fillRect(0, 0, W, H);
    [[.17, '#8cc8ec'], [.27, '#a1d3f1'], [.37, '#b9def4'], [.47, '#cde8f7']].forEach(([y, col], i) => {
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
    paper(g, body, '#ffffff', w * .02, 0);
    g.save(); g.clip(body); g.fillStyle = '#dbe8f6';
    g.fill(toPath(cutPts([{ x: -w, y: -h * .16 }, { x: w, y: -h * .2 }, { x: w, y: h }, { x: -w, y: h }], { seg: w * .03, jag: w * .008, seed: seed + 1, closed: true })));
    g.restore();
  });
}

function sunSprite(r) {
  return sprite(`sun${r | 0}`, r * 3, r * 3, r * 1.5, r * 1.5, g => {
    const rays = [];
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, l = i % 2 ? r * .95 : (i % 4 ? r * 1.3 : r * 1.42); rays.push({ x: Math.cos(a) * l, y: Math.sin(a) * l }); }
    paper(g, toPath(rays), '#f4b13c', r * .05, 0);
    paper(g, ell(0, 0, r, r), '#fcd25e', r * .04, 0);
    paper(g, toPath(cutPts(Array.from({ length: 10 }, (_, i) => ({ x: Math.cos(i / 10 * TAU) * r * .62, y: Math.sin(i / 10 * TAU) * r * .62 })), { seg: r * .2, jag: r * .05, seed: 3, closed: true })), '#ffe48c', r * .02, 0);
  });
}

function balloonSprite(s) {
  return sprite(`balloon${s | 0}`, s, s * 1.7, s / 2, s * .5, g => {
    const env = blob(p => { p.moveTo(0, s * .62); p.bezierCurveTo(-s * .2, s * .4, -s * .52, s * .1, -s * .5, -s * .1); p.bezierCurveTo(-s * .48, -s * .48, s * .48, -s * .48, s * .5, -s * .1); p.bezierCurveTo(s * .52, s * .1, s * .2, s * .4, 0, s * .62); p.closePath(); });
    paper(g, env, C.coral, s * .04, 0);
    g.save(); g.clip(env);
    const cols = [C.mustard, C.white, C.blue];
    for (let k = 0; k < 3; k++) { g.fillStyle = cols[k]; g.beginPath(); g.ellipse(0, s * .1, s * (.32 - k * .11), s * .7, 0, 0, TAU); g.fill(); }
    g.fillStyle = pat(g, 'paper'); g.fill(env); g.restore();
    g.strokeStyle = '#6b4b3a'; g.lineWidth = s * .012;
    g.beginPath(); g.moveTo(-s * .12, s * .55); g.lineTo(-s * .08, s * .78); g.moveTo(s * .12, s * .55); g.lineTo(s * .08, s * .78); g.stroke();
    paper(g, blob(p => p.rect(-s * .1, s * .78, s * .2, s * .13)), C.kraft, s * .02, 0);
  });
}

function layerSky(g, W, H, t) {
  const sk = skySheet(W, H), off = (SPEED.sky * .35 * H * t) % W;
  g.fillStyle = '#cde8f7'; g.fillRect(0, H * .5, W, H * .5);
  for (let x = -off; x < W; x += W) g.drawImage(sk.img, x, 0, W, sk.h);
  // sun and clouds hang from threads above the stage
  const hangs = (x, y) => { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y); g.stroke(); };
  const sr = H * .05, sx = W * .8, sy = H * .11 + Math.sin(t * .6) * H * .003;
  hangs(sx, sy - sr); g.save(); g.translate(sx, sy); g.rotate(t * .05); put(g, sunSprite(sr), 0, 0); g.restore();
  const span = W + H * .6;
  for (let i = 0; i < 6; i++) {
    const w = H * (.11 + hash(i, 3) * .09), y = H * (.06 + hash(i, 4) * .14) + Math.sin(t * .8 + i) * H * .003;
    const x = ((hash(i, 5) * span - SPEED.sky * H * t * (.5 + hash(i, 6) * .3)) % span + span) % span - H * .3;
    hangs(x, y - w * .45); put(g, cloudSprite(w, i % 4), x, y);
  }
  const bs = H * .05, bx = ((W * .25 - H * .02 * t) % (W + bs * 2) + W + bs * 2) % (W + bs * 2) - bs, by = H * (.2 + .02 * Math.sin(t * .4));
  put(g, balloonSprite(bs), bx, by);
}

// ---------- paper props ----------
function pineShape(g, h, pal, seed) {
  const r = rng(seed), w = h * (.5 + r() * .12), tiers = 3 + (r() < .5 ? 1 : 0);
  paper(g, blob(p => p.rect(-h * .035, -h * .17, h * .07, h * .17)), '#8a5a3a', h * .02, 0);
  for (let i = 0; i < tiers; i++) {
    const k = i / tiers, yb = -h * (.12 + k * .66), top = yb - h * (.42 - k * .08), wd = w / 2 * (1 - k * .5);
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
  }
}
const pineSprite = (h, v) => sprite(`pine${h | 0}-${v}`, h * .7, h * 1.05, h * .35, h, g => pineShape(g, h, PINES[v % 3], 300 + v * 17));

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

function rockSprite(w, v) {
  return sprite(`rock${w | 0}-${v}`, w, w * .7, w / 2, w * .5, g => {
    const r = rng(500 + v), pts = [];
    for (let k = 0; k < 7; k++) { const a = Math.PI + k / 6 * Math.PI; pts.push({ x: Math.cos(a) * w * .5 * (.85 + r() * .2), y: Math.sin(a) * w * (.35 + r() * .15) }); }
    pts.push({ x: w * .3, y: w * .06 }, { x: -w * .3, y: w * .06 });
    const rk = toPath(cutPts(pts, { seg: w * .08, jag: w * .02, seed: 500 + v, closed: true }));
    paper(g, rk, '#8d97ac', w * .04, 0);
    g.save(); g.clip(rk);
    g.fillStyle = '#a9b2c4'; g.fill(toPath([{ x: -w, y: -w }, { x: w * .05, y: -w }, { x: -w * .1, y: w }, { x: -w, y: w }]));
    paper(g, toPath(cutPts([{ x: -w * .6, y: -w * .6 }, { x: w * .6, y: -w * .6 }, { x: w * .5, y: -w * .25 }, { x: w * .1, y: -w * .32 }, { x: -w * .2, y: -w * .2 }, { x: -w * .6, y: -w * .28 }], { seg: w * .05, jag: w * .03, seed: 520 + v, closed: true })), C.white, w * .02, 0);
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

// ---------- paper skiers (100-unit box, feet at 0) ----------
function ski(g, R, dx, dy, dark) {
  const p = blob(p => {
    p.moveTo(-50 + dx, -5 + dy); p.lineTo(46 + dx, -5 + dy);
    p.quadraticCurveTo(58 + dx, -6 + dy, 64 + dx, -15 + dy); p.lineTo(67.5 + dx, -13 + dy);
    p.quadraticCurveTo(62 + dx, 1 + dy, 46 + dx, dy); p.lineTo(-50 + dx, dy);
    p.quadraticCurveTo(-54 + dx, -2.5 + dy, -50 + dx, -5 + dy);
  });
  g.fillStyle = dark ? '#c7a26b' : '#e6c690'; g.fill(p);
  g.save(); g.clip(p); g.fillStyle = R.ski;
  g.fillRect(18 + dx, -20 + dy, 7, 30); g.fillRect(30 + dx, -20 + dy, 3, 30); g.fillRect(-42 + dx, -20 + dy, 5, 30);
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-55 + dx, -5 + dy, 110, 1.2); g.restore();
}

// still parts are baked into two images (behind and in front of the scarf)
const SK = { x: -80, y: -122, w: 160, h: 134 };
function skierPart(R, i, front, res) {
  return cached(`sk-${R.key}-${front ? 'f' : 'b'}-${res.toFixed(2)}`, () => {
    const c = makeCanvas(Math.ceil(SK.w * res), Math.ceil(SK.h * res)), g = c.getContext('2d');
    g.scale(res, res); g.translate(-SK.x, -SK.y);
    (front ? skierFront : skierBack)(g, R, i);
    return c;
  });
}
function drawSkier(g, R, t, i, res) {
  const flap = t * 13 + i * 2;
  if (R.kind === 'fox') {
    const w = Math.sin(flap * .6) * 3;
    felt(g, blob(p => { p.moveTo(-18, -46); p.bezierCurveTo(-36, -64 + w, -66, -54 + w, -70, -36 + w); p.bezierCurveTo(-54, -34 + w, -36, -32, -16, -38); p.closePath(); }), R.fur);
    g.fillStyle = '#fbf4e8'; g.fill(blob(p => { p.moveTo(-58, -50 + w); p.quadraticCurveTo(-70, -48 + w, -70, -36 + w); p.quadraticCurveTo(-62, -36 + w, -55, -40 + w); p.closePath(); }));
  }
  g.drawImage(skierPart(R, i, false, res), SK.x, SK.y, SK.w, SK.h);
  const sc = blob(p => { p.moveTo(4, -64); for (let k = 1; k <= 6; k++) p.lineTo(4 - k * 7, -64 - k * 1.2 + Math.sin(flap - k * .9) * k * .9); });
  g.lineCap = 'round'; g.lineWidth = 7; g.strokeStyle = R.scarf[0]; g.stroke(sc);
  g.save(); g.setLineDash([3.5, 3.5]); g.lineDashOffset = -t * 30; g.strokeStyle = R.scarf[1]; g.stroke(sc); g.restore();
  g.drawImage(skierPart(R, i, true, res), SK.x, SK.y, SK.w, SK.h);
}
function skierBack(g, R) {
  ski(g, R, 6, -3.5, true);
  const leg = (hx, hy, kx, ky, bx, by, col) => {
    const p = blob(p => { p.moveTo(hx, hy); p.lineTo(kx, ky); p.lineTo(bx, by); });
    g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 14;
    g.strokeStyle = col; g.stroke(p); g.strokeStyle = pat(g, 'paper'); g.stroke(p);
  };
  leg(-12, -42, 9, -29, 3, -11, '#1f2a44');
  g.fillStyle = '#262b3a'; g.beginPath(); g.roundRect(-4, -14, 18, 10, 4); g.fill();
  leg(-6, -40, 17, -25, 11, -9, R.pants);
  g.fillStyle = '#2e3446'; g.beginPath(); g.roundRect(3, -13, 19, 11, 4); g.fill();
  ski(g, R, 0, 0, false);
  felt(g, ell(-4, -50, 25, 19, -.28), R.jacket);
  g.save(); g.clip(ell(-4, -50, 25, 19, -.28)); g.fillStyle = 'rgba(255,255,255,.18)'; g.fill(ell(-12, -60, 22, 10, -.28)); g.restore();
}
function skierFront(g, R) {
  g.strokeStyle = '#b98a55'; g.lineWidth = 2.6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(27, -38); g.lineTo(-38, -6); g.stroke();
  const arm = blob(p => { p.moveTo(10, -58); p.lineTo(26, -39); });
  g.lineWidth = 10; g.strokeStyle = R.jacket; g.stroke(arm); g.strokeStyle = pat(g, 'paper'); g.stroke(arm);
  g.fillStyle = '#2e3446'; g.fill(ell(27, -38, 5.5, 5));
  felt(g, ell(10, -62, 12, 6, -.2), R.scarf[0]);
  const hx = 18, hy = -80;
  if (R.kind === 'hare') {
    for (const [x, rot, s] of [[8, -.55, .92], [20, -.32, 1]]) { felt(g, ell(x - 6, hy - 22, 6 * s, 20 * s, rot), R.fur); g.fillStyle = '#f1b3b5'; g.fill(ell(x - 6, hy - 22, 3 * s, 14 * s, rot)); }
  } else if (R.kind === 'fox') {
    for (const [x, d] of [[6, -1], [26, 1]]) {
      felt(g, blob(p => { p.moveTo(x - 8, hy - 10); p.lineTo(x + d * 2, hy - 32); p.lineTo(x + 9, hy - 9); p.closePath(); }), R.fur);
      g.fillStyle = '#3a2a24'; g.fill(blob(p => { p.moveTo(x - 3, hy - 22); p.lineTo(x + d * 2, hy - 32); p.lineTo(x + 5, hy - 21); p.closePath(); }));
    }
  } else if (R.kind === 'bear') {
    for (const x of [3, 28]) { felt(g, ell(x, hy - 17, 8, 8), R.fur); g.fillStyle = '#d6aa80'; g.fill(ell(x, hy - 17, 4, 4)); }
  } else {
    for (const x of [4, 28]) felt(g, ell(x, hy - 15, 6, 5), '#8d8f98');
  }
  const head = ell(hx, hy, 22, 20);
  felt(g, head, R.fur);
  if (R.kind === 'badger') { g.save(); g.clip(head); g.fillStyle = '#2a2b33'; for (const x of [8, 30]) g.fill(ell(x, hy - 4, 6, 24, x < 20 ? .25 : -.1)); g.restore(); }
  g.fillStyle = R.kind === 'fox' ? '#fbf4e8' : R.kind === 'bear' ? '#d9b28a' : R.kind === 'hare' ? '#f8efe2' : '#f6f3ee';
  g.fill(ell(hx + 13, hy + 7, R.kind === 'fox' ? 13 : 10, 8));
  g.fillStyle = R.kind === 'hare' ? '#e88a95' : '#23202a';
  g.beginPath(); g.ellipse(hx + 22, hy + 4, 3.6, 2.6, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(244,120,120,.35)'; g.beginPath(); g.arc(hx + 4, hy + 8, 4, 0, TAU); g.fill();
  // hole-punch eyes
  g.fillStyle = '#1b1c26'; for (const [x, y, r] of [[hx + 2, hy - 2, 3.6], [hx + 14, hy - 3, 3.2]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  g.strokeStyle = '#2b3042'; g.lineWidth = 3; g.beginPath(); g.moveTo(hx - 19, hy - 9); g.quadraticCurveTo(hx - 4, hy - 17, hx + 6, hy - 16); g.stroke();
  g.fillStyle = R.ski; g.beginPath(); g.roundRect(hx - 3, hy - 21, 23, 10, 5); g.fill();
  g.fillStyle = '#7fc3ee'; g.beginPath(); g.roundRect(hx - 1, hy - 19.5, 19, 7, 3.5); g.fill();
  g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(hx + 1, hy - 18.5, 6, 1.4);
}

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

function air(w, H) {
  const P = RAMP.P * H, x = ((w - RAMP.ph * H) % P + P) % P, Lr = RAMP.Lr * H, Lf = RAMP.Lf * H, hr = RAMP.hr * H, pk = RAMP.pk * H;
  if (x < Lr) return { h: hr * x / Lr, sl: hr / Lr, ramp: 1 };
  if (x < Lr + Lf) { const f = (x - Lr) / Lf; return { h: hr * (1 - f) + 4 * pk * f * (1 - f), sl: (-hr + 4 * pk * (1 - 2 * f)) / Lf, fly: 1 }; }
  return { h: 0, sl: 0 };
}
const nearCreek = (w, H, m) => { const P = CREEK.P * H, x = ((w - CREEK.ph * H) % P + P) % P; return Math.min(x, P - x) < m * H; };
// ---------- the race plane ----------
// one state per canvas, so the live race and a video export never share spray or tracks
let state = null;
const FONT = (wt, px) => `${wt} ${px}px ui-rounded, "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif`;

function racerPos(G, R, scroll) {
  const w = R.w;
  return { s: w - scroll, w, d: G.cD(w) + R.laneD * G.half * .78, k: G.cK(w), a: air(w, G.H) };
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
  gr = g.createLinearGradient(s0.x, s0.y, s1.x, s1.y); gr.addColorStop(0, '#fdfbf4'); gr.addColorStop(1, '#d6e4f3');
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

  // the groomed course: a ribbon of paler paper laid on the slope
  const back = smp.map(q => pt(q.s, q.b)), front = smp.map(q => pt(q.s, q.f));
  const course = toPath([...back, ...front.slice().reverse()]);
  g.save(); g.translate(H * .002, H * .004); g.fillStyle = 'rgba(30,34,66,.16)'; g.fill(course); g.restore();
  g.fillStyle = C.course; g.fill(course); scrollTex(course, 'paper');
  g.strokeStyle = 'rgba(150,178,214,.45)'; g.lineWidth = Math.max(1, H * .0011);
  for (const f of [-.6, -.3, 0, .3, .6]) g.stroke(line(smp.map(q => pt(q.s, q.c + f * half))));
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

  // each skier leaves one paper square per day: their contribution graph, laid in the snow
  const sqs = state.squares ||= [];
  for (const dr of race.drops || []) {
    const R = race.racers[dr.i]; if (!R) continue;
    const k = sqs.length + dr.i * 31;
    sqs.push({ w: dr.w, d: cD(dr.w) + R.laneD * half * .78 + (hash(k, 51) - .5) * H * .003, lv: dr.lv, r: (hash(k, 52) - .5) * .5 });
  }
  state.squares = sqs.filter(q => q.w - scroll > G.sMin - H * .02);
  const sqA = H * .0043, ink = [new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D()], shade = new Path2D();
  for (const q of state.squares) {
    const s = q.w - scroll; if (s > G.sMax + H * .02) continue;
    const c = Math.cos(q.r) * sqA, sn = Math.sin(q.r) * sqA;
    const pts = [[-c + sn, -sn - c], [c + sn, sn - c], [c - sn, sn + c], [-c - sn, -sn + c]].map(([x, y]) => pt(s + x, q.d + y));
    pts.forEach((p, j) => j ? ink[q.lv].lineTo(p.x, p.y) : ink[q.lv].moveTo(p.x, p.y)); ink[q.lv].closePath();
    if (q.lv) { pts.forEach((p, j) => j ? shade.lineTo(p.x + sqA * .25, p.y + sqA * .45) : shade.moveTo(p.x + sqA * .25, p.y + sqA * .45)); shade.closePath(); }
  }
  g.fillStyle = 'rgba(30,34,66,.2)'; g.fill(shade);
  g.globalAlpha = .55; g.fillStyle = SQUARE_GREENS[0]; g.fill(ink[0]); g.globalAlpha = 1;
  for (let lv = 1; lv < 5; lv++) { g.fillStyle = SQUARE_GREENS[lv]; g.fill(ink[lv]); }

  // pencil ski tracks
  if (dt > 0) race.racers.forEach((R, i) => {
    const p = racerPos(G, R, scroll), hs = state.hist[i] ||= [], last = hs[hs.length - 1];
    if (!last || Math.abs(p.w - last.w) > H * .002) hs.push({ w: p.w, d: p.d, air: p.a.h > .5 });
  });
  g.strokeStyle = 'rgba(110,130,170,.38)'; g.lineWidth = Math.max(.8, H * .001);
  const tr = new Path2D();
  state.hist.forEach(hs => {
    while (hs.length && hs[0].w - scroll < G.sMin) hs.shift();
    for (const off of [-H * .0024, H * .0024]) {
      let pen = false;
      for (const h of hs) { if (h.air) { pen = false; continue; } const p = pt(h.w - scroll, h.d + off); pen ? tr.lineTo(p.x, p.y) : tr.moveTo(p.x, p.y); pen = true; }
    }
  });
  g.stroke(tr);

  // cardboard kicker ramps
  const hr = RAMP.hr * H, up = p => ({ x: p.x, y: p.y - hr });
  for (const [, s] of along(scroll, RAMP.P * H, G.sMin - H * .1, G.sMax, RAMP.ph * H)) {
    const s2 = s + RAMP.Lr * H, w0 = s + scroll, w2 = s2 + scroll;
    const B0 = pt(s, cD(w0) - half * .8), F0 = pt(s, cD(w0) + half * .8), B2 = pt(s2, cD(w2) - half * .8), F2 = pt(s2, cD(w2) + half * .8);
    g.fillStyle = 'rgba(30,34,66,.16)'; g.fill(toPath([B2, F2, { x: F2.x + H * .03, y: F2.y + H * .004 }, { x: B2.x + H * .03, y: B2.y + H * .004 }]));
    const side = toPath([F0, F2, up(F2)]);
    paper(g, side, C.kraft, H * .002, 0);
    g.save(); g.clip(side); g.strokeStyle = 'rgba(110,70,35,.4)'; g.lineWidth = 1;
    for (let f = .15; f < 1; f += .14) { const a = { x: lerp(F0.x, F2.x, f), y: lerp(F0.y, F2.y, f) }; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x, a.y - hr); g.stroke(); }
    g.restore();
    paper(g, toPath([B0, up(B2), up(F2), F0]), C.white, H * .002, 0);
    g.strokeStyle = C.coral; g.lineWidth = Math.max(2, H * .003); g.lineCap = 'round';
    g.beginPath(); g.moveTo(up(B2).x, up(B2).y); g.lineTo(up(F2).x, up(F2).y); g.stroke();
  }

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
      (side ? front3 : back3).push({ d: lerp(rg[0], rg[1], hash(i, 36 + side)), s, spr: rock ? rockSprite(wd, v) : driftSprite(wd, v), sh: 0 });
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

  // toothpick fences with yarn rope and paper bunting
  const fence = (dOf, off, rails) => {
    const posts = [], ph = H * .022, sw = Math.max(1.5, H * .0022);
    for (const q of smp) if (q.i % 4 === 0 && !nearCreek(q.w, H, .045)) posts.push({ i: q.i, p: pt(q.s, dOf(q) + off) });
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(30,34,66,.18)'; g.lineWidth = sw;
    g.beginPath(); for (const { p } of posts) { g.moveTo(p.x + 1.5, p.y + 1); g.lineTo(p.x + ph * .25, p.y + ph * .08); } g.stroke();
    g.strokeStyle = C.stick; g.lineWidth = sw;
    g.beginPath(); for (const { p } of posts) { g.moveTo(p.x, p.y); g.lineTo(p.x, p.y - ph); } g.stroke();
    g.strokeStyle = C.yarn; g.lineWidth = Math.max(1, H * .0014);
    const flags = [[], [], []];
    g.beginPath();
    for (let k = 1; k < posts.length; k++) {
      const a = posts[k - 1], b = posts[k]; if (b.i - a.i > 4) continue;
      const mx = (a.p.x + b.p.x) / 2, my = (a.p.y + b.p.y) / 2 - ph * .8 + ph * .35;
      g.moveTo(a.p.x, a.p.y - ph * .9); g.quadraticCurveTo(mx, my + ph * .2, b.p.x, b.p.y - ph * .9);
      if (hash(a.i, 20) < .3) for (let f = 1; f < 5; f++) {
        const tt = f / 5, x = lerp(a.p.x, b.p.x, tt), y = lerp(a.p.y, b.p.y, tt) - ph * .9 + 4 * tt * (1 - tt) * ph * .3, fw = ph * .2;
        flags[f % 3].push(x - fw, y, x + fw, y, x, y + ph * .35);
      }
    }
    g.stroke();
    [C.coral, C.mustard, C.blue].forEach((col, k) => {
      const fp = new Path2D(), v = flags[k];
      for (let z = 0; z < v.length; z += 6) { fp.moveTo(v[z], v[z + 1]); fp.lineTo(v[z + 2], v[z + 3]); fp.lineTo(v[z + 4], v[z + 5]); fp.closePath(); }
      g.fillStyle = col; g.fill(fp);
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
      g.strokeStyle = C.stick; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y - ph); g.stroke();
      g.fillStyle = col; g.beginPath(); g.arc(p.x, p.y - ph, H * .0045, 0, TAU); g.fill();
    }
    g.save(); g.translate(mid.x, mid.y); g.rotate(th + Math.sin(t * 1.4) * .012); put(g, bannerSprite(Math.round(bw), Math.round(bh), label, col), 0, 0); g.restore();
    const bbw = bw * Math.cos(th) + bh * Math.sin(th), bbh = bh * Math.cos(th) + bw * Math.sin(th);
    return { x: mid.x, y: mid.y, w: bbw, h: bbh };
  };
  const banner = arch(sFin, wFin, 'FINISH', C.coral), startArch = arch(sStart, wStart, 'START', C.blue);
  const avoid = [banner, startArch].filter(Boolean);

  // gates and racers, sorted back to front
  const actors = [];
  for (let q = 1; q < smp.length; q++) {
    const A = smp[q - 1], B = smp[q];
    if ((A.k > 0) === (B.k > 0)) continue;
    const isMax = A.k > 0, w = B.w;
    actors.push({ d: cD(w) + (isMax ? -.72 : .72) * half, gate: { s: B.s, col: isMax ? C.red : C.blue } });
  }
  const rs = race.racers.map((R, i) => ({ i, R, ...racerPos(G, R, scroll) }));
  for (const r of rs) actors.push({ d: r.d, racer: r });
  actors.sort((a, b) => a.d - b.d);
  const sc = H * CFG.S / 100, res = clamp(sc * DPR * 1.6, .4, 2);
  for (const a of actors) {
    if (a.gate) {
      const { s, col } = a.gate, ph = H * .04, p1 = pt(s, a.d), p2 = pt(s + H * .022, a.d);
      g.fillStyle = 'rgba(40,60,110,.18)'; g.beginPath(); g.ellipse((p1.x + p2.x) / 2 + H * .006, p1.y, H * .016, H * .003, 0, 0, TAU); g.fill();
      const panel = toPath([{ x: p1.x, y: p1.y - ph }, { x: p2.x, y: p2.y - ph }, { x: p2.x, y: p2.y - ph * .5 }, { x: p1.x, y: p1.y - ph * .5 }]);
      g.strokeStyle = col; g.lineWidth = Math.max(1.5, H * .0024); g.lineCap = 'round';
      g.beginPath(); g.moveTo(p1.x, p1.y); g.lineTo(p1.x, p1.y - ph); g.moveTo(p2.x, p2.y); g.lineTo(p2.x, p2.y - ph); g.stroke();
      paper(g, panel, col, H * .002, 0);
      g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc((p1.x + p2.x) / 2, (p1.y + p2.y) / 2 - ph * .75, H * .0045, 0, TAU); g.fill();
      continue;
    }
    const r = a.racer, p = pt(r.s, r.d), lift = r.a.h, k = r.k;
    const sh = H * .022 * (1 - clamp(lift / (H * .05), 0, .6));
    g.fillStyle = 'rgba(40,60,110,.2)'; g.beginPath(); g.ellipse(p.x + H * .004, p.y + H * .001, sh, sh * .2, Math.atan2(G.u.y, G.u.x), 0, TAU); g.fill();
    const ang = Math.atan2(G.u.y + G.n.y * k - r.a.sl, G.u.x + G.n.x * k);
    g.save(); g.translate(p.x, p.y - lift); g.rotate(ang + (r.a.fly ? -.06 : 0)); g.scale(sc, sc);
    drawSkier(g, r.R, t, r.i, res);
    g.restore();
    // snow spray, scaled by how fast this racer is really going
    if (dt > 0) {
      const landed = state.wasAir[r.i] && !r.a.fly; state.wasAir[r.i] = r.a.fly ? 1 : 0;
      const go = Math.min(1, r.R.speedK);
      const nSp = r.a.fly || go < .05 ? 0 : ((14 + Math.abs(k) * 90) * dt + (landed ? 16 : 0)) * go;
      for (let z = 0; z < nSp; z++) {
        if (z >= nSp - 1 && Math.random() > nSp % 1) break;
        state.parts.push({ w: r.w - H * .02, d: r.d + (Math.random() - .5) * H * .006, h: 0, vw: r.R.speedK * SPEED.fg * H * (.25 + Math.random() * .35), vd: (Math.random() - .5) * H * .03 - Math.sign(k) * H * .03, vh: H * (.03 + Math.random() * .06), r: H * (.0016 + Math.random() * .0022), life: 1 });
      }
    }
  }
  if (state.parts.length > 500) state.parts.splice(0, state.parts.length - 500);
  const dots = new Path2D(), dsh = new Path2D();
  state.parts = state.parts.filter(q => {
    q.w += q.vw * dt; q.d += q.vd * dt; q.vh -= H * .4 * dt; q.h = Math.max(0, q.h + q.vh * dt); q.life -= dt * 1.8;
    if (q.life <= 0) return false;
    const p = pt(q.w - scroll, q.d), rr = q.r * q.life;
    dots.moveTo(p.x + rr, p.y - q.h); dots.arc(p.x, p.y - q.h, rr, 0, TAU);
    dsh.moveTo(p.x + rr + 1, p.y - q.h + 1.2); dsh.arc(p.x + 1, p.y - q.h + 1.2, rr, 0, TAU);
    return true;
  });
  g.fillStyle = 'rgba(70,100,160,.28)'; g.fill(dsh); g.fillStyle = '#ffffff'; g.fill(dots);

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
    const lg = o.createRadialGradient(W * .8, H * .08, 0, W * .8, H * .08, W * .9);
    lg.addColorStop(0, 'rgba(255,226,170,.16)'); lg.addColorStop(1, 'rgba(255,226,170,0)');
    o.fillStyle = lg; o.fillRect(0, 0, W, H);
    const vg = o.createRadialGradient(W / 2, H * .5, Math.min(W, H) * .4, W / 2, H * .5, Math.max(W, H) * .85);
    vg.addColorStop(0, 'rgba(60,50,90,0)'); vg.addColorStop(1, 'rgba(60,50,90,.28)');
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
  const race = { scroll, camVel: 0, wStart: w0, wFin: at === 'finish' ? wFin : Infinity, racers: [], out: [] };
  layerSky(g, W, H, st.T);
  g.save(); g.translate(0, oy);
  layerMountain('far', g, W, Hs, st.T);
  layerMountain('mid', g, W, Hs, st.T);
  layerMountain('near', g, W, Hs, st.T);
  layerRace(g, W, Hs, st.tAnim, dt, race);
  layerBank(g, W, Hs, st.T);
  g.restore();
  lighting(g, W, H);
  const T = st.T;
  return { sky: SPEED.sky * .35 * T, far: SPEED.far * T, mid: SPEED.mid * T, near: SPEED.near * T, course: scroll / Hs, bank: SPEED.bank * T };
}

// one racer, standing still, for the podium and the lobby
export function drawPaperSkierAt(g, x, y, size, color, seat = 0, timeMs = 0) {
  const m = g.getTransform();
  DPR = Math.hypot(m.a, m.b) || 1;
  const kind = KINDS[seat % 4], scarf = SCARVES[seat % SCARVES.length];
  const R = { key: `${kind}-${color}-${scarf[0]}`, kind, fur: FUR[kind], jacket: color, ski: color, pants: PANTS[seat % PANTS.length], scarf };
  const sc = size / 172;
  g.save(); g.translate(x + 4 * sc, y); g.scale(sc, sc);
  g.fillStyle = 'rgba(40,60,110,.18)'; g.beginPath(); g.ellipse(4, 4, 70, 7, 0, 0, TAU); g.fill();
  drawSkier(g, R, timeMs / 1000, seat, clamp(sc * DPR, .4, 3));
  g.restore();
}
export function drawPaperSkier(g, o) {
  const { width: W, height: H, color, seat = 0, timeMs = 0 } = o;
  g.clearRect(0, 0, W, H);
  if (!(W > 4 && H > 4)) return;
  const sc = Math.min(W / 172, H / 142);
  drawPaperSkierAt(g, W / 2, H - 12 * sc, 172 * sc, color, seat, timeMs);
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
  HALF = Math.min(.07, CFG.half + .004 * Math.max(0, n - 4));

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
  // as each calendar day passes, every skier drops that day's square where they are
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
    const seat = fp.lane ?? i, kind = KINDS[seat % 4], scarf = SCARVES[seat % SCARVES.length];
    const lane0 = n > 1 ? lerp(-.85, .85, i / (n - 1)) : 0, wob = n > 1 ? .45 / (n - 1) : .2;
    const w = disp[i];
    if (dtRaw > 0 && st.prevW[i] !== undefined) { const v = (w - st.prevW[i]) / dtRaw; st.vel[i] = lerp(st.vel[i] ?? v, v, .12); }
    st.prevW[i] = w;
    return {
      key: `${kind}-${fp.player.color}-${scarf[0]}`, kind, fur: FUR[kind], jacket: fp.player.color, ski: fp.player.color,
      pants: PANTS[seat % PANTS.length], scarf, name: fp.player.login, n: formatCount(fp.total),
      lead: p > 0 && fp.rank === 1, tag: showAll || fp.rank <= 3, w,
      laneD: clamp(lane0 + wob * Math.sin(t * .5 + i * 2.3), -.92, .92),
      speedK: clamp((st.vel[i] ?? 0) / (SPEED.fg * Hs), 0, 1.6),
    };
  });
  const race = { scroll, camVel, wStart: w0, wFin: w0 + L, racers, drops, out: [] };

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

  return {
    racers: race.out.map(r => ({ login: frame.players[r.i].player.login, x: r.x, y: r.y + oy, world: actual[r.i] / Hs, shown: disp[r.i] / Hs, rank: frame.players[r.i].rank })),
    layers: { sky: SPEED.sky * .35 * T, far: SPEED.far * T, mid: SPEED.mid * T, near: SPEED.near * T, course: scroll / Hs, bank: SPEED.bank * T },
    start: (w0 - scroll) * G.u.x,
    finish: (w0 + L - scroll) * G.u.x,
  };
}
