import * as THREE from 'three';
import { Character } from './character';
import { POSES, blendPose } from './poses';
import { sceneOf } from './options';
import { dress } from './wardrobe';
import { mix, clamp } from './geometry';
import { paintFace } from './face';
import { Cinema } from './cinema';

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


// The words round each person's feet. The floor lights them.
const mark = () => canvasTexture(1024, 1024, g => {
  g.translate(512, 512); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 5; [496, 372].forEach(r => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); });
  g.font = '600 58px Inter, Arial, sans-serif'; g.textAlign = 'center'; const text = 'TWENTY3  ·  WEAR YOUR WORLD  ·  '.repeat(2); for (let i = 0; i < text.length; i += 1) { g.save(); g.rotate(i / text.length * Math.PI * 2); g.fillText(text[i], 0, -412); g.restore(); }
});
const isPhone = () => window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;

// ---- the stage ----------------------------------------------------------
export class Stage {
  constructor(holder, { still = false } = {}) {
    this.holder = holder; this.still = still;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    Object.assign(this.renderer.domElement.style, { display: 'block', position: 'absolute' });
    holder.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20); this.camera.layers.enable(1);
    this.cinema = new Cinema(this.renderer, this.scene, { open: still, phone: isPhone() }); this.ring = mark(); this.slow = 0; this.beat = -70;
    this.people = []; this.yaw = 0; this.yawTo = 0; this.zoom = 0; this.zoomTo = 0; this.focus = 'body';
    this.pitch = 0; this.pitchTo = 0; this.low = 0; this.lowTo = 0; this.speed = 0; this.spinning = false; this.held = 0;
    this.clock = new THREE.Clock(); this.time = 0; this.blinkAt = 2.4; this.dirty = true;
    this.resize = this.resize.bind(this); this.frame = this.frame.bind(this);
    this.watch = new ResizeObserver(this.resize); this.watch.observe(holder); if (!still) this.watch.observe(holder.parentElement); this.resize(); this.controls();
    this.seen = true; this.look = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; }); this.look.observe(holder);
    this.raf = requestAnimationFrame(this.frame);
  }

  // One person in the middle, or several side by side.
  show(configs, scene) {
    this.slow = 0; this.beat = Math.min(this.beat, -12); // building clothes is not a slow frame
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
    this.setScene(scene || configs[0].scene);
  }

  setScene(id) {
    const s = sceneOf(id), many = this.people.length > 1;
    this.cinema.setScene(s, this.people.map(p => ({ x: p.root.position.x, scale: many ? 0.76 : 1, tall: p.height })), this.ring); this.sceneId = s.id;
  }

  // The whole person, their face, or their shoes.
  setFocus(focus) {
    this.focus = focus; this.zoomTo = focus === 'body' ? 0 : 1; this.pitchTo = focus === 'feet' ? 0.30 : 0; this.speed = 0;
    const front = Math.round(this.yawTo / (Math.PI * 2)) * Math.PI * 2;
    if (focus === 'body') { if (this.zoom > 0.2) this.yawTo = front; return; }
    // From far away the camera goes straight there; it never sweeps past the other end.
    this.lowTo = focus === 'feet' ? 1 : 0; if (this.zoom < 0.2) this.low = this.lowTo;
    this.yawTo = front + (focus === 'feet' ? 0.62 : 0.28);
  }
  turn(by) { this.speed = 0; this.yawTo += by; }
  spin(on) { this.spinning = on; this.speed = 0; }
  // In full view one finger also tilts, so the page behind no longer scrolls.
  setFull(on) { this.full = on; this.renderer.domElement.style.touchAction = on ? 'none' : 'pan-y'; if (!on) { this.spinning = false; this.pitchTo = 0; } }

  controls() {
    const el = this.renderer.domElement, touches = new Map(); let x = 0, y = 0, at = 0, spread = 0;
    el.style.touchAction = 'pan-y'; el.style.cursor = 'grab';
    const down = e => {
      // A finger the browser never reported as lifted must not turn this drag into a pinch.
      if (e.isPrimary) touches.clear();
      touches.set(e.pointerId, e); this.held = touches.size; try { el.setPointerCapture(e.pointerId); } catch { /* the pointer has already gone */ }
      x = e.clientX; y = e.clientY; at = e.timeStamp; spread = 0; this.speed = 0; el.style.cursor = 'grabbing';
    };
    const move = e => {
      if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, e);
      if (touches.size > 1) { const [a, b] = [...touches.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (spread && !this.still) this.zoomTo = clamp(this.zoomTo + (d - spread) / 220); spread = d; return; }
      const by = (e.clientX - x) * 0.0095, dt = Math.max(e.timeStamp - at, 1) / 1000; this.yawTo += by; this.speed = mix(this.speed, by / dt, 0.4);
      if (!this.still && (this.full || e.pointerType === 'mouse')) this.pitchTo = Math.min(0.95, Math.max(-0.10, this.pitchTo + (e.clientY - y) * 0.006));
      x = e.clientX; y = e.clientY; at = e.timeStamp;
    };
    const up = e => {
      if (!touches.delete(e.pointerId)) return; this.held = touches.size; spread = 0; el.style.cursor = 'grab';
      const last = [...touches.values()][0]; if (last) { x = last.clientX; y = last.clientY; this.speed = 0; }
      if (e.type !== 'pointerup' || e.timeStamp - at > 90) this.speed = 0; this.speed = Math.min(9, Math.max(-9, this.speed));
    };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => el.addEventListener(type, up));
    if (!this.still) el.addEventListener('wheel', e => { e.preventDefault(); this.zoomTo = clamp(this.zoomTo - e.deltaY * 0.0012); }, { passive: false });
  }

  // The people are framed by the holder. The set around them fills the whole stage
  // behind the title and the buttons, so the picture has no visible edge.
  resize() {
    const box = this.holder, w = box.clientWidth || 1, h = box.clientHeight || 1, el = this.renderer.domElement, room = this.still ? null : box.parentElement;
    const W = room?.clientWidth || w, H = room?.clientHeight || h, x = room ? box.offsetLeft : 0, y = room ? box.offsetTop : 0;
    Object.assign(el.style, { left: `${-x}px`, top: `${-y}px`, width: `${W}px`, height: `${H}px` });
    this.renderer.setSize(W, H, false); this.cinema.resize(el.width, el.height); this.camera.aspect = w / h; this.camera.setViewOffset(w, h, -x, -y, W, H);
  }

  // Watches how fast frames arrive. A slow device gets fewer pixels first, then
  // fewer effects, so the character always turns smoothly. A steady 30 a second is
  // a phone saving its battery, not a slow one, so that is left alone.
  keepUp(gap) {
    if (gap > 0.25) { this.slow = 0; this.beat = 0; return; }
    this.beat += 1; if (this.beat < 20) return; this.slow += gap;
    if (this.beat < 65) return;
    const each = this.slow / 46; this.slow = 0; this.beat = 0; if (each < 0.038) return;
    const ratio = this.renderer.getPixelRatio();
    if (ratio > 1.3) this.renderer.setPixelRatio(Math.max(1.25, ratio * 0.75)); else if (this.cinema.level < 3) this.cinema.ease(); else return;
    this.resize();
  }

  place(camera = this.camera, zoom = this.zoom, pitch = this.pitch) {
    const p = this.people[0]; if (!p) return;
    // Room for a tall person is kept, so a change of height can be seen.
    const tall = Math.max(...this.people.map(q => Math.max(q.height, (1.74 + q.m.legs) * 1.07))), wide = this.people.length > 1 ? 0.74 * this.people.length + 0.35 : 0.98;
    const t = Math.tan(camera.fov * Math.PI / 360), floor = this.still ? 0.17 : this.holder.clientHeight < 480 ? 0.06 : 0.20, full = Math.max((tall + 0.26 + floor) / 2 / t, wide / 2 / t / camera.aspect), near = Math.max(0.30 / t, mix(0.24, 0.30, this.low) / t / camera.aspect);
    const closeY = mix((1.462 + p.m.legs + 0.115) * p.root.scale.x, 0.045, this.low);
    const d = mix(full, near, zoom), y = mix(tall / 2 + 0.035 - floor / 2, closeY, zoom ** 0.8), up = pitch + mix(0.10, 0, zoom) / d;
    camera.position.set(0, y + Math.sin(up) * d, Math.cos(up) * d); camera.lookAt(0, y, 0);
  }

  frame() {
    this.raf = requestAnimationFrame(this.frame);
    const gap = this.clock.getDelta(), dt = Math.min(gap, 0.05); if (!this.seen || document.hidden || !this.people.length) return; this.keepUp(gap);
    this.time += dt; const t = this.time, k = 1 - Math.exp(-dt * 7);
    // A flick keeps turning and settles; "spin" turns until it is stopped.
    if (!this.held) { this.yawTo += this.speed * dt; this.speed *= Math.exp(-dt * 4.2); if (this.spinning) this.yawTo += dt * 0.85; }
    this.yaw += (this.yawTo - this.yaw) * k; this.pitch += (this.pitchTo - this.pitch) * k; this.low += (this.lowTo - this.low) * k; this.zoom += (this.zoomTo - this.zoom) * k;
    if (t > this.blinkAt + 0.13) this.blinkAt = t + 1.8 + Math.random() * 3.2;
    this.people.forEach((p, i) => {
      if (p.move) { p.move.t = Math.min(1, p.move.t + dt / 0.55); const e = p.move.t < 1 ? 1 - (1 - p.move.t) ** 3 : 1; p.pose = blendPose(p.move.from, p.move.to, e); p.buildLimbs(); p.applyPose(p.pose); if (p.move.t >= 1) { p.pose = p.move.to; p.move = null; } }
      p.root.rotation.y = this.yaw + (this.people.length > 1 ? (i ? -0.16 : 0.16) : 0); p.tick(t + i * 1.9, dt, t > this.blinkAt);
    });
    this.place(); this.cinema.render(this.camera, t);
  }

  // A finished picture with the brand on it, ready to share.
  async snapshot({ name, line }) {
    const W = 1080, H = 1350, s = sceneOf(this.sceneId), ratio = this.renderer.getPixelRatio();
    const cam = this.camera.clone(); cam.clearViewOffset(); cam.aspect = W / H; cam.updateProjectionMatrix(); if (this.focus === 'feet') this.place(cam, 0, 0); else this.place(cam);
    this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false); this.cinema.resize(W, H); this.cinema.render(cam, this.time, true);
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const bg = g.createRadialGradient(W / 2, H * 0.4, 60, W / 2, H * 0.5, H * 0.75); s.stops.forEach((v, i) => bg.addColorStop(i / 2, v)); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.drawImage(this.renderer.domElement, 0, 0);
    this.renderer.setPixelRatio(ratio); this.resize();
    g.fillStyle = s.ink; g.textAlign = 'left'; g.font = '500 46px "Cormorant Garamond", serif'; g.fillText('TWENTY3', 54, 84); g.font = '500 20px Inter, Arial, sans-serif'; g.fillText(`Styled by ${name}`, 54, H - 78); g.globalAlpha = 0.72; g.fillText(line.length > 84 ? `${line.slice(0, 82)}…` : line, 54, H - 48);
    return new Promise(resolve => c.toBlob(resolve, 'image/png'));
  }

  dispose() { cancelAnimationFrame(this.raf); this.watch.disconnect(); this.look.disconnect(); this.people.forEach(p => p.dispose()); this.cinema.dispose(); this.ring.dispose(); this.renderer.dispose(); this.renderer.domElement.remove(); }
}

