import * as THREE from 'three';
import { V, mix, smooth, curve, loft, tube, merge, blob, clamp } from './geometry';
import { toon, outline, darken } from './materials';
import { paintFace, FACE_SIZE } from './face';
import { headGeometry, headPoint, buildHair, dir } from './hair';
import { POSES } from './poses';

const X = V(1, 0, 0), Z = V(0, 0, 1);
// Hanging hair takes a tip colour at its ends; everything else wears it on top.
const HANGS = new Set(['cornrows', 'zigzag', 'shortbraids', 'shortlocs', 'locs', 'boxbraids', 'fulani', 'stitch', 'koroba', 'goddess', 'curls', 'ponytail', 'bubble', 'bob', 'long', 'halfup']);
const ring = (y, rx, rz, cz = 0, p = 2.15, front = 0) => ({ c: V(0, y, cz), x: X, z: Z, rx, rz, p, y, front });

// Sliders run 0–1 with 0.5 as the middle.
export function measures(b) {
  const c = k => b[k] - 0.5;
  const sh = 0.158 + c('shoulders') * 0.05 + c('build') * 0.02 + c('muscle') * 0.012;
  return {
    sh, legs: c('legs') * 0.16,
    hip: 0.143 + c('hips') * 0.05 + c('build') * 0.042, waist: 0.112 + c('waist') * 0.045 + c('build') * 0.05,
    rib: 0.128 + c('build') * 0.036 + c('shoulders') * 0.02 + c('muscle') * 0.012, belly: Math.max(0, c('build')) * 0.05,
    bust: b.chest * 0.055, arm: 0.034 + c('build') * 0.018 + c('muscle') * 0.018, leg: 0.074 + c('build') * 0.036 + c('hips') * 0.014 + c('muscle') * 0.01,
    neck: 0.041 + c('muscle') * 0.012 + c('build') * 0.006,
  };
}

function bodyAt(m) {
  const rx = curve([[0.78, m.hip * 0.9], [0.90, m.hip], [1.0, mix(m.hip, m.waist, 0.55)], [1.08, m.waist], [1.2, m.rib], [1.29, m.rib + 0.012], [1.345, m.sh * 0.98]]);
  const rz = curve([[0.78, 0.088], [0.90, 0.098 + (m.hip - 0.143) * 0.4], [1.08, 0.080 + m.belly], [1.2, 0.092 + m.belly * 0.6], [1.29, 0.098], [1.345, 0.078]]);
  const cz = curve([[0.78, -0.012], [0.9, -0.012], [1.08, 0.004 + m.belly * 0.4], [1.29, 0.0], [1.345, -0.008]]);
  const front = curve([[1.13, 0], [1.245, m.bust], [1.33, m.bust * 0.18], [1.36, 0]]);
  return { rx, rz, cz, front };
}

// The torso of any top, from hem to neck. ease = how far it stands off the body.
function torso(m, { hem, ease, boxy = 0, neck = 0.052, rise = 1.425, shoulder = 0 }) {
  const b = bodyAt(m), rows = [], top = 1.345, chest = b.rx(1.29) + ease;
  for (let i = 0; i <= 18; i += 1) {
    const y = mix(hem, top, i / 18), k = smooth(1.3, hem, y);
    const rx = mix(b.rx(y) + ease, Math.max(b.rx(y) + ease * 0.6, chest), boxy) + shoulder * smooth(1.2, 1.345, y);
    rows.push(ring(y, rx, Math.max(b.rz(y), boxy * (b.rz(1.29) - 0.006)) + ease * (0.9 + k * 0.15), b.cz(y), mix(2.15, 2.5, boxy), b.front(y) * (1 - boxy * 0.4)));
  }
  const w = m.sh * 0.98 + ease + shoulder;
  [[1.366, 0.93, 0.066], [1.386, 0.74, 0.060], [1.404, 0.52, 0.054]].forEach(([y, k, d]) => rows.push(ring(y, w * k, d + ease * 0.7, -0.010, 2.1)));
  rows.push(ring(rise, neck + ease * 0.4, neck + ease * 0.4 - 0.002, -0.006, 2));
  return rows;
}
const printUV = (rows, zoom = 1, keep = 0) => { const y0 = rows[0].y, y1 = 1.398; return (t, a, side, r) => { const w = clamp(0.5 + (a - 0.5) * zoom, keep, 1 - keep), u = side ? 1 - w : w; return [side ? 0.5 + u * 0.5 : u * 0.5, clamp((r.y - y0) / (y1 - y0), 0.004, 0.996)]; }; };
// The front of a garment as a surface: a place in its photo (u, v) to a point on the body.
function frontOf(rows, zoom) {
  const y0 = rows[0].y, at = (nx, y) => {
    let j = 0; while (j < rows.length - 2 && rows[j + 1].y < y) j += 1;
    const a = rows[j], b = rows[j + 1], t = clamp((y - a.y) / (b.y - a.y)), q = k => mix(a[k] || 0, b[k] || 0, t), p = q('p');
    return V(nx * q('rx'), y, mix(a.c.z, b.c.z, t) + Math.max(0, 1 - Math.abs(nx) ** p) ** (1 / p) * q('rz') + q('front') * Math.exp(-((Math.abs(nx) - 0.45) ** 2) / 0.09));
  };
  const across = u => { const a = (u - 0.5) / zoom + 0.5; let lo = -1, hi = 1; for (let i = 0; i < 24; i += 1) { const n = (lo + hi) / 2, co = Math.sign(n) * Math.abs(n) ** 1.2; if (mix((n + 1) / 2, 1 - Math.acos(co) / Math.PI, 0.5) < a) lo = n; else hi = n; } return (lo + hi) / 2; };
  return { at, across, y: v => mix(y0, 1.398, v), v: y => (y - y0) / (1.398 - y0) };
}
const line = pts => v => { let i = 0; while (i < pts.length - 2 && v > pts[i + 1][0]) i += 1; const [a, b] = [pts[i], pts[i + 1]]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]); };
// Where the lapels run in the photo of the Wrap Jacket, bottom to top: [height, across].
const WRAP = { over: line([[0, 0.192], [0.69, 0.553], [0.945, 0.697]]), under: line([[0.55, 0.475], [0.69, 0.436], [0.945, 0.357]]), v: [0.69, 0.945] };
const folds = (amt, k = 7, at = 0) => (t, th) => 1 + amt * (1 - smooth(0, 0.75, t)) * Math.sin(th * k + t * 5 + at) + amt * 0.5 * Math.sin(th * 3 - t * 9 + at);

