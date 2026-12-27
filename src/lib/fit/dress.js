import { ScanError } from './scan';

// Turns a garment picture into a curved surface wrapped round the scanned body.
// Everything is worked out in centimetres on the body, then placed in the photo.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, soft = t => { const x = clamp(t); return x * x * (3 - 2 * x); };
const add = (p, q, k = 1) => ({ x: p.x + q.x * k, y: p.y + q.y * k }), sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y }), len = p => Math.hypot(p.x, p.y), unit = p => { const l = len(p) || 1; return { x: p.x / l, y: p.y / l }; }, between = (p, q, t) => ({ x: mix(p.x, q.x, t), y: mix(p.y, q.y, t) });

// The visible half width of cloth of this flat half width hanging round a body
// this deep, and the way points spread along the curve.
function curve(flat, deep) {
  const N = 28, b = Math.min(deep, flat * 0.78); let low = flat * 0.4, high = flat, a = flat;
  const walk = A => { const at = [0]; let sum = 0, px = 0, pz = b; for (let i = 1; i <= N; i += 1) { const q = (i / N) * Math.PI / 2, x = A * Math.sin(q), z = b * Math.cos(q); sum += Math.hypot(x - px, z - pz); at.push(sum); px = x; pz = z; } return at; };
  let at = walk(a); for (let k = 0; k < 14; k += 1) { a = (low + high) / 2; at = walk(a); if (at[N] > flat) high = a; else low = a; }
  const angle = t => { const want = clamp(t) * at[N]; let i = 1; while (i < N && at[i] < want) i += 1; return ((i - 1 + (want - at[i - 1]) / (at[i] - at[i - 1] || 1)) / N) * Math.PI / 2; };
  return { a, b, angle };
}

export async function openPicture(url, trim = 0) {
  const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new ScanError('This piece could not be loaded. Check your connection and try again.')); i.src = url; });
  const w = img.naturalWidth, h = img.naturalHeight, canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), pen = canvas.getContext('2d', { willReadFrequently: true }); pen.drawImage(img, 0, 0);
  const data = pen.getImageData(0, 0, w, h), px = data.data; let alpha = new Uint8ClampedArray(w * h); for (let i = 0; i < alpha.length; i += 1) alpha[i] = px[i * 4 + 3];
  // Some pictures carry a pale rim left over from the studio: shave it off.
  for (let k = 0; k < trim; k += 1) { const n = alpha.slice(); for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const i = y * w + x; if (alpha[i]) n[i] = Math.min(alpha[i], x ? alpha[i - 1] : 0, x < w - 1 ? alpha[i + 1] : 0, y ? alpha[i - w] : 0, y < h - 1 ? alpha[i + w] : 0); } alpha = n; }
  if (trim) { for (let i = 0; i < alpha.length; i += 1) px[i * 4 + 3] = alpha[i]; pen.putImageData(data, 0, 0); }
  return { canvas, w, h, solid: (u, v) => u >= 0 && u <= 1 && v >= 0 && v <= 1 && alpha[Math.min(h - 1, Math.floor(v * h)) * w + Math.min(w - 1, Math.floor(u * w))] > 110 };
}

function sheet(rows, cols, make) {
  const pos = [], uv = [], show = [], index = [];
  for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= cols; j += 1) { const p = make(i / rows, j / cols); pos.push(p.x, p.y, p.z); uv.push(p.u, p.v); show.push(p.show ?? 1); }
  for (let i = 0; i < rows; i += 1) for (let j = 0; j < cols; j += 1) { const a = i * (cols + 1) + j, b = a + 1, c = a + cols + 1, d = c + 1; index.push(a, c, b, b, c, d); }
  return { pos, uv, show, index };
}
// Clothes grow a little to cover what the person already has on, never by much.
const cover = (seen, own, most, spare = 0.8) => (seen > own && seen < own * 2.1 ? Math.min(most, (seen + spare) / own) : 1);
const smooth = (list, r) => list.map((_, i) => { let s = 0, n = 0; for (let k = -r; k <= r; k += 1) { const v = list[Math.min(list.length - 1, Math.max(0, i + k))]; s += v; n += 1; } return s / n; });

