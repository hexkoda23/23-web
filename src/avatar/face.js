import { darken } from './materials';

// The face is painted flat, the way an animator would, then laid over the
// front of the head. 1 unit of head space = 4096px across, 3413px down.
export const FACE_SIZE = 1024;
const X = x => 512 + x * 4096, Y = y => 512 - y * 3413;

const EYES = {
  almond: { w: 1, h: 0.92, tilt: 0.06, flat: 0.1 },
  round: { w: 0.94, h: 1.16, tilt: 0, flat: 0 },
  cat: { w: 1.06, h: 0.86, tilt: 0.16, flat: 0.14 },
  sleepy: { w: 1.02, h: 0.72, tilt: -0.02, flat: 0.42 },
  sharp: { w: 1.08, h: 0.66, tilt: 0.12, flat: 0.36 },
  soft: { w: 1, h: 1.02, tilt: -0.08, flat: 0.04 },
};

function eye(g, cfg, s, closed) {
  const E = EYES[cfg.eyes] || EYES.almond;
  const size = 0.82 + cfg.eyeSize * 0.42;
  const cx = X(s * (0.0405 + cfg.eyeGap * 0.010)), cy = Y(-0.020 + (cfg.eyeHeight - 0.5) * 0.016);
  const w = 104 * size * E.w, h = 100 * size * E.h;
  const feminine = cfg.lashes;
  const joy = cfg.expression === 'joy', wink = cfg.expression === 'wink' && s > 0;
  const shut = closed || joy || wink;
  const skinDark = darken(cfg.skin, 0.42), ink = '#120c0b';
  g.save(); g.translate(cx, cy); g.scale(s, 1); g.rotate(-E.tilt);
  // here +x is always towards the ear
  if (shut) {
    const up = joy || wink ? -1 : 1, d = joy || wink ? 30 : 16;
    g.strokeStyle = ink; g.lineWidth = 13; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-w * 0.86, h * 0.18); g.quadraticCurveTo(0, h * 0.18 + up * d * 1.7, w * 0.92, h * 0.1); g.stroke();
    if (feminine) { g.lineWidth = 8; [[0.92, 0.1, 1.16, 0.1 + 0.18 * up], [0.72, 0.22, 0.92, 0.22 + 0.24 * up]].forEach(p => { g.beginPath(); g.moveTo(w * p[0], h * p[1]); g.lineTo(w * p[2], h * p[3]); g.stroke(); }); }
    g.restore(); return;
  }
  const wide = cfg.expression === 'surprised' ? 1.12 : 1, focus = cfg.expression === 'fierce' ? 0.78 : 1;
  const top = -h * wide * focus * (1 - E.flat * 0.7), low = h * 0.62 * wide;
  const shape = () => {
    g.beginPath(); g.moveTo(-w * 0.92, h * 0.2);
    g.bezierCurveTo(-w * 0.72, top * 0.72, -w * 0.3, top * 1.08, w * 0.12, top * 1.04);
    g.bezierCurveTo(w * 0.58, top * 0.98, w * 0.9, top * 0.5, w, -h * 0.06);
    g.bezierCurveTo(w * 0.84, low * 0.72, w * 0.42, low * 1.05, -w * 0.02, low);
    g.bezierCurveTo(-w * 0.46, low * 0.96, -w * 0.76, low * 0.62, -w * 0.92, h * 0.2); g.closePath();
  };
  // eyelid colour
  if (cfg.makeup !== 'none') {
    g.save(); g.globalAlpha = 0.55; g.filter = 'blur(9px)'; g.fillStyle = cfg.makeupColor; g.beginPath(); g.ellipse(w * 0.16, top * 0.82, w * 0.98, h * 0.5, 0.05, 0, 7); g.fill(); g.restore();
  }
  g.save(); shape(); g.fillStyle = '#fdfaf6'; g.fill(); g.clip();
  g.fillStyle = 'rgba(70,58,86,.30)'; g.beginPath(); g.ellipse(0, top * 0.95, w * 1.2, h * 0.52, 0, 0, 7); g.fill();
  const ix = -w * 0.02, iy = h * -0.10, ir = Math.min(w * 0.62, h * 0.80), ih = ir * 1.12;
  const c = cfg.eyeColor;
  const grad = g.createLinearGradient(0, iy - ih, 0, iy + ih);
  grad.addColorStop(0, darken(c, 0.30)); grad.addColorStop(0.45, darken(c, 0.8)); grad.addColorStop(1, darken(c, 1.75));
  g.fillStyle = grad; g.beginPath(); g.ellipse(ix, iy, ir, ih, 0, 0, 7); g.fill();
  g.lineWidth = 7; g.strokeStyle = darken(c, 0.24); g.stroke();
  g.save(); g.globalAlpha = 0.5; g.strokeStyle = darken(c, 2.1); g.lineWidth = 3;
  for (let i = 0; i < 18; i += 1) { const a = Math.PI * (0.06 + i / 19); g.beginPath(); g.moveTo(ix + Math.cos(a) * ir * 0.5, iy + Math.sin(a) * ih * 0.5); g.lineTo(ix + Math.cos(a) * ir * 0.86, iy + Math.sin(a) * ih * 0.86); g.stroke(); } g.restore();
  g.fillStyle = '#0b0708'; g.beginPath(); g.ellipse(ix, iy, ir * 0.42, ih * 0.46, 0, 0, 7); g.fill();
  g.globalAlpha = 0.6; g.fillStyle = darken(c, 2.4); g.beginPath(); g.ellipse(ix, iy + ih * 0.66, ir * 0.5, ih * 0.17, 0, 0, 7); g.fill(); g.globalAlpha = 1;
  // both catchlights sit on the same side of the face
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ix - s * ir * 0.36, iy - ih * 0.42, ir * 0.27, ih * 0.29, -0.3 * s, 0, 7); g.fill();
  g.beginPath(); g.ellipse(ix + s * ir * 0.40, iy + ih * 0.34, ir * 0.12, ih * 0.12, 0, 0, 7); g.fill();
  g.restore();
  // upper lash line, thicker towards the outer corner
  g.fillStyle = ink; g.beginPath(); g.moveTo(-w * 0.95, h * 0.22);
  g.bezierCurveTo(-w * 0.74, top * 0.78, -w * 0.3, top * 1.16, w * 0.12, top * 1.13);
  g.bezierCurveTo(w * 0.6, top * 1.08, w * 0.94, top * 0.6, w * (feminine ? 1.24 : 1.1), -h * (feminine ? 0.30 : 0.10));
  g.bezierCurveTo(w * 1.02, -h * 0.02, w * 0.96, top * 0.34, w * 0.88, top * 0.42);
  g.bezierCurveTo(w * 0.6, top * 0.84, w * 0.3, top * 0.92, w * 0.1, top * 0.92);
  g.bezierCurveTo(-w * 0.3, top * 0.92, -w * 0.66, top * 0.6, -w * 0.95, h * 0.22); g.fill();
  if (feminine) [[0.86, 0.52, 1.18, 1.02], [0.62, 0.86, 0.84, 1.34]].forEach(p => { g.beginPath(); g.moveTo(w * p[0] - 9, top * p[1]); g.quadraticCurveTo(w * p[0] + 8, top * (p[1] + 0.18), w * p[2], top * p[3]); g.quadraticCurveTo(w * p[0] + 16, top * p[1], w * p[0] + 9, top * (p[1] - 0.1)); g.fill(); });
  if (cfg.makeup === 'liner') { g.beginPath(); g.moveTo(w * 0.82, -h * 0.04); g.quadraticCurveTo(w * 1.14, -h * 0.16, w * 1.46, -h * 0.62); g.quadraticCurveTo(w * 1.2, -h * 0.46, w * 0.9, top * 0.56); g.fill(); }
  g.lineCap = 'round'; g.strokeStyle = skinDark; g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.86, h * 0.22); g.bezierCurveTo(w * 0.6, low * 0.94, w * 0.3, low * 1.08, -w * 0.05, low * 1.05); g.stroke();
  g.globalAlpha = 0.65; g.lineWidth = 5; g.beginPath(); g.moveTo(-w * 0.55, top * 1.12); g.quadraticCurveTo(w * 0.1, top * 1.55, w * 0.86, top * 0.98); g.stroke();
  g.restore();
}

