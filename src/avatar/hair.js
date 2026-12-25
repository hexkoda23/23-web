import * as THREE from 'three';
import { V, mix, smooth, curve, clamp, tube, merge, blob } from './geometry';
import { darken } from './materials';
import { hairlineFor } from './hairstyles';

const FACE = {
  oval: { jaw: 0.24, chin: 1, cheek: 0.2, wide: 1 },
  round: { jaw: 0.12, chin: 0.93, cheek: 0.55, wide: 1.035 },
  heart: { jaw: 0.36, chin: 1, cheek: 0.35, wide: 1.02 },
  square: { jaw: 0.06, chin: 1, cheek: 0.08, wide: 1.01 },
  long: { jaw: 0.22, chin: 1.09, cheek: 0.05, wide: 0.965 },
  sharp: { jaw: 0.34, chin: 1.05, cheek: 0.02, wide: 0.985 },
};

// Any direction from the middle of the head, to the point on its surface.
export function headPoint(d, cfg, off = 0) {
  const f = FACE[cfg.face] || FACE.oval, t = Math.max(0, -d.y), jawK = f.jaw + (0.5 - cfg.jaw) * 0.3;
  let x = d.x * 0.0985 * f.wide * (1 - jawK * smooth(0.34, 0.98, t));
  let y = d.y * (d.y > 0 ? 0.122 : 0.127 * f.chin);
  let z = d.z * (d.z > 0 ? 0.099 : 0.108);
  if (d.z > 0) z += 0.013 * smooth(0.3, 1, t) - 0.004 * smooth(0.1, 0.7, t) * (1 - smooth(0.7, 1, t));
  else z *= 1 - 0.36 * smooth(0, 0.9, t);
  if (d.z > 0.2) {
    x *= 1 + f.cheek * 0.10 * Math.exp(-((d.y + 0.36) ** 2) / 0.05);
    z += (0.009 + cfg.nose * 0.010) * Math.exp(-(d.x * d.x) / 0.006 - ((d.y + 0.35) ** 2) / 0.008);
    z += 0.0035 * Math.exp(-(d.x * d.x) / 0.03 - ((d.y + 0.61) ** 2) / 0.01);
  }
  return V(x + d.x * off, y + d.y * off, z + d.z * off);
}

export function headGeometry(cfg) {
  const g = new THREE.SphereGeometry(1, 72, 60), P = g.attributes.position, U = g.attributes.uv, N = g.attributes.normal;
  const dirs = [];
  for (let i = 0; i < P.count; i += 1) {
    const d = V(P.getX(i), P.getY(i), P.getZ(i)).normalize(), p = headPoint(d, cfg);
    dirs.push(d); P.setXYZ(i, p.x, p.y, p.z);
    if (d.z > 0.02) U.setXY(i, 0.5 + p.x * 4, 0.5 + p.y * (3413 / 1024)); else U.setXY(i, 0.01, 0.99);
  }
  g.computeVertexNormals();
  // Rounder normals keep the shadow on the face clean.
  for (let i = 0; i < P.count; i += 1) { const n = V(N.getX(i), N.getY(i), N.getZ(i)).lerp(dirs[i], dirs[i].z > 0 ? 0.72 : 0.4).normalize(); N.setXYZ(i, n.x, n.y, n.z); }
  return g;
}

export const dir = (az, el) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
// Where hair starts, as a height on the head, from the front (0) round to the
// back (PI). A woman's hairline is round and soft; a man's is cut square, with
// a corner at the temple and a sideburn.
const LINES = {
  woman: curve([[0, 0.57], [0.55, 0.555], [0.98, 0.40], [1.24, 0.14], [1.42, -0.05], [1.75, -0.12], [2.2, -0.52], [Math.PI, -0.62]]),
  man: curve([[0, 0.585], [0.62, 0.575], [0.78, 0.40], [1.06, 0.34], [1.17, 0.04], [1.32, -0.13], [1.50, -0.13], [1.66, 0.04], [1.95, -0.10], [2.35, -0.48], [Math.PI, -0.56]]),
};
let line = LINES.woman;
const inHair = (d, edge = 0.07) => { const h = line(Math.abs(Math.atan2(d.x, d.z))); return smooth(h - edge * 0.4, h + edge, d.y); };

// A fine cap bends its rows so one of them lies on the hairline, which keeps
// the edge clean instead of stepped.
function cap(cfg, off, bump, edge, fine, flat) {
  const cols = fine ? 144 : 72, rows = fine ? 84 : 54, bend = Math.round(rows * 0.66);
  const g = new THREE.SphereGeometry(1, cols, rows), P = g.attributes.position, dirs = [];
  for (let i = 0; i < P.count; i += 1) {
    let d = V(P.getX(i), P.getY(i), P.getZ(i)).normalize();
    if (fine) {
      const c = (i % (cols + 1)) / cols * Math.PI * 2, az = Math.atan2(-Math.cos(c), Math.sin(c)), row = Math.floor(i / (cols + 1)), stop = Math.acos(clamp(line(Math.abs(az)) - (edge ?? 0.07) * 0.4, -1, 1));
      const a = row <= bend ? row / bend * stop : mix(stop, Math.PI, (row - bend) / (rows - bend)); d = V(Math.sin(az) * Math.sin(a), Math.cos(a), Math.cos(az) * Math.sin(a));
    }
    const at0 = flat ? 0 : mix(-0.014, off * (bump ? bump(d) : 1), inHair(d, edge)), p = headPoint(d, cfg, at0); P.setXYZ(i, p.x, p.y, p.z); dirs.push(d);
  }
  g.computeVertexNormals();
  // Lit like the bare head, so the light crosses from skin to stubble unbroken.
  if (flat) dirs.forEach((d, i) => { const p = headPoint(d, cfg, mix(-0.014, off * (bump ? bump(d) : 1), inHair(d, edge))); P.setXYZ(i, p.x, p.y, p.z); });
  return g;
}

