import * as THREE from 'three';

// One garment on its hanger as a solid piece you can turn. The front and back
// pictures are laid over a body with round sleeves, a slim chest and an open neck
// with the hanger inside it. The cloth has folds, a weave and studio light of its
// own, so it answers to the light as it turns, the way fabric does.
const COLS = 192, ROWS = 240, HALF = 0.625, ROOM = 1.2;
const ROUND = 0.06, SLEEVE = 0.05, CHEST = 0.044; // how far in the edge curves, half a sleeve, and what the chest adds
const picture = src => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src; });

// What each piece is made of. weave: 0 jersey, 1 pique, 2 twill, 3 leather, 4 plain.
// sewn: the side seam is stitched down twice.
// fold: how deep its own folds are. flat: 1 when the picture has no light in it yet.
const CLOTH = {
  leather: { weave: 3, fold: 0.0030, flat: 0, grain: 0.13, shine: 1, sheen: 0 },
  denim: { weave: 2, fold: 0.0034, flat: 0, grain: 0.22, shine: 0.05, sheen: 0.25, sewn: true },
  twill: { weave: 2, fold: 0.0040, flat: 0, grain: 0.22, shine: 0.06, sheen: 0.3 },
  work: { weave: 2, fold: 0.0040, flat: 0, grain: 0.22, shine: 0.06, sheen: 0.3, sewn: true },
  wool: { weave: 2, fold: 0.0060, flat: 0.25, grain: 0.2, shine: 0.1, sheen: 0.6 },
  shirt: { weave: 4, fold: 0.0060, flat: 0.25, grain: 0.2, shine: 0.05, sheen: 0.3 },
  track: { weave: 0, fold: 0.0036, flat: 0.1, grain: 0.14, shine: 0.12, sheen: 0.35 },
  fleece: { weave: 0, fold: 0.0052, flat: 0.15, grain: 0.24, shine: 0, sheen: 0.8 },
  jersey: { weave: 0, fold: 0.0078, flat: 0.35, grain: 0.2, shine: 0.02, sheen: 0.5 },
  polo: { weave: 1, fold: 0.0125, flat: 1, grain: 0.26, shine: 0.03, sheen: 0.55 },
  pale: { weave: 1, fold: 0.0125, flat: 1, grain: 0.1, shine: 0.03, sheen: 0.55 }, // the same polo; the knit shows more on light colours
};
const MADE = [[/jacket-wrap/, 'leather'], [/denim/, 'denim'], [/cargo/, 'work'], [/barrel/, 'twill'], [/script-wide|top-21/, 'wool'], [/longsleeve/, 'fleece'], [/top-3[0-3]/, 'track'], [/xxiii-(orange|pink|skyblue|yellow)/, 'pale'], [/top-(7|8|20)\b|xxiii-blue/, 'polo'], [/top-(1|2|3|4|5|25|26|27|28|29)\b/, 'shirt']];
const clothOf = src => CLOTH[(MADE.find(([name]) => name.test(src)) || [0, 'jersey'])[1]];
const LOWER = /cargo|barrel|denim|script-wide|top-21/, CLIPS = 0.112, HOOK = 0.066;

// The front rim of each neck, on the 800 by 1000 picture. Above it you look inside: lining, label and hanger.
const NECKS = [
  [/jacket-wrap/, '340 0 340 90 344 118 354 122 359 138 367 180 380 235 391 285 397 313 408 290 422 250 438 205 452 160 460 118 462 90 462 0'],
  [/halo/, '335 0 337 80 343 102 356 124 372 139 400 146 430 141 450 124 466 102 475 80 477 0'],
  [/monogram/, '332 0 335 88 346 118 364 143 400 155 438 143 458 118 472 88 476 0'],
  [/washed/, '323 0 326 80 340 108 360 133 400 144 440 133 462 108 475 80 477 0'],
  [/longsleeve/, '320 0 324 84 341 118 364 145 400 156 436 146 462 118 480 84 483 0'],
  [/top-(1|2|3|4|5|25)\b/, '352 0 351 100 350 125 361 165 375 192 392 196 420 191 434 160 442 125 445 100 446 0'],
  [/top-2[6-9]/, '334 0 338 98 365 130 394 160 404 160 436 130 466 98 470 0'],
  [/top-3[0-3]/, '350 0 352 98 356 112 368 122 400 126 436 122 446 112 450 98 452 0'],
  [/top-(7|20)\b|xxiii-(blue|orange|pink|skyblue|yellow)/, '340 0 340 112 350 128 377 164 398 170 414 164 451 130 462 112 462 0'],
  [/top-8\b/, '342 0 344 94 362 118 400 131 438 118 456 94 458 0'],
  [/raglan/, '338 0 342 92 356 118 376 136 400 142 426 136 446 118 458 92 462 0'],
  [/xxiii-(black|white)/, '332 0 335 78 352 98 376 107 400 110 430 107 456 96 475 78 478 0'],
  [/xxiii/, '341 0 343 102 350 121 366 142 386 165 400 171 416 165 436 142 450 121 457 102 458 0'],
];
const WAIST = '0 0 0 112 800 112 800 0'; // trousers hang from their clips, so only the hanger is above the waistband
const neckOf = src => { const n = (LOWER.test(src) ? WAIST : (NECKS.find(([name]) => name.test(src)) || [0, '0 0'])[1]).split(' ').map(Number); return n.flatMap((v, i) => i % 2 ? [] : [[v, n[i + 1]]]); };
// The opening as a soft picture: white where you look inside.
function opening(neck) {
  const c = document.createElement('canvas'); c.width = 400; c.height = 500; const g = c.getContext('2d'); g.fillRect(0, 0, 400, 500); g.filter = 'blur(1.5px)'; g.fillStyle = '#fff'; g.beginPath(); neck.forEach(([x, y]) => g.lineTo(x / 2, y / 2)); g.fill();
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.NoColorSpace; return map;
}

const FINE = 2; // the outline is measured this many times finer than the grid