function brow(g, cfg, s) {
  const lift = { surprised: -30, fierce: 10, joy: -12, smirk: s > 0 ? -18 : 2, sad: -6 }[cfg.expression] || 0;
  const slant = { fierce: 0.24, sad: -0.2 }[cfg.expression] || 0;
  const k = { straight: [0, 0.02], arched: [-20, 0.08], thick: [-8, 0.03], soft: [-13, -0.05], slit: [-10, 0.08] }[cfg.brows] || [0, 0];
  const th = (cfg.brows === 'thick' ? 25 : 16) * (0.6 + cfg.browWeight * 0.8);
  g.save(); g.translate(X(s * 0.0405), Y(0.0375 + (cfg.eyeHeight - 0.5) * 0.016) + lift); g.scale(s, 1); g.rotate(-k[1] - slant);
  g.fillStyle = darken(cfg.browColor, 0.8); g.beginPath(); g.moveTo(-90, 14); g.quadraticCurveTo(-4, k[0] - 12, 108, 10);
  g.quadraticCurveTo(2, k[0] - 12 + th * 1.5, -82, 14 + th); g.quadraticCurveTo(-94, 14 + th * 0.4, -84, 14); g.fill();
  if (cfg.brows === 'slit' && s > 0) { g.strokeStyle = cfg.skin; g.lineWidth = 7; [44, 60].forEach(x => { g.beginPath(); g.moveTo(x - 6, -26); g.lineTo(x + 6, 34); g.stroke(); }); }
  g.restore();
}

