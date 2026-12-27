import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

// Christmas snow. It starts on 1 December, stops after 6 January by itself, and
// comes back every year. It never catches a tap: the page underneath works as usual.
const inSeason = (now = new Date()) => now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6);
const QUIET = /^\/(admin|checkout|ai-studio|profile|identity-forge)/; // paying, working and scanned pages stay still

// White on its own would vanish on a white page, so each flake has a soft blue edge.
function sprite(kind) {
  const c = document.createElement('canvas'), s = kind ? 64 : 40, g = c.getContext('2d'); c.width = c.height = s; g.translate(s / 2, s / 2);
  g.shadowColor = 'rgba(70, 104, 150, .85)'; g.shadowBlur = kind ? 5 : 7; g.fillStyle = g.strokeStyle = '#fff';
  if (!kind) { // a soft ball of snow: a white heart and a pale blue body, so it shows on white pages too
    g.shadowBlur = 0; const ball = g.createRadialGradient(-3, -3, 1, 0, 0, 15); ball.addColorStop(0, '#fff'); ball.addColorStop(0.3, '#eaf2fc'); ball.addColorStop(0.62, 'rgba(205, 222, 243, .92)'); ball.addColorStop(1, 'rgba(178, 203, 234, 0)'); g.fillStyle = ball; g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fill(); return c;
  }
  g.lineWidth = 2.6; g.lineCap = 'round';
  for (let i = 0; i < 6; i += 1) {
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -24);
    for (const [y, r] of kind === 1 ? [[-11, 6], [-18, 5]] : [[-14, 8]]) { g.moveTo(-r, y - r * 0.75); g.lineTo(0, y); g.lineTo(r, y - r * 0.75); }
    g.stroke(); g.rotate(Math.PI / 3);
  }
  return c;
}

export default function Snow() {
  const { pathname } = useLocation(), canvas = useRef(null), on = inSeason() && !QUIET.test(pathname);
  useEffect(() => {
    if (!on) return undefined;
    const el = canvas.current, g = el.getContext('2d'), art = [0, 1, 2].map(sprite); let w = 0, h = 0, flakes = [], frame = 0, last = 0, seen = window.scrollY;
    const flake = top => { const near = Math.random() ** 1.8, crystal = near > 0.42 && Math.random() < 0.5; return { x: Math.random() * w, y: top ? -40 : Math.random() * h, near, art: art[crystal ? 1 + Math.round(Math.random()) : 0], size: crystal ? 13 + near * 13 : 6 + near * 9, fall: 26 + near * 52, sway: 8 + Math.random() * 20, beat: 0.4 + Math.random() * 0.7, at: Math.random() * 7, turn: (Math.random() - 0.5) * 0.9 }; };
    const size = () => {
      const k = Math.min(1.5, window.devicePixelRatio || 1), wide = window.innerWidth, tall = window.innerHeight; if (wide === w && Math.abs(tall - h) < 120 && flakes.length) return;
      w = wide; h = tall + 120; el.width = w * k; el.height = h * k; el.style.height = `${h}px`; g.setTransform(k, 0, 0, k, 0, 0); const n = Math.round(Math.min(95, Math.max(38, w * h / 11500))); flakes = Array.from({ length: n }, () => flake(false));
    };
    const draw = now => {
      frame = requestAnimationFrame(draw); const dt = Math.min(0.05, (now - last) / 1000 || 0), moved = Math.max(-60, Math.min(60, window.scrollY - seen)); last = now; seen = window.scrollY; g.clearRect(0, 0, w, h);
      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i]; f.at += dt; f.y += f.fall * dt - moved * (0.08 + f.near * 0.22); f.x += Math.sin(f.at * f.beat) * f.sway * dt;
        if (f.y > h + 30) { flakes[i] = flake(true); continue; } if (f.y < -60) f.y = h + 20; if (f.x < -30) f.x = w + 20; else if (f.x > w + 30) f.x = -20;
        const s = f.size, a = f.at * f.turn; g.globalAlpha = 0.55 + f.near * 0.45; g.translate(f.x, f.y); g.rotate(a); g.drawImage(f.art, -s / 2, -s / 2, s, s); g.rotate(-a); g.translate(-f.x, -f.y);
      }
    };
    const wake = () => { cancelAnimationFrame(frame); if (!document.hidden) { last = performance.now(); frame = requestAnimationFrame(draw); } };
    size(); wake(); window.addEventListener('resize', size); document.addEventListener('visibilitychange', wake);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', size); document.removeEventListener('visibilitychange', wake); };
  }, [on]);
  return on ? <canvas ref={canvas} className="snow" aria-hidden="true" /> : null;
}