// How far each point is from the nearest point where the test is false.
function reach(w, h, inside) {
  const d = new Float32Array(w * h); for (let i = 0; i < w * h; i += 1) d[i] = inside[i] ? 1e4 : 0;
  const near = (i, x, y, dx, dy, by) => { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < w && b < h) d[i] = Math.min(d[i], d[b * w + a] + by); };
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const i = y * w + x; near(i, x, y, -1, 0, 1); near(i, x, y, 0, -1, 1); near(i, x, y, -1, -1, 1.414); near(i, x, y, 1, -1, 1.414); }
  for (let y = h - 1; y >= 0; y -= 1) for (let x = w - 1; x >= 0; x -= 1) { const i = y * w + x; near(i, x, y, 1, 0, 1); near(i, x, y, 0, 1, 1); near(i, x, y, 1, 1, 1.414); near(i, x, y, -1, 1, 1.414); }
  return d;
}

// A hem or a cuff is open, so the cloth is carried on a little below it. Then only the sides close.
function carryOn(w, h, cloth, from = 12) {
  const full = Uint8Array.from(cloth), low = (x, y) => { for (let q = -6; q <= 6; q += 1) if (cloth[(y + q) * w + x] && !cloth[(y + q + 1) * w + x]) return true; return false; };
  for (let x = 12; x < w - 12; x += 1) for (let y = from; y < h - 12; y += 1) {
    if (!cloth[y * w + x] || cloth[(y + 1) * w + x] || cloth[(y + 4) * w + x]) continue;
    if (!(low(x - 12, y) || low(x + 12, y)) || !low(x - 6, y) && !low(x + 6, y)) continue;
    for (let q = 1; q <= 36 && y + q < h; q += 1) {
      const i = (y + q) * w + x; let clear = !cloth[i]; for (let p = 1; clear && p <= 6; p += 1) if (cloth[i - p] || cloth[i + p]) clear = q < 6;
      if (!clear) break; full[i] = 1;
    }
  }
  return full;
}

// A box blur, once along and once down, each time it is asked for.
function blur(from, w, h, size, times) {
  let a = from;
  const pass = (src, n, m, step, jump) => { const out = new Float32Array(src.length); for (let j = 0; j < m; j += 1) { let s = 0; const at = i => src[j * jump + Math.min(n - 1, Math.max(0, i)) * step]; for (let i = -size; i <= size; i += 1) s += at(i); for (let i = 0; i < n; i += 1) { out[j * jump + i * step] = s / (size * 2 + 1); s += at(i + size + 1) - at(i - size); } } return out; };
  for (let n = 0; n < times; n += 1) a = pass(pass(a, w, h, 1, w), h, w, w, 1);
  return a;
}

// How cloth falls: folds run out from where the hanger holds it, then drop straight
// and open towards the hem, with a few loose creases across.
function folds(w, h, lower, seed) {
  const rnd = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return (n - Math.floor(n)) * 2 - 1; };
  const ease = t => t * t * (3 - 2 * t), step = (a, b, x) => ease(Math.min(1, Math.max(0, (x - a) / (b - a))));
  const noise = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = ease(x - X), v = ease(y - Y); return (rnd(X, Y) * (1 - u) + rnd(X + 1, Y) * u) * (1 - v) + (rnd(X, Y + 1) * (1 - u) + rnd(X + 1, Y + 1) * u) * v; };
  const ridge = n => 0.55 * (0.75 - 2 * Math.sqrt(n * n + 0.012)) + 0.45 * n;
  const out = new Float32Array(w * h), hold = lower ? [0.085, 0.13] : [0.15, 0.17];
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const x = i / (w - 1) - 0.5, y = j / (h - 1) * HALF * 2, bend = noise(x * 3.1 + 9, y * 2.6) * 0.5;
    let from = 0; for (const side of [-1, 1]) { const dx = x - hold[0] * side, dy = y - hold[1], far = Math.hypot(dx, dy), turn = Math.atan2(dx, Math.max(0.02, dy + 0.05)); from += ridge(noise(turn * 4.6 + side * 17 + bend, far * 1.1)) * step(0.04, 0.22, far) * Math.exp(-far * 1.5) * step(-0.12, 0.12, x * side); }
    const drop = ridge(noise(x * (lower ? 12 : 9.5) + bend * 1.8, y * 0.7 + 40)) * step(0.25, 0.8, y) + 0.4 * ridge(noise(x * 21 + bend * 3, y * 1.3 + 80)) * step(0.35, 0.95, y);
    const across = ridge(noise(x * 3 + y * 5, y * 7 - x * 6)) * 0.22 + noise(x * 13 - y * 9, y * 15 + x * 6) * 0.08;
    out[j * w + i] = from * 1.5 + drop * 0.85 + across;
  }
  return out;
}