const blend = (a, b, t) => `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;
function mouth(g, cfg) {
  const y = Y(-0.0790), dark = darken(cfg.skin, 0.36), w = 50 + cfg.mouthSize * 34, full = cfg.lips * 1;
  const lip = cfg.lipColor || blend(cfg.skin, '#c4605c', 0.42);
  g.save(); g.translate(512, y); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = dark;
  const e = cfg.expression;
  if (e === 'joy' || e === 'grin') {
    const h = e === 'joy' ? 58 : 36;
    g.beginPath(); g.moveTo(-w * 1.15, -12); g.quadraticCurveTo(0, 6, w * 1.15, -12); g.quadraticCurveTo(w * 0.8, h, 0, h); g.quadraticCurveTo(-w * 0.8, h, -w * 1.15, -12); g.closePath();
    g.save(); g.fillStyle = '#5b1c20'; g.fill(); g.clip(); g.fillStyle = '#fffdf8'; g.fillRect(-120, -30, 240, e === 'joy' ? 42 : 60); g.fillStyle = '#d8686b'; if (e === 'joy') { g.beginPath(); g.ellipse(0, h, w * 0.6, 22, 0, 0, 7); g.fill(); } g.restore();
    g.lineWidth = 7; g.stroke();
  } else if (e === 'surprised') {
    g.fillStyle = '#5b1c20'; g.beginPath(); g.ellipse(0, 10, 20, 26, 0, 0, 7); g.fill(); g.lineWidth = 7; g.stroke();
  } else {
    const up = { smile: 14, smirk: 6, sad: -12, fierce: -5, wink: 16 }[e] ?? 3, skew = e === 'smirk' ? 14 : 0;
    if (full > 0.05) {
      g.fillStyle = lip; g.beginPath(); g.moveTo(-w, -up * 0.6); g.bezierCurveTo(-w * 0.55, -10 - 15 * full, -w * 0.2, -12 - 15 * full, 0, -5 - 9 * full); g.bezierCurveTo(w * 0.2, -12 - 15 * full, w * 0.55, -10 - 15 * full, w, -up * 0.6 - skew);
      g.bezierCurveTo(w * 0.55, 12 + 26 * full + up * 0.4, -w * 0.55, 12 + 26 * full + up * 0.4, -w, -up * 0.6); g.fill();
      g.globalAlpha = 0.35; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-6, 11 + 10 * full, w * 0.3, 4 + 2 * full, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    }
    g.lineWidth = 7.5; g.beginPath(); g.moveTo(-w, -up * 0.7); g.quadraticCurveTo(0, up * 0.9 + 2, w, -up * 0.7 - skew); g.stroke();
  }
  g.restore();
}

export function paintFace(canvas, cfg, closed = false) {
  const g = canvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = 'none';
  g.fillStyle = cfg.skin; g.fillRect(0, 0, 1024, 1024);
  const soft = (x, y, rx, ry, color, a) => {
    g.save(); g.translate(x, y); g.scale(rx, ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, color); r.addColorStop(1, `${color}00`); g.globalAlpha = a; g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore();
  };
  if (cfg.blush > 0) [-1, 1].forEach(s => soft(X(s * 0.058), Y(-0.049), 82, 50, '#e2564f', cfg.blush * 0.5));
  if (cfg.facialHair !== 'none') {
    const hair = darken(cfg.browColor, 0.75), a = 0.82;
    g.save(); g.fillStyle = hair; g.globalAlpha = a; g.filter = 'blur(4px)';
    if (cfg.facialHair === 'goatee' || cfg.facialHair === 'full') { g.beginPath(); g.ellipse(512, Y(-0.104), 46, 34, 0, 0, 7); g.fill(); }
    if (cfg.facialHair === 'moustache' || cfg.facialHair === 'full') { g.beginPath(); g.moveTo(512, Y(-0.0655)); g.quadraticCurveTo(458, Y(-0.0655), 428, Y(-0.078)); g.quadraticCurveTo(470, Y(-0.0675) + 8, 512, Y(-0.069)); g.quadraticCurveTo(554, Y(-0.0675) + 8, 596, Y(-0.078)); g.quadraticCurveTo(566, Y(-0.0655), 512, Y(-0.0655)); g.fill(); }
    if (cfg.facialHair === 'full') { g.filter = 'blur(7px)'; g.beginPath(); g.moveTo(X(-0.105), Y(-0.01)); g.bezierCurveTo(X(-0.088), Y(-0.07), X(-0.05), Y(-0.094), 512, Y(-0.095)); g.bezierCurveTo(X(0.05), Y(-0.094), X(0.088), Y(-0.07), X(0.105), Y(-0.01)); g.lineTo(1024, Y(-0.15)); g.lineTo(0, Y(-0.15)); g.fill(); }
    if (cfg.facialHair === 'stubble') { g.globalAlpha = 0.2; g.filter = 'blur(14px)'; g.beginPath(); g.ellipse(512, Y(-0.125), 250, 130, 0, 0, 7); g.fill(); }
    g.restore();
  }
  // nose: a small shadow and one touch of light
  g.save(); const nz = 0.7 + cfg.nose * 0.7; g.globalAlpha = 0.62; g.strokeStyle = darken(cfg.skin, 0.5); g.lineCap = 'round'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(512 - 17 * nz, Y(-0.0560)); g.quadraticCurveTo(512, Y(-0.0560) + 11, 512 + 17 * nz, Y(-0.0560)); g.stroke();
  g.globalAlpha = 0.4; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(507, Y(-0.0455), 5 * nz, 9, 0.2, 0, 7); g.fill(); g.restore();
  if (cfg.mark === 'freckles') { g.fillStyle = darken(cfg.skin, 0.58); [[-150, 0], [-118, 20], [-182, 24], [-90, -4], [-136, 40], [150, 0], [118, 20], [182, 24], [90, -4], [136, 40], [-26, -14], [30, -10]].forEach(p => { g.globalAlpha = 0.6; g.beginPath(); g.arc(512 + p[0], Y(-0.046) + p[1], 5, 0, 7); g.fill(); }); g.globalAlpha = 1; }
  if (cfg.mark === 'mole') { g.fillStyle = '#1d100d'; g.beginPath(); g.arc(X(0.034), Y(-0.066), 6.5, 0, 7); g.fill(); }
  if (cfg.mark === 'scar') { g.strokeStyle = darken(cfg.skin, 1.45); g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(0.052), Y(0.022)); g.lineTo(X(0.064), Y(-0.05)); g.stroke(); }
  if (cfg.mark === 'paint') { g.fillStyle = '#fbf8f1'; [-1, 1].forEach(s => { for (let i = 0; i < 5; i += 1) { g.beginPath(); g.arc(X(s * (0.030 + i * 0.011)), Y(-0.049 + i * 0.0035), 7, 0, 7); g.fill(); } }); g.fillRect(508, Y(0.075), 8, 90); }
  if (cfg.mark === 'signature') { g.save(); g.translate(X(0.06), Y(-0.054)); g.rotate(-0.12); g.fillStyle = darken(cfg.skin, cfg.skinLight ? 0.3 : 2.6); g.font = 'italic 600 54px "Cormorant Garamond", serif'; g.textAlign = 'center'; g.fillText('23', 0, 0); g.restore(); }
  mouth(g, cfg);
  [-1, 1].forEach(s => { eye(g, cfg, s, closed); brow(g, cfg, s); });
}