function armPath(m, pose, s) {
  const P = pose[s < 0 ? 'r' : 'l'], S = V(s * (m.sh - 0.012), 1.335, -0.006), U = 0.262, F = 0.235;
  const e = V(s * P.e[0], P.e[1], P.e[2]).normalize().multiplyScalar(U), w = V(s * P.w[0], P.w[1], P.w[2]).normalize().multiplyScalar(F);
  const E = S.clone().add(e), W = E.clone().add(w);
  return { S, E, W, in: V(s * (m.sh - 0.075), 1.33, -0.006), at: k => (k < 0.5 ? S.clone().lerp(E, k * 2) : E.clone().lerp(W, k * 2 - 1)), dir: w.clone().normalize() };
}
const pathOf = (a, k = 1) => { const cut = k * 1; const p = [a.in, a.S, a.at(0.22)]; if (cut > 0.42) p.push(a.at(0.42)); if (cut > 0.58) p.push(a.at(0.58)); if (cut > 0.8) p.push(a.at(0.8)); p.push(a.at(cut)); return p; };

function hand(a, s, kind, scale) {
  const y = a.dir.clone(), out = V(s, 0, 0).addScaledVector(y, -s * y.x);
  if (out.lengthSq() < 0.05) out.set(0, 0, 1).addScaledVector(y, -y.z); out.normalize();
  const fwd = out.clone().cross(y).multiplyScalar(-s).normalize(); // towards the thumb
  const at = (f, d, o = 0) => a.W.clone().addScaledVector(fwd, f * scale).addScaledVector(y, d * scale).addScaledVector(out, o * scale);
  const parts = [tube([at(0, -0.014), at(0.002, 0.018), at(0.003, 0.046), at(0.002, 0.070)], t => { const k = curve([[0, 0.7], [0.45, 1], [0.8, 1.02], [1, 0.72]])(t); return [0.013 * scale * k, 0.0265 * scale * k]; }, { rings: 9, seg: 14, ref: fwd, right: out, caps: true, p: 2.4 })];
  const curl = { relaxed: [0.35, 0.4, 0.5, 0.6], fist: [1.5, 1.5, 1.5, 1.5], peace: [0.02, 0.02, 1.5, 1.5], open: [0.05, 0.05, 0.08, 0.12], point: [0.02, 1.5, 1.5, 1.5] }[kind] || [0.35, 0.4, 0.5, 0.6];
  [0.0185, 0.0065, -0.0055, -0.0168].forEach((f, i) => {
    const l = [0.036, 0.040, 0.037, 0.030][i], c = curl[i], spread = kind === 'peace' ? [0.013, -0.008, 0, 0][i] : (kind === 'open' ? [0.008, 0.003, -0.003, -0.009][i] : 0), b = 0.066;
    parts.push(tube([at(f, b - 0.012), at(f, b), at(f + spread * 0.5, b + l * 0.5 * Math.cos(c * 0.7), -l * 0.5 * Math.sin(c * 0.7)), at(f + spread, b + l * (0.5 * Math.cos(c * 0.7) + 0.5 * Math.cos(c * 1.75)), -l * (0.5 * Math.sin(c * 0.7) + 0.55 * Math.sin(c * 1.75)))], t => [0.0066 * scale * (t > 0.95 ? 0.6 : 1), 0.0062 * scale * (t > 0.95 ? 0.6 : 1)], { rings: 9, seg: 8, ref: fwd, right: out, caps: true }));
  });
  const th = kind === 'fist' || kind === 'peace' || kind === 'point' ? [at(0.018, 0.014), at(0.031, 0.036, -0.008), at(0.022, 0.056, -0.020), at(0.006, 0.062, -0.026)] : [at(0.016, 0.010), at(0.034, 0.030, -0.005), at(0.042, 0.052, -0.010), at(0.042, 0.068, -0.014)];
  parts.push(tube(th, t => [0.0078 * scale * (t > 0.95 ? 0.6 : 1), 0.0074 * scale * (t > 0.95 ? 0.6 : 1)], { rings: 9, seg: 8, ref: fwd, right: out, caps: true }));
  return merge(parts);
}

const SLEEVE = { none: 0, cap: 0.16, short: 0.36, half: 0.5, three: 0.8, long: 0.985 };

function footParts(kind, c, sole) {
  // built pointing forward from the ankle at the origin (ground is -0.078)
  const g = -0.078, main = [], dark = [];
  const body = (heel, toe, h, w, rise) => loft([[-heel, 0.55, 0.62], [-heel + 0.012, 0.86, 1], [-0.01, 0.95, rise], [0.04, 0.98, rise * 0.8], [0.08, 1.1, h * 0.92], [toe - 0.035, 1.1, h * 0.76], [toe - 0.01, 0.82, h * 0.56], [toe, 0.4, h * 0.34]].map(([z, wx, hy]) => ({ c: V(0, g + 0.014 + (hy * 0.062) / 2, z), x: V(1, 0, 0), z: V(0, 1, 0), rx: w * wx, rz: Math.max(0.012, (hy * 0.062) / 2 + 0.004), p: 2.5 })), { seg: 24, caps: true });
  const slab = (heel, toe, w, h, drop = 0) => loft([[-heel - 0.006, 0.5], [-heel + 0.012, 0.9], [0.0, 0.96], [0.045, 0.98], [0.09, 1.14], [toe - 0.03, 1.1], [toe - 0.004, 0.78], [toe + 0.006, 0.4]].map(([z, wx]) => ({ c: V(0, g + h / 2 - drop, z), x: V(1, 0, 0), z: V(0, 1, 0), rx: w * wx, rz: h / 2, p: 5 })), { seg: 24, caps: true });
  if (kind === 'boots') { main.push(body(0.058, 0.158, 1.25, 0.044, 1.75), tube([V(0, -0.03, -0.012), V(0, 0.04, -0.012), V(0, 0.12, -0.014)], () => [0.049, 0.056], { rings: 8, seg: 24 })); dark.push(slab(0.06, 0.16, 0.048, 0.036)); }
  else if (kind === 'oxford') { main.push(body(0.054, 0.156, 1.0, 0.038, 1.35)); dark.push(slab(0.055, 0.157, 0.040, 0.015)); }
  else if (kind === 'slides') { main.push(tube([V(-0.046, g + 0.03, 0.07), V(-0.03, g + 0.066, 0.066), V(0.03, g + 0.066, 0.066), V(0.046, g + 0.03, 0.07)], () => [0.006, 0.03], { rings: 12, seg: 10, ref: V(0, 0, 1), caps: true })); dark.push(slab(0.058, 0.152, 0.046, 0.026)); }
  else { // sneakers, low or high
    main.push(body(0.057, 0.158, 1.15, 0.042, 1.6)); dark.push(slab(0.060, 0.162, 0.046, 0.028));
    if (kind === 'hightop') main.push(tube([V(0, -0.02, -0.010), V(0, 0.03, -0.012), V(0, 0.062, -0.016)], () => [0.044, 0.052], { rings: 6, seg: 22 }));
  }
  const laces = kind === 'slides' || kind === 'oxford' ? [] : [0.03, 0.048, 0.066, 0.084].map((z, i) => tube([V(-0.02, g + 0.088 - i * 0.009, z), V(0, g + 0.096 - i * 0.0095, z + 0.003), V(0.02, g + 0.088 - i * 0.009, z)], () => [0.0032, 0.0032], { rings: 6, seg: 6, caps: true }));
  return { main: merge(main), sole: merge(dark), laces: laces.length ? merge(laces) : null, c, soleColor: sole };
}