// Trousers: one round body at the hips that parts into two legs, flat in front and fuller at the seat.
function legs(line, W, w, h) {
  const at = (x, y) => line[y * FINE * W + x], top = Math.ceil(CLIPS * (h - 1)) + 1, L = [], R = [], A = [], B = [];
  const cross = (y, from, to, step) => { for (let x = from; x !== to; x += step) if (at(x, y) >= 0) { const p = at(x - step, y), q = at(x, y); return (x - step * (q / Math.max(1e-3, q - p))) / FINE; } return NaN; };
  let split = 0;
  for (let y = 0; y < h; y += 1) {
    L[y] = cross(y, 1, W - 1, 1); R[y] = cross(y, W - 2, 0, -1); A[y] = B[y] = NaN; if (y < top || !(R[y] > L[y])) continue;
    let low = 0, x = 0; for (let q = Math.round((L[y] * 0.68 + R[y] * 0.32) * FINE); q < (L[y] * 0.32 + R[y] * 0.68) * FINE; q += 1) if (at(q, y) < low) { low = at(q, y); x = q; }
    if (!low) continue; let a = x, b = x; while (at(a, y) < 0) a -= 1; while (at(b, y) < 0) b += 1; A[y] = (a + at(a, y) / (at(a, y) - at(a + 1, y))) / FINE; B[y] = (b - at(b, y) / (at(b, y) - at(b - 1, y))) / FINE; if (!split) split = y;
  }
  const end = R.findLastIndex((v, y) => v > L[y]); split ||= Math.round(top + (end - top) * 0.4);
  // Where the legs touch there is no gap to measure, so it is carried on from its neighbours.
  const whole = list => { const ok = []; list.forEach((v, y) => { if (y >= top && !Number.isNaN(v)) ok.push(y); }); let k = 0; const out = list.map((_, y) => { while (k < ok.length - 1 && ok[k + 1] <= y) k += 1; const a = ok[k], b = ok[Math.min(ok.length - 1, k + 1)]; return !ok.length ? NaN : y <= a || a === b ? list[a] : list[a] + (list[b] - list[a]) * (y - a) / (b - a); }); return blur(Float32Array.from(out), 1, h, 1, 2); };
  const [l, m] = [L, R].map(whole), middle = Float32Array.from(l, (v, y) => (v + m[y]) / 2), a = A.some(v => v > 0) ? whole(A) : middle, b = A.some(v => v > 0) ? whole(B) : middle;
  const ease = (from, to, v) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t); }, tall = end - top - 14, swell = new Float32Array(w * h), up = new Float32Array(w * h);
  const oval = (x, from, to) => 1 - Math.abs((2 * x - from - to) / Math.max(4, to - from)) ** 2.3;
  for (let y = 0; y < h; y += 1) { const k = ease(split - tall * 0.2, split + 1, y); for (let x = 0; x < w; x += 1) { const two = Math.max(oval(x, l[y], a[y]), oval(x, b[y], m[y])); swell[y * w + x] = Math.max(-1, oval(x, l[y], m[y]) * (1 - k) + two * k); } }
  for (let i = 0; i < w * h; i += 1) up[i] = Math.sqrt(Math.max(0, swell[i]));
  const side = back => {
    const depth = blur(Float32Array.from({ length: h }, (_, y) => {
      const s = (y - top) / tall, leg = Math.min(0.1, 0.44 * ((a[y] - l[y]) + (m[y] - b[y])) / 2 / COLS), hip = (split - top) / tall;
      const seat = back ? 0.054 + 0.054 * ease(0, hip * 0.62, s) - 0.012 * ease(hip * 0.75, hip * 1.25, s) : 0.050 + 0.028 * ease(0, hip * 0.8, s);
      return seat + (leg - seat) * ease(hip * 0.8, hip * 1.7, s);
    }), 1, h, 4, 2), round = new Float32Array(w * h), ax = new Float32Array(w * h), ay = new Float32Array(w * h);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const i = y * w + x; round[i] = swell[i] > 0 ? depth[y] * up[i] : Math.max(-0.08, swell[i] * 0.4); if (!x || !y || x > w - 2 || y > h - 2) continue;
      ax[i] = depth[y] * (swell[i + 1] - swell[i - 1]) / 4 * COLS; ay[i] = ((depth[y + 1] - depth[y - 1]) / 2 * Math.max(0, swell[i]) + depth[y] * (swell[i + w] - swell[i - w]) / 4) * COLS;
    }
    return { round, ax: blur(ax, w, h, 1, 1), ay: blur(ay, w, h, 1, 1) };
  };
  // The middle of the gap, row by row, so a narrow one stays open too.
  const gap = []; for (let y = split; y < h; y += 1) if (b[y] - a[y] > 1) gap.push(y * w + Math.round((a[y] + b[y]) / 2));
  return { up, gap, front: side(false), back: side(true) };
}
// The cloth's own colour from top to bottom, without its print, for the sides that no photo shows.
function plainOf(images) {
  const c = document.createElement('canvas'); c.width = 80; c.height = 100; const g = c.getContext('2d', { willReadFrequently: true });
  const all = images.map(image => { g.clearRect(0, 0, 80, 100); g.drawImage(image, 0, 0, 80, 100); return g.getImageData(0, 0, 80, 100).data; });
  const mid = d => Array.from({ length: 100 }, (_, y) => { const seen = []; for (let q = y - 5; q <= y + 5; q += 1) for (let x = 0; x < 80; x += 1) { const i = (Math.min(95, Math.max(16, q)) * 80 + x) * 4; if (d[i + 3] > 250) seen.push([d[i], d[i + 1], d[i + 2]]); } seen.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); return seen[seen.length >> 1] || [128, 128, 128]; });
  const [front, back] = all.map(mid), out = new Uint8Array(1200), soft = (rows, y, k) => { let v = 0; for (let q = -6; q <= 6; q += 1) v += rows[Math.min(99, Math.max(0, y + q))][k]; return v / 13; };
  for (let y = 0; y < 100; y += 1) for (let x = 0; x < 3; x += 1) { const i = ((99 - y) * 3 + x) * 4; for (let k = 0; k < 3; k += 1) out[i + k] = soft(front, y, k) * (1 - x / 2) + soft(back, y, k) * x / 2; out[i + 3] = 255; }
  const map = new THREE.DataTexture(out, 3, 100); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true; return map;
}