export function bodyOf(scan) {
  const { P, J, cm, back, grid, mask, depth } = scan, side = back ? [[J.shL, J.elL, J.wrL, J.hiL, J.knL, J.anL], [J.shR, J.elR, J.wrR, J.hiR, J.knR, J.anR]] : [[J.shR, J.elR, J.wrR, J.hiR, J.knR, J.anR], [J.shL, J.elL, J.wrL, J.hiL, J.knL, J.anL]];
  const [l, r] = side.map(s => s.map(i => P[i])), S = between(l[0], r[0], 0.5), A = unit(sub(r[0], l[0])); let H = between(l[3], r[3], 0.5); if (!scan.hips) H = add(S, { x: -A.y, y: A.x }, 50 * cm);
  const spine = unit(sub(H, S)), long = len(sub(H, S)) / cm, hipLine = unit(sub(r[3], l[3])), B = scan.hips && hipLine.x > 0.5 ? unit(between(A, hipLine, 0.6)) : A;
  const at = (map, p) => { const x = clamp(p.x * grid.s, 0, grid.w - 1.01), y = clamp(p.y * grid.s, 0, grid.h - 1.01), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, k = j * grid.w + i; return mix(mix(map[k], map[k + 1], a), mix(map[k + grid.w], map[k + grid.w + 1], a), b); };
  const facing = clamp(len(sub(r[0], l[0])) / (36 * cm), 0.5, 1), yaw = facing > 0.93 ? 0 : Math.acos(clamp(facing / 0.93, 0, 1)) * Math.sign(l[0].z - r[0].z) * 0.8;
  const armsNear = p => [l, r].some(([s, e, w]) => [[s, e], [e, w]].some(([a, b]) => { const d = sub(b, a), t = clamp(((p.x - a.x) * d.x + (p.y - a.y) * d.y) / (d.x * d.x + d.y * d.y || 1)); return len(sub(p, add(a, d, t))) < 5.5 * cm; }));
  // How far the person reaches from here in this direction, in centimetres.
  const reach = (from, dir, most, arms) => { let d = 0; while (d < most) { const p = add(from, dir, (d + 0.5) * cm); if (at(mask, p) < 0.5) return d; if (arms && armsNear(p)) return 0; d += 0.5; } return most; };
  return {
    cm, l, r, S, H, long, yaw, at, reach, mask, depth,
    // The middle of the body this many centimetres below the shoulders, and its cross line.
    row(y) { const t = clamp(y / long), up = unit(add({ x: A.y, y: -A.x }, spine, -0.6)), c = y < 0 ? add(S, up, -y * cm) : y < long ? add(S, spine, y * cm) : add(H, unit(add(spine, { x: 0, y: 1 }, 0.5)), (y - long) * cm); return { c, a: unit(between(A, B, t)) }; },
  };
}

function place(body, row, ring, q, x, scaleL = 1, scaleR = 1) {
  const a = ring.a * (x < 0 ? scaleL : scaleR) * Math.sin(q), z = ring.b * Math.cos(q), c = Math.cos(body.yaw), s = Math.sin(body.yaw), across = (x < 0 ? -a : a) * c + z * s;
  return { x: row.c.x + row.a.x * across * body.cm, y: row.c.y + row.a.y * across * body.cm, z: (z * c - (x < 0 ? -a : a) * s) * body.cm };
}

// The real end of a sleeve in this picture: all three lines down it must be cloth.
function tip(from, to, inside) { const d = unit(sub(to, from)), side = { x: -d.y * 4.5, y: d.x * 4.5 }, far = len(sub(to, from)); let k = far * 0.6; while (k < far * 1.25 && [0, 1, -1].filter(n => inside(add(add(from, d, k), side, n))).length > 1) k += 0.3; return k > far * 0.72 ? add(from, d, k - 0.6) : to; }

// Old shoulders can stand higher than the new cloth: raise it to meet them.
function lift(body, shape, pic, W, tall) {
  const [tx, ty] = shape.top, over = []; for (const way of [-1, 1]) for (const k of [0.72, 0.86, 1]) { const u = (0.5 - tx) * k; let v = 0; while (v < 0.4 && !pic.solid(0.5 + way * u, v)) v += 0.005; const x = u * W * 0.94 * way, row = body.row(0), from = add(row.c, row.a, x * body.cm), high = body.reach(from, { x: row.a.y, y: -row.a.x }, 16); over.push(high - (3.2 + (ty - v) * tall)); }
  over.sort((a, b) => a - b); return clamp((over[2] + over[3]) / 2 + 0.6, 0, 3.2);
}

