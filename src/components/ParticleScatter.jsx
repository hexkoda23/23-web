import { useEffect, useRef } from 'react';

// "Particle scatter": a garment rebuilt from thousands of points of light.
// The pointer pushes them aside like sand; they always find their way home.
// The picture is sampled once; points on its plain background are dropped.
const BG_LIGHT = 0.9;

// A code (QR) is sampled differently: only its dark modules become points,
// tight to their grid, so the finished picture still scans.
function sampleCode(img, w, h, gap, maxCount) {
  const side = Math.min(w, h) * 0.86;
  const n = Math.max(1, Math.floor(side / gap));
  const c = document.createElement('canvas');
  c.width = n; c.height = n;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, n, n);
  const data = ctx.getImageData(0, 0, n, n).data;
  const ox = (w - n * gap) / 2, oy = (h - n * gap) / 2;
  const pts = [];
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
    const i = (y * n + x) * 4;
    if (data[i + 3] < 128 || (data[i] + data[i + 1] + data[i + 2]) / 765 > 0.5) continue;
    const k = 0.86 + Math.random() * 0.14;
    pts.push({ hx: ox + x * gap + (Math.random() - 0.5) * gap * 0.25, hy: oy + y * gap + (Math.random() - 0.5) * gap * 0.25, r: Math.round(248 * k), g: Math.round(246 * k), b: Math.round(242 * k) });
  }
  if (pts.length > maxCount) { const keep = maxCount / pts.length; return pts.filter(() => Math.random() < keep); }
  return pts;
}

function samplePoints(img, w, h, gap, maxCount) {
  const scale = Math.min((w * 0.92) / img.width, (h * 0.92) / img.height);
  const dw = img.width * scale, dh = img.height * scale;
  const cols = Math.max(1, Math.floor(dw / gap)), rows = Math.max(1, Math.floor(dh / gap));
  const c = document.createElement('canvas');
  c.width = cols; c.height = rows;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, cols, rows);
  const data = ctx.getImageData(0, 0, cols, rows).data;
  const light = new Uint8Array(cols * rows);
  for (let i = 0; i < cols * rows; i += 1) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    const L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const sat = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
    light[i] = L > BG_LIGHT && sat < 0.12 ? 1 : 0;
  }
  // Flood the plain background in from the edges, so white print inside the
  // garment survives.
  const bg = new Uint8Array(cols * rows);
  const stack = [];
  for (let x = 0; x < cols; x += 1) stack.push(x, (rows - 1) * cols + x);
  for (let y = 0; y < rows; y += 1) stack.push(y * cols, y * cols + cols - 1);
  while (stack.length) {
    const i = stack.pop();
    if (bg[i] || !light[i]) continue;
    bg[i] = 1;
    const x = i % cols, y = (i - x) / cols;
    if (x > 0) stack.push(i - 1);
    if (x < cols - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - cols);
    if (y < rows - 1) stack.push(i + cols);
  }
  const pts = [];
  const ox = (w - cols * gap) / 2, oy = (h - rows * gap) / 2;
  for (let y = 0; y < rows; y += 1) for (let x = 0; x < cols; x += 1) {
    const i = y * cols + x;
    if (bg[i]) continue;
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    // Points of light: dark cloth glows soft white, print and lettering burn
    // brighter, and strong colour (the red print) keeps its hue.
    const L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const sat = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
    const glow = Math.min(1, 0.52 + (L - 0.1) * 1.3);
    let cr = 246 * glow, cg = 244 * glow, cb = 240 * glow;
    if (sat > 0.22) { const k = Math.min(1, sat * 1.6); cr = cr * (1 - k) + Math.min(255, r * 1.5) * k; cg = cg * (1 - k) + Math.min(255, g * 1.2) * k; cb = cb * (1 - k) + Math.min(255, b * 1.2) * k; }
    pts.push({
      hx: ox + x * gap + (Math.random() - 0.5) * gap,
      hy: oy + y * gap + (Math.random() - 0.5) * gap,
      r: Math.round(cr), g: Math.round(cg), b: Math.round(cb),
    });
  }
  // Thin evenly if the picture produced more points than the device should draw.
  if (pts.length > maxCount) {
    const keep = maxCount / pts.length;
    return pts.filter(() => Math.random() < keep);
  }
  return pts;
}