// Small pictures drawn once on the visitor's own character. draw(id) dresses the
// character and returns where the camera stands.
async function drawEach(ids, each, draw) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setSize(200, 200, false);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 10); cam.layers.enable(1); const p = new Character(w => loadTexture(w)); scene.add(p.root);
  try {
    for (const id of ids) {
      await new Promise(done => { setTimeout(done, 16); });
      const { turn, from, to } = draw(p, id); p.root.rotation.y = turn; p.tick(0, 0, false);
      cam.position.set(...from); cam.lookAt(...to); r.render(scene, cam);
      if (each(id, r.domElement.toDataURL('image/webp', 0.88)) === false) break;
    }
  } finally { p.dispose(); r.dispose(); r.forceContextLoss(); }
}
const bare = { headwear: 'none', eyewear: 'none', pose: 'relaxed', hairTips: 'none' };
export const hairThumbs = (styles, cfg, each) => drawEach(styles.map(([id]) => id), each, (p, hair) => {
  p.update({ ...cfg, ...bare, hair, body: { ...cfg.body, height: 0.5, legs: 0.5 } }, { top: null, jacket: null, bottom: null, shoes: null });
  return { turn: 0.42, from: [0, 1.605, 1.70], to: [0, 1.605, 0] };
});
export const shoeThumbs = (shoes, cfg, each) => drawEach(shoes.map(s => s.id), each, (p, id) => {
  const shoe = shoes.find(s => s.id === id);
  p.update({ ...cfg, ...bare, shoes: id, body: { ...cfg.body, height: 0.5, legs: 0.5 } }, { top: null, jacket: null, bottom: null, shoes: shoe.kind ? shoe : null });
  return { turn: 0.72, from: [0, 0.46, 1.22], to: [0, 0.085, 0] };
});
export function faceCrop(cfg, box) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; paintFace(c, cfg);
  const o = document.createElement('canvas'); o.width = 168; o.height = 112; o.getContext('2d').drawImage(c, ...box, 0, 0, 168, 112); return o.toDataURL('image/webp', 0.85);
}