function top(body, shape, pic, loose, under) {
  const W = (shape.wide * loose) / shape.body, tall = (shape.long * (1 + (loose - 1) * 0.5)) / (shape.hem || 1), none = shape.sleeve === 'none', longArm = shape.sleeve === 'long';
  const T = shape.top || [0.12, 0.06], Q = shape.pit || [0, 0.4], rise = none ? 0 : lift(body, shape, pic, W, tall), y0 = none ? -8.5 : -3.2 - rise - T[1] * tall, wall = v => (v <= T[1] ? T[0] : v < Q[1] ? mix(T[0], Q[0], (v - T[1]) / (Q[1] - T[1])) : longArm ? Q[0] - 0.012 : (1 - shape.body) / 2 - 0.02), N = 56, HEM = shape.hem || 1;
  // Real edges of the cloth on every row of the picture.
  const half = [], reachL = [], reachR = [];
  for (let i = 0; i <= N; i += 1) {
    const v = clamp((i / N) * HEM, 0.004, HEM - 0.006), limit = none ? 0 : wall(v), edge = way => { let u = 0.5; while (u * 1 > -0.01 && u < 1.01 && Math.abs(u - 0.5) < 0.5 - limit && (pic.solid(u, v) || Math.abs(u - 0.5) < 0.12)) u += way * 0.004; return Math.abs(u - 0.5); };
    const w = none && v < 0.42 ? Math.max(edge(-1), edge(1)) : (edge(-1) + edge(1)) / 2; half.push(w);
  }
  const wide = none ? half : smooth(half, 1), from = Q[1], rings = wide.map((w, i) => { const v = (i / N) * HEM, k = soft((v - T[1] * 0.4) / Math.max(0.12, from - T[1] * 0.4)); return curve(w * W, mix(4.5, 12.5, k) * (0.9 + loose * 0.1)); });
  rings.forEach((g, i) => { const y = y0 + (i / N) * tall * HEM, row = body.row(y); const go = way => { if (i / N * HEM < from) return 1; const d = under ? 0 : body.reach(row.c, { x: row.a.x * way, y: row.a.y * way }, g.a * 2.1, true); return cover(d, g.a, 1.24, 1); }; reachL.push(go(-1)); reachR.push(go(1)); });
  const L = smooth(reachL, 5), R = smooth(reachR, 5);
  const map = (t, v) => { const f = clamp(v / HEM) * N, i = Math.min(N - 1, Math.floor(f)), k = f - i, y = y0 + v * tall, row = body.row(y), one = n => { const over = Math.abs(t) > 1, q = rings[n].angle(over ? 2 - Math.abs(t) : Math.abs(t)); return place(body, row, rings[n], over ? Math.PI - q : q, t, L[n], R[n]); }, a = one(i), b = one(i + 1); return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), half: mix(wide[i], wide[i + 1], k) }; };
  const out = [{ order: 1, limb: -1, ...sheet(64, 40, (i, j) => { const v = i * HEM, t = (j * 2 - 1) * 1.35, past = Math.abs(t) - 1;
    // Above the underarm the cloth runs on beneath the sleeve, so no gap can open.
    if (!none && v < from && past > 0) { const p = map(Math.sign(t), v), far = (past / 0.35) * 5 * (1 - soft((v - T[1]) / ((from - T[1]) * 0.8))), row = body.row(y0 + v * tall), way = Math.sign(t); return { x: p.x + row.a.x * way * far * body.cm, y: p.y + (row.a.y * way * far + far * 0.25) * body.cm, z: p.z - far * 0.5 * body.cm, u: 0.5 + way * (p.half + far / W), v: Math.min(v, HEM - 0.002) }; }
    const p = map(t, v), inner = past > 0 ? 1 - past : Math.abs(t), edge = !none && v < from ? 1 : 0.994; return { ...p, u: 0.5 + Math.sign(t) * inner * p.half * edge, v: Math.min(v, HEM - 0.002) }; }) }];
  // Under a jacket only the front of the shirt shows, so its sleeves are left off.
  if (none || under) return out;

  [-1, 1].forEach((way, n) => {
    const joints = n ? body.r : body.l, flip = u => (way < 0 ? u : 1 - u), pic2 = p => ({ x: p.x / W, y: p.y / tall }), inside = p => { const q = pic2(p); return pic.solid(flip(q.x), q.y) && q.x < wall(q.y) + 0.004; };
    const a = { x: T[0] * W, y: T[1] * tall }, b = { x: Q[0] * W, y: Q[1] * tall }, M = between(a, b, 0.5), bend = shape.elbow && { x: shape.elbow[0] * W, y: shape.elbow[1] * tall }, end = tip(bend || M, { x: shape.cuff[0] * W, y: shape.cuff[1] * tall }, inside), way1 = bend ? len(sub(bend, M)) : 0, all = bend ? way1 + len(sub(end, bend)) : len(sub(end, M));
    const line = s => { if (!bend) return between(M, end, s); const d = s * all; return d < way1 ? between(M, bend, d / way1) : between(bend, end, (d - way1) / (all - way1)); }, K = 22, up = [], low = [];
    const lean = s => { const p = sub(line(Math.min(1, s + 0.16)), line(Math.max(0, s - 0.16))), d = unit(p), perp = { x: -d.y, y: d.x }, start = unit(sub(a, b)); return unit(between(start, perp.x * start.x + perp.y * start.y < 0 ? { x: -perp.x, y: -perp.y } : perp, soft(s * 1.4))); };
    for (let i = 0; i <= K; i += 1) { const s = Math.min(0.985, i / K), c = line(s), d = lean(s), go = k => { let q = 0.5; while (q < 24 && inside(add(c, d, k * q))) q += 0.4; return q; }; up.push(i ? go(1) : len(sub(a, b)) / 2); low.push(i ? go(-1) : len(sub(a, b)) / 2); }
    const U = smooth(up, 1), D = smooth(low, 1); U[0] = up[0]; D[0] = low[0];
    const [sh, el, wr] = joints, first = unit(sub(el, sh)), m = map(way, (T[1] + Q[1]) / 2), d0 = clamp(((m.x - sh.x) * first.x + (m.y - sh.y) * first.y) / body.cm, 2, 16), stop = longArm ? Math.min(d0 + all, 57.5) : Math.min(d0 + all, 28);
    const arm = d => { const f = q => (q < 30 ? between(sh, el, q / 30) : between(el, wr, (q - 30) / 26)); return between(f(d - 3), f(d + 3), 0.5); }, seen = wr.v > 0.35 || !longArm;
    const rows = 34, ring = []; for (let i = 0; i <= rows; i += 1) { const s = i / rows, f = s * K, k = Math.min(K - 1, Math.floor(f)), hu = mix(U[k], U[k + 1], f - k), hd = mix(D[k], D[k + 1], f - k), d = mix(d0, stop, s), c = arm(d), t = unit(sub(arm(d + 2.5), arm(d - 2.5))), nx = way < 0 ? { x: -t.y, y: t.x } : { x: t.y, y: -t.x }, g = curve((hu + hd) / 2, d < 30 ? 6 : 5), out1 = body.reach(c, nx, g.a * 2.1), in1 = body.reach(c, { x: -nx.x, y: -nx.y }, g.a * 2.1); 
      // On the upper arm the inside of the sleeve stays beside the chest, not over it.
      const wallAt = map(way, clamp((d / 50) * (50 / tall) - y0 / tall, T[1], HEM)), room = ((c.x - wallAt.x) * nx.x + (c.y - wallAt.y) * nx.y) / body.cm + 2.5, tuck = clamp(g.a - room, 0, g.a * 1.1) * (1 - soft((d - 25) / 13)) * soft((t.y - 0.35) / 0.4); ring.push({ s, hu, hd, c, nx, g, tuck, o: cover(out1, g.a, 1.45), i: s > 0.45 ? cover(in1, g.a, 1.35) : 1 }); }
    const tucked = smooth(ring.map(r => r.tuck), 2), so = smooth(ring.map(r => r.o), 3), si = smooth(ring.map(r => r.i), 3), bz = smooth(ring.map(r => Math.max(0, body.at(body.depth, r.c) / body.cm - 5)), 3);
    out.push({ order: seen ? 2 : 0, limb: n, ...sheet(rows, 14, (i, j) => {
      const k = Math.round(i * rows), r = ring[k], x = 1 - j * 2, q = r.g.angle(Math.abs(x)), w = (x > 0 ? r.g.a * so[k] : r.g.a * si[k] - tucked[k]) * Math.sin(q), pos = add(r.c, r.nx, Math.sign(x) * w * body.cm), z = (r.g.b * Math.cos(q) + bz[k]) * body.cm, near = map(way, mix(T[1], Q[1], j)), f = soft(r.s / 0.42), art = pic2(add(line(r.s), lean(r.s), x > 0 ? x * r.hu * 0.985 : x * r.hd * 0.985));
      return { x: mix(near.x, pos.x, f), y: mix(near.y, pos.y, f), z: mix(near.z + 0.4 * body.cm, z, f), u: flip(art.x), v: art.y };
    }) });
  });
  return out;
}