export default function ParticleScatter({ src, label, onCount, mode = 'photo' }) {
  const wrap = useRef(null);
  const canvas = useRef(null);

  useEffect(() => {
    const box = wrap.current, cv = canvas.current;
    const ctx = cv.getContext('2d');
    const small = window.matchMedia('(max-width: 640px)').matches;
    let pts = [], W = 0, H = 0, dpr = 1, size = 2, img32 = null, imageData = null, frame = 0, visible = false, cancelled = false;
    let mx = -9999, my = -9999, pvx = 0, pvy = 0, lastMove = 0;
    const image = new Image();
    image.decoding = 'async';
    image.src = src;

    const build = () => {
      const rect = box.getBoundingClientRect();
      W = Math.round(rect.width); H = Math.round(rect.height);
      if (!W || !H || !image.complete || !image.naturalWidth) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      imageData = ctx.createImageData(cv.width, cv.height);
      img32 = new Uint32Array(imageData.data.buffer);
      const code = mode === 'code';
      const gap = code ? (small ? 2.4 : 3) : (small ? 2.1 : 2.4);
      // Code points are drawn as big as their spacing so the modules read solid.
      size = code ? Math.max(2, Math.ceil(gap * dpr * 0.95)) : 2;
      const next = code ? sampleCode(image, W, H, gap, small ? 16000 : 30000) : samplePoints(image, W, H, gap, small ? 12000 : 26000);
      // Points arrive as a drifting cloud and settle into the garment.
      pts = next.map(p => ({ ...p, x: Math.random() * W, y: H * (0.2 + Math.random() * 1.1), vx: 0, vy: 0, c: (255 << 24) | (p.b << 16) | (p.g << 8) | p.r }));
      onCount?.(pts.length);
    };

    const draw = () => {
      if (!img32) return;
      img32.fill(0);
      const cw = cv.width, ch = cv.height, s = size;
      for (let k = 0; k < pts.length; k += 1) {
        const p = pts[k];
        const x = (p.x * dpr) | 0, y = (p.y * dpr) | 0;
        if (x < 0 || y < 0 || x >= cw - s || y >= ch - s) continue;
        const i = y * cw + x;
        if (s === 2) { img32[i] = p.c; img32[i + 1] = p.c; img32[i + cw] = p.c; img32[i + cw + 1] = p.c; continue; }
        for (let r = 0; r < s; r += 1) img32.fill(p.c, i + r * cw, i + r * cw + s);
      }
      ctx.putImageData(imageData, 0, 0);
    };

    const step = () => {
      const R = small ? 70 : 110, R2 = R * R;
      const t = performance.now();
      const stirring = t - lastMove < 120;
      for (let k = 0; k < pts.length; k += 1) {
        const p = pts[k];
        const dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy;
        if (d2 < R2) {
          const d = Math.sqrt(d2) || 1, f = (1 - d / R);
          // Push out, swirl a little, and get dragged along with the pointer.
          p.vx += (dx / d) * f * 3.2 - (dy / d) * f * 1.1 + (stirring ? pvx * f * 0.22 : 0);
          p.vy += (dy / d) * f * 3.2 + (dx / d) * f * 1.1 + (stirring ? pvy * f * 0.22 : 0);
        }
        p.vx += (p.hx - p.x) * 0.012;
        p.vy += (p.hy - p.y) * 0.012;
        p.vx *= 0.9; p.vy *= 0.9;
        p.x += p.vx; p.y += p.vy;
      }
      draw();
      frame = visible ? requestAnimationFrame(step) : 0;
    };

    const move = e => {
      const r = cv.getBoundingClientRect();
      const nx = e.clientX - r.left, ny = e.clientY - r.top;
      if (mx > -9000) { pvx = nx - mx; pvy = ny - my; }
      mx = nx; my = ny; lastMove = performance.now();
    };
    const leave = () => { mx = -9999; my = -9999; };

    image.onload = () => { if (!cancelled) { build(); if (visible && !frame) frame = requestAnimationFrame(step); } };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame && pts.length) frame = requestAnimationFrame(step);
    }, { threshold: 0.05 });
    io.observe(box);
    let resizeTimer = 0;
    const ro = new ResizeObserver(() => { clearTimeout(resizeTimer); resizeTimer = setTimeout(build, 150); });
    ro.observe(box);
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerleave', leave); cv.addEventListener('pointerdown', move);
    return () => {
      cancelled = true; cancelAnimationFrame(frame); io.disconnect(); ro.disconnect(); clearTimeout(resizeTimer);
      cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerleave', leave); cv.removeEventListener('pointerdown', move);
    };
  }, [src, onCount, mode]);

  return <div ref={wrap} className="particle-field"><canvas ref={canvas} role="img" aria-label={label} /></div>;
}