// The shape of the piece at every point: round at the sides like a sleeve, flatter and fuller over the chest.
function shape(image, neck, lower) {
  const w = COLS + 1, h = ROWS + 1, W = COLS * FINE + 1, H = ROWS * FINE + 1, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0, W, H);
  const data = g.getImageData(0, 0, W, H).data, cloth = new Uint8Array(W * H), alpha = new Float32Array(w * h), n = w * h;
  for (let i = 0; i < W * H; i += 1) cloth[i] = data[i * 4 + 3] > 140 ? 1 : 0;
  // A neck and a waistband are open at the top, so there the cloth is carried on upwards instead of closing.
  const inset = lower ? 0 : 9, left = (neck[0][0] + inset) / 800 * (W - 1), right = (neck.at(-1)[0] - inset) / 800 * (W - 1), hook = lower ? CLIPS : HOOK;
  for (let y = 0; y < hook * (H - 1); y += 1) cloth.fill(0, y * W, y * W + W);
  for (let x = Math.ceil(left); x <= right; x += 1) { let y = 0; while (y < H * 0.2 && !cloth[y * W + x]) y += 1; if (y < H * (lower ? CLIPS + 0.012 : 0.2)) for (let q = Math.max(0, y - 34); q < y; q += 1) cloth[q * W + x] = 1; }
  // A slit left by cutting out the picture, like the one under an arm, is closed. The space between two legs is real, so it stays.
  const wide = lower ? null : reach(W, H, cloth.map(v => 1 - v)).map(v => v > 5 ? 0 : 1), shut = lower ? cloth : reach(W, H, wide).map((v, i) => v > 5 || cloth[i] ? 1 : 0);
  const full = carryOn(W, H, shut, lower ? Math.floor(cloth.lastIndexOf(1) / W - H * 0.06) : 12), within = reach(W, H, full), beyond = reach(W, H, full.map(v => 1 - v));
  const line = blur(within.map((v, i) => (v - beyond[i]) / FINE - (v ? 0.25 : -0.25)), W, H, 2, 1), d = new Float32Array(n);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { d[y * w + x] = line[y * FINE * W + x * FINE]; alpha[y * w + x] = data[(y * FINE * W + x * FINE) * 4 + 3] / 255 * Math.min(1, Math.max(0, (y / (h - 1) - 0.03) / 0.05)); }
  // Half the width of whatever this point belongs to, so a narrow sleeve is as round as a wide one.
  const R = ROUND * COLS, size = Math.ceil(R), most = (src, step, count, jump, lines) => { const out = new Float32Array(n); for (let j = 0; j < lines; j += 1) for (let i = 0; i < count; i += 1) { let m = 0; for (let q = Math.max(0, i - size); q <= Math.min(count - 1, i + size); q += 1) m = Math.max(m, src[j * jump + q * step]); out[j * jump + i * step] = m; } return out; };
  const half = blur(most(most(d, 1, w, w, h), w, h, 1, w), w, h, 3, 1);
  const round = new Float32Array(n), body = new Float32Array(n), up = new Float32Array(n), ax = new Float32Array(n), ay = new Float32Array(n), dx = new Float32Array(n), dy = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const r = Math.max(2.5, Math.min(R, half[i])), t = Math.min(1, Math.max(0, d[i] / r)), tall = SLEEVE * Math.min(1, r / R * 1.1), x = i % w, y = (i - x) / w;
    up[i] = Math.sqrt(1 - (1 - t) ** 2); round[i] = d[i] < 0 ? Math.max(-0.08, d[i] * 0.04) : tall * up[i];
    const wide = Math.min(1, Math.max(0, d[i] - 5) / (0.13 * COLS)); body[i] = CHEST * wide * wide * (3 - 2 * wide);
    if (x < 2 || y < 2 || x > w - 3 || y > h - 3) continue;
    const I = y * FINE * W + x * FINE, gx = (line[I + 2] - line[I - 2]) / 2, gy = (line[I + 2 * W] - line[I - 2 * W]) / 2, l = Math.hypot(gx, gy) || 1, lean = tall / r * COLS * (1 - t);
    ax[i] = gx / l * lean; ay[i] = gy / l * lean;
    // Points beside the outline are moved onto it, so the edge is a clean line and not steps.
    if (Math.abs(d[i]) < 0.8) { const k = Math.max(0.3, gx * gx + gy * gy); dx[i] = -d[i] * gx / k; dy[i] = -d[i] * gy / k; round[i] = 0; up[i] = 0; }
  }
  const pair = lower && legs(line, W, w, h);
  if (pair) {
    for (let i = 0; i < n; i += 1) if (dx[i] || dy[i]) pair.up[i] = pair.front.round[i] = pair.back.round[i] = 0;
    for (const i of pair.gap) { dx[i] = dy[i] = pair.up[i] = 0; pair.front.round[i] = pair.back.round[i] = -0.03; }
    body.fill(0); up.set(pair.up);
  }
  return { pair, round, body: blur(body, w, h, 4, 2), up, ax: blur(ax, w, h, 1, 1), ay: blur(ay, w, h, 1, 1), dx, dy, soft: blur(alpha, w, h, 4, 2), w, h };
}

