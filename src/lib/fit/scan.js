// Reads one person out of a photo: 33 joints with depth, their outline, and a
// rounded surface for the body. All of it happens on the visitor's own device.
const J = { nose: 0, earL: 7, earR: 8, mouthL: 9, mouthR: 10, shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16, piL: 17, piR: 18, inL: 19, inR: 20, thL: 21, thR: 22, hiL: 23, hiR: 24, knL: 25, knR: 26, anL: 27, anR: 28 };
const MAX = 1280, GRID = 480;

let model = null;
export function loadScanner() {
  model ||= (async () => {
    const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
    return PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks('/mediapipe-wasm'), {
      baseOptions: { modelAssetPath: '/models/pose_landmarker_lite.task', delegate: 'CPU' }, runningMode: 'IMAGE', numPoses: 2, outputSegmentationMasks: true, minPoseDetectionConfidence: 0.4,
    });
  })().catch(error => { model = null; throw error; });
  return model;
}

export class ScanError extends Error {}
const pictureOf = src => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new ScanError('This picture could not be opened. Try a JPG or PNG photo.')); i.src = src; });
const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// Every look goes in as the same square: the model fails when sizes change.
const SQUARE = 768; let frame = null;
async function read(canvas, x, y, w, h, again = true) {
  frame ||= sheet(SQUARE, SQUARE); const k = SQUARE / Math.max(w, h), ox = (SQUARE - w * k) / 2, oy = (SQUARE - h * k) / 2, pen = frame.getContext('2d'); pen.fillStyle = '#8a8a8a'; pen.fillRect(0, 0, SQUARE, SQUARE); pen.drawImage(canvas, x, y, w, h, ox, oy, w * k, h * k);
  const scanner = await loadScanner(); let found; try { found = scanner.detect(frame); } catch { model = null; if (again) return read(canvas, x, y, w, h, false); throw new ScanError('The body scan stopped working on this device. Reload the page and try again.'); }
  const size = p => { const xs = p.map(q => q.x), ys = p.map(q => q.y); return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)); }, people = found.landmarks.length, best = found.landmarks.reduce((a, p, i) => (a < 0 || size(p) > size(found.landmarks[a]) ? i : a), -1);
  const m = best >= 0 && found.segmentationMasks?.[best], out = best < 0 ? null : { people, points: found.landmarks[best].map(p => ({ x: x + (p.x * SQUARE - ox) / k, y: y + (p.y * SQUARE - oy) / k, z: (-p.z * SQUARE) / k, v: p.visibility ?? 1 })), mask: m ? { data: m.getAsFloat32Array().slice(), w: m.width, h: m.height, box: [x - ox / k, y - oy / k, SQUARE / k, SQUARE / k] } : null };
  found.segmentationMasks?.forEach(v => v.close?.()); return out;
}

