import * as THREE from 'three';

// One garment on its hanger as a solid piece you can turn. The front and back
// pictures are laid over a soft, rounded body whose thickness follows the shape
// of the cloth. The cloth has folds, a weave and studio light of its own, so it
// answers to the light as it turns, the way fabric does.
const COLS = 192, ROWS = 240, THICK = 0.075, REACH = 0.105, BODY = 0.075, SPAN = 0.3, HALF = 0.625, ROOM = 1.2;
const picture = src => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src; });

// What each piece is made of. weave: 0 jersey, 1 pique, 2 twill, 3 leather, 4 plain.
// fold: how deep its own folds are. flat: 1 when the picture has no light in it yet.
const CLOTH = {
  leather: { weave: 3, fold: 0.0030, flat: 0, grain: 0.13, shine: 1, sheen: 0 },
  denim: { weave: 2, fold: 0.0034, flat: 0, grain: 0.22, shine: 0.05, sheen: 0.25 },
  twill: { weave: 2, fold: 0.0040, flat: 0, grain: 0.22, shine: 0.06, sheen: 0.3 },
  wool: { weave: 2, fold: 0.0060, flat: 0.25, grain: 0.2, shine: 0.1, sheen: 0.6 },
  shirt: { weave: 4, fold: 0.0060, flat: 0.25, grain: 0.2, shine: 0.05, sheen: 0.3 },
  track: { weave: 0, fold: 0.0036, flat: 0.1, grain: 0.14, shine: 0.12, sheen: 0.35 },
  fleece: { weave: 0, fold: 0.0052, flat: 0.15, grain: 0.24, shine: 0, sheen: 0.8 },
  jersey: { weave: 0, fold: 0.0078, flat: 0.35, grain: 0.2, shine: 0.02, sheen: 0.5 },
  polo: { weave: 1, fold: 0.0125, flat: 1, grain: 0.26, shine: 0.03, sheen: 0.55 },
};
const MADE = [[/jacket-wrap/, 'leather'], [/denim/, 'denim'], [/cargo|barrel/, 'twill'], [/script-wide|top-21/, 'wool'], [/longsleeve/, 'fleece'], [/top-3[0-3]/, 'track'], [/top-(7|8|20)\b|xxiii-(blue|orange|pink|skyblue|yellow)/, 'polo'], [/top-(1|2|3|4|5|25|26|27|28|29)\b/, 'shirt']];
const clothOf = src => CLOTH[(MADE.find(([name]) => name.test(src)) || [0, 'jersey'])[1]];
const LOWER = /cargo|barrel|denim|script-wide|top-21/;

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
function carryOn(w, h, cloth) {
  const full = Uint8Array.from(cloth), low = (x, y) => { for (let q = -6; q <= 6; q += 1) if (cloth[(y + q) * w + x] && !cloth[(y + q + 1) * w + x]) return true; return false; };
  for (let x = 12; x < w - 12; x += 1) for (let y = 12; y < h - 12; y += 1) {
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

// How deep the cloth is at every point: nothing at the outline, full in the middle.
function depths(image, top) {
  const w = COLS + 1, h = ROWS + 1, W = COLS * FINE + 1, H = ROWS * FINE + 1, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0, W, H);
  const data = g.getImageData(0, 0, W, H).data, cloth = new Uint8Array(W * H), alpha = new Float32Array(w * h), z = new Float32Array(w * h);
  for (let i = 0; i < W * H; i += 1) cloth[i] = data[i * 4 + 3] > 140 ? 1 : 0;
  const full = carryOn(W, H, cloth), within = reach(W, H, full), beyond = reach(W, H, full.map(v => 1 - v));
  const line = blur(within.map((v, i) => (v - beyond[i]) / FINE - (v ? 0.25 : -0.25)), W, H, 2, 1);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x, I = y * FINE * W + x * FINE; alpha[i] = data[I * 4 + 3] / 255;
    // Below nothing it leans past the middle, so front and back meet exactly along the outline.
    // A wide part, like the chest, is fuller than a sleeve or a leg.
    const d = line[I], t = Math.min(1, d / (REACH * COLS)), wide = Math.min(1, Math.max(0, d) / (SPAN * COLS));
    z[i] = d < 0 ? Math.max(-0.04, d * THICK * 2.6 / (REACH * COLS)) : THICK * (1 - (1 - t) ** 2.6) + BODY * Math.sin(wide * Math.PI / 2) ** 2;
  }
  // Smoothed inside only; at the outline it stays exact.
  for (let y = 0; y < h; y += 1) { const flat = Math.min(1, Math.max(0, (y / (h - 1) - top + 0.012) / 0.012)); for (let x = 0; x < w; x += 1) z[y * w + x] *= flat; } // the hook is only wire
  const smooth = blur(z, w, h, 3, 2); for (let i = 0; i < w * h; i += 1) { const k = Math.min(1, Math.max(0, z[i] / 0.05)); smooth[i] = z[i] + (smooth[i] - z[i]) * k; }
  // Points beside the outline are moved onto it, so the edge is a clean line and not steps.
  const dx = new Float32Array(w * h), dy = new Float32Array(w * h), inset = new Float32Array(w * h * 2);
  for (let y = 2; y < h - 2; y += 1) for (let x = 2; x < w - 2; x += 1) {
    const I = y * FINE * W + x * FINE, d = line[I]; if (d < -3 || d > 7 || y / h < top) continue;
    const gx = (line[I + 2] - line[I - 2]) / 2, gy = (line[I + 2 * W] - line[I - 2 * W]) / 2, g = Math.max(0.3, gx * gx + gy * gy), i = y * w + x, by = 1.8 * Math.min(1, (7 - d) / 7) / g;
    inset[i * 2] = gx * by / COLS; inset[i * 2 + 1] = -gy * by / ROWS; if (Math.abs(d) > 0.8) continue;
    dx[i] = -d * gx / g; dy[i] = -d * gy / g; smooth[i] = 0;
  }
  return { z: smooth, dx, dy, inset, soft: blur(alpha, w, h, 4, 2), w, h };
}

