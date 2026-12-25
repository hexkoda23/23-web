import * as THREE from 'three';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Reads a [[t, value], ...] table with smooth steps between the entries.
export const curve = table => t => {
  if (t <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i += 1) {
    if (t <= table[i][0]) return mix(table[i - 1][1], table[i][1], smooth(table[i - 1][0], table[i][0], t));
  }
  return table[table.length - 1][1];
};

// Skins a list of rings ({ c, x, z, rx, rz, p }) into a closed tube. Every ring
// is a front half and a back half, so garments can carry a front and a back
// print side by side in one texture.
export function loft(rings, { seg = 36, uv, ripple, gap, cut, caps } = {}) {
  const half = Math.round(seg / 2), row = 2 * (half + 1);
  const pos = [], uvs = [], index = [];
  const n = rings.length;
  rings.forEach((r, j) => {
    const t = j / (n - 1), p = 2 / (r.p || 2);
    for (let side = 0; side < 2; side += 1) {
      for (let i = 0; i <= half; i += 1) {
        const a = i / half, th = side ? -a * Math.PI : Math.PI * (1 - a);
        const co = Math.cos(th), si = Math.sin(th);
        const nx = Math.sign(co) * Math.abs(co) ** p, nz = Math.sign(si) * Math.abs(si) ** p;
        const m = ripple ? ripple(t, th) : 1;
        const front = r.front && !side ? r.front * Math.exp(-((Math.abs(nx) - 0.45) ** 2) / 0.09) : 0;
        pos.push(
          r.c.x + r.x.x * nx * r.rx * m + r.z.x * (nz * r.rz * m + front),
          r.c.y + r.x.y * nx * r.rx * m + r.z.y * (nz * r.rz * m + front),
          r.c.z + r.x.z * nx * r.rx * m + r.z.z * (nz * r.rz * m + front),
        );
        const flat = (nx + 1) / 2, even = side ? 1 - a : a, across = mix(flat, even, 0.5);
        const q = uv ? uv(t, across, side, r) : [across, t];
        uvs.push(q[0], q[1]);
      }
    }
  });
  const first = rings[0], last = rings[n - 1];
  const along = last.c.clone().sub(first.c);
  const mid = rings[Math.floor(n / 2)];
  const flip = along.dot(mid.z.clone().cross(mid.x)) < 0;
  const tri = (a, b, c) => (flip ? index.push(a, c, b) : index.push(a, b, c));
  for (let j = 0; j < n - 1; j += 1) {
    for (let side = 0; side < 2; side += 1) {
      for (let i = 0; i < half; i += 1) {
        if ((gap || cut) && !side) {
          const middle = Math.cos(Math.PI * (1 - (i + 0.5) / half));
          if (gap && Math.abs(middle) < gap(j / (n - 1))) continue;
          if (cut && cut((rings[j].y + rings[j + 1].y) / 2, middle)) continue;
        }
        const a = j * row + side * (half + 1) + i, b = a + 1, c = a + row, d = c + 1;
        tri(a, b, c); tri(b, d, c);
      }
    }
  }
  if (caps) {
    [[0, first, true], [n - 1, last, false]].forEach(([j, r, start]) => {
      if (caps === 'end' && start) return;
      const center = pos.length / 3; pos.push(r.c.x, r.c.y, r.c.z); uvs.push(uvs[j * row * 2], uvs[j * row * 2 + 1]);
      for (let i = 0; i < row - 1; i += 1) { if (i === half) continue; const a = j * row + i; if (start) tri(center, a + 1, a); else tri(center, a, a + 1); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const N = g.attributes.normal;
  const weld = (a, b) => {
    const v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
    N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z);
  };
  for (let j = 0; j < n; j += 1) { weld(j * row + half, j * row + half + 1); weld(j * row, j * row + row - 1); }
  return g;
}

// Rings along a bent path (arms, legs, fingers, strands of hair).
export function pathRings(points, radius, { rings = 16, ref = V(0, 0, 1), right = V(1, 0, 0), p } = {}) {
  const line = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const out = [];
  const z = ref.clone();
  let sign = 0;
  for (let j = 0; j <= rings; j += 1) {
    const t = j / rings, c = line.getPoint(t), T = line.getTangent(t).normalize();
    z.addScaledVector(T, -z.dot(T));
    if (z.lengthSq() < 1e-6) z.set(0, 1, 0).addScaledVector(T, -T.y);
    z.normalize();
    const x = T.clone().cross(z).normalize();
    if (!sign) sign = x.dot(right) < 0 ? -1 : 1;
    const r = radius(t);
    out.push({ c, x: x.multiplyScalar(sign), z: z.clone(), rx: r[0], rz: r[1] ?? r[0], p, y: c.y });
  }
  return out;
}
export const tube = (points, radius, opts = {}) => loft(pathRings(points, radius, opts), opts);

export function merge(list) {
  const geos = list.filter(Boolean);
  let vertices = 0, indices = 0;
  geos.forEach(g => { vertices += g.attributes.position.count; indices += g.index.count; });
  const pos = new Float32Array(vertices * 3), nor = new Float32Array(vertices * 3), uv = new Float32Array(vertices * 2), idx = new Uint32Array(indices);
  let v = 0, k = 0;
  geos.forEach(g => {
    pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, v * 2);
    const a = g.index.array;
    for (let i = 0; i < a.length; i += 1) idx[k + i] = a[i] + v;
    v += g.attributes.position.count; k += a.length;
    g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

export const blob = (c, rx, ry, rz, detail = 16) => {
  const g = new THREE.SphereGeometry(1, detail, Math.round(detail * 0.75));
  g.scale(rx, ry, rz); g.computeVertexNormals(); g.translate(c.x, c.y, c.z);
  return g;
};