function blur(src, w, h, r, times = 2) {
  let a = src, b = new Float32Array(src.length); if (a === src) a = Float32Array.from(src);
  for (let t = 0; t < times; t += 1) for (const across of [true, false]) {
    const n = across ? w : h, lines = across ? h : w, step = across ? 1 : w, line = across ? w : 1;
    for (let j = 0; j < lines; j += 1) {
      let sum = 0; const at = i => a[j * line + Math.min(n - 1, Math.max(0, i)) * step];
      for (let i = -r; i <= r; i += 1) sum += at(i);
      for (let i = 0; i < n; i += 1) { b[j * line + i * step] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
    }
    [a, b] = [b, a];
  }
  return a;
}

const median = list => { const s = [...list].sort((a, b) => a - b); return s[s.length >> 1]; };

export async function scanPhoto(src, tell = () => {}) {
  tell('Opening your photo'); const [picture] = await Promise.all([pictureOf(src), loadScanner().catch(() => { throw new ScanError('The body scan could not load. Check your connection and try again.'); })]);
  const k = Math.min(1, MAX / Math.max(picture.naturalWidth, picture.naturalHeight)), w = Math.round(picture.naturalWidth * k), h = Math.round(picture.naturalHeight * k);
  if (Math.min(w, h) < 200) throw new ScanError('This photo is too small to scan. Please use a larger one.');
  const canvas = sheet(w, h), pen = canvas.getContext('2d', { willReadFrequently: true }); pen.drawImage(picture, 0, 0, w, h);
  tell('Finding your joints'); await new Promise(r => setTimeout(r, 30));
  let found = await read(canvas, 0, 0, w, h);
  if (!found) throw new ScanError('We could not find a person in this photo. Use a clear photo with your head and body in view.');
  // A second, closer look at the person alone is more exact than the first.
  const sure = found.points.filter(p => p.v > 0.3), xs = sure.map(p => p.x), ys = sure.map(p => p.y), bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys), pad = Math.max(bw, bh) * 0.22;
  const x0 = Math.max(0, Math.min(...xs) - pad), y0 = Math.max(0, Math.min(...ys) - pad), x1 = Math.min(w, Math.max(...xs) + pad), y1 = Math.min(h, Math.max(...ys) + pad), people = found.people;
  if (found.people === 1 && (x1 - x0) * (y1 - y0) < w * h * 0.8) { const closer = await read(canvas, x0, y0, x1 - x0, y1 - y0); if (closer && Math.min(closer.points[J.shL].v, closer.points[J.shR].v) > 0.5) found = closer; }
  const P = found.points, inside = p => p.x > -w * 0.02 && p.x < w * 1.02 && p.y > -h * 0.02 && p.y < h * 1.02, sees = (...ids) => ids.every(i => P[i].v > 0.45 && inside(P[i]));
  if (P[J.shL].v < 0.5 || P[J.shR].v < 0.5 || !inside(P[J.shL]) || !inside(P[J.shR])) throw new ScanError('Both shoulders need to be in the photo. Step back a little and try again.');

  tell('Shaping your body in 3D'); await new Promise(r => setTimeout(r, 30));
  const s = GRID / Math.max(w, h), gw = Math.max(8, Math.round(w * s)), gh = Math.max(8, Math.round(h * s)), mask = new Float32Array(gw * gh);
  if (found.mask) { const m = found.mask, [bx, by, mw, mh] = m.box; for (let y = 0; y < gh; y += 1) for (let x = 0; x < gw; x += 1) { const u = ((x + 0.5) / s - bx) / mw, v = ((y + 0.5) / s - by) / mh; if (u >= 0 && u < 1 && v >= 0 && v < 1) mask[y * gw + x] = m.data[Math.min(m.h - 1, Math.floor(v * m.h)) * m.w + Math.min(m.w - 1, Math.floor(u * m.w))]; } }
  const body = { x: (P[J.shL].x + P[J.shR].x) / 2, y: (P[J.shL].y + P[J.shR].y) / 2 }, hips = sees(J.hiL, J.hiR) || (P[J.hiL].v > 0.3 && P[J.hiR].v > 0.3);
  const across = P[J.shR].x - P[J.shL].x, flat = Math.abs(across), wide = Math.hypot(across, P[J.shR].y - P[J.shL].y, (P[J.shR].z - P[J.shL].z) * 0.6);
  const torso = Math.hypot((P[J.hiL].x + P[J.hiR].x) / 2 - body.x, (P[J.hiL].y + P[J.hiR].y) / 2 - body.y);
  if (flat < torso * 0.36) throw new ScanError('You are standing side-on here. Face the camera, or turn your back to it, so the clothes can be placed properly.');
  // One centimetre in this photo, from the shoulders and checked with the back.
  const turned = Math.min(1, Math.max(0, (torso * 0.70 - flat) / (torso * 0.3))), cm = hips ? (wide / 36) * (1 - 0.35 - 0.3 * turned) + (torso / 50) * (0.35 + 0.3 * turned) : wide / 36;

  // Distance from the outline gives the body its roundness.
  const far = 1e5, d = new Float32Array(gw * gh); for (let i = 0; i < d.length; i += 1) d[i] = mask[i] > 0.5 ? far : 0;
  const near = (i, j, c) => { if (d[j] + c < d[i]) d[i] = d[j] + c; };
  for (let y = 0; y < gh; y += 1) for (let x = 0; x < gw; x += 1) { const i = y * gw + x; if (!d[i]) continue; if (x) near(i, i - 1, 1); if (y) { near(i, i - gw, 1); if (x) near(i, i - gw - 1, 1.414); if (x < gw - 1) near(i, i - gw + 1, 1.414); } }
  for (let y = gh - 1; y >= 0; y -= 1) for (let x = gw - 1; x >= 0; x -= 1) { const i = y * gw + x; if (!d[i]) continue; if (x < gw - 1) near(i, i + 1, 1); if (y < gh - 1) { near(i, i + gw, 1); if (x < gw - 1) near(i, i + gw + 1, 1.414); if (x) near(i, i + gw - 1, 1.414); } }
  const R = 13 * cm * s; for (let i = 0; i < d.length; i += 1) { const t = 1 - Math.min(1, d[i] / R); d[i] = d[i] ? 13 * cm * Math.sqrt(1 - t * t) * 0.85 : 0; }
  const depth = blur(d, gw, gh, Math.max(1, Math.round(1.6 * cm * s)));

  const scan = { canvas, w, h, P, J, cm, grid: { w: gw, h: gh, s }, mask, depth, back: across > 0, hips, legs: hips && (sees(J.anL, J.anR) || sees(J.knL, J.knR)), feet: sees(J.anL, J.anR), people, sees };
  readColours(scan, pen); return scan;
}