const vertexShader = `
  attribute vec3 smoothNormal; attribute float crease; attribute vec2 inset; uniform float side, lining;
  varying float vDeep; varying float vCrease; varying vec2 vUv; varying vec3 vN; varying vec3 vBase;
  void main() { vUv = uv + inset * lining; vDeep = position.z * side; vCrease = crease; vN = normal; vBase = smoothNormal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const fragmentShader = `
  varying float vDeep; varying float vCrease; varying vec2 vUv; varying vec3 vN; varying vec3 vBase;
  uniform sampler2D map; uniform mat3 turn; uniform float side, lining, top, flatness, grain, shine, sheen; uniform int weave;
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
  // A wide soft box to the left, a weaker one to the right, white wall, warm floor.
  float light(vec3 n) { float key = max(0.0, (dot(n, normalize(vec3(-0.62, 0.50, 0.62))) + 0.22) / 1.22), fill = max(0.0, dot(n, normalize(vec3(0.85, 0.12, 0.5)))), room = 0.5 + 0.5 * n.y; return 0.30 + 0.62 * key + 0.17 * fill + 0.13 * room; }
  float gloss(vec3 n, float k) { vec3 a = normalize(normalize(vec3(-0.62, 0.50, 0.62)) + vec3(0, 0, 1)), b = normalize(normalize(vec3(0.85, 0.2, 0.5)) + vec3(0, 0, 1)); return pow(max(dot(n, a), 0.0), k) + 0.45 * pow(max(dot(n, b), 0.0), k); }
  void main() {
    vec4 c = texture2D(map, vUv);
    float cloth = smoothstep(top - 0.006, top + 0.006, 1.0 - vUv.y), open = lining * cloth;
    if (c.a < mix(0.03, 0.3, open) || vDeep < mix(-1.0, -0.003, open)) discard;
    float solid = smoothstep(0.3, 0.7, c.a); c = mix(c, vec4(c.rgb / max(c.a, 0.001) * solid, solid), open);
    if (!gl_FrontFacing) { if (cloth < 0.5) discard; gl_FragColor = vec4(c.rgb * 0.42 * (0.7 + 0.3 * noise(vUv * 300.0)), c.a) * lining; return; }
    // Folds the camera already caught, read back from the photo.
    vec2 e = vec2(1.0, 0.8) * 0.007; vec2 wide = vec2(bright(vUv + vec2(e.x, 0), 3.0) - bright(vUv - vec2(e.x, 0), 3.0), bright(vUv + vec2(0, e.y), 3.0) - bright(vUv - vec2(0, e.y), 3.0));
    wide *= 1.0 - smoothstep(0.05, 0.13, length(wide)); // a print is not a fold
    vec2 slope = clamp(wide, -0.16, 0.16) * (1.0 - flatness) * 1.1;
    vec2 p = vUv * vec2(1.0, 1.25) * (weave == 3 ? 560.0 : weave == 1 ? 270.0 : 260.0); p += (vec2(noise(vUv * 26.0), noise(vUv * 26.0 + 9.0)) - 0.5) * 1.6;
    float clear = 1.0 - smoothstep(0.16, 0.36, max(length(dFdx(p)), length(dFdy(p)))), h = thread(p), q = 0.22;
    slope += vec2(thread(p + vec2(q, 0)) - h, thread(p + vec2(0, q)) - h) / q * 0.20 * grain * clear * cloth;
    vec3 n = normalize(vN), base = normalize(vBase); n = normalize(n - vec3(side * slope.x, slope.y, 0.0) * cloth); n = normalize(turn * n);
    vec3 was = normalize(mix(base * vec3(side, 1.0, side), vec3(0.0, 0.0, 1.0), flatness));
    float lit = light(n) / light(was); lit = mix(1.0, lit, cloth);
    // Creases hold shadow. So do the edges, where the cloth rolls away.
    float shut = 1.0 - 0.30 * smoothstep(0.1, 1.5, -vCrease) * (0.4 + 0.6 * flatness); shut *= mix(1.0, 0.80 + 0.20 * smoothstep(0.0, 0.045, vDeep), flatness * 0.8 + 0.2);
    float yarn = (noise(vUv * vec2(900.0, 260.0)) + noise(vUv * vec2(240.0, 1000.0)) - 1.0) * 0.055 + (hash(floor(vUv * vec2(1500.0, 1875.0))) - 0.5) * 0.035 + (noise(vUv * 9.0) - 0.5) * 0.05 * flatness; if (weave == 3) yarn *= 0.35;
    float l = lit * mix(1.0, shut, cloth) * (1.0 + (yarn + (h - 0.5) * 0.14 * clear * grain) * cloth);
    l = min(l, 1.0) + max(l - 1.0, 0.0) * 0.8; l = 1.0 - (1.0 - l) * (1.0 - 0.52 * smoothstep(0.35, 0.95, dot(c.rgb, vec3(0.3, 0.5, 0.2)))); // light cloth lights its own folds
    vec3 col = c.rgb; float dark = 1.0 - smoothstep(0.0, 0.35, dot(col, vec3(0.33)));
    col = mix(col, col * vec3(0.945, 0.94, 0.93) + 0.012, flatness);   // no dye is as pure as a screen colour
    col = pow(max(col, 0.0), vec3(1.0 + 0.22 * clamp(1.0 - l, -0.5, 0.8))) * l;
    float edge = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.6); col += c.a * cloth * sheen * (0.10 * edge * (0.35 + 0.65 * light(n)) + 0.055 * dark * max(0.0, l - 0.55));
    col += c.a * cloth * shine * ((gloss(n, 26.0) - gloss(was, 26.0)) * 0.20 + max(0.0, gloss(n, 90.0) - gloss(was, 90.0)) * 0.22 * h);
    gl_FragColor = vec4(clamp(col, 0.0, c.a), c.a);
  }`;

// Light runs evenly over cloth, so the way it faces is evened out between neighbouring points.
function even(normal, w, h) {
  const of = k => blur(Float32Array.from({ length: w * h }, (_, i) => normal.array[i * 3 + k]), w, h, 2, 2), x = of(0), y = of(1), z = of(2);
  for (let i = 0; i < w * h; i += 1) { const l = Math.hypot(x[i], y[i], z[i]) || 1; normal.setXYZ(i, x[i] / l, y[i] / l, z[i] / l); }
}
function sheet(image, field, side, cloth, lower) {
  // The back is the same body seen from behind, so both halves share one outline.
  const from = i => side > 0 ? i : i - i % field.w + field.w - 1 - i % field.w;
  const g = new THREE.PlaneGeometry(1, HALF * 2, COLS, ROWS), p = g.attributes.position, at = g.attributes.uv, z = i => field.z[from(i)], f = folds(field.w, field.h, lower, side > 0 ? 3 : 8);
  for (let i = 0; i < p.count; i += 1) { const dx = field.dx[from(i)] * side / COLS, dy = field.dy[from(i)] / ROWS; p.setXYZ(i, p.getX(i) + dx, p.getY(i) - dy * HALF * 2, z(i)); at.setXY(i, at.getX(i) + dx, at.getY(i) - dy); }
  g.computeVertexNormals(); even(g.attributes.normal, field.w, field.h); const plain = g.attributes.normal.clone();
  for (let i = 0; i < p.count; i += 1) p.setZ(i, z(i) + f[i] * cloth.fold * Math.min(1, Math.max(0, z(i) - 0.006) / 0.05));
  g.computeVertexNormals(); even(g.attributes.normal, field.w, field.h); g.setAttribute('smoothNormal', plain); g.setAttribute('crease', new THREE.BufferAttribute(f, 1));
  // The edge of a photo is dark or pale from what was behind it. Seen from the side, the cloth just inside it is used.
  const inset = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i += 1) { inset[i * 2] = field.inset[from(i) * 2] * side; inset[i * 2 + 1] = field.inset[from(i) * 2 + 1]; } g.setAttribute('inset', new THREE.BufferAttribute(inset, 2));
  if (side < 0) { g.rotateY(Math.PI); for (let i = 0; i < plain.count; i += 1) plain.setXYZ(i, -plain.getX(i), plain.getY(i), -plain.getZ(i)); }
  const map = new THREE.Texture(image); map.colorSpace = THREE.NoColorSpace; map.premultiplyAlpha = true; map.anisotropy = 8; map.needsUpdate = true;
  // The inside is drawn first and never covers the outside.
  return [THREE.BackSide, THREE.FrontSide].map(face => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: map }, side: { value: side }, lining: { value: 0 }, top: { value: lower ? 0.112 : 0.068 }, turn: { value: new THREE.Matrix3() }, weave: { value: cloth.weave }, flatness: { value: cloth.flat }, grain: { value: cloth.grain }, shine: { value: cloth.shine }, sheen: { value: cloth.sheen } }, vertexShader, fragmentShader, side: face, depthWrite: face === THREE.FrontSide, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.renderOrder = face === THREE.FrontSide ? 1 : 0; return m; });
}
function shadow({ soft, w, h }) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h);
  for (let i = 0; i < w * h; i += 1) { d.data[i * 4] = 54; d.data[i * 4 + 1] = 44; d.data[i * 4 + 2] = 32; d.data[i * 4 + 3] = soft[i] * 255; }
  g.putImageData(d, 0, 0); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.NoColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, HALF * 2), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.2, depthWrite: false })); m.position.set(0.018, -0.026, -0.4); m.renderOrder = -1; return m;
}
const drop = o => { o.geometry.dispose(); (o.material.uniforms?.map.value || o.material.map)?.dispose(); o.material.dispose(); };

export class Hanger {
  constructor(onFace, onSpin) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.canvas = this.renderer.domElement; this.canvas.className = 'rack-3d'; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(11, 1 / (HALF * 2), 1, 20);
    this.camera.position.z = HALF * ROOM / Math.tan(5.5 * Math.PI / 180); this.piece = new THREE.Group(); this.scene.add(this.piece); this.onFace = onFace; this.onSpin = onSpin; this.spinning = ''; this.pitch = 0; this.tip = 0; this.yaw = 0; this.to = 0; this.speed = 0; this.frame = this.frame.bind(this);
  }
  // Loads the two pictures and hangs the piece. Resolves to false if another was asked for meanwhile.
  async show(front, back) {
    const turn = this.turnId = (this.turnId || 0) + 1, [a, b] = await Promise.all([picture(front), picture(back)]);
    if (turn !== this.turnId || this.gone) return false;
    this.clear(); const cloth = clothOf(front), lower = LOWER.test(front), f = depths(a, lower ? 0.112 : 0.068); this.shade = shadow(f); this.scene.add(this.shade); this.piece.add(...sheet(a, f, 1, cloth, lower), ...sheet(b, f, -1, cloth, lower));
    this.stop(); this.yaw = 0; this.to = 0; this.speed = 0; this.pitch = 0; this.tip = 0; this.facing = false; this.draw(); return true;
  }
  clear() { [...this.piece.children].forEach(o => { this.piece.remove(o); drop(o); }); if (this.shade) { this.scene.remove(this.shade); drop(this.shade); this.shade = null; } }
  size(width) { const w = Math.round(width * ROOM); if (w > 1 && w !== this.w) { this.w = w; this.renderer.setSize(w, Math.round(w * HALF * 2), false); this.draw(); } }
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
    const open = THREE.MathUtils.smoothstep(1 - Math.abs(Math.cos(this.yaw)), 0.02, 0.10); this.piece.updateMatrix(); this.piece.children.forEach(({ material: { uniforms: u } }) => { u.lining.value = open; u.turn.value.setFromMatrix4(this.piece.matrix); });
    const back = Math.cos(this.yaw) < 0; if (back !== this.facing) { this.facing = back; this.onFace(back); }
    this.renderer.render(this.scene, this.camera);
  }
  dispose() { this.gone = true; cancelAnimationFrame(this.raf); this.clear(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.canvas.remove(); }
}
