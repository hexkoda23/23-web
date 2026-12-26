import * as THREE from 'three';
import { V, clamp, mix, smooth, tube, merge, blob, loft } from './geometry';
import { toon, darken } from './materials';

// Shoes and feet. Everything points forward (+z) from the ankle at the origin,
// with the ground at GROUND. side is 1 for the left foot, -1 for the right.
const GROUND = -0.078;

// A smooth line through a table that never overshoots, so nothing looks lumpy.
function through(table) {
  const n = table.length, d = [], m = [];
  for (let i = 0; i < n - 1; i += 1) d[i] = (table[i + 1][1] - table[i][1]) / (table[i + 1][0] - table[i][0]);
  for (let i = 0; i < n; i += 1) m[i] = i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return x => {
    if (x <= table[0][0]) return table[0][1];
    if (x >= table[n - 1][0]) return table[n - 1][1];
    let i = 0; while (x > table[i + 1][0]) i += 1;
    const h = table[i + 1][0] - table[i][0], t = (x - table[i][0]) / h, a = t * t, b = a * t;
    return (2 * b - 3 * a + 1) * table[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * table[i + 1][1] + (b - a) * h * m[i + 1];
  };
}

// A sheet of points. Its outside always faces away from the middle of the shoe.
function sheet(nu, nv, at, middle = V(0, -0.045, 0.045)) {
  const pos = [], uv = [], index = [];
  for (let j = 0; j <= nv; j += 1) for (let i = 0; i <= nu; i += 1) { const p = at(i / nu, j / nv); pos.push(p.x, p.y, p.z); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j += 1) for (let i = 0; i < nu; i += 1) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1; index.push(a, b, c, b, c + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  const N = g.attributes.normal; let out = 0;
  for (let i = 0; i < N.count; i += 1) out += N.getX(i) * (pos[i * 3] - middle.x) + N.getY(i) * (pos[i * 3 + 1] - middle.y) + N.getZ(i) * (pos[i * 3 + 2] - middle.z);
  if (out < 0) { for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]]; g.setIndex(index); g.computeVertexNormals(); }
  return g;
}

// Seen from above: heel to toe, rounded at both ends, leaning to the big toe.
function last({ heel = 0.060, toe = 0.158, width, height, side, sole = 0.026, round = 2.3, box = 0.72, spring = 0.006 }) {
  const w = through(width), h = through(height), y0 = GROUND + sole;
  const half = (z, grow = 0) => {
    const a = -heel - grow, b = toe + grow, back = clamp((a + 0.034 - z) / 0.034), front = clamp((z - b + 0.056) / 0.056);
    return Math.max(0, (w(z) + grow) * (1 - back ** 2.2) ** (1 / 2.2) * (1 - front ** round) ** (1 / round));
  };
  const mid = z => -side * 0.0055 * smooth(0.02, 0.15, z), rise = z => spring * clamp((z - 0.095) / 0.063) ** 2;
  const flat = (z, u) => { const th = u * Math.PI / 2, s = Math.sin(th); return V(mid(z) + half(z) * Math.sign(s) * Math.abs(s) ** box, y0 - 0.003 + h(z) * Math.max(0, Math.cos(th)) ** 0.8 + rise(z), z); };
  // A point on the upper, lifted off it by a little for panels and laces.
  const on = (z, u, off = 0) => {
    const p = flat(z, u); if (!off) return p;
    const e = 0.004, du = flat(z, Math.min(1, u + 0.02)).sub(flat(z, Math.max(-1, u - 0.02))), dz = flat(Math.min(toe - 0.002, z + e), u).sub(flat(Math.max(-heel + 0.002, z - e), u)), n = dz.cross(du).normalize();
    if (n.dot(V(Math.sin(u * 1.57), Math.cos(u * 1.57), 0)) < 0) n.negate();
    return p.addScaledVector(n, off);
  };
  const along = (t, a = -heel, b = toe) => mix(a, b, (1 - Math.cos(t * Math.PI)) / 2);
  const rim = (f, grow, y) => { const right = f < 0.5, t = right ? f * 2 : 2 - f * 2, z = along(t, -heel - grow, toe + grow); return V(mid(z) + (right ? 1 : -1) * half(z, grow), y + rise(z), z); };
  // A slice of sole between two heights; bumps cut the grooves of a lug sole.
  const band = (from, to, g0, g1, bumps) => sheet(bumps ? 220 : 96, bumps ? 2 : 4, (f, v) => rim(f, mix(g0, g1, v) - (bumps && Math.sin(f * Math.PI * bumps * 2) > 0.35 ? 0.0042 : 0), GROUND + mix(from, to, v)));
  const lid = (y, grow) => sheet(96, 1, (f, v) => (v ? rim(f, grow, GROUND + y) : V(0, GROUND + y, 0.045)), V(0, GROUND + (y > 0.01 ? -1 : 1), 0.045));
  const line = (grow, y, r) => tube(Array.from({ length: 61 }, (_, i) => rim(i / 60, grow, GROUND + y)), () => [r, r], { rings: 120, seg: 6 });
  // A tab wrapped round the back of the heel in one piece.
  const tab = (high, reach) => sheet(26, 8, (a, b) => { const p = rim(((a - 0.5) * 2 * reach + 1) % 1, 0.0022, GROUND + mix(sole - 0.002, high, b)); p.x *= mix(1, 0.9, b); return p; });
  return { on, along, band, lid, line, tab, heel, toe, y0, half };
}