const PANT = {
  wide: { r: [[0, 1], [0.3, 1.02], [0.75, 1.2], [1, 1.3]], ease: 0.022, hem: 0.018 },
  barrel: { r: [[0, 1], [0.3, 1.26], [0.55, 1.36], [0.85, 1.08], [1, 0.9]], ease: 0.030, hem: 0.05 },
  straight: { r: [[0, 1], [0.3, 0.98], [1, 0.98]], ease: 0.022, hem: 0.03 },
  track: { r: [[0, 1], [0.4, 1.04], [0.8, 1.22], [1, 1.28]], ease: 0.018, hem: 0.014 },
  jogger: { r: [[0, 1], [0.4, 1.06], [0.8, 1.02], [0.94, 0.86], [1, 0.62]], ease: 0.028, hem: 0.075 },
  slim: { r: [[0, 1], [0.5, 0.82], [1, 0.72]], ease: 0.010, hem: 0.06 },
  shorts: { r: [[0, 1], [0.5, 1.12], [1, 1.24]], ease: 0.030, hem: 0.44 },
};

export class Character {
  constructor(loadTexture) {
    this.load = loadTexture; this.root = new THREE.Group(); this.sway = new THREE.Group(); this.upper = new THREE.Group(); this.head = new THREE.Group(); this.still = new THREE.Group(); this.limbs = new THREE.Group(); this.low = new THREE.Group();
    this.sway.add(this.low, this.upper); this.upper.add(this.still, this.limbs, this.head); this.root.add(this.sway);
    this.faceOpen = Object.assign(document.createElement('canvas'), { width: FACE_SIZE, height: FACE_SIZE }); this.faceShut = Object.assign(document.createElement('canvas'), { width: FACE_SIZE, height: FACE_SIZE });
    this.texOpen = this.faceTexture(this.faceOpen); this.texShut = this.faceTexture(this.faceShut);
  }

  faceTexture(canvas) { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t; }

  add(group, geometry, material, line = true, width) {
    if (!geometry) return null;
    const mesh = new THREE.Mesh(geometry, material); group.add(mesh);
    if (line) mesh.add(new THREE.Mesh(geometry, outline(line === true ? '#17110f' : line, width, material.uniforms.clipAt.value)));
    return mesh;
  }

