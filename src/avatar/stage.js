import * as THREE from 'three';
import { Character } from './character';
import { POSES, blendPose } from './poses';
import { SCENES } from './options';
import { dress } from './wardrobe';
import { mix, clamp } from './geometry';
import { paintFace } from './face';

// ---- textures -----------------------------------------------------------
const cache = new Map();
const picture = src => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src; });
const canvasTexture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), c); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; };

function loadTexture(w, ready) {
  const key = w.plaid ? 'plaid' : w.camo ? 'camo' : w.badge ? `badge${w.badge}` : w.tip ? `tip${w.tip}` : w.front;
  if (cache.has(key)) return cache.get(key);
  let t;
  if (w.plaid) { t = canvasTexture(128, 128, g => { g.fillStyle = '#e8e4da'; g.fillRect(0, 0, 128, 128); g.globalAlpha = 0.55; g.fillStyle = '#1c1c1e'; [0, 64].forEach(p => { g.fillRect(p, 0, 34, 128); g.fillRect(0, p, 128, 34); }); g.globalAlpha = 1; g.fillStyle = '#b8b3a8'; g.fillRect(48, 0, 3, 128); g.fillRect(0, 48, 128, 3); }); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
  else if (w.camo) t = canvasTexture(512, 512, g => { let s = 5; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; g.fillStyle = '#6d5b41'; g.fillRect(0, 0, 512, 512); ['#43412c', '#2b2620', '#8c7a58'].forEach(c => { g.fillStyle = c; for (let i = 0; i < 46; i += 1) { g.beginPath(); const x = r() * 512, y = r() * 512; for (let k = 0; k < 4; k += 1) g.ellipse(x + r() * 46, y + r() * 30, 10 + r() * 26, 7 + r() * 13, r() * 3, 0, 7); g.fill(); } }); });
  else if (w.badge) t = canvasTexture(256, 168, g => { g.fillStyle = '#fff'; g.font = '800 150px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(w.badge, 128, 90); });
  else if (w.tip) t = canvasTexture(8, 256, g => { g.fillStyle = w.tip[0]; g.fillRect(0, 0, 8, 256); g.fillStyle = w.tip[1]; g.fillRect(0, 0, 8, 112); g.fillStyle = 'rgba(20,16,24,.45)'; g.fillRect(0, 111, 8, 2); });
  else {
    const h = w.fit ? 1024 : 768;
    t = canvasTexture(1536, h, (g, c) => {
      g.fillStyle = w.color; g.fillRect(0, 0, 1536, h);
      Promise.all([picture(w.front), w.back ? picture(w.back) : null]).then(([a, b]) => { g.drawImage(a, 0, 0, 768, c.height); if (b) g.drawImage(b, 768, 0, 768, c.height); t.needsUpdate = true; ready?.(); }).catch(() => {});
    });
  }
  cache.set(key, t);
  return t;
}

const sceneOf = id => SCENES.find(s => s.id === id) || SCENES[0];

function platform(ink) {
  const group = new THREE.Group();
  const ring = canvasTexture(1024, 1024, g => {
    g.translate(512, 512); g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 5; [496, 372].forEach(r => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); });
    g.font = '600 58px Inter, Arial, sans-serif'; g.textAlign = 'center'; const text = 'TWENTY3  ·  WEAR YOUR WORLD  ·  '.repeat(2); for (let i = 0; i < text.length; i += 1) { g.save(); g.rotate(i / text.length * Math.PI * 2); g.fillText(text[i], 0, -412); g.restore(); }
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.47, 72), new THREE.MeshBasicMaterial({ map: ring, transparent: true, opacity: 0.72, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.001; disc.renderOrder = -2; group.add(disc);
  const soft = canvasTexture(256, 256, g => { const r = g.createRadialGradient(128, 128, 8, 128, 128, 126); r.addColorStop(0, 'rgba(20,14,12,.62)'); r.addColorStop(0.5, 'rgba(20,14,12,.24)'); r.addColorStop(1, 'rgba(20,14,12,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(0.70, 0.52), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.set(0, 0.002, 0.01); shade.renderOrder = -1; group.add(shade);
  group.userData.disc = disc;
  return group;
}

// ---- the stage ----------------------------------------------------------
export class Stage {
  constructor(holder, { still = false } = {}) {
    this.holder = holder; this.still = still;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    Object.assign(this.renderer.domElement.style, { display: 'block', width: '100%', height: '100%' });
    holder.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
    this.people = []; this.yaw = 0; this.yawTo = 0; this.zoom = 0; this.zoomTo = 0; this.offset = 0; this.focus = 'body';
    this.clock = new THREE.Clock(); this.time = 0; this.blinkAt = 2.4; this.dirty = true;
    this.resize = this.resize.bind(this); this.frame = this.frame.bind(this);
    this.watch = new ResizeObserver(this.resize); this.watch.observe(holder); this.resize(); this.controls();
    this.seen = true; this.look = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; }); this.look.observe(holder);
    this.raf = requestAnimationFrame(this.frame);
  }

  // One person in the middle, or several side by side.
  show(configs) {
    while (this.people.length > configs.length) { const p = this.people.pop(); this.scene.remove(p.root); p.dispose(); }
    configs.forEach((cfg, i) => {
      let p = this.people[i];
      if (!p) { p = new Character(w => loadTexture(w)); this.people[i] = p; this.scene.add(p.root); }
      const pose = POSES[cfg.pose] || POSES.relaxed, moving = p.poseId && p.poseId !== cfg.pose && !this.still;
      if (moving) p.move = { from: p.pose, to: pose, t: 0 };
      p.poseId = cfg.pose;
      p.update(cfg, dress(cfg), moving ? p.pose : (p.move ? p.pose : pose));
      p.root.position.x = (i - (configs.length - 1) / 2) * 0.74;
    });
    this.setScene(configs[0].scene, configs.length);
  }

  setScene(id, count = 1) {
    const s = sceneOf(id), key = `${s.ink}${count}`;
    if (key !== this.floorKey) {
      this.floorKey = key; if (this.floor) { this.scene.remove(this.floor); this.floor.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); }
      this.floor = new THREE.Group(); for (let i = 0; i < count; i += 1) { const f = platform(s.ink); f.position.x = (i - (count - 1) / 2) * 0.74; f.scale.setScalar(count > 1 ? 0.76 : 1); this.floor.add(f); } this.scene.add(this.floor);
    }
    this.sceneId = s.id;
  }

  setFocus(focus) { this.focus = focus; this.zoomTo = focus === 'head' ? 1 : 0; if (focus === 'head') this.yawTo = Math.round(this.yawTo / (Math.PI * 2)) * Math.PI * 2 + 0.28; }
  turn(by) { this.yawTo += by; }

  controls() {
    const el = this.renderer.domElement, touches = new Map(); let x = 0, spread = 0;
    el.style.touchAction = 'pan-y'; el.style.cursor = 'grab';
    const down = e => { touches.set(e.pointerId, e); el.setPointerCapture(e.pointerId); x = e.clientX; spread = 0; el.style.cursor = 'grabbing'; };
    const move = e => {
      if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, e);
      if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (spread) this.zoomTo = clamp(this.zoomTo + (d - spread) / 220); spread = d; return; }
      this.yawTo += (e.clientX - x) * 0.0095; x = e.clientX;
    };
    const up = e => { touches.delete(e.pointerId); spread = 0; el.style.cursor = 'grab'; };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    if (!this.still) el.addEventListener('wheel', e => { e.preventDefault(); this.zoomTo = clamp(this.zoomTo - e.deltaY * 0.0012); }, { passive: false });
  }

  resize() { const w = this.holder.clientWidth || 1, h = this.holder.clientHeight || 1; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  place(camera = this.camera, zoom = this.zoom) {
    const p = this.people[0]; if (!p) return;
    // Room for a tall person is kept, so a change of height can be seen.
    const tall = Math.max(...this.people.map(q => Math.max(q.height, (1.74 + q.m.legs) * 1.07))), wide = this.people.length > 1 ? 0.74 * this.people.length + 0.35 : 0.98;
    const t = Math.tan(camera.fov * Math.PI / 360), full = Math.max((tall + 0.26) / 2 / t, wide / 2 / t / camera.aspect), near = Math.max(0.30 / t, 0.24 / t / camera.aspect);
    const headY = (1.462 + p.m.legs + 0.115) * p.root.scale.x;
    const d = mix(full, near, zoom), y = mix(tall / 2 + 0.035, headY, zoom ** 0.8);
    camera.position.set(0, y + mix(0.10, 0.0, zoom), d); camera.lookAt(0, y, 0);
  }

  frame() {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(this.clock.getDelta(), 0.05); if (!this.seen || document.hidden || !this.people.length) return;
    this.time += dt; const t = this.time, k = 1 - Math.exp(-dt * 7);
    this.yaw += (this.yawTo - this.yaw) * k; this.zoom += (this.zoomTo - this.zoom) * k;
    if (t > this.blinkAt + 0.13) this.blinkAt = t + 1.8 + Math.random() * 3.2;
    this.people.forEach((p, i) => {
      if (p.move) { p.move.t = Math.min(1, p.move.t + dt / 0.55); const e = p.move.t < 1 ? 1 - (1 - p.move.t) ** 3 : 1; p.pose = blendPose(p.move.from, p.move.to, e); p.buildLimbs(); p.applyPose(p.pose); if (p.move.t >= 1) { p.pose = p.move.to; p.move = null; } }
      p.root.rotation.y = this.yaw + (this.people.length > 1 ? (i ? -0.16 : 0.16) : 0); p.tick(t + i * 1.9, dt, t > this.blinkAt);
    });
    this.place(); this.renderer.render(this.scene, this.camera);
  }

  // A finished picture with the brand on it, ready to share.
  async snapshot({ name, line }) {
    const W = 1080, H = 1350, s = sceneOf(this.sceneId), ratio = this.renderer.getPixelRatio();
    const cam = this.camera.clone(); cam.aspect = W / H; cam.updateProjectionMatrix(); this.place(cam, this.zoom);
    this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false); this.renderer.render(this.scene, cam);
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const bg = g.createRadialGradient(W / 2, H * 0.4, 60, W / 2, H * 0.5, H * 0.75); s.stops.forEach((v, i) => bg.addColorStop(i / 2, v)); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.drawImage(this.renderer.domElement, 0, 0);
    this.renderer.setPixelRatio(ratio); this.resize();
    g.fillStyle = s.ink; g.textAlign = 'left'; g.font = '500 46px "Cormorant Garamond", serif'; g.fillText('TWENTY3', 54, 84); g.font = '500 20px Inter, Arial, sans-serif'; g.fillText(`Styled by ${name}`, 54, H - 78); g.globalAlpha = 0.72; g.fillText(line.length > 84 ? `${line.slice(0, 82)}…` : line, 54, H - 48);
    return new Promise(resolve => c.toBlob(resolve, 'image/png'));
  }

  dispose() { cancelAnimationFrame(this.raf); this.watch.disconnect(); this.look.disconnect(); this.people.forEach(p => p.dispose()); this.renderer.dispose(); this.renderer.domElement.remove(); }
}

// Small pictures of each hairstyle, drawn once on the visitor's own character.
export async function hairThumbs(styles, cfg, each) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setSize(168, 168, false);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 10), p = new Character(w => loadTexture(w)); scene.add(p.root);
  try {
    for (const [id] of styles) {
      await new Promise(done => { setTimeout(done, 16); });
      p.update({ ...cfg, hair: id, headwear: 'none', eyewear: 'none', pose: 'relaxed', body: { ...cfg.body, height: 0.5, legs: 0.5 }, hairTips: 'none' }, { top: null, jacket: null, bottom: null, shoes: null }); p.root.rotation.y = 0.42; p.tick(0, 0, false);
      const y = 1.605; cam.position.set(0, y, 1.70); cam.lookAt(0, y, 0); r.render(scene, cam);
      if (each(id, r.domElement.toDataURL('image/webp', 0.85)) === false) break;
    }
  } finally { p.dispose(); r.dispose(); r.forceContextLoss(); }
}
export function faceCrop(cfg, box) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; paintFace(c, cfg);
  const o = document.createElement('canvas'); o.width = 168; o.height = 112; o.getContext('2d').drawImage(c, ...box, 0, 0, 168, 112); return o.toDataURL('image/webp', 0.85);
}