const string = (points, r, rings = 24) => tube(points, () => [r, r], { rings, seg: 7, caps: true });
const seam = (shape, path, r = 0.0011, off = 0.0012) => string(path.map(([z, u]) => shape.on(z, u, off)), r, Math.max(16, path.length * 6));
const panel = (shape, z0, z1, u0, u1, off = 0.0016, n = 14) => sheet(n, n, (a, b) => { const z = mix(z0, z1, b), lo = typeof u0 === 'function' ? u0(z) : u0, hi = typeof u1 === 'function' ? u1(z) : u1; return shape.on(z, mix(lo, hi, a), off); });
const both = f => [-1, 1].map(f);

const WIDTH = [[-0.06, 0.0335], [-0.03, 0.0335], [0.01, 0.0345], [0.05, 0.0395], [0.088, 0.0455], [0.115, 0.0452], [0.158, 0.040]];

// The part of a low shoe the foot goes into: two walls and a padded edge.
function low(shape, gap, throat) {
  const g = through(gap);
  const walls = both(s => sheet(12, 30, (a, b) => { const z = mix(-shape.heel, throat, 1 - Math.cos(b * Math.PI / 2)); return shape.on(z, s * mix(g(z), 1, a)); }));
  const front = sheet(36, 34, (a, b) => shape.on(mix(throat, shape.toe, Math.sin(b * Math.PI / 2)), a * 2 - 1));
  const edge = s => Array.from({ length: 16 }, (_, i) => { const z = mix(throat - 0.001, -shape.heel, Math.sin(i / 15 * Math.PI / 2)); return shape.on(z, s * g(z)); });
  return { body: merge([...walls, front]), collar: [...edge(1), ...edge(-1).reverse().slice(1)], g };
}

function bow(at, size = 1) {
  const p = (x, y, z) => V(at.x + x * size, at.y + y * size, at.z + z * size);
  return [...both(s => string([p(0, 0, 0), p(s * 0.012, 0.0065, 0.003), p(s * 0.021, 0.001, 0.010), p(s * 0.014, -0.003, 0.012), p(0, 0, 0.002)], 0.0014)), ...both(s => string([p(0, 0, 0), p(s * 0.007, 0.001, 0.010), p(s * 0.012, -0.007, 0.021)], 0.0014)), blob(p(0, 0.0005, 0.001), 0.0032, 0.0028, 0.0032, 10)];
}
const crossed = (shape, rows, u, off = 0.0045) => rows.flatMap((z, i) => [
  string([-1, -0.5, 0, 0.5, 1].map(k => shape.on(z, k * u, off)), 0.0017),
  ...(i ? both(s => string([-1, -0.5, 0, 0.5, 1].map(k => shape.on(mix(rows[i - 1], z, (k + 1) / 2), s * k * u, off - 0.0008)), 0.0015)) : []),
]);
const eyelets = (shape, rows, u) => rows.flatMap(z => both(s => blob(shape.on(z, s * u, 0.0026), 0.0027, 0.0027, 0.0027, 8)));