let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// One strand: leaves the scalp, then falls, staying clear of the neck and shoulders.
function strand(cfg, az, el, { len = 0.2, lift = 0.02, out = 0.4, wide = 0.009, thin, taper = 0.6, sway = 0, segs = 9, radial = 6, tipIn = 0, ball, track, bumps = 0 }) {
  const d = dir(az, el), root = headPoint(d, cfg, -0.004), pts = [root, headPoint(d, cfg, lift)];
  const flat = V(Math.sin(az), 0, Math.cos(az));
  let p = pts[1].clone(), vel = flat.clone().multiplyScalar(0.25 + out * 0.45 + Math.max(0, el) * 0.5).addScaledVector(d, out * 0.18).add(V(0, -0.35, 0)).normalize();
  const step = len / segs;
  for (let i = 0; i < segs; i += 1) {
    vel.add(V(0, -0.55, 0)).addScaledVector(flat, sway * Math.sin(i * 1.3 + az * 9) * 0.3 - tipIn * (i / segs)).normalize();
    p = p.clone().addScaledVector(vel, step);
    // keep outside the skull, then outside the neck and shoulders
    const q = p.clone().setY(p.y > 0 ? p.y / 1.22 : p.y / 1.27).divideScalar(0.1); const r = q.length();
    if (r < 1.12 && p.y > -0.12) { const k = 1.12 / r; p.x *= k; p.z *= k; }
    if (p.y < -0.12) {
      const need = p.y < -0.165 ? mix(0.07, 0.118, smooth(-0.165, -0.26, p.y)) : 0.062, h = Math.hypot(p.x * 0.72, p.z);
      if (h < need) { const k = need / Math.max(h, 0.01); p.x *= k; p.z *= k; }
      if (Math.abs(p.x) > 0.07 && p.y < -0.2) p.z += (p.z > 0 ? 1 : -1) * 0.006;
    }
    pts.push(p);
  }
  track?.push(pts);
  const g = tube(pts, t => { const k = (t < 0.12 ? mix(0.7, 1, t / 0.12) : 1) * mix(1, 1 - taper, t ** 1.6) * (t > 0.96 ? 0.55 : 1) * (bumps ? 1 + 0.2 * Math.sin(t * bumps * 6.283) : 1); return [wide * k, (thin || wide) * k]; }, { rings: bumps ? Math.round(bumps * 4) : segs + 3, seg: radial, ref: flat, right: V(Math.cos(az), 0, -Math.sin(az)), caps: true });
  return ball ? merge([g, blob(p, ball, ball, ball, 8)]) : g;
}

// A sculpted anime lock: broad, flat and pointed.
function lock(cfg, az, el, pts, wide, thin = 0.35) {
  const root = headPoint(dir(az, el), cfg, 0.004), flat = V(Math.sin(az), 0.2, Math.cos(az)).normalize();
  const line3 = [root, ...pts.map(p => V(p[0], p[1], p[2]))];
  return tube(line3, t => { const k = Math.sin(Math.PI * (0.22 + t * 0.78)) ** 0.8; return [Math.max(0.0006, wide * k), Math.max(0.0005, wide * thin * k)]; }, { rings: 16, seg: 12, ref: flat, right: V(Math.cos(az), 0, -Math.sin(az)), p: 1.8 });
}
const sideLock = (cfg, s, len, wide = 0.02) => lock(cfg, s * 1.12, 0.62, [[s * 0.105, 0.03, 0.062], [s * 0.112, -0.05, 0.058], [s * 0.104, -0.05 - len * 0.6, 0.062], [s * 0.092, -0.05 - len, 0.066]], wide);
const bangs = (cfg, list, wide = 0.024) => list.map(([az, x, y, z, w]) => lock(cfg, az, 0.98, [[x * 0.72, 0.088, 0.088], [x, 0.045, z ?? 0.112], [x * 1.06, y, (z ?? 0.112) - 0.002]], w || wide));