  clear(group) { group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); group.clear(); }

  skinMat(extra) { const s = this.cfg.skin; return toon({ color: s, shade: '#b99b9c', rim: 0.42, ...extra }); }

  update(cfg, wear, pose) {
    this.cfg = cfg; this.wear = wear; this.m = measures(cfg.body); this.pose = pose || POSES[cfg.pose] || POSES.relaxed;
    this.buildStill(); this.buildHead(); this.buildLimbs();
    const h = mix(0.9, 1.1, cfg.body.height); this.root.scale.setScalar(h); this.upper.position.y = this.m.legs; this.height = (1.74 + this.m.legs) * h;
    this.applyPose(this.pose);
  }

  // Colour and light per garment
  cloth(w, extra = {}) {
    const leather = w.leather, map = w.front ? this.load(w) : null;
    return toon({ color: map ? '#ffffff' : w.color, shade: '#8d889c', map, rim: leather ? 0.75 : 0.45, gloss: leather ? 0.32 : 0, glossAt: 0.965, ...extra });
  }

  buildStill() {
    this.clear(this.still);
    const { m, cfg } = this, { top, jacket } = this.wear;
    // neck and collarbones
    this.add(this.still, loft([ring(1.30, m.sh * 0.8, 0.07, -0.01), ring(1.352, m.sh * 0.86, 0.062, -0.012), ring(1.382, m.sh * 0.6, 0.052, -0.012), ring(1.402, m.neck * 1.42, m.neck * 1.12, -0.012), ring(1.44, m.neck * 1.03, m.neck * 0.98, -0.010), ring(1.53, m.neck, m.neck, 0.0)], { seg: 40 }), this.skinMat({ neckAt: 1.462 }));
    // a fitted layer is always underneath
    const under = torso(m, { hem: 0.80, ease: 0.003, neck: 0.075, rise: 1.375 }).filter(r => r.y < 1.335);
    this.add(this.still, loft(under, { seg: 40 }), toon({ color: cfg.base, shade: '#8d889c' }), !top);
    if (!top) [-1, 1].forEach(s => this.add(this.still, tube([V(s * 0.082, 1.318, 0.084), V(s * 0.085, 1.372, 0.040), V(s * 0.086, 1.380, -0.02), V(s * 0.084, 1.32, -0.082)], () => [0.014, 0.004], { rings: 14, seg: 8 }), toon({ color: cfg.base, shade: '#8d889c' })));
    if (top) this.garment(top, jacket);
    if (jacket) this.garment(jacket, null);
    this.jewellery();
  }

  garment(w, over) {
    const { m } = this, G = this.still, outer = w.layer === 'outer';
    const ease = (w.ease ?? (outer ? 0.032 : 0.016)) - (over ? 0.004 : 0), hem = Math.max(w.hem ?? (outer ? 0.985 : 0.93), over ? 0.955 : 0), sleeveless = w.sleeve === 'none';
    const rows = torso(m, { hem, ease, boxy: w.boxy ?? 0.8, neck: w.neck ?? (outer ? 0.062 : over ? 0.050 : 0.053), rise: w.rise ?? 1.424, shoulder: sleeveless ? -0.012 : outer ? 0.012 : 0.004 });
    if (w.gather) [[0, w.gather], [1, w.gather + 0.035], [2, 1.015], [3, 1.02]].forEach(([i, k]) => { rows[i].rx *= k; rows[i].rz *= k; });
    w.rows = rows; w.easeNow = ease;
    const open = outer && this.cfg.jacketOpen, gap = open ? () => 0.30 : null, wrap = w.collar === 'kimono' && !open, zoom = wrap ? 1.28 : w.zoom || 1, F = wrap && frontOf(rows, zoom);
    // Closed, the wrap leaves a real V at the neck with the top showing in it.
    const cut = wrap ? (y, x) => { const v = F.v(y); if (v < WRAP.v[0]) return false; if (y > 1.372 && Math.abs(x) < mix(0.30, 0.64, smooth(1.372, 1.412, y))) return true; if (y > 1.398) return false; const nx = Math.sign(x) * Math.abs(x) ** 0.83; return nx > F.across(WRAP.under(v)) && nx < F.across(WRAP.over(v)); } : null;
    const mat = this.cloth(w, { side: THREE.DoubleSide });
    this.add(G, loft(rows, { seg: 72, uv: printUV(rows, zoom, wrap ? 0.036 : 0), ripple: folds(outer ? 0.008 : 0.013, 6, outer ? 1 : 0), gap, cut }), mat);
    const trim = w.collarColor || w.trim || w.sleeveColor || w.color, tm = () => toon({ color: trim, shade: '#8d889c', side: THREE.DoubleSide, gloss: w.leather ? 0.35 : 0, glossAt: 0.95 });
    const nx = 0.31, edge = s => rows.filter((r, i) => i % 2 === 0 || i > 17).map(r => { const nz = Math.max(0, 1 - nx ** (r.p || 2)) ** (1 / (r.p || 2)); return V(s * nx * r.rx, r.y, r.c.z + nz * r.rz + 0.003 + (r.front || 0) * Math.exp(-((nx - 0.45) ** 2) / 0.09)); });
    if (w.collar === 'kimono') {
      if (open) [-1, 1].forEach(s => this.add(G, tube([...edge(s), V(s * 0.05, 1.446, -0.03), V(0, 1.452, -0.066)], () => [0.019, 0.0045], { rings: 40, seg: 10, right: X, p: 3, caps: true }), tm()));
      else [-1, 1].forEach(s => this.lapel(F, s, tm, trim));
    } else if (w.collar === 'polo') {
      this.add(G, loft([ring(1.408, 0.082, 0.076, -0.004), ring(1.430, 0.069, 0.066, -0.006), ring(1.452, 0.058, 0.057, -0.008)], { seg: 48, gap: t => mix(0.10, 0.34, t) }), tm());
    } else if (w.collar === 'stand') {
      this.add(G, loft([ring(1.404, 0.070, 0.067, -0.006), ring(1.44, 0.064, 0.063, -0.004), ring(1.478, 0.063, 0.063, 0.0)], { seg: 48, gap: () => (open ? 0.42 : 0.03) }), tm());
    } else if (w.collar !== 'none') {
      const r = (w.neck ?? (over ? 0.050 : 0.053)) + ease * 0.4 + 0.001, ringPts = []; for (let i = 0; i <= 24; i += 1) { const a = i / 24 * Math.PI * 2; ringPts.push(V(Math.sin(a) * r * 1.05, 1.421 - Math.cos(a) * 0.010, Math.cos(a) * r - 0.006)); }
      this.add(G, tube(ringPts, () => [0.0085, 0.0085], { rings: 48, seg: 10 }), tm());
    }
    if ((outer || w.ribbed) && w.hemBand !== false) { // hem band
      const r = rows[0], b = [ring(r.y - 0.004, r.rx * 0.985, r.rz * 0.98, r.c.z, r.p), ring(r.y + 0.03, rows[1].rx * 1.008, rows[1].rz * 1.008, rows[1].c.z, r.p)];
      if (!w.leather) this.add(G, loft(b, { seg: 72, gap }), tm());
    }
    if (outer && w.leather && !open && !wrap) this.add(G, blob(V(-rows[1].rx * 0.42, rows[1].y - 0.004, rows[1].c.z + rows[1].rz * 0.965), 0.008, 0.008, 0.004, 14), toon({ color: '#d5d3cf', shade: '#77757a', gloss: 1, glossAt: 0.9 }));
  }

  // One lapel of a closed wrap: from the hem or the crossing, up the chest and
  // round the neck to the back. s = 1 is the one on top, held by the snap.
  lapel(F, s, leather, color) {
    const G = this.still, path = s > 0 ? WRAP.over : WRAP.under, from = s > 0 ? 0.004 : 0.55, half = 0.061, lift = s > 0 ? 0.0085 : 0.0035, rings = [];
    for (let i = 0; i <= 26; i += 1) {
      const v = mix(from, 0.93, i / 26), y = F.y(v), nx = F.across(path(v)), a = F.at(F.across(path(v) - half), y), b = F.at(F.across(path(v) + half), y), c = F.at(nx, y);
      const x = b.clone().sub(a), up = F.at(nx, y + 0.006).sub(F.at(nx, y - 0.006)), n = x.clone().cross(up).normalize();
      rings.push({ c: c.addScaledVector(n, lift), x: x.clone().normalize(), z: n, rx: x.length() / 2, rz: 0.0042, p: 3.4, y });
    }
    const last = rings[rings.length - 1], neck = new THREE.CatmullRomCurve3([last.c.clone(), V(s * 0.058, 1.424, 0.032), V(s * 0.072, 1.436, -0.006), V(s * 0.057, 1.443, -0.052), V(0, 1.445, -0.077)], false, 'centripetal');
    for (let i = 1; i <= 18; i += 1) {
      const t = i / 18, c = neck.getPoint(t), T = neck.getTangent(t), n = last.z.clone().lerp(V(c.x, 0.012, c.z + 0.008).normalize(), smooth(0, 0.55, t)); n.addScaledVector(T, -n.dot(T)).normalize();
      rings.push({ c, x: T.clone().cross(n).normalize(), z: n, rx: mix(last.rx, 0.0215, smooth(0, 0.5, t)), rz: 0.0042, p: 3.4, y: c.y });
    }
    this.add(G, loft(rings, { seg: 20, caps: true }), leather(), true, 0.0015);
    // stitching along both edges
    [-0.74, 0.74].forEach(k => this.add(G, tube(rings.map(r => r.c.clone().addScaledVector(r.x, r.rx * k).addScaledVector(r.z, r.rz * 0.93)), () => [0.0007, 0.0007], { rings: 60, seg: 5 }), toon({ color: darken(color, 0.72), shade: '#8d889c', rim: 0 }), false));
    if (s > 0) { const r = rings[2]; this.add(G, blob(r.c.clone().addScaledVector(r.z, r.rz), 0.0085, 0.0085, 0.0045, 16), toon({ color: '#d5d3cf', shade: '#77757a', gloss: 1, glossAt: 0.9 }), true, 0.001); }
  }

  jewellery() {
    const { cfg, m } = this, G = this.still, gold = { gold: '#d9ab4e', silver: '#cfd2d6' }[cfg.metal] || '#d9ab4e', metal = () => toon({ color: gold, shade: '#8a6a58', gloss: 1, glossAt: 0.86 });
    const out = (this.wear.jacket && !cfg.jacketOpen && this.wear.jacket.collar !== 'kimono' ? 0.03 : this.wear.top ? 0.018 : 0.004);
    if (cfg.neckwear === 'chain' || cfg.neckwear === 'pendant') {
      const pts = []; const drop = cfg.neckwear === 'pendant' ? 0.125 : 0.075;
      for (let i = 0; i <= 28; i += 1) { const a = i / 28 * Math.PI * 2, f = (1 + Math.cos(a)) / 2; pts.push(V(Math.sin(a) * mix(m.neck * 1.5, 0.074, Math.sin(a * 0.5) ** 2 * 0.4 + 0.3), 1.420 - drop * f ** 1.6, mix(-0.056, 0.082 + out + this.m.bust * 0.35, f ** 0.62))); }
      this.add(G, tube(pts, t => { const k = 0.0036 * (1 + 0.42 * Math.sin(t * 260)); return [k, k]; }, { rings: 190, seg: 6 }), metal(), true, 0.0012);
      if (cfg.neckwear === 'pendant') { const p = pts[0]; this.add(G, blob(V(p.x, p.y - 0.018, p.z + 0.004), 0.017, 0.017, 0.004, 24), metal()); }
    }
    if (cfg.neckwear === 'scarf') {
      const pts = []; for (let i = 0; i <= 20; i += 1) { const a = i / 20 * Math.PI * 2; pts.push(V(Math.sin(a) * 0.082, 1.436 - Math.cos(a) * 0.016, Math.cos(a) * 0.078)); }
      const mat = () => toon({ color: '#d9d5cb', shade: '#7b7785', map: this.load({ plaid: true }) });
      this.add(G, tube(pts, t => [0.026, 0.032 + 0.004 * Math.sin(t * 40)], { rings: 60, seg: 14, uv: (t, a) => [t * 5, a] }), mat());
      this.add(G, tube([V(0.045, 1.42, 0.095), V(0.055, 1.33, 0.128 + out), V(0.058, 1.2, 0.128 + out), V(0.055, 1.06, 0.126 + out)], () => [0.040, 0.008], { rings: 16, seg: 12, uv: (t, a) => [a, t * 3], caps: true }), mat());
    }
  }

  buildHead() {
    this.clear(this.head);
    const { cfg } = this, H = this.head, size = mix(1.0, 1.22, cfg.headSize);
    H.position.set(0, 1.462, 0.006); H.userData.inner?.removeFromParent();
    const h = new THREE.Group(); h.scale.setScalar(size); h.position.y = 0.125 * size; H.add(h); this.skull = h;
    paintFace(this.faceOpen, cfg); paintFace(this.faceShut, cfg, true); this.texOpen.needsUpdate = true; this.texShut.needsUpdate = true;
    this.faceMat = this.skinMat({ color: '#ffffff', map: this.texOpen, rim: 0.3 });
    this.add(h, headGeometry(cfg), this.faceMat);
    [-1, 1].forEach(s => {
      const ear = merge([blob(V(0, 0, 0), 0.0085, 0.024, 0.0155, 18), blob(V(s * 0.004, -0.017, 0.003), 0.007, 0.009, 0.008, 12)]); ear.rotateY(-s * 0.42); ear.rotateZ(-s * 0.1); ear.translate(s * 0.0985, -0.014, -0.004);
      this.add(h, ear, this.skinMat());
      this.add(h, blob(V(s * 0.1055, -0.012, 0.002), 0.003, 0.014, 0.008, 12), this.skinMat({ color: darken(cfg.skin, 0.66) }), false);
    });
    const hat = cfg.headwear, clipAt = { beanie: 0.050, cap: 0.052, bucket: 0.046, durag: 0.05 }[hat] ?? 99;
    const { cap, hair, fade, extras } = buildHair(cfg), tips = cfg.hairTips && cfg.hairTips !== 'none' ? { tip: cfg.hairTips } : {};
    let low = 0, high = 0.2; if (hair) { hair.computeBoundingBox(); low = hair.boundingBox.min.y; high = hair.boundingBox.max.y; }
    const shine = ['afro', 'puffs', 'highpuff', 'fade', 'twists', 'locs', 'taperfro', 'boxfade', 'sponge', 'shortlocs', 'frohawk', 'lowcut', 'locbun', 'kiko'].includes(cfg.hair) ? 0.10 : 0.42;
    if (cap) this.add(h, cap, toon({ color: hair ? darken(cfg.hairColor, 0.62) : darken(cfg.hairColor, 0.9), shade: fade ? '#b99b9c' : '#7a7185', rim: 0.3, clipAt, ...(fade ? { tip: cfg.skin, tipRange: [fade[1], fade[0]] } : {}) }), false);
    if (hair) this.add(h, hair, toon({ color: cfg.hairColor, shade: '#6e6579', rim: 0.6, gloss: shine, glossAt: 0.955, clipAt, ...tips, tipRange: !tips.tip ? [0, 0] : HANGS.has(cfg.hair) ? [mix(low, high, 0.52), mix(low, high, 0.16)] : [mix(low, high, 0.58), mix(low, high, 0.86)] }), darken(cfg.hairColor, 0.3), 0.0016);
    extras.forEach(e => this.add(h, e.geo, toon({ color: e.color, shade: '#8a7a86', rim: 0.3, gloss: e.gloss || 0, glossAt: 0.86, clipAt }), Boolean(e.line), 0.0009));
    this.headwear(h, hat);
    if (cfg.eyewear !== 'none') this.glasses(h);
    if (cfg.earrings !== 'none') [-1, 1].forEach(s => {
      const col = cfg.metal === 'silver' ? '#cfd2d6' : '#d9ab4e', mat = toon({ color: col, shade: '#8a6a58', gloss: 1, glossAt: 0.86 }), y = -0.042;
      const g = cfg.earrings === 'hoops' ? new THREE.TorusGeometry(0.021, 0.0022, 8, 30).rotateY(0.9 * s).translate(s * 0.103, y - 0.019, 0.002) : cfg.earrings === 'drops' ? merge([blob(V(s * 0.104, y, 0.002), 0.003, 0.003, 0.003, 8), tube([V(s * 0.104, y, 0.002), V(s * 0.105, y - 0.034, 0.002)], t => [mix(0.0014, 0.0045, t), mix(0.0014, 0.0045, t)], { rings: 6, seg: 8, caps: true })]) : blob(V(s * 0.105, y + 0.002, 0.004), 0.0042, 0.0042, 0.0042, 12);
      this.add(h, g, mat, true, 0.001);
    });
  }

  headwear(h, kind) {
    const cfg = this.cfg; if (!kind || kind === 'none') return;
    const shell = (off, from, bump) => { const g = new THREE.SphereGeometry(1, 60, 40), P = g.attributes.position; for (let i = 0; i < P.count; i += 1) { const d = V(P.getX(i), P.getY(i), P.getZ(i)).normalize(); d.y = Math.max(d.y, from - 0.02); const p = headPoint(d.normalize(), cfg, (typeof off === 'function' ? off(d) : off) * (bump ? bump(d) : 1)); P.setXYZ(i, p.x, p.y, p.z); } g.computeVertexNormals(); return g; };
    const band = (y, off, r, r2 = r) => { const pts = []; for (let i = 0; i <= 40; i += 1) { const a = i / 40 * Math.PI * 2, d = V(Math.sin(a) * Math.sqrt(1 - y * y), y, Math.cos(a) * Math.sqrt(1 - y * y)); pts.push(headPoint(d, cfg, off)); } return tube(pts, () => [r, r2], { rings: 80, seg: 12, ref: V(0, 1, 0), p: 3 }); };
    if (kind === 'beanie') {
      const c = cfg.hatColor || '#1a1a1b'; this.add(h, shell(d => 0.020 + 0.014 * smooth(0.5, 1, d.y), 0.36, d => 1 + 0.05 * Math.sin(Math.atan2(d.x, d.z) * 44)), toon({ color: c, shade: '#8d889c' })); this.add(h, band(0.42, 0.021, 0.008, 0.024), toon({ color: darken(c, 1.25), shade: '#8d889c' }));
    } else if (kind === 'durag') {
      this.add(h, shell(0.010, 0.30, d => 1 + 0.05 * Math.sin(Math.atan2(d.x, d.y) * 10)), toon({ color: '#1b1b1d', shade: '#77748a', gloss: 0.4, glossAt: 0.93 })); [-1, 1].forEach(s => this.add(h, tube([V(0, 0.01, -0.112), V(s * 0.02, -0.06, -0.13), V(s * 0.034, -0.16, -0.12)], t => [mix(0.010, 0.017, t), 0.003], { rings: 10, seg: 8, caps: true }), toon({ color: '#1b1b1d', shade: '#77748a' })));
    } else {
      const camo = kind === 'cap', tex = camo ? this.load({ camo: true }) : null, c = camo ? '#ffffff' : '#1a1a1b';
      const mat = () => toon({ color: c, shade: '#8d889c', map: tex, side: THREE.DoubleSide });
      this.add(h, shell(d => 0.018 + 0.010 * smooth(0.3, 0.9, d.y), 0.34), mat());
      if (camo) {
        const g = loft([[0.082, 0.070, 0.055], [0.112, 0.074, 0.056], [0.145, 0.066, 0.050], [0.170, 0.044, 0.041], [0.178, 0.016, 0.037]].map(([z, w, y]) => ({ c: V(0, y, z), x: V(1, 0, 0), z: V(0, 1, 0.1), rx: w, rz: 0.004, p: 2.2 })), { seg: 28, caps: true, ripple: null });
        const P = g.attributes.position; for (let i = 0; i < P.count; i += 1) P.setY(i, P.getY(i) - (P.getX(i) ** 2) * 3.4); g.computeVertexNormals(); this.add(h, g, mat());
        this.add(h, new THREE.PlaneGeometry(0.052, 0.034, 8, 1).translate(0, 0, 0), this.badge('23')); const b = h.children[h.children.length - 1]; const p = headPoint(dir(0, 0.72), cfg, 0.030); b.position.copy(p); b.rotation.x = -0.62; b.children[0]?.removeFromParent();
      } else { const n = []; for (let i = 0; i < 2; i += 1) n.push(i); this.add(h, loft([0, 1, 2, 3].map(i => { const k = i / 3; return { c: V(0, mix(0.056, 0.022, k), -0.004), x: X, z: Z, rx: mix(0.112, 0.152, k), rz: mix(0.122, 0.162, k), p: 2 }; }), { seg: 60 }), mat()); }
    }
  }

  badge(text) { const m = toon({ color: '#ffffff', map: this.load({ badge: text }), rim: 0 }); m.transparent = true; m.fragmentShader = m.fragmentShader.replace('gl_FragColor=vec4(c,1.);', 'gl_FragColor=vec4(c,texture2D(map,vUv).a);'); return m; }

  glasses(h) {
    const kind = this.cfg.eyewear, dark = kind === 'shades', z = 0.108, y = -0.012, frame = [], lens = [];
    [-1, 1].forEach(s => {
      const pts = [], w = dark ? 0.031 : 0.029, hh = dark ? 0.0145 : 0.024, p = dark ? 3.4 : 2;
      for (let i = 0; i <= 28; i += 1) { const a = i / 28 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), x = Math.sign(c) * Math.abs(c) ** (2 / p) * w; pts.push(V(s * 0.0395 + x, y + Math.sign(q) * Math.abs(q) ** (2 / p) * hh, z - Math.abs(s * 0.0395 + x) ** 2 * 3.4)); }
      frame.push(tube(pts, () => (dark ? [0.0036, 0.0036] : [0.0017, 0.0017]), { rings: 56, seg: 8 }));
      const g = new THREE.CircleGeometry(1, 28), P = g.attributes.position; for (let i = 0; i < P.count; i += 1) { const c = P.getX(i), q = P.getY(i), x = Math.sign(c) * Math.abs(c) ** (2 / p) * w; P.setXYZ(i, s * 0.0395 + x, y + Math.sign(q) * Math.abs(q) ** (2 / p) * hh, z - (s * 0.0395 + x) ** 2 * 3.4); } g.computeVertexNormals(); lens.push(g);
      frame.push(tube([V(s * 0.069, y + 0.004, z - 0.017), V(s * 0.096, y + 0.004, 0.066), V(s * 0.106, y + 0.002, 0.0)], () => [0.0022, 0.003], { rings: 10, seg: 6 }));
    });
    frame.push(tube([V(-0.011, y + 0.004, z), V(0, y + 0.007, z + 0.003), V(0.011, y + 0.004, z)], () => [0.0024, 0.0024], { rings: 8, seg: 6 }));
    const g = merge(lens);
    if (dark) this.add(h, g, toon({ color: '#17161a', shade: '#8d889c', gloss: 0.9, glossAt: 0.80 }), false);
    else { const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, depthWrite: false }); h.add(new THREE.Mesh(g, m)); }
    this.add(h, merge(frame), toon({ color: dark ? '#141316' : (this.cfg.metal === 'silver' ? '#b9bcc2' : '#caa057'), gloss: 0.8, glossAt: 0.88 }), dark, 0.0008);
  }

  // The Courier: a flared leather tote carried in the left hand.
  tote(a) {
    const G = new THREE.Group(), tan = () => toon({ color: '#a5673a', shade: '#8d889c', side: THREE.DoubleSide, rim: 0.6, gloss: 0.22, glossAt: 0.97 }), dark = () => toon({ color: '#7d4a27', shade: '#8d889c', side: THREE.DoubleSide });
    G.position.set(a.W.x + 0.030, a.W.y - 0.075, a.W.z + 0.012); G.rotation.y = 1.15; this.limbs.add(G);
    this.add(G, loft([ring(-0.335, 0.098, 0.044, 0, 5), ring(-0.33, 0.102, 0.048, 0, 5), ring(-0.24, 0.118, 0.050, 0, 5), ring(-0.155, 0.138, 0.046, 0, 5)], { seg: 40, caps: true }), tan());
    [-1, 1].forEach(s => this.add(G, tube([V(-0.052, -0.175, s * 0.044), V(-0.046, -0.08, s * 0.036), V(-0.022, -0.012, s * 0.014), V(0, 0.004, s * 0.008), V(0.022, -0.012, s * 0.014), V(0.046, -0.08, s * 0.036), V(0.052, -0.175, s * 0.044)], () => [0.0085, 0.0035], { rings: 34, seg: 8, caps: true }), tan()));
    this.add(G, loft([ring(-0.196, 0.131, 0.0495, 0, 5), ring(-0.178, 0.135, 0.0490, 0, 5)], { seg: 40 }), dark());
    this.add(G, blob(V(0, -0.187, 0.051), 0.012, 0.011, 0.004, 16), toon({ color: '#d5d3cf', shade: '#77757a', gloss: 1, glossAt: 0.9 }));
  }

  // Arms, legs and what covers them. Rebuilt while a pose is changing.
  buildLimbs() {
    this.clear(this.limbs); this.clear(this.low);
    const { m, cfg, pose } = this, { top, jacket, bottom, shoes } = this.wear;
    this.shoesKept = shoes;
    [-1, 1].forEach(s => {
      const a = armPath(m, pose, s), key = s < 0 ? 'r' : 'l';
      const skinR = curve([[0, 0.9], [0.2, 1.22 + (cfg.body.muscle - 0.5) * 0.4], [0.42, 1.05 + (cfg.body.muscle - 0.5) * 0.5], [0.58, 0.88], [0.7, 0.92], [1, 0.60]]);
      this.add(this.limbs, tube(pathOf(a), t => [m.arm * skinR(t), m.arm * skinR(t)], { rings: 26, seg: 20 }), this.skinMat());
      this.add(this.limbs, hand(a, s, pose[key].hand, 0.94 + (cfg.body.build - 0.5) * 0.2 + (cfg.body.muscle - 0.5) * 0.1), this.skinMat());
      const sleeve = (w, extra) => {
        const k = SLEEVE[w.sleeve]; if (!k) return;
        const long = k > 0.75, ease = (w.sleeveEase ?? 0.018) + extra, cuff = w.cuff ? 0.78 : 1;
        const r = t => { const q = t * k, base = m.arm * skinR(Math.min(1, 0.16 + q * 0.84)); const e = ease * (long ? curve([[0, 0.6], [0.25, 1.1], [0.55, 1.15], [0.9, 1.2], [1, w.cuff ? 0.3 : 1.05]])(t) : curve([[0, 0.6], [0.5, 1.1], [1, 1.5]])(t)); return [(Math.max(base, m.arm * 0.8) + e) * (t > 0.96 ? cuff : 1), (Math.max(base, m.arm * 0.8) + e) * (t > 0.96 ? cuff : 1)]; };
        const g = tube(pathOf(a, k), r, { rings: long ? 40 : 18, seg: 26, ripple: (t, th) => 1 + (long ? (w.leather ? 0.018 : 0.028) : 0.012) * Math.sin(t * 38 + Math.sin(th) * 2.4) * smooth(0.25, 0.6, t) + 0.018 * Math.sin(th * 3 + t * 6), uv: (t, u) => [u, t] });
        const tip = w.sleeveTip && this.load({ tip: [w.sleeveColor || w.color, w.sleeveTip] });
        const mat = toon({ color: tip ? '#ffffff' : w.sleeveColor || w.color, map: tip || null, shade: '#8d889c', side: THREE.DoubleSide, rim: w.leather ? 0.75 : 0.45, gloss: w.leather ? 0.2 : 0, glossAt: 0.975 });
        this.add(this.limbs, g, mat);
        if (w.leather) { const p = a.at(0.9), d = a.dir, o = V(0, 0, 1).addScaledVector(d, -d.z).normalize(), rr = r(0.92)[0]; this.add(this.limbs, blob(p.clone().addScaledVector(o, rr * 0.98), 0.006, 0.006, 0.006, 10), toon({ color: '#d5d3cf', shade: '#77757a', gloss: 1, glossAt: 0.9 }), true, 0.001); }
      };
      if (top && !jacket) sleeve(top, 0);
      if (jacket) sleeve(jacket, 0.008);
      if (cfg.wrist !== 'none' && (key === 'l' || cfg.wrist === 'both')) { const p = a.at(0.93), q = a.at(0.955), rr = m.arm * 0.66 + (SLEEVE[(jacket || top)?.sleeve] > 0.8 ? 0.03 : 0.003); if (rr < 0.05) this.add(this.limbs, tube([p, q], () => [rr, rr], { rings: 3, seg: 20 }), toon({ color: cfg.metal === 'silver' ? '#cfd2d6' : '#d9ab4e', gloss: 1, glossAt: 0.86, side: THREE.DoubleSide })); }
    });

    if (cfg.bag === 'tote') this.tote(armPath(m, pose, 1));

    // legs
    const lift = m.legs, G = this.low, hipY = 0.865 + lift, foot = pose.feet;
    // The rise in the photo and the rise on the body are lined up at the crotch.
    const crotch = 0.80 + m.legs, printV = (y, end, waist) => clamp(y > crotch ? 1 - (w.rise ?? 0.27) * (waist - y) / (waist - crotch) : (1 - (w.rise ?? 0.27)) * (y - end) / (crotch - end), 0.004, 0.996);
    const w = bottom, shape = w && (PANT[w.fit] || PANT.straight);
    if (w) {
      const b = bodyAt(m), rows = [0.775, 0.80, 0.83, 0.88, 0.94, 1.0, 1.035].map((y, i) => ring(y + lift, b.rx(y) + (w.fit === 'slim' ? 0.008 : 0.018) - (i === 6 ? 0.004 : 0) - (i === 0 ? 0.014 : 0), b.rz(y) + 0.017 - (i === 0 ? 0.02 : 0), b.cz(y), 2.3)), y0 = shape.hem, y1 = 1.035 + lift;
      this.add(G, loft(rows, { seg: 60, uv: (t, a, side, r) => { const u = side ? 1 - a : a; return [side ? 0.5 + u * 0.5 : u * 0.5, printV(r.y, y0, y1)]; }, caps: false }), this.cloth(w, { side: THREE.DoubleSide }));
    } else {
      this.add(G, loft([0.79, 0.84, 0.9, 0.96, 1.02].map(y => { const b = bodyAt(m); return ring(y + lift, b.rx(y) + 0.004, b.rz(y) + 0.004, b.cz(y)); }), { seg: 40 }), toon({ color: cfg.base, shade: '#8d889c' }));
    }
    [-1, 1].forEach(s => {
      const P = foot[s < 0 ? 'r' : 'l'], hx = s * m.hip * 0.50, ankle = V(s * P.x, 0.078 + (P.y || 0), P.z), knee = V(mix(hx, ankle.x, 0.48) + s * (P.kx || 0), hipY * 0.545, mix(0, P.z, 0.5) + 0.012 + (P.kz || 0));
      const H = V(hx, hipY, -0.006), pts = [H, H.clone().lerp(knee, 0.5).add(V(s * 0.004, 0, 0.004)), knee, knee.clone().lerp(ankle, 0.45).add(V(0, 0, -0.012)), ankle];
      const legR = curve([[0, 1.04], [0.25, 0.92], [0.5, 0.60], [0.68, 0.62], [0.9, 0.40], [1, 0.40]]);
      this.add(G, tube(pts, t => [m.leg * legR(t), m.leg * legR(t) * 1.04], { rings: 30, seg: 22 }), this.skinMat());
      if (!w) this.add(G, tube([H.clone().add(V(0, 0.01, 0)), H.clone().lerp(knee, 0.36)], () => [m.leg * 1.03 + 0.004, m.leg * 1.06 + 0.004], { rings: 6, seg: 22 }), toon({ color: cfg.base, shade: '#8d889c', side: THREE.DoubleSide }));
      if (w) {
        const f = curve(shape.r), yTop = H.y, yEnd = shape.hem + (P.y || 0), y1 = 1.035 + lift, last = shape.hem > 0.3 ? H.clone().lerp(knee, (yTop - yEnd) / (yTop - knee.y)) : ankle.clone().setY(yEnd);
        const path = shape.hem > 0.3 ? [H.clone().add(V(0, 0.03, 0)), H, H.clone().lerp(knee, 0.4), last] : [H.clone().add(V(0, 0.03, 0)), H, pts[1], knee, pts[3].clone().add(V(0, 0, 0.008)), last];
        const g = tube(path, t => { const base = mix(m.leg * 1.06, 0.066 + (m.leg - 0.074) * 0.6, smooth(0, 0.6, t)); const r = (base + shape.ease * smooth(0.10, 0.36, t)) * mix(1, f(t), smooth(0.08, 0.3, t)); const k = smooth(0.06, 0.2, t); return [mix(m.hip * 0.5, Math.max(r, m.hip * 0.5 + 0.010), k), mix(0.088, r * 1.02, k)]; }, {
          rings: 44, seg: 34, p: 2.2, uv: (t, a, side, r) => { const u = side ? 1 - a : a, half = (s < 0) !== !!side ? 0 : 0.5, q = (half + u * 0.5) * 0.5; return [side ? 0.5 + q : q, printV(r.y, yEnd, y1)]; },
          ripple: (t, th) => 1 + 0.016 * Math.sin(th * 5 + t * 7) * smooth(0.2, 0.7, t) + (w.fit === 'shorts' ? 0 : 0.030 * Math.sin(t * 62 + Math.sin(th) * 1.8) * smooth(0.82, 0.97, t)) + 0.012 * Math.sin(t * 40 + th * 2) * Math.exp(-((t - 0.5) ** 2) / 0.006),
        });
        this.add(G, g, this.cloth(w, { side: THREE.DoubleSide }));
      }
      if (shoes) {
        const k = footParts(shoes.kind, shoes.color, shoes.sole), g = new THREE.Group(); g.position.copy(ankle); g.position.y += 0.009; g.scale.setScalar(1.12); g.rotation.y = s * (P.turn ?? 0.2); g.rotation.x = P.tip || 0; G.add(g);
        const shiny = shoes.kind === 'oxford' || shoes.kind === 'boots';
        if (shoes.kind === 'slides') this.add(g, footParts('oxford').main.scale(0.94, 0.9, 0.95), this.skinMat());
        this.add(g, k.main, toon({ color: shoes.color, shade: '#8d889c', gloss: shiny ? 0.6 : 0.05, glossAt: 0.93 })); this.add(g, k.sole, toon({ color: shoes.sole, shade: '#8d889c' })); if (k.laces) this.add(g, k.laces, toon({ color: shoes.lace || shoes.sole, shade: '#8d889c' }), true, 0.0008);
      } else { const g = new THREE.Group(); g.position.copy(ankle); g.rotation.y = s * (P.turn ?? 0.2); G.add(g); this.add(g, footParts('oxford').main.scale(0.92, 0.9, 0.96), this.skinMat()); }
    });
  }

  applyPose(pose) {
    this.pose = pose; const h = pose.head || [0, 0, 0];
    this.headRest = h; this.lean = pose.lean || 0; this.shift = pose.shift || 0;
  }

  tick(t, dt, blink) {
    const b = Math.sin(t * 1.7);
    this.still.scale.set(1 + b * 0.0022, 1 + b * 0.0010, 1 + b * 0.0065); this.limbs.position.y = b * 0.0014;
    this.head.position.y = 1.462 + b * 0.0018;
    this.head.rotation.set(this.headRest[0] + Math.sin(t * 0.7) * 0.018, this.headRest[1] + Math.sin(t * 0.43) * 0.05, this.headRest[2] + Math.sin(t * 0.55) * 0.014);
    this.upper.rotation.z = this.lean + Math.sin(t * 0.85) * 0.004; this.upper.position.x = this.shift;
    if (this.faceMat) this.faceMat.uniforms.map.value = blink ? this.texShut : this.texOpen;
  }

  dispose() { [this.still, this.head, this.limbs, this.low].forEach(g => this.clear(g)); this.texOpen.dispose(); this.texShut.dispose(); }
}