// A bare foot, also the foot inside a slide.
function foot(side, lift = 0) {
  const s = last({ side, heel: 0.054, toe: 0.126, sole: lift, spring: 0, box: 0.8, width: [[-0.054, 0.029], [-0.02, 0.0285], [0.03, 0.033], [0.09, 0.0415], [0.126, 0.041]], height: [[-0.054, 0.040], [-0.040, 0.066], [-0.012, 0.094], [0.012, 0.092], [0.035, 0.070], [0.065, 0.048], [0.1, 0.030], [0.126, 0.019]], round: 3.2 });
  const body = sheet(32, 40, (a, b) => s.on(s.along(b), a * 2 - 1));
  const toes = [[-0.0265, 0.1475, 0.0118], [-0.0085, 0.1465, 0.0090], [0.0062, 0.1405, 0.0084], [0.0192, 0.1325, 0.0079], [0.0308, 0.1230, 0.0074]].map(([x, z, r]) => tube([V(side * x * 0.98, GROUND + lift + r + 0.004, 0.092), V(side * x, GROUND + lift + r + 0.002, z - 0.022), V(side * (x - 0.001), GROUND + lift + r, z - r)], t => { const e = Math.sqrt(1 - clamp((t - 0.8) / 0.2) ** 2); return [r * (0.94 + 0.1 * smooth(0.5, 0.8, t)) * Math.max(0.05, e), r * 0.92 * Math.max(0.05, e)]; }, { rings: 18, seg: 14, caps: true }));
  return { s, geo: merge([body, s.lid(lift + 0.002, -0.004), ...toes]) };
}

const tone = (hex, k) => { const bright = parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16); return bright < 190 ? darken(hex, 1 + k * 5) : darken(hex, 1 - k); };
const SHADE = '#8d889c';

