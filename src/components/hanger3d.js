import * as THREE from 'three';

// One garment on its hanger as a solid piece you can turn. The front and back
// pictures are laid over a soft, rounded body whose thickness follows the shape
// of the cloth, so facing you it is the same picture and from the side it has depth.
const COLS = 80, ROWS = 100, THICK = 0.075, REACH = 0.105, HALF = 0.625, ROOM = 1.2;
const picture = src => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src; });

// How deep the cloth is at every point: nothing at the edge, full in the middle.
function depths(image) {
  const w = COLS + 1, h = ROWS + 1, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h).data, alpha = new Float32Array(w * h), far = new Float32Array(w * h);
  for (let i = 0; i < w * h; i += 1) { alpha[i] = data[i * 4 + 3] / 255; far[i] = alpha[i] > 0.6 ? 1e3 : 0; }
  const near = (i, x, y, dx, dy, d) => { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= w || b >= h) return d; far[i] = Math.min(far[i], far[b * w + a] + d); return d; };
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const i = y * w + x; near(i, x, y, -1, 0, 1); near(i, x, y, 0, -1, 1); near(i, x, y, -1, -1, 1.414); near(i, x, y, 1, -1, 1.414); }
  for (let y = h - 1; y >= 0; y -= 1) for (let x = w - 1; x >= 0; x -= 1) { const i = y * w + x; near(i, x, y, 1, 0, 1); near(i, x, y, 0, 1, 1); near(i, x, y, 1, 1, 1.414); near(i, x, y, -1, 1, 1.414); }
  // The outer row of points leans past the middle, so front and back close along the seams.
  let z = far.map(d => { const t = Math.min(1, Math.max(0, d - 1.5) / (REACH * COLS)); return THICK * Math.sqrt(1 - (1 - t) ** 2); });
  const blur = (from, times, keep) => { let a = from; for (let n = 0; n < times; n += 1) { const b = new Float32Array(a.length); for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { let s = 0, k = 0; for (let q = -1; q <= 1; q += 1) for (let p = -1; p <= 1; p += 1) { const X = x + p, Y = y + q; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += a[Y * w + X]; k += 1; } } b[y * w + x] = keep && !from[y * w + x] ? 0 : s / k; } a = b; } return a; };
  z = blur(z, 3, true);
  for (let i = 0; i < w * h; i += 1) z[i] -= far[i] < 1 ? 0.012 : Math.max(0, 0.008 - far[i] * 0.003);
  return { z, soft: blur(alpha, 4), w, h };
}

const vertexShader = 'varying vec2 vUv; varying vec3 vN; varying vec3 vFlat; void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vFlat = normalize(normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// Facing you, the light is the light in the photo. Turning only adds the difference.
const fragmentShader = 'uniform sampler2D map; uniform float side; uniform float lining; varying vec2 vUv; varying vec3 vN; varying vec3 vFlat; void main() { vec4 c = texture2D(map, vUv); if (c.a < 0.03) discard; if (!gl_FrontFacing) { gl_FragColor = vec4(c.rgb * 0.74, c.a) * lining; return; } vec3 l = normalize(vec3(-0.42, 0.42, 0.80)); float now = dot(normalize(vN), l), then = dot(normalize(vFlat) * vec3(side, 1.0, side), l); float d = clamp(now - then, -0.7, 0.5); c.rgb = c.rgb * (1.0 + min(d, 0.0) * 0.62) + c.a * max(d, 0.0) * 0.10; gl_FragColor = c; }';