const vertexShader = `
  attribute vec3 smoothNormal; attribute vec4 rim;
  varying float vDeep; varying float vCrease; varying vec2 vUv; varying vec3 vN; varying vec3 vBase; varying vec3 vRim; uniform float side;
  void main() { vUv = uv; vDeep = position.z * side; vCrease = rim.w; vRim = rim.xyz; vN = normal; vBase = smoothNormal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const fragmentShader = `
  varying float vDeep; varying float vCrease; varying vec2 vUv; varying vec3 vN; varying vec3 vBase; varying vec3 vRim;
  uniform sampler2D map, other, gap, plain; uniform float seam; uniform mat3 turn; uniform float side, lining, waist, flatness, grain, shine, sheen, res; uniform int weave; uniform bool inner; uniform float reachIn;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float pores(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 1.0, b = 1.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); float d = length(g + vec2(hash(i + g), hash(i + g + 7.7)) - f); if (d < a) { b = a; a = d; } else b = min(b, d); } return smoothstep(0.0, 0.34, b - a); }
  // The thread itself, as height.
  float thread(vec2 p) {
    if (weave == 0) { float c = abs(fract(p.x) - 0.5); return (0.5 + 0.5 * cos(6.2832 * (p.y * 0.8 + c * 1.1))) * (0.35 + 0.65 * smoothstep(0.0, 0.22, 0.5 - c)); }
    if (weave == 1) { vec2 q = vec2(p.x + 0.5 * step(1.0, mod(p.y, 2.0)), p.y); vec2 f = fract(q) - 0.5; return 1.0 - smoothstep(0.12, 0.5, length(f)); }
    if (weave == 2) return 0.5 + 0.5 * sin(6.2832 * (p.x * 0.7 + p.y * 0.7)) * (0.75 + 0.25 * sin(6.2832 * (p.x - p.y) * 0.5));
    if (weave == 3) return pores(p * 0.42) * 0.8 + pores(p * 0.9) * 0.2;
    return 0.5 + 0.25 * (sin(6.2832 * p.x) * sign(sin(3.1416 * p.y)) + sin(6.2832 * p.y) * sign(sin(3.1416 * p.x)));
  }
  float bright(vec2 p, float lod) { vec4 c = textureLod(map, p, lod); return dot(c.rgb, vec3(0.3, 0.5, 0.2)) / max(c.a, 0.2); }
  // A wide soft box to the left, a weaker one to the right, a bright room all round.
  float light(vec3 n) { float key = max(0.0, (dot(n, normalize(vec3(-0.55, 0.45, 0.72))) + 0.35) / 1.35), fill = max(0.0, (dot(n, normalize(vec3(0.8, 0.12, 0.6))) + 0.2) / 1.2), room = 0.5 + 0.5 * n.y; return 0.36 + 0.44 * key + 0.20 * fill + 0.12 * room; }
  float gloss(vec3 n, float k) { vec3 a = normalize(normalize(vec3(-0.62, 0.50, 0.62)) + vec3(0, 0, 1)), b = normalize(normalize(vec3(0.85, 0.2, 0.5)) + vec3(0, 0, 1)); return pow(max(dot(n, a), 0.0), k) + 0.45 * pow(max(dot(n, b), 0.0), k); }
  void main() {
    vec4 c = texture2D(map, vUv);
    float up = 1.0 - vUv.y, hole = side > 0.0 ? texture2D(gap, vUv).r : max(1.0 - smoothstep(waist - 0.001, waist + 0.001, up), (1.0 - smoothstep(0.013, 0.018, abs(vUv.x - 0.5))) * step(up, 0.092) * (1.0 - step(0.6, textureLod(map, vec2(0.545, vUv.y), 0.0).a)));
    c *= 1.0 - smoothstep(0.35, 0.65, hole);
    // Round the side the shape itself is the edge, so front and back close without a gap.
    vec2 into = normalize(vRim.xy + 1e-5); float turned = vRim.z, shell = smoothstep(0.5, 0.7, turned) * lining * (1.0 - smoothstep(0.35, 0.65, hole)) * max(smoothstep(0.5, 0.8, textureLod(map, vUv + into * vec2(1.0, 0.8) * 0.014, 0.0).a), smoothstep(0.52, 0.66, textureLod(map, vUv, 4.0).a)) * smoothstep(0.32, 0.46, textureLod(map, vUv, 3.0).a);
    float firm = seam > 0.0 ? smoothstep(0.0, 0.06, lining) : lining; // the inside of a leg is cloth, never half see-through
    // Trousers know their own shape, so round the leg it is the shape that says where there is cloth, down to the hem.
    if (seam > 0.0) shell = firm * smoothstep(0.08, 0.2, turned) * step(waist, up) * step(-0.0005, vDeep) * max(smoothstep(0.4, 0.7, textureLod(map, vUv + vec2(sign(into.x) * (0.034 * smoothstep(0.0, 0.7, turned)), 0.0), 1.0).a), 1.0 - smoothstep(0.018, 0.03, up - waist));
    if (max(c.a, shell) < mix(0.03, 0.3, firm) || vDeep < mix(-1.0, inner ? -0.001 : -0.0025, firm)) discard;
    float solid = max(smoothstep(0.3, 0.7, c.a), shell); vec4 near4 = textureLod(map, vUv, 3.5); c = mix(c, vec4(mix(near4.rgb / max(near4.a, 0.05), c.rgb / max(c.a, 0.001), smoothstep(0.4, 0.9, c.a)) * solid, solid), firm);
    if (inner) { vec4 in_ = textureLod(map, vUv, 4.5); vec3 dye = seam > 0.0 ? texture2D(plain, vec2(0.5, vUv.y)).rgb : in_.rgb / max(in_.a, 0.05), m = normalize(turn * -normalize(vN)); float pale = smoothstep(0.2, 0.8, dot(dye, vec3(0.3, 0.5, 0.2))); gl_FragColor = vec4(dye * mix(0.5, 0.74, pale) * (0.72 + 0.3 * light(m)) * (0.96 + 0.08 * noise(vUv * min(500.0, res * 0.4))), 1.0) * c.a * firm; return; }
    // Round the side a photo can only smear, and its rim still holds what was behind it. There the
    // colour comes from the cloth just inside, front and back meeting halfway, and the weave runs on round.
    float round = (seam > 0.0 ? smoothstep(0.30, 0.60, turned) : smoothstep(0.45, 0.88, turned)) * lining;
    if (round > 0.0) {
      vec2 q = vUv + into * vec2(1.0, 0.8) * (0.012 + 0.010 * turned) * reachIn; vec4 a = textureLod(map, q, 2.0), b = textureLod(other, vec2(1.0 - q.x, q.y), 2.0);
      vec3 near = a.rgb / max(a.a, 0.05), far = b.a > 0.3 ? b.rgb / b.a : near; c.rgb = mix(c.rgb, mix(near, far, 0.5 * smoothstep(0.7, 1.0, turned)) * c.a, round);
      if (seam > 0.0) c.rgb = mix(c.rgb, texture2D(plain, vec2(0.5 - side * 0.334 * (1.0 - smoothstep(0.55, 1.0, turned)), vUv.y)).rgb * c.a, round);
    }
    // The side seam: front and back sewn together, then stitched down twice on workwear.
    if (seam > 0.0 && lining > 0.0) {
      float z = vDeep, thin = max(0.0011, 0.9 / res), on = lining * smoothstep(0.55, 0.8, turned); c.rgb *= 1.0 - on * (0.34 * exp(-pow(z / thin, 2.0)) + 0.12 * exp(-pow(z / 0.005, 2.0)));
      if (seam > 1.5 && side < 0.0) { float dash = smoothstep(0.25, 0.4, abs(fract(vUv.y * 150.0) - 0.5) * 2.0), at = exp(-pow((z - 0.0065) / thin, 2.0)) + exp(-pow((z - 0.0125) / thin, 2.0)); c.rgb = mix(c.rgb, mix(c.rgb * 0.72, c.rgb * 0.6 + 0.26 * c.a, 1.0 - smoothstep(0.25, 0.5, dot(c.rgb, vec3(0.33)))), on * at * dash * 0.7 * smoothstep(350.0, 700.0, res)); }
    }
    // Folds the camera already caught, read back from the photo.
    vec2 e = vec2(1.0, 0.8) * 0.007; vec2 wide = vec2(bright(vUv + vec2(e.x, 0), 3.0) - bright(vUv - vec2(e.x, 0), 3.0), bright(vUv + vec2(0, e.y), 3.0) - bright(vUv - vec2(0, e.y), 3.0));
    wide *= 1.0 - smoothstep(0.05, 0.13, length(wide)); // a print is not a fold
    vec2 slope = clamp(wide, -0.16, 0.16) * (1.0 - flatness) * 1.1 * (1.0 - smoothstep(0.3, 0.7, turned));
    // The weave is never finer than the screen can draw, so it stays cloth and never shimmers.
    vec2 on = vUv * vec2(1.0, 1.25) - (seam > 0.0 ? vec2(sign(into.x) * (0.1 - abs(vDeep)) * smoothstep(0.05, 0.4, turned), 0.0) : into * vDeep * turned), p = on * (weave == 3 ? min(560.0, res * 0.5) : min(weave == 1 ? 270.0 : 260.0, res * 0.2)); p += (vec2(noise(vUv * 26.0), noise(vUv * 26.0 + 9.0)) - 0.5) * 1.6;
    float clear = 1.0 - smoothstep(0.26, 0.5, max(length(dFdx(p)), length(dFdy(p))) * (weave == 3 ? 0.42 : 1.0)), h = thread(p), q = 0.22; if (weave == 3) clear *= clamp(res / 800.0, 0.3, 1.0); // big grain on a coarse screen looks cracked
    if (clear > 0.02) slope += vec2(thread(p + vec2(q, 0)) - h, thread(p + vec2(0, q)) - h) / q * 0.20 * grain * clear;
    vec3 n = normalize(vN), base = normalize(vBase); n = normalize(n - vec3(side * slope.x, slope.y, 0.0)); n = normalize(turn * n);
    // What light the photo already holds is taken out, the same on both sides so the two halves meet in one tone.
    vec3 was = normalize(mix(base * vec3(side, 1.0, side), vec3(0.0, 0.0, 1.0), max(flatness, round)) + vec3(0.0, 0.0, 0.7));
    float lit = light(n) / mix(light(was), 0.5 * (light(was) + light(was * vec3(-1.0, 1.0, 1.0))), lining);
    // Creases hold shadow. So does cloth that has rolled away from you.
    float shut = 1.0 - 0.26 * smoothstep(0.1, 1.5, -vCrease) * (0.4 + 0.6 * flatness) * (1.0 - round); shut *= 1.0 - 0.16 * pow(1.0 - clamp(n.z, 0.0, 1.0), 2.0) * max(flatness, lining);
    float f = min(700.0, res * 0.42), yarn = (noise(on * vec2(f, f * 0.3)) + noise(on * vec2(f * 0.3, f)) - 1.0) * 0.06 + (noise(vUv * 9.0) - 0.5) * 0.05 * flatness; if (weave == 3) yarn *= 0.35; if (weave == 0) yarn *= 0.6;
    if (seam > 0.0) yarn += round * ((noise(on * vec2(f * 0.6, f * 0.14)) - 0.5) * 0.7 + (noise(on * vec2(f * 0.9, f * 0.6)) - 0.5) * 0.7) * mix(0.10, seam > 1.5 ? 0.36 : 0.10, 1.0 - smoothstep(0.25, 0.5, dot(c.rgb, vec3(0.33))));
    float l = lit * shut * (1.0 + yarn + (h - 0.5) * 0.14 * clear * grain);
    l = min(l, 1.0) + max(l - 1.0, 0.0) * 0.7; l = 1.0 - (1.0 - l) * (1.0 - 0.52 * smoothstep(0.35, 0.95, dot(c.rgb, vec3(0.3, 0.5, 0.2)))); // light cloth lights its own folds
    vec3 col = c.rgb; float dark = 1.0 - smoothstep(0.0, 0.35, dot(col, vec3(0.33)));
    col = mix(col, col * vec3(0.945, 0.94, 0.93) + 0.012, flatness);   // no dye is as pure as a screen colour
    col = pow(max(col, 0.0), vec3(1.0 + 0.22 * clamp(1.0 - l, -0.5, 0.8))) * l;
    float edge = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.6); col += c.a * sheen * (0.08 * edge * light(n) + 0.055 * dark * max(0.0, l - 0.55));
    col += c.a * shine * ((gloss(n, 26.0) - gloss(was, 26.0) * (1.0 - round)) * 0.13 * mix(1.0, 0.55, lining) + max(0.0, gloss(n, 90.0) - gloss(was, 90.0)) * 0.16 * h);
    gl_FragColor = vec4(clamp(col, 0.0, c.a), c.a);
  }`;
// What shows through the neck: the lining, the label and the hanger. Flat pictures set back inside the body.
const insideVertex = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const insideShader = 'varying vec2 vUv; uniform sampler2D map, gap; uniform float lining; void main() { vec4 c = texture2D(map, vUv) * smoothstep(0.04, 0.3, texture2D(gap, vUv).r); if (c.a < 0.03) discard; gl_FragColor = vec4(c.rgb * (gl_FrontFacing ? 1.0 - 0.16 * lining * smoothstep(0.1, 0.16, 1.0 - vUv.y) : 0.75), c.a); }';

// Light runs evenly over cloth, so the way it faces is evened out between neighbouring points.
function even(normal, w, h) {
  const of = k => blur(Float32Array.from({ length: w * h }, (_, i) => normal.array[i * 3 + k]), w, h, 2, 2), x = of(0), y = of(1), z = of(2);
  for (let i = 0; i < w * h; i += 1) { const l = Math.hypot(x[i], y[i], z[i]) || 1; normal.setXYZ(i, x[i] / l, y[i] / l, z[i] / l); }
}
const BLEND = { transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const cloth3d = image => { const map = new THREE.Texture(image); map.colorSpace = THREE.NoColorSpace; map.premultiplyAlpha = true; map.anisotropy = 8; map.needsUpdate = true; return map; };
function sheet(map, other, gap, whole, side, cloth, lower, dye) {
  const field = whole.pair ? { ...whole, ...(side > 0 ? whole.pair.front : whole.pair.back) } : whole;
  // The back is the same body seen from behind, so both halves share one outline.
  const { w, h } = field, from = i => side > 0 ? i : i - i % w + w - 1 - i % w;
  const g = new THREE.PlaneGeometry(1, HALF * 2, COLS, ROWS), p = g.attributes.position, at = g.attributes.uv, f = folds(w, h, lower, side > 0 ? 3 : 8), rest = new Float32Array(w * h), rim = new Float32Array(w * h * 4);
  // The way the cloth faces: round the edge it is known exactly, and the folds are added on top.
  const facing = () => { const n = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3); for (let i = 0; i < p.count; i += 1) { const j = from(i), x = i % w, s = field.up[j], rx = (rest[x < w - 1 ? i + 1 : i] - rest[x ? i - 1 : i]) / 2 * COLS, ry = (rest[Math.min(p.count - 1, i + w)] - rest[Math.max(0, i - w)]) / 2 * COLS, a = -(field.ax[j] * side + rx * s), b = field.ay[j] + ry * s, l = Math.hypot(a, b, s) || 1; n.setXYZ(i, a / l, b / l, s / l); } even(n, w, h); return n; };
  for (let i = 0; i < p.count; i += 1) rest[i] = field.body[from(i)];
  const plain = facing();
  for (let i = 0; i < p.count; i += 1) {
    const j = from(i), dx = field.dx[j] * side / COLS, dy = field.dy[j] / ROWS; rest[i] += f[i] * cloth.fold * field.up[j] ** 2;
    p.setXYZ(i, p.getX(i) + dx, p.getY(i) - dy * HALF * 2, field.round[j] + (field.up[j] ? rest[i] : 0)); at.setXY(i, at.getX(i) + dx, at.getY(i) - dy);
    rim.set([field.ax[j] * side, -field.ay[j], 1 - plain.getZ(i), f[i]], i * 4);
  }
  g.setAttribute('normal', facing()); g.setAttribute('smoothNormal', plain); g.setAttribute('rim', new THREE.BufferAttribute(rim, 4));
  if (side < 0) { g.rotateY(Math.PI); for (let i = 0; i < plain.count; i += 1) plain.setXYZ(i, -plain.getX(i), plain.getY(i), -plain.getZ(i)); }
  // The inside is drawn first and never covers the outside.
  return [THREE.BackSide, THREE.FrontSide].map(face => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: map }, other: { value: other }, plain: { value: dye }, seam: { value: !lower ? 0 : cloth.sewn ? 2 : 1 }, gap: { value: gap }, inner: { value: face === THREE.BackSide }, reachIn: { value: cloth.weave === 0 && cloth.shine > 0.1 ? 0.25 : 1 }, side: { value: side }, lining: { value: 0 }, res: { value: 600 }, waist: { value: lower ? CLIPS : HOOK }, turn: { value: new THREE.Matrix3() }, weave: { value: cloth.weave }, flatness: { value: cloth.flat }, grain: { value: cloth.grain }, shine: { value: cloth.shine }, sheen: { value: cloth.sheen } }, vertexShader, fragmentShader, side: face, depthWrite: face === THREE.FrontSide, ...BLEND })); m.renderOrder = face === THREE.FrontSide ? 2 : 0; return m; });
}
// A flat picture of a hook is gone when seen from the side, so there a real one takes its place.
function hook() {
  const steel = (r, g, b) => new THREE.ShaderMaterial({ uniforms: { tone: { value: new THREE.Vector3(r, g, b) }, seen: { value: 0 } }, transparent: true, vertexShader: 'varying vec3 n; void main() { n = normalize(mat3(modelViewMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 n; uniform vec3 tone; uniform float seen; void main() { gl_FragColor = vec4(tone * (0.5 + 0.65 * max(0.0, dot(normalize(n), normalize(vec3(-0.5, 0.5, 0.7))))), seen); }' });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.105, 10), steel(0.66, 0.66, 0.67)), ball = new THREE.Mesh(new THREE.SphereGeometry(0.014, 24, 16), steel(0.52, 0.48, 0.44));
  stem.position.y = HALF - 0.078; ball.position.y = HALF - 0.052; stem.renderOrder = ball.renderOrder = 3; return [stem, ball];
}
function inside(map, gap, lower) {
  const g = new THREE.PlaneGeometry(1, HALF * 2, 8, 60), p = g.attributes.position;
  // The hanger hangs in the middle. Below it the lining lies against the back.
  if (!lower) for (let i = 0; i < p.count; i += 1) p.setZ(i, -0.034 * THREE.MathUtils.smoothstep(HALF - p.getY(i), 0.15, 0.2));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: map }, gap: { value: gap }, lining: { value: 0 } }, vertexShader: insideVertex, fragmentShader: insideShader, side: THREE.DoubleSide, ...BLEND })); m.renderOrder = 1; return m;
}
function shadow({ soft, w, h }) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h);
  for (let i = 0; i < w * h; i += 1) { d.data[i * 4] = 54; d.data[i * 4 + 1] = 44; d.data[i * 4 + 2] = 32; d.data[i * 4 + 3] = soft[i] * 255; }
  g.putImageData(d, 0, 0); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.NoColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, HALF * 2), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.2, depthWrite: false })); m.position.set(0.018, -0.026, -0.4); m.renderOrder = -1; return m;
}
const drop = o => { const u = o.material.uniforms; o.geometry.dispose(); [u?.map?.value, u?.gap?.value, u?.plain?.value, o.material.map].forEach(map => map?.dispose()); o.material.dispose(); };

export class Hanger {
  constructor(onFace, onSpin) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.canvas = this.renderer.domElement; this.canvas.className = 'rack-3d'; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(11, 1 / (HALF * 2), 1, 20);
    this.camera.position.z = HALF * ROOM / Math.tan(5.5 * Math.PI / 180); this.piece = new THREE.Group(); this.scene.add(this.piece); this.onFace = onFace; this.onSpin = onSpin; this.spinning = ''; this.pitch = 0; this.tip = 0; this.yaw = 0; this.to = 0; this.speed = 0; this.frame = this.frame.bind(this);
  }
  // Loads the two pictures and hangs the piece. Resolves to false if another was asked for meanwhile.
  async show(front, back) {
    const turn = this.turnId = (this.turnId || 0) + 1, [a, b] = await Promise.all([picture(front), picture(back)]);
    if (turn !== this.turnId || this.gone) return false;
    this.clear(); const cloth = clothOf(front), lower = this.lower = LOWER.test(front), neck = neckOf(front), f = shape(a, neck, lower), gap = opening(neck), A = cloth3d(a), B = cloth3d(b), plain = lower ? plainOf([a, b]) : null;
    this.shade = shadow(f); this.scene.add(this.shade); this.piece.add(...sheet(A, B, gap, f, 1, cloth, lower, plain), ...sheet(B, A, gap, f, -1, cloth, lower, plain), inside(A, gap, lower), ...hook());
    this.stop(); this.yaw = 0; this.to = 0; this.speed = 0; this.pitch = 0; this.tip = 0; this.facing = false; this.draw(); return true;
  }
  clear() { [...this.piece.children].forEach(o => { this.piece.remove(o); drop(o); }); if (this.shade) { this.scene.remove(this.shade); drop(this.shade); this.shade = null; } }
  size(width) { const w = Math.round(width * ROOM); if (w > 1 && w !== this.w) { this.w = w; this.renderer.setPixelRatio(this.sharp || Math.min(window.devicePixelRatio || 1, 2.5, Math.max(1, 1400 / w))); this.renderer.setSize(w, Math.round(w * HALF * 2), false); this.draw(); } }
  // Sideways turns it all the way round. Up and down only tips it, and it hangs straight again when let go.
  drag(by, tip = 0) { this.stop(); this.speed = 0; this.held = true; this.to += by; this.tip = Math.max(-0.42, Math.min(0.42, this.tip + tip)); this.wake(); }
  // Let go: it keeps the speed of the hand and slows down by itself.
  release(speed = 0) { this.held = false; this.tip = 0; this.speed = Math.max(-9, Math.min(9, speed)); this.wake(); }
  flip() { this.stop(); this.speed = 0; this.to = (Math.round(this.to / Math.PI) + 1) * Math.PI; this.wake(); }
  nudge(by) { this.stop(); this.speed = 0; this.to += by; this.wake(); }
  // Back to the front by the shortest way.
  face() { this.stop(); this.held = false; this.speed = 0; this.tip = 0; this.to = Math.round(this.to / (Math.PI * 2)) * Math.PI * 2; this.wake(); }
  // 'once' goes all the way round and rests facing you. 'on' keeps going until something stops it.
  spin(how) { this.speed = 0; this.held = false; this.left = Math.PI * 2; this.spinning = how; this.onSpin?.(how === 'on'); this.wake(); }
  stop() { if (this.spinning) { this.spinning = ''; this.onSpin?.(false); } }
  wake() { if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); } }
  frame(now) {
    const dt = Math.min(0.05, Math.max(0, now - this.last) / 1000); this.last = now;
    if (this.spinning === 'on') this.to += dt * 0.9;
    else if (this.spinning) { const by = Math.min(this.left, dt * (0.3 + 2 * Math.min(1, this.left / 1.6))); this.to += by; this.left -= by; if (this.left <= 0) this.spinning = ''; }
    else if (!this.held) { this.to += this.speed * dt; this.speed *= Math.exp(-dt * 4.2); }
    this.yaw += (this.to - this.yaw) * (1 - Math.exp(-dt * (this.held ? 22 : 7))); this.pitch += (this.tip - this.pitch) * (1 - Math.exp(-dt * (this.held ? 22 : 6))); this.draw();
    const rest = !this.held && !this.spinning && Math.abs(this.tip - this.pitch) < 0.002 && Math.abs(this.speed) < 0.02 && Math.abs(this.to - this.yaw) < 0.002;
    this.raf = rest || this.gone ? 0 : requestAnimationFrame(this.frame);
  }
  draw() {
    this.piece.rotation.set(this.pitch, this.yaw, 0); if (this.shade) this.shade.scale.x = Math.max(0.16, Math.abs(Math.cos(this.yaw)));
    // The inside of the cloth is only seen from an angle, never around the edge of the picture.
    const open = THREE.MathUtils.smoothstep(1 - Math.abs(Math.cos(this.yaw)) * (this.lower ? Math.cos(this.pitch * 1.5) : 1), this.lower ? 0.004 : 0.02, 0.10), side = THREE.MathUtils.smoothstep(Math.abs(Math.sin(this.yaw)), 0.95, 0.99); this.piece.updateMatrix(); this.piece.children.forEach(({ material: { uniforms: u } }) => { if (u.seen) { u.seen.value = side; return; } u.lining.value = open; if (!u.turn) return; u.turn.value.setFromMatrix4(this.piece.matrix); u.res.value = this.canvas.width / ROOM; });
    const back = Math.cos(this.yaw) < 0; if (back !== this.facing) { this.facing = back; this.onFace(back); }
    this.renderer.render(this.scene, this.camera);
  }
  dispose() { this.gone = true; cancelAnimationFrame(this.raf); this.clear(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.canvas.remove(); }
}