// Every shoe is a list of [shape, material, outlined, outline width].
export function shoeParts(shoe, side, skin, bare = true) {
  const out = [], put = (geo, opts, line = true, width = 0.0013) => out.push([Array.isArray(geo) ? merge(geo) : geo, opts.isMaterial ? opts : toon({ shade: SHADE, ...opts }), line, width]);
  if (!shoe) { put(foot(side).geo, skin()); return out; }
  const { kind, color, sole, accent = tone(color, 0.16), grip = tone(sole, 0.3), lace = sole } = shoe, trim = tone(color, 0.09), stitch = tone(color, 0.30), leather = kind === 'oxford' || kind === 'boots';
  const main = { color, gloss: leather ? 0.62 : 0.07, glossAt: leather ? 0.935 : 0.95, rim: 0.7, side: THREE.DoubleSide }, thread = { color: stitch };
  const sock = top => bare && put(tube([V(0, -0.05, -0.012), V(0, -0.01, -0.011), V(0, top, -0.008)], t => [mix(0.030, 0.0325, t), mix(0.036, 0.0335, t)], { rings: 8, seg: 22 }), { color: shoe.sock || '#f2f0ea', side: THREE.DoubleSide });

  if (kind === 'slides') {
    const f = foot(side, 0.0265), S = last({ side, sole: 0.024, toe: 0.157, heel: 0.062, width: WIDTH, height: [[0, 0.05], [1, 0.05]], round: 2.6 });
    put(f.geo, skin());
    put([S.band(0.004, 0.026, 0.001, 0.0035), S.lid(0.0262, 0.0030)], { color: sole }); put([S.band(0, 0.005, 0, 0.0015), S.lid(0, 0)], { color: grip }, false);
    put(S.line(0.0024, 0.0265, 0.0026), { color: sole }, false);
    // The strap follows the foot, then drops into the side of the sole.
    const strap = (off, z0 = 0.036, z1 = 0.100) => sheet(40, 12, (a, b) => { const u = a * 2 - 1, e = Math.abs(u) ** 6, z = mix(z0 - 0.010 * e, z1 + 0.004 * e, b), p = f.s.on(clamp(z, -0.05, 0.12), u * 0.985, off + 0.0015 * Math.sin(b * Math.PI)); p.x += Math.sign(u) * 0.0035 * e; p.y = Math.max(p.y, GROUND + 0.017); return p; }, V(0, -0.06, 0.066));
    put(strap(0.0065), { ...main, gloss: 0.12 }); put(strap(0.0072, 0.060, 0.076), { color: shoe.accent || sole }, false);
    [0.036, 0.100].forEach(z => put(string(Array.from({ length: 21 }, (_, i) => { const u = i / 10 - 1, e = Math.abs(u) ** 6, p = f.s.on(z + (z < 0.05 ? -0.010 : 0.004) * e, u * 0.985, 0.0048); p.x += Math.sign(u) * 0.0035 * e; p.y = Math.max(p.y, GROUND + 0.017); return p; }), 0.0028, 48), { ...main, gloss: 0 }, true, 0.0009));
    return out;
  }

  const high = kind === 'boots' || kind === 'hightop', deep = leather ? 0.034 : 0.030;
  const S = last({
    side, sole: deep, width: leather ? WIDTH.map(([z, w]) => [z, w * 0.97]) : WIDTH, round: leather ? 2.15 : 2.45, box: leather ? 0.74 : 0.70, spring: leather ? 0.004 : 0.007,
    height: high ? [[-0.06, 0.058], [-0.035, 0.072], [0, 0.080], [0.035, 0.072], [0.06, 0.056], [0.09, 0.043], [0.12, 0.037], [0.145, 0.030], [0.158, 0.016]]
      : [[-0.06, 0.092], [-0.04, 0.080], [-0.012, 0.070], [0.015, 0.071], [0.036, 0.067], [0.062, 0.054], [0.09, 0.042], [0.12, 0.036], [0.145, 0.029], [0.158, 0.015]],
  });

  // Sole: a lugged rubber one for leather shoes, a cupsole for sneakers.
  if (leather) {
    put([S.band(0.013, 0.030, 0.0058, 0.0062), S.lid(0.030, 0.0062)], { color: sole, gloss: 0.12, glossAt: 0.95 });
    put([S.band(0, 0.014, 0.0066, 0.0074, 30), S.lid(0, 0.003)], { color: grip }); put(S.line(0.0046, 0.0318, 0.0016), { color: tone(sole, 0.26) }, false);
  } else {
    put([S.band(0.005, 0.019, 0.0040, 0.0050), S.band(0.019, 0.032, 0.0050, 0.0024), S.lid(0.030, 0.0024)], { color: sole }); put([S.band(0, 0.006, 0.0022, 0.0042), S.lid(0, 0.0022)], { color: grip });
    put(S.line(0.0048, 0.0255, 0.0008), { color: tone(sole, 0.28) }, false);
  }

  const rows = high ? [0.050, 0.064, 0.078, 0.092] : [0.046, 0.059, 0.072, 0.085, 0.097].slice(0, leather ? 4 : 5), u = 0.25;
  if (high) {
    const top = kind === 'boots' ? 0.118 : 0.050, neck = t => ({ c: V(0, mix(-0.034, top, t), mix(0.004, -0.010, smooth(0, 0.42, t))), rx: mix(0.0345, kind === 'boots' ? 0.0425 : 0.0400, smooth(0, 0.7, t)), rz: mix(0.056, kind === 'boots' ? 0.0475 : 0.0455, smooth(0, 0.45, t)) });
    const at = (t, a, off = 0) => { const n = neck(t); return V(Math.sin(a) * (n.rx + off), n.c.y + (t > 0.9 && kind === 'hightop' ? 0.008 * Math.cos(a) : 0), n.c.z + Math.cos(a) * (n.rz + off)); };
    put([sheet(36, 44, (a, b) => S.on(S.along(b), a * 2 - 1)), sheet(44, 18, (a, b) => at(b, a * Math.PI * 2), V(0, 0, -0.008))], main);
    put(tube(Array.from({ length: 33 }, (_, i) => at(1, i / 32 * Math.PI * 2, -0.001)), () => [0.0046, 0.0046], { rings: 64, seg: 9 }), { ...main, color: trim, gloss: 0 });
    put(loft([0, 1].map(k => ({ c: V(0, top - 0.004 - k * 0.012, -0.010), x: V(1, 0, 0), z: V(0, 0, 1), rx: 0.037, rz: 0.042, y: 0 })), { seg: 28 }), { color: '#2a2628', side: THREE.DoubleSide }, false);
    // Tongue, eyelets and laces carry on up the ankle.
    put([panel(S, 0.040, 0.100, -u + 0.03, u - 0.03, 0.0012), sheet(12, 14, (a, b) => at(mix(0.30, 1.0, b), mix(-0.34, 0.34, a), 0.0012 + 0.006 * smooth(0.8, 1, b)).add(V(0, b > 0.99 ? 0.012 : 0.012 * smooth(0.8, 1, b), 0)), V(0, 0, -0.02))], { color: trim, side: THREE.DoubleSide, gloss: leather ? 0.3 : 0 });
    const steps = kind === 'boots' ? [0.40, 0.51, 0.62, 0.73, 0.84] : [0.52, 0.70, 0.86], bar = (t, off = 0.0042) => string([-1, -0.5, 0, 0.5, 1].map(k => at(t, k * 0.44, off)), 0.0017);
    put([...crossed(S, rows, u), ...steps.map(t => bar(t)), ...steps.slice(1).flatMap((t, i) => both(s => string([-1, -0.5, 0, 0.5, 1].map(k => at(mix(steps[i], t, (k + 1) / 2), s * k * 0.44, 0.0034)), 0.0015))), ...(kind === 'boots' ? bow(at(steps.at(-1), 0, 0.007)) : bow(at(steps.at(-1), 0, 0.007), 0.9))], { color: lace }, true, 0.0006);
    put([...eyelets(S, rows, u + 0.05), ...steps.flatMap(t => both(s => blob(at(t, s * 0.52, 0.0014), 0.0027, 0.0027, 0.0027, 8)))], { color: leather ? '#8f8d8a' : tone(color, 0.3), gloss: 0.6, glossAt: 0.9 }, false);
    put(both(s => string([...[0.104, 0.09, 0.07, 0.05].map(z => S.on(z, s * 0.40, 0.0012)), ...[0.40, 0.6, 0.8, 0.97].map(t => at(t, s * 0.66, 0.0008))], 0.0011, 40)), thread, false);
    if (kind === 'hightop') {
      put(both(s => { const c = at(0.62, s * Math.PI / 2, 0.0014); return blob(c, 0.0016, 0.0125, 0.0125, 20); }), { color: sole }); put(both(s => { const c = at(0.62, s * Math.PI / 2, 0.0028); return blob(c, 0.0012, 0.0075, 0.0075, 18); }), { color }, false);
    } else put(string([at(1, Math.PI - 0.22, 0.002), at(1, Math.PI, 0.004).add(V(0, 0.020, -0.004)), at(1, Math.PI + 0.22, 0.002)], 0.0026), { color: trim }, true, 0.0008);
    if (kind === 'hightop') sock(0.072);
  } else {
    const { body, collar } = low(S, [[-0.06, 0.60], [-0.02, 0.62], [0.008, 0.58], [0.026, 0.40], [0.040, 0.02]], 0.040);
    put(body, main);
    put(tube(collar, () => (leather ? [0.0022, 0.0022] : [0.0052, 0.0052]), { rings: 90, seg: 9 }), { ...main, color: leather ? stitch : trim, gloss: 0 }, true, 0.0009);
    // Tongue: under the laces, then standing up behind them.
    const tip = leather ? 0.010 : 0.020;
    put([panel(S, 0.036, 0.104, -u + 0.03, u - 0.03, 0.0012), sheet(12, 10, (a, b) => { const p = S.on(0.040, mix(-0.24, 0.24, a), 0.0012); return p.add(V(0, tip * b - 0.05 * (a - 0.5) ** 2 * b, -0.026 * b)); }, V(0, -0.06, 0.02))], { color: trim, side: THREE.DoubleSide, gloss: leather ? 0.4 : 0 });
    put([...crossed(S, rows, u), ...bow(S.on(rows[0] - 0.004, 0, 0.008), 0.95)], { color: lace }, true, 0.0006);
    put(eyelets(S, rows, u + 0.05), { color: leather ? '#57555a' : tone(color, 0.3), gloss: 0.6, glossAt: 0.9 }, false);
    sock(leather ? 0.026 : 0.044);
  }

  // Panels and stitching that make the upper read as sewn pieces.
  if (leather) {
    put(both(s => seam(S, [[0.030, s * 0.66], [0.050, s * 0.60], [0.075, s * 0.56], [0.096, s * 0.50], [0.104, s * 0.36], [0.104, s * 0.14]])), thread, false);
    put(both(s => seam(S, [[0.050, s * 0.60], [0.056, s * 0.78], [0.052, s * 0.98]])), thread, false);
  } else {
    const guard = z => 0.60 * smooth(0.150, 0.112, z), wing = z => mix(0.93, 0.46, smooth(-0.036, 0.052, z));
    put([...both(s => panel(S, 0.100, 0.1575, z => s * Math.max(0.02, guard(z)), s * 0.995, 0.0018, 18))], { color: trim, side: THREE.DoubleSide });
    put([seam(S, [[0.100, 0.98], [0.101, 0.7], [0.112, 0.58], [0.128, 0.40], [0.139, 0.2], [0.142, 0], [0.139, -0.2], [0.128, -0.40], [0.112, -0.58], [0.101, -0.7], [0.100, -0.98]], 0.0012, 0.0022)], thread, false);
    put(both(s => panel(S, -0.034, 0.060, z => s * (wing(z) - 0.10 * smooth(-0.034, 0.03, z)), z => s * Math.min(0.985, wing(z) + 0.075), 0.0020, 20)), { color: accent, side: THREE.DoubleSide }, true, 0.0008);
    put(S.tab(high ? 0.074 : 0.072, 0.105), { color: shoe.tab || accent, side: THREE.DoubleSide }, true, 0.0008);
    put(both(s => seam(S, [[0.040, s * 0.42], [0.062, s * 0.42], [0.086, s * 0.42], [0.106, s * 0.34], [0.110, s * 0.16], [0.110, 0]])), thread, false);
  }
  return out;
}

// How far the shoe opens, so a stronger leg gets a slightly bigger shoe.
export const shoeSize = leg => 1.12 * Math.max(1, (leg * 0.4 + 0.004) / 0.0365);