// Light of the photo, and which parts of the person belong in front of the clothes:
// the head, hair over the shoulders, hands and bare forearms.
function readColours(scan, pen) {
  const { w, h, P, cm, grid, mask } = scan, { w: gw, h: gh, s } = grid, small = sheet(gw, gh), g = small.getContext('2d', { willReadFrequently: true }); g.drawImage(pen.canvas, 0, 0, gw, gh);
  const px = g.getImageData(0, 0, gw, gh).data, lum = new Float32Array(gw * gh);
  for (let i = 0; i < lum.length; i += 1) lum[i] = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255;
  const patch = (x, y, r, need = 0.6) => { const out = [[], [], []], q = Math.max(1, Math.round(r * s)), cx = Math.round(x * s), cy = Math.round(y * s); for (let b = -q; b <= q; b += 1) for (let a = -q; a <= q; a += 1) { const X = cx + a, Y = cy + b; if (X < 0 || Y < 0 || X >= gw || Y >= gh || mask[Y * gw + X] < need) continue; for (let c = 0; c < 3; c += 1) out[c].push(px[(Y * gw + X) * 4 + c]); } return out[0].length > 2 ? out.map(median) : null; };
  const tone = c => { const l = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114 + 12; return [c[0] / l, c[2] / l, l]; }, unlike = (a, b) => { const p = tone(a), q = tone(b); return Math.hypot((p[0] - q[0]) * 1.4, (p[1] - q[1]) * 1.1, Math.log(p[2] / q[2]) * 0.22); };
  const { nose, earL, earR, mouthL, mouthR, shL, shR, elL, elR, wrL, wrR, inL, inR, piL, piR, hiL, hiR } = scan.J, mid = (a, b) => ({ x: (P[a].x + P[b].x) / 2, y: (P[a].y + P[b].y) / 2 });
  const ears = mid(earL, earR), mouth = mid(mouthL, mouthR), chest = mid(shL, shR), hip = mid(hiL, hiR), up = { x: ears.x - chest.x, y: ears.y - chest.y }, ul = Math.hypot(up.x, up.y) || 1; up.x /= ul; up.y /= ul;
  const down = Math.max(10.5 * cm, (mouth.x - ears.x) * -up.x + (mouth.y - ears.y) * -up.y + 4.6 * cm), side = Math.max(9.2 * cm, Math.hypot(P[earL].x - P[earR].x, P[earL].y - P[earR].y) * 0.62);
  const cloth = patch(chest.x + (hip.x - chest.x) * 0.45, chest.y + (hip.y - chest.y) * 0.45, 7 * cm) || [128, 128, 128], hair = patch(ears.x + up.x * 11 * cm, ears.y + up.y * 11 * cm, 3 * cm, 0.8);
  const face = scan.back ? null : patch(P[nose].x, P[nose].y + 0.6 * cm, 1.8 * cm), front = new Float32Array(gw * gh), lock = new Float32Array(gw * gh), limbs = [new Float32Array(gw * gh), new Float32Array(gw * gh)];
  const long = hair && unlike(hair, cloth) > 0.24 && (!face || unlike(hair, face) > 0.12);
  const line = (x, y, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))); return [Math.hypot(x - a.x - dx * t, y - a.y - dy * t), t]; };
  const arms = [[shL, elL, wrL, inL, piL], [shR, elR, wrR, inR, piR]].map(([o, e, r, i, p]) => { const tip = mid(i, p); tip.x += (tip.x - P[r].x) * 0.7; tip.y += (tip.y - P[r].y) * 0.7; const seen = P[r].v > 0.4, own = seen && patch((P[r].x + mid(i, p).x) / 2, (P[r].y + mid(i, p).y) / 2, 2 * cm, 0.4); return { o: { x: P[o].x + (P[e].x - P[o].x) * 0.55, y: P[o].y + (P[e].y - P[o].y) * 0.55 }, e: P[e], r: P[r], tip, seen, skin: own && (!face || unlike(own, face) < 0.22) ? own : face || own }; });
  for (let y = 0; y < gh; y += 1) for (let x = 0; x < gw; x += 1) {
    const i = y * gw + x, m = mask[i]; if (m < 0.2) continue; const X = (x + 0.5) / s, Y = (y + 0.5) / s, c = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]], dx = X - ears.x, dy = Y - ears.y, v = -(dx * up.x + dy * up.y), u = dx * -up.y + dy * up.x;
    if (v < 0 ? v > -26 * cm && Math.abs(u) < 17 * cm : (u / side) ** 2 + (v / down) ** 2 < 1) front[i] = m;
    else if (long && Math.abs(u) < 21 * cm && v > 0 && v < 46 * cm && unlike(c, hair) < 0.085) lock[i] = m;
    arms.forEach((a, n) => {
      if (!a.seen) return; const [hand] = line(X, Y, a.r, a.tip), [fore] = line(X, Y, a.e, a.r), [upper] = line(X, Y, a.o, a.e), same = a.skin ? unlike(c, a.skin) : 1;
      // Bare skin is taken to its own edge; a covered arm falls back to its shape.
      if (hand < 6.4 * cm ? same < 0.21 || hand < 2.2 * cm : (fore < 5.6 * cm && same < 0.19) || fore < 3.6 * cm || (upper < 5.6 * cm && same < 0.17)) limbs[n][i] = m;
    });
  }
  // Hair counts only where it hangs from the head.
  const next = []; for (let i = 0; i < front.length; i += 1) if (front[i]) next.push(i);
  while (next.length) { const i = next.pop(); for (const j of [i - 1, i + 1, i + gw]) if (j > 0 && j < lock.length && lock[j] && !front[j]) { front[j] = lock[j]; next.push(j); } }
  const clean = m => blur(blur(m, gw, gh, 1, 1).map(v => (v > 0.42 ? 1 : 0)), gw, gh, 1, 1);
  scan.front = clean(front); scan.limbs = limbs.map(clean);
  // How bright and how warm the photo is where the person stands, and the soft
  // shadows across them, so new cloth sits in the same light.
  let sum = 0, n = 0; const seen = [0, 0, 0]; for (let i = 0; i < lum.length; i += 9) { const v = lum[i]; if (v > 0.35) { n += 1; for (let c = 0; c < 3; c += 1) seen[c] += px[i * 4 + c]; } sum += v; }
  const mean = sum / Math.ceil(lum.length / 9), t = (seen[0] + seen[1] + seen[2]) / 3 || 1, warm = seen.map(v => 1 + Math.max(-0.14, Math.min(0.14, (n ? v / t : 1) - 1)) * 0.55), level = Math.min(1.04, Math.max(0.62, 0.72 + mean * 0.55));
  scan.light = warm.map(v => v * level);
  const wide = Math.max(2, Math.round(9 * cm * s)), fine = Math.max(1, Math.round(2.2 * cm * s)), wm = blur(mask, gw, gh, wide), wl = blur(lum.map((v, i) => v * mask[i]), gw, gh, wide), fm = blur(mask, gw, gh, fine), fl = blur(lum.map((v, i) => v * mask[i]), gw, gh, fine);
  scan.shade = lum.map((v, i) => { const a = wl[i] / Math.max(wm[i], 0.05), b = fl[i] / Math.max(fm[i], 0.05); return mask[i] < 0.05 ? 1 : Math.min(1.12, Math.max(0.80, 1 + ((b + 0.12) / (a + 0.12) - 1) * 0.35)); });
  scan.size = [w, h];
}