// A direction from the angle round the head and the height on it.
const at = (az, y) => { const q = Math.sqrt(Math.max(0, 1 - y * y)); return V(Math.sin(az) * q, y, Math.cos(az) * q); };
// Two strands wound round each other: reads as a plait, on the scalp or hanging.
function plait(pts, b, { taper = 0, start = 0.45, per = 7 } = {}) {
  const path = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), turns = Math.max(2, path.getLength() / (b * 3.3)), n = Math.round(turns * per), a = [], c = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n, p = path.getPoint(t), T = path.getTangent(t), out = p.clone().setY(p.y * 0.8).normalize(), side = T.clone().cross(out).normalize(), up = side.clone().cross(T).normalize(), k = b * 0.5 * mix(1, 1 - taper, t), w = t * turns * Math.PI * 2;
    const o = side.multiplyScalar(Math.sin(w) * k).addScaledVector(up, Math.cos(w) * k * 0.6); a.push(p.clone().add(o)); c.push(p.clone().sub(o));
  }
  const size = t => { const k = b * 0.66 * mix(1, 1 - taper, t) * mix(start, 1, smooth(0, 0.1, t)); return [k, k]; };
  return [a, c].map(q => tube(q, size, { rings: n, seg: 6, caps: true }));
}
// From the forehead, over the head, to the nape. a runs from ear (-1) to ear (1).
function overRow(cfg, a, { wave = 0, off = 0.005, to = 3.62, end = 0.62 } = {}) {
  const pts = [];
  for (let j = 0; j <= 20; j += 1) {
    const t = j / 20, ang = mix(0.66 - Math.abs(a) * 0.12, to, t), side = (a + (wave ? wave * (Math.abs((t * 4.5) % 1 - 0.5) * 4 - 1) * smooth(0, 0.1, t) : 0)) * 0.98 * (t < 0.42 ? mix(0.70, 1, Math.sin(t / 0.42 * Math.PI / 2)) : mix(1, end, smooth(0.42, 1, t)));
    pts.push(headPoint(V(Math.sin(side), Math.sin(ang) * Math.cos(side), Math.cos(ang) * Math.cos(side)).normalize(), cfg, mix(-0.001, off, smooth(0, 0.12, t))));
  }
  return pts;
}
// Straight across the scalp between two directions.
const across = (cfg, a, b, off = 0.005, n = 12, bend) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, d = a.clone().lerp(b, t); if (bend) d.addScaledVector(bend, Math.sin(t * Math.PI)); return headPoint(d.normalize(), cfg, off); });
const parting = (pts, w = 0.0016) => tube(pts, () => [w, w], { rings: 36, seg: 6 });
// The tail a row leaves behind at the nape.
const tail = (end, len, b) => plait([end, V(end.x, end.y - len * 0.3, end.z - 0.018), V(end.x * 1.06, end.y - len * 0.68, end.z - 0.030), V(end.x * 1.04, end.y - len, end.z - 0.026)], b, { taper: 0.4, start: 1 });
// A rope of hair wound into a knot, standing off the head along an axis.
function coil(c, axis, R, h, r, turns = 3) {
  const u = V(0, 0, 1).cross(axis).lengthSq() < 0.01 ? V(1, 0, 0) : V(0, 0, 1).cross(axis).normalize(), w = axis.clone().cross(u).normalize(), pts = [], n = Math.round(turns * 9);
  for (let i = 0; i <= n; i += 1) { const k = i / n, a = i / 9 * Math.PI * 2, q = R * (1 - k * 0.82); pts.push(c.clone().addScaledVector(u, Math.cos(a) * q).addScaledVector(w, Math.sin(a) * q).addScaledVector(axis, h * k)); }
  return merge([tube(pts, t => { const k = r * mix(1, 0.72, t); return [k, k]; }, { rings: n * 2, seg: 8, ref: axis, caps: true }), blob(c.clone().addScaledVector(axis, h * 0.25), R * 0.85, R * 0.85, R * 0.85, 12)]);
}
const fluff = (c, r, k = 1) => { const g = blob(c, r, r * k, r, 34), P = g.attributes.position; for (let i = 0; i < P.count; i += 1) { const q = V(P.getX(i), P.getY(i), P.getZ(i)).sub(c), m = fuzz(q.clone().normalize()); P.setXYZ(i, c.x + q.x * m, c.y + q.y * m, c.z + q.z * m); } g.computeVertexNormals(); return g; };
const hoop = (c, axis, r, w = 0.0045) => tube([c.clone().addScaledVector(axis, -w), c.clone().addScaledVector(axis, w)], () => [r, r], { rings: 3, seg: 14, caps: true });
// Beads on the ends of braids, and cuffs part of the way down.
const beads = (tracks, r, n = 3) => tracks.flatMap(p => { const e = p[p.length - 1], d = e.clone().sub(p[p.length - 2]).normalize(); return Array.from({ length: n }, (_, i) => blob(e.clone().addScaledVector(d, (i - n + 1) * r * 1.7), r, r * 0.86, r, 9)); });
const cuffs = (tracks, k, r) => tracks.map((p, i) => { const j = clamp(Math.round((k + (i % 3) * 0.12) * (p.length - 1)), 1, p.length - 2); return hoop(p[j], p[j + 1].clone().sub(p[j]).normalize(), r); });
// Laid edges: short, fine hairs brushed into small waves along the hairline.
function laidEdges(cfg) {
  const out = [];
  [-1, 1].forEach(s => [0.26, 0.56, 0.84, 1.08].forEach((a, i) => [0, 1, 2].forEach(k => {
    const h = y => line(a + 0.1) + y - k * 0.013, pts = [[a - 0.05, 0.05], [a + 0.02, -0.012], [a + 0.11, -0.040], [a + 0.20 - k * 0.012, -0.024 - i * 0.012], [a + 0.215 - k * 0.02, 0.008 - i * 0.012]].map(([az, y]) => headPoint(at(s * az, h(y)), cfg, 0.0014));
    out.push(tube(pts, t => { const q = 0.0013 * mix(1, 0.35, t); return [q, q]; }, { rings: 14, seg: 5, caps: true }));
  })));
  return merge(out);
}
function scalp(fn, count, elMin = -0.5, keep = null) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const y = 1 - (i + 0.5) / count * (1 - elMin), r = Math.sqrt(1 - y * y), a = i * 2.39996;
    const d = V(Math.sin(a) * r, y, Math.cos(a) * r);
    if (inHair(d) > 0.55 && (!keep || keep(d))) out.push(fn(Math.atan2(d.x, d.z), Math.asin(d.y), d));
  }
  return out;
}
const fuzz = d => 1 + 0.035 * Math.sin(d.x * 31 + d.y * 17) + 0.035 * Math.sin(d.y * 37 + d.z * 23) + 0.03 * Math.sin(d.z * 41 + d.x * 19);

// Volume on top only: at the sides it sinks away and leaves the scalp showing.
const top = (lo, hi, shape) => d => mix(-0.6, 1, smooth(lo, hi, d.y - d.z * 0.05)) * (shape ? shape(d) : 1);
const upTo = y => d => d.y - d.z * 0.05 > y;

// Each style returns the scalp (a shade darker than the hair), the hair, and
// what goes with it: fade = where skin turns to hair, extras = partings, beads,
// cuffs and laid edges.
// Big hair is pressed down by a hat, so what shows below it is short.
const UNDER_HAT = { taperfro: 'buzz', boxfade: 'fade', sponge: 'fade', curltop: 'fade', twists: 'fade', frohawk: 'fade', spiky: 'buzz', bantu: 'lowcut', kiko: 'lowcut' };