function sheet(image, field, side) {
  const g = new THREE.PlaneGeometry(1, HALF * 2, COLS, ROWS), p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) p.setZ(i, field.z[i]);
  g.computeVertexNormals(); if (side < 0) g.rotateY(Math.PI);
  const map = new THREE.Texture(image); map.colorSpace = THREE.NoColorSpace; map.premultiplyAlpha = true; map.anisotropy = 8; map.needsUpdate = true;
  // The inside is drawn first and never covers the outside.
  return [THREE.BackSide, THREE.FrontSide].map(face => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: map }, side: { value: side }, lining: { value: 0 } }, vertexShader, fragmentShader, side: face, depthWrite: face === THREE.FrontSide, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.renderOrder = face === THREE.FrontSide ? 1 : 0; return m; });
}
function shadow({ soft, w, h }) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h);
  for (let i = 0; i < w * h; i += 1) { d.data[i * 4] = 54; d.data[i * 4 + 1] = 44; d.data[i * 4 + 2] = 32; d.data[i * 4 + 3] = soft[i] * 255; }
  g.putImageData(d, 0, 0); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.NoColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, HALF * 2), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.2, depthWrite: false })); m.position.set(0.018, -0.026, -0.4); m.renderOrder = -1; return m;
}
const drop = o => { o.geometry.dispose(); (o.material.uniforms?.map.value || o.material.map)?.dispose(); o.material.dispose(); };

export class Hanger {
  constructor(onFace) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.canvas = this.renderer.domElement; this.canvas.className = 'rack-3d'; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(11, 1 / (HALF * 2), 1, 20);
    this.camera.position.z = HALF * ROOM / Math.tan(5.5 * Math.PI / 180); this.piece = new THREE.Group(); this.scene.add(this.piece); this.onFace = onFace; this.yaw = 0; this.to = 0; this.speed = 0; this.frame = this.frame.bind(this);
  }
  // Loads the two pictures and hangs the piece. Resolves to false if another was asked for meanwhile.
  async show(front, back) {
    const turn = this.turnId = (this.turnId || 0) + 1, [a, b] = await Promise.all([picture(front), picture(back)]);
    if (turn !== this.turnId || this.gone) return false;
    this.clear(); const f = depths(a); this.shade = shadow(f); this.scene.add(this.shade); this.piece.add(...sheet(a, f, 1), ...sheet(b, depths(b), -1));
    this.yaw = 0; this.to = 0; this.speed = 0; this.facing = false; this.draw(); return true;
  }
  clear() { [...this.piece.children].forEach(o => { this.piece.remove(o); drop(o); }); if (this.shade) { this.scene.remove(this.shade); drop(this.shade); this.shade = null; } }
  size(width) { const w = Math.round(width * ROOM); if (w > 1 && w !== this.w) { this.w = w; this.renderer.setSize(w, Math.round(w * HALF * 2), false); this.draw(); } }
  drag(by) { this.speed = 0; this.held = true; this.to += by; this.wake(); }
  // Let go: it keeps the speed of the hand and slows down by itself.
  release(speed = 0) { this.held = false; this.speed = Math.max(-9, Math.min(9, speed)); this.wake(); }
  flip() { this.speed = 0; this.to = (Math.round(this.to / Math.PI) + 1) * Math.PI; this.wake(); }
  wake() { if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); } }
  frame(now) {
    const dt = Math.min(0.05, Math.max(0, now - this.last) / 1000); this.last = now;
    if (!this.held) { this.to += this.speed * dt; this.speed *= Math.exp(-dt * 4.2); }
    this.yaw += (this.to - this.yaw) * (1 - Math.exp(-dt * (this.held ? 22 : 7))); this.draw();
    const rest = !this.held && Math.abs(this.speed) < 0.02 && Math.abs(this.to - this.yaw) < 0.002;
    this.raf = rest || this.gone ? 0 : requestAnimationFrame(this.frame);
  }
  draw() {
    this.piece.rotation.y = this.yaw; if (this.shade) this.shade.scale.x = Math.max(0.16, Math.abs(Math.cos(this.yaw)));
    // The inside of the cloth is only seen from an angle, never around the edge of the picture.
    const open = THREE.MathUtils.smoothstep(1 - Math.abs(Math.cos(this.yaw)), 0.02, 0.10); this.piece.children.forEach(o => { o.material.uniforms.lining.value = open; });
    const back = Math.cos(this.yaw) < 0; if (back !== this.facing) { this.facing = back; this.onFace(back); }
    this.renderer.render(this.scene, this.camera);
  }
  dispose() { this.gone = true; cancelAnimationFrame(this.raf); this.clear(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.canvas.remove(); }
}