function legs(body, shape, pic, loose) {
  const { mid, crotch, half } = shape, cm = body.cm, WAIST = -12.5, FORK = 9, THIGH = 42, END = 91, key = half.map(v => v * loose), N = 60, ringAt = d => (d < 0 ? mix(key[0], key[1], soft((d - WAIST) / -WAIST)) : key[1]), legAt = d => (d < 22 ? mix(key[1] / 2 + 1.5, key[2], soft((d - FORK) / 13)) : d < THIGH ? mix(key[2], key[3], (d - 22) / (THIGH - 22)) : mix(key[3], key[4], (d - THIGH) / (END - THIGH)));
  const out = [];
  [-1, 1].forEach((way, n) => {
    const J = n ? body.r : body.l, [, , , hip, knee, foot0] = J, foot = foot0.v > 0.3 ? foot0 : add(knee, sub(knee, hip), 0.96), leg = d => { const f = q => (q < THIGH ? between(hip, knee, q / THIGH) : between(knee, foot, (q - THIGH) / 40)); return between(f(d - 4), f(d + 4), 0.5); };
    const rows = []; for (let i = 0; i <= N; i += 1) {
      const v = clamp(i / N, 0.004, 0.995), d = v < crotch ? mix(WAIST, FORK, v / crotch) : mix(FORK, END, (v - crotch) / (1 - crotch)), start = mid + way * 0.2; let far = start, near = start; while (far > 0 && far < 1 && pic.solid(far, v)) far += way * 0.004; while ((near - mid) * way > 0 && pic.solid(near, v)) near -= way * 0.004; if (v < crotch) near = mid;
      const y = body.long + d, row = body.row(y), pel = curve(ringAt(d), 10.5), c = leg(d), t = unit(sub(leg(d + 3), leg(d - 3))), across = { x: Math.abs(t.y) * way, y: -t.x * Math.sign(t.y || 1) * way }, tube = curve(legAt(Math.max(FORK, d)), 8), out1 = d < FORK ? body.reach(row.c, { x: row.a.x * way, y: row.a.y * way }, pel.a * 2.1, true) : body.reach(c, across, tube.a * 2.1), a = d < FORK ? pel.a : tube.a, in1 = d > 24 ? body.reach(c, { x: -across.x, y: -across.y }, tube.a * 2.1) : 0;
      rows.push({ v: i / N, d, far, near, row, pel, c, across, tube, o: cover(out1, a, d < FORK ? 1.3 : 1.5), i: cover(in1, tube.a, 1.45) });
    }
    const o = smooth(rows.map(r => r.o), 4), inn = smooth(rows.map(r => r.i), 4), far = smooth(rows.map(r => r.far), 1), near = smooth(rows.map(r => r.near), 1);
    out.push({ order: 0, limb: -1, ...sheet(N, 18, (i, j) => {
      const k = Math.round(i * N), r = rows[k], x = j * 2 - 1, t = Math.max(j, 0.0001) * way, a = place(body, r.row, r.pel, r.pel.angle(j), t, o[k], o[k]), q = r.tube.angle(Math.abs(x)), w = r.tube.a * Math.sin(q) * (x > 0 ? o[k] : inn[k]), b = add(r.c, r.across, Math.sign(x) * w * cm), f = soft((r.d - FORK) / 17);
      return { x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), z: mix(a.z, r.tube.b * Math.cos(q) * cm, f), u: mix(near[k], far[k], j), v: clamp(r.v, 0.002, 0.998) };
    }) });
  });
  return out;
}

export async function dress(scan, body, part, loose = 1, under = false) {
  if (scan.back && !part.back) throw new ScanError('This photo shows your back, and we only have the front of this piece. Use a photo facing the camera.');
  if (part.kind === 'legs' && !scan.legs) throw new ScanError('Trousers need a photo that shows your legs, at least down to the knees.');
  const pic = await openPicture(scan.back ? part.back : part.front, part.shape.trim || 0), pieces = part.kind === 'legs' ? legs(body, part.shape, pic, loose) : top(body, under ? { ...part.shape, wide: Math.min(50, part.shape.wide * 0.8) } : part.shape, pic, loose, under);
  return { pic, neck: !scan.back && part.shape.neck, layer: part.layer, pieces };
}