export function buildHair(look) {
  seed = 23;
  const hat = Boolean(look.headwear && look.headwear !== 'none'), cfg = hat && UNDER_HAT[look.hair] ? { ...look, hair: UNDER_HAT[look.hair] } : look, kind = hairlineFor(cfg), man = kind === 'man'; line = LINES[kind];
  const L = cfg.hairLength, v = 0.7 + cfg.hairVolume * 0.6, parts = [], extras = [];
  if (cfg.hair === 'bald') return { cap: null, hair: null, extras };
  const gold = cfg.metal === 'silver' ? '#cfd2d6' : '#d9ab4e';
  const skinLine = list => extras.push({ geo: merge(list.map(p => parting(p))), color: darken(cfg.skin, 0.92) });
  const metal = list => extras.push({ geo: merge(list), color: gold, gloss: 1, line: true });
  const beadsOf = (list, color) => extras.push({ geo: merge(list), color, gloss: 0.8, line: true });
  const edges = () => extras.push({ geo: laidEdges(cfg), color: darken(cfg.hairColor, 0.8) });
  const LOW = [-0.040, 0.012], MID = [-0.018, 0.040], HIGH = [0.004, 0.058];
  let fade = null;
  switch (cfg.hair) {
    // ---- men ----
    case 'buzz': fade = LOW; break;
    case 'fade': {
      fade = MID; parts.push(cap(cfg, 0.022 * v, top(0.30, 0.72, fuzz), 0.16, true));
      skinLine([[[0.70, 0.60], [0.95, 0.60], [1.25, 0.57], [1.6, 0.50], [1.85, 0.40]].map(([a, y]) => headPoint(at(a, y), cfg, Math.max(0.0045, 0.022 * v * top(0.30, 0.72)(at(a, y)) + 0.0004)))]); break;
    }
    case 'waves': fade = LOW; parts.push(cap(cfg, 0.0085, top(0.10, 0.42, d => 1 + 0.42 * Math.sin(Math.acos(clamp(d.y * 0.86 - d.z * 0.5, -1, 1)) * 38 + 0.5 * Math.sin(Math.atan2(d.x, d.z + 0.5) * 9))), 0.022, true)); break;
    case 'taperfro': fade = LOW; parts.push(cap(cfg, (0.036 + 0.045 * L) * v, top(-0.30, 0.80, fuzz), 0.20, true)); break;
    case 'boxfade': {
      fade = HIGH; const H = 0.146 + 0.044 * L, W = 0.087, D = 0.096;
      const g = cap(cfg, 0.006, top(0.38, 0.48), 0.02, true), P = g.attributes.position;
      for (let i = 0; i < P.count; i += 1) {
        // Out to a block with soft corners, a little higher at the front.
        const p = V(P.getX(i), P.getY(i), P.getZ(i)), d = V(p.x / 0.0985, p.y / 0.122, p.z / 0.104).normalize(), k = smooth(0.46, 0.66, d.y) * inHair(d, 0.06);
        const n = (Math.abs(p.x / W) ** 9 + Math.max(0, p.y / (H + d.z * 0.010)) ** 9 + Math.abs(p.z / D) ** 9) ** (1 / 9);
        p.multiplyScalar(mix(1, Math.max(1, (0.72 + fuzz(d) * 0.27) / n), k)); P.setXYZ(i, p.x, p.y, p.z);
      }
      g.computeVertexNormals(); parts.push(g); break;
    }
    case 'sponge': fade = MID; parts.push(cap(cfg, 0.012, top(0.34, 0.56, fuzz), 0.03, true), ...scalp((az, el, d) => { const a = headPoint(d, cfg, 0.006), q = V(rnd() - 0.5, rnd() - 0.3, rnd() - 0.5).multiplyScalar(0.020), l = (0.012 + 0.016 * L) * v * mix(0.55, 1.1, smooth(0.42, 0.8, d.y)); return tube([a, a.clone().addScaledVector(d, l * 0.6).addScaledVector(q, 0.3), a.clone().addScaledVector(d, l).add(q)], t => { const k = 0.0078 * (1 + 0.16 * Math.sin(t * 16)) * (t > 0.9 ? 0.7 : 1); return [k, k]; }, { rings: 9, seg: 7, caps: true }); }, 330, -0.5, upTo(0.42))); break;
    case 'curltop': fade = HIGH; parts.push(cap(cfg, 0.020 * v, top(0.44, 0.60, fuzz), 0.03, true), ...scalp((az, el, d) => { const pts = [], a = headPoint(d, cfg, 0.014), len = (0.022 + 0.036 * L) * mix(0.6, 1, smooth(0.5, 0.8, d.y)), w = 0.0090 * v; for (let i = 0; i <= 12; i += 1) { const t = i / 12; pts.push(V(a.x + d.x * 0.012 * t + 0.014 * t * t + Math.cos(t * 13 + az * 5) * w, a.y + 0.026 * Math.sin(t * 2.6) * v - t * len * (d.z > 0.35 ? 0.75 : 0.4), a.z + d.z * 0.026 * t + Math.sin(t * 13 + az * 5) * w)); } return tube(pts, t => { const k = 0.0092 * mix(1, 0.45, t * t); return [k, k]; }, { rings: 26, seg: 6, caps: true }); }, 210, -0.5, upTo(0.50))); break;
    case 'twists': fade = MID; parts.push(cap(cfg, 0.008, top(0.32, 0.50), 0.03, true), ...scalp((az, el) => strand(cfg, az, el, { len: (0.026 + 0.052 * L) * (0.85 + rnd() * 0.3) * mix(0.62, 1.15, smooth(0.4, 0.85, Math.sin(el))), lift: 0.020 * v, out: 1.5, wide: 0.0086, taper: 0.3, segs: 6, radial: 7, sway: 0.7, bumps: 5 }), 230, -0.5, upTo(0.40))); break;
    case 'cornrows': case 'zigzag': {
      fade = cfg.hair === 'zigzag' ? [-0.012, 0.034] : LOW; const zig = cfg.hair === 'zigzag', n = zig ? 7 : 9, edge = zig ? 0.80 : 1.14, wave = zig ? 0.085 : 0, rows = Array.from({ length: n }, (_, i) => mix(-edge, edge, i / (n - 1)));
      rows.forEach(a => { const p = overRow(cfg, a, { wave }); parts.push(...plait(p, 0.0098)); parts.push(...tail(p[20], (zig ? 0.012 : 0.02) + 0.09 * L, 0.0078)); });
      skinLine(rows.slice(1).map((a, i) => overRow(cfg, (a + rows[i]) / 2, { wave, off: 0.0052 }))); break;
    }
    case 'shortbraids': { fade = HIGH; parts.push(...scalp((az, el) => strand(cfg, az, el, { len: (0.070 + 0.075 * L) * (0.9 + rnd() * 0.2), lift: 0.012 * v, out: 0.7, wide: 0.0070, taper: 0.3, segs: 9, radial: 6, bumps: 9 }), 150, -0.5, upTo(0.44))); break; }
    case 'shortlocs': fade = LOW; parts.push(cap(cfg, 0.010, top(0.0, 0.3, fuzz), 0.04, true), ...scalp((az, el) => strand(cfg, az, el, { len: (Math.abs(az) < 0.9 ? 0.050 : 0.072) * (0.8 + L * 0.7) * (0.82 + rnd() * 0.36), lift: 0.020 * v, out: 1.1, wide: 0.0100, taper: 0.18, segs: 6, radial: 7, sway: 0.5, bumps: 3 }), 170, -0.5, upTo(0.10))); break;
    case 'locs': parts.push(cap(cfg, 0.013, fuzz, 0.10, true), ...scalp((az, el) => strand(cfg, az + (Math.abs(az) < 0.8 ? Math.sign(az || 1) * 0.45 : 0), el, { len: (Math.abs(az) < 0.8 ? 0.12 + 0.12 * L : 0.17 + 0.20 * L) * (0.86 + rnd() * 0.28), lift: 0.016 * v, out: 0.95, wide: 0.0102, taper: 0.2, segs: 10, radial: 7, sway: 0.26, bumps: 6 }), 120)); break;
    case 'locbun': {
      fade = MID; const c = at(Math.PI, 0.70), n = 15;
      for (let i = 0; i < n; i += 1) { const a = mix(-1.75, 1.75, i / (n - 1)), y = Math.max(line(Math.abs(a)) + 0.03, Math.abs(a) > 0.7 ? 0.36 : 0); parts.push(...plait(across(cfg, at(a, y), c, 0.007), 0.0112, { per: 6 })); }
      for (let i = -2; i <= 2; i += 1) parts.push(...plait(across(cfg, at(Math.PI + i * 0.3, 0.12), c, 0.007), 0.0112, { per: 6 }));
      const o = headPoint(c, cfg, 0.010); parts.push(coil(o, c, 0.034 * v + 0.006, 0.040, 0.0135, 2.8));
      for (let i = 0; i < 5; i += 1) { const a = mix(-0.9, 0.9, i / 4), e = o.clone().addScaledVector(c, 0.03); parts.push(tube([e, e.clone().add(V(a * 0.030, 0.026, -0.018)), e.clone().add(V(a * 0.052, 0.012 - 0.03 * L, -0.036))], t => [0.0085 * mix(1, 0.8, t), 0.0085 * mix(1, 0.8, t)], { rings: 10, seg: 7, caps: true })); }
      break;
    }
    case 'frohawk': fade = [0.018, 0.074]; parts.push(cap(cfg, (0.050 + 0.045 * L) * v, d => fuzz(d) * mix(-0.15, 1, smooth(0.52, 0.16, Math.abs(d.x)) * smooth(-0.55, 0.3, d.y + (d.z > 0 ? 0.2 : 0))), 0.22, true)); break;
    // ---- women ----
    case 'boxbraids': { const ends = []; parts.push(cap(cfg, 0.010, d => 1 + 0.12 * Math.sin(Math.atan2(d.x, d.z) * 40), 0.08), ...scalp((az, el) => strand(cfg, az + (Math.abs(az) < 0.9 ? Math.sign(az || 1) * 0.5 : 0), el, { len: (0.30 + 0.32 * L) * (0.95 + rnd() * 0.10) + (Math.max(0, el) * 0.06), lift: 0.012 * v, out: 0.7, wide: 0.0068, taper: 0.25, segs: 13, radial: 6, bumps: 13, track: ends }), 138)); metal(cuffs(ends.filter((p, i) => i % 11 === 4), 0.45, 0.0088)); edges(); break; }
    case 'fulani': {
      const mid = overRow(cfg, 0, { to: 2.7 }), hang = [], back = []; parts.push(...plait(mid, 0.0135));
      const parting2 = [];
      [-1, 1].forEach(s => {
        [[0.86, 1.12], [1.22, 1.32], [1.62, 1.62], [2.05, 2.0]].forEach(([f, a], i) => {
          const from = V(s * 0.15, Math.sin(f), Math.cos(f)).normalize(), to = at(s * a, line(a) + 0.05), bend = V(0, 0, i < 2 ? 0.10 : 0); parts.push(...plait(across(cfg, from, to, 0.005, 12, bend), 0.0098));
          const g2 = f + 0.19, a2 = a + 0.13; parting2.push(across(cfg, V(s * 0.13, Math.sin(g2), Math.cos(g2)).normalize(), at(s * a2, line(a2) + 0.06), 0.0052, 12, bend));
          parts.push(strand(cfg, s * a, Math.asin(line(a) + 0.05), { len: i < 2 ? 0.20 + 0.10 * L : 0.26 + 0.26 * L, lift: 0.008, out: 0.55, wide: 0.0078, taper: 0.2, segs: 11, radial: 6, bumps: 11, track: hang }));
        });
        parting2.push(overRow(cfg, s * 0.095, { to: 2.7, off: 0.0052 }));
      });
      parts.push(...scalp((az, el) => strand(cfg, az, el, { len: (0.26 + 0.28 * L) * (0.95 + rnd() * 0.1), lift: 0.010, out: 0.6, wide: 0.0076, taper: 0.2, segs: 12, radial: 6, bumps: 12, track: back }), 120, -0.6, d => Math.abs(Math.atan2(d.x, d.z)) > 2.05 && d.y < 0.55));
      skinLine(parting2); beadsOf(beads(hang.filter((p, i) => i % 4 < 2), 0.0092, 3), '#f3efe6'); beadsOf(beads([...hang.filter((p, i) => i % 4 > 1), ...back.filter((p, i) => i % 2)], 0.0088, 2), '#8a4b24');
      metal([4, 8, 12].map(i => hoop(mid[i], mid[i + 1].clone().sub(mid[i]).normalize(), 0.0165, 0.004)).concat(cuffs(hang, 0.35, 0.0096))); edges(); break;
    }
    case 'stitch': { const rows = Array.from({ length: 9 }, (_, i) => mix(-1.2, 1.2, i / 8)); rows.forEach(a => { const p = overRow(cfg, a); parts.push(...plait(p, 0.0128), ...tail(p[20], 0.24 + 0.24 * L, 0.0105)); }); skinLine(rows.slice(1).map((a, i) => overRow(cfg, (a + rows[i]) / 2, { off: 0.0052 }))); edges(); break; }
    case 'shuku': {
      const c = at(Math.PI, 0.90), n = 20, starts = Array.from({ length: n }, (_, i) => i / n * Math.PI * 2), hair0 = a => { const q = a > Math.PI ? a - Math.PI * 2 : a; return at(q, line(Math.abs(q)) + 0.035); };
      starts.forEach(a => parts.push(...plait(across(cfg, hair0(a), c, 0.005), 0.0108))); skinLine(starts.map(a => across(cfg, hair0(a + Math.PI / n), at(Math.PI, 0.905).lerp(hair0(a + Math.PI / n), 0.24).normalize(), 0.0052)));
      const o = headPoint(c, cfg, 0.008), up = V(0, 1, -0.28).normalize(); const R = 0.034 + 0.010 * cfg.hairVolume; parts.push(coil(o.clone().addScaledVector(up, 0.012), up, R, 0.040 + 0.024 * L, 0.0185, 2.6)); metal([hoop(o.clone().addScaledVector(up, 0.001), up, R + 0.012, 0.0045)]); edges(); break;
    }
    case 'koroba': {
      const c = at(Math.PI, 0.965), n = 24, hang = [];
      for (let i = 0; i < n; i += 1) { const a0 = (i + 0.5) / n * Math.PI * 2, a = a0 > Math.PI ? a0 - Math.PI * 2 : a0, h = at(a, line(Math.abs(a)) + 0.045); parts.push(...plait(across(cfg, c, h, 0.005), 0.0104)); if (Math.abs(a) > 0.95) parts.push(strand(cfg, a, Math.asin(h.y), { len: 0.070 + 0.16 * L, lift: 0.010, out: 0.8, wide: 0.0082, taper: 0.15, segs: 8, radial: 6, bumps: 7, track: hang })); }
      parts.push(coil(headPoint(c, cfg, 0.004), c, 0.016, 0.012, 0.008, 1.6)); skinLine(Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, q = a > Math.PI ? a - Math.PI * 2 : a, h = at(q, line(Math.abs(q)) + 0.045); return across(cfg, c.clone().lerp(h, 0.22).normalize(), h, 0.0052); }));
      beadsOf(beads(hang.filter((p, i) => i % 2), 0.0094, 2), '#f3efe6'); beadsOf(beads(hang.filter((p, i) => !(i % 2)), 0.0094, 2), '#c4122f'); edges(); break;
    }
    case 'bantu': case 'kiko': {
      const kiko = cfg.hair === 'kiko', spots = [], lines3 = [], mids = 8, lows = 7;
      spots.push(at(0, 0.985)); for (let i = 0; i < mids; i += 1) spots.push(at((i + 0.5) / mids * Math.PI * 2, 0.70)); for (let i = 0; i < lows; i += 1) spots.push(at(mix(1.30, Math.PI * 2 - 1.30, i / (lows - 1)), i === 0 || i === lows - 1 ? 0.24 : 0.14));
      [-0.40, 0, 0.40].forEach(x => spots.push(at(Math.PI + x * 1.5, -0.32)));
      const ringAt = (y, a, b) => Array.from({ length: 25 }, (_, i) => headPoint(at(mix(a, b, i / 24), y), cfg, 0.0052)); lines3.push(ringAt(0.90, 0, Math.PI * 2), ringAt(0.44, 1.02, Math.PI * 2 - 1.02), ringAt(-0.10, 1.95, Math.PI * 2 - 1.95));
      for (let i = 0; i < mids; i += 1) { const a = i / mids * Math.PI * 2, q = a > Math.PI ? Math.PI * 2 - a : a; lines3.push(across(cfg, at(a, 0.90), at(a, Math.max(0.44, line(q) + 0.02)), 0.0052)); }
      for (let i = 0; i < lows - 1; i += 1) { const a = mix(1.30, Math.PI * 2 - 1.30, (i + 0.5) / (lows - 1)); lines3.push(across(cfg, at(a, 0.44), at(a, -0.10), 0.0052)); }
      skinLine(lines3); parts.push(cap(cfg, 0.0046, null, 0.05));
      spots.forEach(d => {
        const o = headPoint(d, cfg, 0.002);
        if (!kiko) { parts.push(coil(o, d, 0.0225 * (0.85 + v * 0.18), 0.026 + 0.018 * L, 0.0094, 3)); return; }
        const l = (0.050 + 0.050 * L) * (d.y < 0 ? 0.62 : 1), upw = V(0, 1, 0), p = [o, o.clone().addScaledVector(d, l * 0.45).addScaledVector(upw, l * 0.10), o.clone().addScaledVector(d, l * 0.72).addScaledVector(upw, l * 0.42), o.clone().addScaledVector(d, l * 0.74).addScaledVector(upw, l * 0.86)];
        parts.push(tube(p, t => { const k = 0.0088 * mix(1.5, 0.82, smooth(0, 0.25, t)) * (1 + 0.17 * Math.sin(t * 74)); return [k, k]; }, { rings: 60, seg: 9, caps: true }), fluff(p[3], 0.0125, 1.1));
      });
      if (kiko) metal(spots.map((d, i) => { const l = (0.050 + 0.050 * L) * (d.y < 0 ? 0.62 : 1), o = headPoint(d, cfg, 0.002); return i % 2 ? hoop(o.addScaledVector(d, l * 0.72).add(V(0, l * 0.42, 0)), d.clone().multiplyScalar(0.3).add(V(0, 1, 0)).normalize(), 0.0098, 0.003) : null; }).filter(Boolean)); edges(); break;
    }
    case 'goddess': { const all = []; parts.push(cap(cfg, 0.012, fuzz, 0.08), ...scalp((az, el) => strand(cfg, az + (Math.abs(az) < 0.9 ? Math.sign(az || 1) * 0.5 : 0), el, { len: (0.30 + 0.28 * L) * (0.9 + rnd() * 0.2), lift: 0.016 * v, out: 0.8, wide: 0.0094, taper: 0.35, segs: 13, radial: 7, sway: 0.32, bumps: 10, track: all }), 92));
      all.forEach((q, i) => { if (i % 3) return; const e = q[q.length - 3], pts = []; for (let k = 0; k <= 12; k += 1) { const t = k / 12; pts.push(V(e.x + Math.cos(t * 13 + i) * 0.0085 * (0.4 + t), e.y - t * 0.085, e.z + Math.sin(t * 13 + i) * 0.0085 * (0.4 + t))); } parts.push(tube(pts, t => { const k = 0.0042 * mix(1, 0.35, t); return [k, k]; }, { rings: 26, seg: 5, caps: true })); });
      metal(cuffs(all.filter((p, i) => i % 7 === 2), 0.4, 0.0118)); edges(); break; }
    case 'afro': parts.push(cap(cfg, (0.052 + 0.06 * L) * v * (hat ? 0.42 : 1), d => fuzz(d) * mix(0.82, 1.06, smooth(-0.4, 0.8, d.y)), 0.30, true)); break;
    case 'highpuff': { parts.push(cap(cfg, 0.007, d => 1 + 0.16 * Math.sin(Math.atan2(d.x, d.z + 0.25) * 34), 0.04, true)); const r = 0.062 * v + 0.026 * L; parts.push(fluff(V(0, 0.118 + r * 0.72, -0.040), r, 0.92)); metal([hoop(V(0, 0.124, -0.036), V(0, 1, -0.3).normalize(), 0.038, 0.005)]); edges(); break; }
    case 'puffs': parts.push(cap(cfg, 0.006, null, 0.04)); [-1, 1].forEach(s => { const r = 0.05 * v + 0.016 * L, g = blob(V(s * 0.095, 0.115, -0.018), r, r, r, 28), P = g.attributes.position; for (let i = 0; i < P.count; i += 1) { const c = V(s * 0.095, 0.115, -0.018), q = V(P.getX(i), P.getY(i), P.getZ(i)).sub(c), k = fuzz(q.clone().normalize()); P.setXYZ(i, c.x + q.x * k, c.y + q.y * k, c.z + q.z * k); } g.computeVertexNormals(); parts.push(g); parts.push(tube([V(s * 0.062, 0.088, -0.012), V(s * 0.07, 0.096, -0.013)], () => [0.024, 0.024], { rings: 3, seg: 16 })); }); edges(); break;
    case 'buns': parts.push(cap(cfg, 0.010 * v, d => 1 + 0.08 * Math.sin(Math.atan2(d.x, d.z) * 30), 0.06)); [-1, 1].forEach(s => { for (let i = 0; i < 3; i += 1) parts.push(new THREE.TorusGeometry(0.030 - i * 0.008, 0.014, 10, 26).rotateX(Math.PI / 2 - 0.25).rotateZ(-s * 0.5).translate(s * (0.072 + i * 0.006), 0.116 + i * 0.012, -0.02)); parts.push(sideLock(cfg, s, 0.06 + 0.08 * L, 0.010)); }); parts.push(...bangs(cfg, [[-0.5, -0.078, 0.01, 0.10], [-0.2, -0.04, 0.02], [0.2, 0.04, 0.02], [0.5, 0.078, 0.01, 0.10]], 0.019)); edges(); break;
    case 'curls': parts.push(cap(cfg, 0.02 * v)); parts.push(...scalp((az, el, d) => { const len = (Math.abs(az) < 0.7 ? 0.05 : 0.12 + 0.20 * L), pts = []; let p = headPoint(d, cfg, 0.016); for (let i = 0; i <= 14; i += 1) { const t = i / 14, w = 0.013 * v; pts.push(V(p.x + d.x * 0.03 * Math.sin(t * 2) + Math.cos(t * 15 + az * 7) * w, p.y - t * len + 0.018 * Math.sin(t * 3), p.z + d.z * 0.026 * Math.sin(t * 2) + Math.sin(t * 15 + az * 7) * w)); } return tube(pts, t => [0.0105 * mix(1, 0.4, t ** 2), 0.0105 * mix(1, 0.4, t ** 2)], { rings: 30, seg: 6, caps: true }); }, 84)); break;
    case 'lowcut': parts.push(cap(cfg, 0.0085 + 0.010 * L, fuzz, 0.05, true)); edges(); break;
    case 'fingerwaves': parts.push(cap(cfg, 0.0105, d => { const a = Math.atan2(d.x, d.z); return 1 + 0.55 * Math.sin(d.y * 25 + 1.5 * Math.sin(a * 4.5 + 0.6)); }, 0.05, true)); [-1, 1].forEach(s => { const pts = []; for (let i = 0; i <= 22; i += 1) { const t = i / 22, a = t * 9, q = 0.017 * (1 - t * 0.85); pts.push(V(s * 0.1045, 0.012 + Math.sin(a) * q, 0.052 + Math.cos(a) * q)); } parts.push(tube(pts, t => [0.0046 * mix(1, 0.5, t), 0.0046 * mix(1, 0.5, t)], { rings: 44, seg: 7, caps: true })); }); edges(); break;
    case 'ponytail': {
      parts.push(cap(cfg, 0.011 * v, d => 1 + 0.10 * Math.sin(Math.atan2(d.x, d.y + 0.2) * 26), 0.06));
      const l = 0.22 + 0.30 * L; parts.push(tube([V(0, 0.09, -0.082), V(0, 0.104, -0.112)], () => [0.02, 0.02], { rings: 4, seg: 16 }));
      for (let i = 0; i < 9; i += 1) { const a = i / 9 * Math.PI * 2, x = Math.cos(a) * 0.024 * v, z = Math.sin(a) * 0.02 * v; parts.push(tube([V(x * 0.4, 0.10, -0.106), V(x * 1.3, 0.118, -0.146 + z), V(x * 1.7, 0.03, -0.19 + z), V(x * 1.6, 0.05 - l * 0.6, -0.182 + z), V(x * 0.5, 0.06 - l, -0.15 + z * 0.4)], t => { const k = 0.021 * v * Math.sin(Math.PI * (0.2 + 0.8 * t)) ** 0.7; return [Math.max(k, 0.0006), Math.max(k * 0.8, 0.0006)]; }, { rings: 18, seg: 9 })); }
      if (hat) parts.slice(1).forEach(g => g.translate(0, -0.082, 0.004)); metal([hoop(V(0, hat ? 0.018 : 0.100, hat ? -0.108 : -0.102), V(0, 0.25, -1).normalize(), 0.0225, 0.006)]); edges(); break;
    }
    case 'bubble': {
      parts.push(cap(cfg, 0.009, d => 1 + 0.10 * Math.sin(Math.atan2(d.x, d.y + 0.2) * 26), 0.05, true)); const l = 0.24 + 0.26 * L, path = [V(0, 0.092, -0.090), V(0, 0.112, -0.132), V(0, 0.050, -0.178), V(0, 0.05 - l * 0.5, -0.186), V(0, 0.06 - l, -0.160)].map(p => (hat ? p.setY(p.y - 0.085) : p)), n = 5, q = new THREE.CatmullRomCurve3(path, false, 'centripetal');
      parts.push(tube(path, t => { const k = 0.0095 + 0.026 * v * Math.abs(Math.sin(t * n * Math.PI)) ** 0.62 * mix(1, 0.74, t); return [k, k]; }, { rings: 90, seg: 18, caps: true, ripple: (t, th) => 1 + 0.035 * Math.sin(th * 13) })); metal(Array.from({ length: n }, (_, i) => hoop(q.getPoint(i / n + (i ? 0 : 0.02)), q.getTangent(i / n + 0.02).normalize(), 0.0145, 0.0045))); edges(); break;
    }
    case 'bob': {
      parts.push(cap(cfg, 0.02 * v, d => 1 + 0.03 * Math.sin(Math.atan2(d.x, d.z) * 22), 0.12));
      for (let i = 0; i < 17; i += 1) { const az = mix(1.18, 2 * Math.PI - 1.18, i / 16), s = Math.sin(az), c = Math.cos(az), l = 0.10 + 0.07 * L; parts.push(lock(cfg, az, 0.55, [[s * 0.122, 0.0, c * 0.128], [s * 0.128, -l * 0.7, c * 0.126], [s * 0.104, -l - 0.022, c * 0.10]], 0.03, 0.42)); }
      parts.push(sideLock(cfg, -1, 0.085 + 0.05 * L, 0.022), sideLock(cfg, 1, 0.085 + 0.05 * L, 0.022), ...bangs(cfg, [[-0.72, -0.082, 0.016], [-0.44, -0.056, 0.006], [-0.15, -0.024, 0.002], [0.15, 0.012, 0.004], [0.44, 0.05, 0.008], [0.72, 0.082, 0.016]])); break;
    }
    case 'long': case 'halfup': {
      parts.push(cap(cfg, 0.017 * v, d => 1 + 0.03 * Math.sin(Math.atan2(d.x, d.z) * 24), 0.12));
      const l = 0.24 + 0.30 * L;
      for (let i = 0; i < 19; i += 1) { const az = mix(1.42, 2 * Math.PI - 1.42, i / 18), s = Math.sin(az), c = Math.cos(az), w = 0.006 * Math.sin(i * 2.4); parts.push(lock(cfg, az, 0.6, [[s * 0.116, -0.01, c * 0.124], [s * 0.112, -0.12, c * 0.112 - 0.006], [s * 0.124 + w, -0.22, c * 0.10 - 0.052], [s * 0.112 + w, -0.12 - l * 0.8, c * 0.082 - 0.076], [s * 0.094 - w, -0.12 - l, c * 0.07 - 0.07]], 0.031, 0.4)); }
      parts.push(sideLock(cfg, -1, 0.13 + 0.12 * L, 0.02), sideLock(cfg, 1, 0.13 + 0.12 * L, 0.02));
      parts.push(...bangs(cfg, cfg.hair === 'long' ? [[-0.62, -0.09, -0.004, 0.09], [-0.36, -0.066, 0.02], [-0.08, -0.034, 0.03], [0.3, 0.052, 0.024], [0.6, 0.088, -0.002, 0.09]] : [[-0.6, -0.086, 0.004, 0.092], [-0.34, -0.05, 0.004], [0, -0.006, 0.0], [0.34, 0.044, 0.004], [0.6, 0.086, 0.004, 0.092]]));
      if (cfg.hair === 'halfup') [-1, 1].forEach(s => { parts.push(blob(V(s * 0.066, 0.128, -0.026), 0.036, 0.034, 0.036, 20)); });
      break;
    }
    case 'wolf': case 'spiky': {
      const spiky = cfg.hair === 'spiky';
      if (spiky) fade = LOW;
      parts.push(cap(cfg, 0.016 * v, spiky ? top(0.02, 0.4) : null, 0.06, spiky));
      const n = spiky ? 58 : 64;
      parts.push(...scalp((az, el, d) => { if ((Math.abs(az) < 0.95 && el < 0.9) || (spiky && d.y < 0.18)) return null; const l = (spiky ? 0.030 + 0.040 * L : 0.034 + 0.05 * L) * (0.8 + rnd() * 0.45) * v, up = spiky ? 0.6 : -0.55, a = headPoint(d, cfg, 0.024), b = a.clone().addScaledVector(d, l * 0.45).add(V(0, l * up * 0.25, 0)), c = b.clone().addScaledVector(d, l * 0.3).add(V((rnd() - 0.5) * 0.02, l * up * 0.6, -0.008)); return lock(cfg, az, el, [[a.x, a.y, a.z], [b.x, b.y, b.z], [c.x, c.y, c.z]], 0.036, 0.6); }, n).filter(Boolean));
      parts.push(...bangs(cfg, [[-0.8, -0.096, 0.012, 0.086, 0.02], [-0.5, -0.066, -0.004], [-0.22, -0.03, 0.012], [0.05, 0.004, -0.008], [0.32, 0.042, 0.012], [0.56, 0.072, 0.0], [0.8, 0.098, 0.014, 0.086, 0.02]], 0.022), ...(spiky ? [] : [sideLock(cfg, -1, 0.09, 0.015), sideLock(cfg, 1, 0.09, 0.015)])); break;
    }
    default: break;
  }
  // Below a fade the scalp sinks under the skin, so there is no edge to see.
  const base = cap(cfg, 0.004, fade && (d => mix(-0.35, 1, smooth(fade[0] - 0.020, fade[0] + 0.026, headPoint(d, cfg, 0).y))), man ? 0.022 : 0.06, true, Boolean(fade));
  return { cap: base, hair: parts.length ? merge(parts) : null, fade, extras };
}
