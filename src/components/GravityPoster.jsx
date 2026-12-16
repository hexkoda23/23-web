import { createElement, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';

// "Gravity page": a composed poster whose pieces drop when it comes into view.
// Every piece can be picked up and thrown. The physics library only loads
// once the poster is about to be seen. It runs whatever the device's
// Reduce Motion setting, at the owner's request.
// `wait` holds the composition for a moment; with `onIntent` the first
// pointer move, scroll or tap lets go sooner (used for the hero).
// A piece with `href` is a real link: a tap follows it, a drag throws it.
export default function GravityPoster({ items, title, children, heading = 'h2', className = '', backdrop = null, wait = 650, onIntent = false, controls = true }) {
  const stage = useRef(null);
  const world = useRef(null);
  const loading = useRef(false);
  const auto = useRef(true); // drops on its own only the first time
  const pending = useRef(null); // a finger that touched a piece before the drop
  const [state, setState] = useState('composed'); // composed → falling

  const release = useCallback(async () => {
    if (world.current || loading.current || !stage.current) return;
    loading.current = true;
    const { Engine, Bodies, Body, Composite, Constraint } = (await import('matter-js')).default;
    const box = stage.current;
    const area = box.getBoundingClientRect();
    const W = area.width, H = area.height;
    const engine = Engine.create({ gravity: { y: 1.1 } });
    const wall = { isStatic: true, restitution: 0.2, friction: 0.6 };
    Composite.add(engine.world, [
      Bodies.rectangle(W / 2, H + 50, W * 3, 100, wall),
      Bodies.rectangle(-50, H / 2 - H, 100, H * 4, wall),
      Bodies.rectangle(W + 50, H / 2 - H, 100, H * 4, wall),
    ]);
    const pieces = [...box.querySelectorAll('[data-piece]')].filter(el => el.offsetWidth > 0).map(el => {
      const r = el.getBoundingClientRect();
      const w = el.offsetWidth, h = el.offsetHeight;
      const cx = r.left - area.left + r.width / 2, cy = r.top - area.top + r.height / 2;
      const opts = { restitution: 0.35, friction: 0.35, frictionAir: 0.012, density: 0.0016 };
      const body = el.dataset.piece === 'round'
        ? Bodies.circle(cx, cy, w / 2, opts)
        : Bodies.rectangle(cx, cy, w, h, { ...opts, chamfer: { radius: Math.min(w, h) * (el.dataset.piece === 'pill' ? 0.45 : 0.08) } });
      Body.setAngle(body, (parseFloat(el.dataset.angle || 0) * Math.PI) / 180);
      Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.06);
      Body.setVelocity(body, { x: (Math.random() - 0.5) * 3, y: -Math.random() * 2 });
      Composite.add(engine.world, body);
      el.style.left = '0px'; el.style.top = '0px';
      el.style.width = `${w}px`; el.style.height = `${h}px`;
      el.classList.add('is-physical');
      return { el, body, w, h };
    });

    let grab = null, start = null, dragged = false;
    const point = e => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const down = e => {
      const piece = pieces.find(p => p.el === e.target.closest('[data-piece]'));
      if (!piece) return;
      e.preventDefault();
      const at = point(e);
      start = at; dragged = false;
      const local = { x: at.x - piece.body.position.x, y: at.y - piece.body.position.y };
      const c = Math.cos(-piece.body.angle), s = Math.sin(-piece.body.angle);
      grab = Constraint.create({ pointA: at, bodyB: piece.body, pointB: { x: local.x * c - local.y * s, y: local.x * s + local.y * c }, stiffness: 0.18, damping: 0.08, length: 0 });
      Composite.add(engine.world, grab);
      try { piece.el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      piece.el.classList.add('is-held');
    };
    const move = e => {
      if (!grab) return;
      grab.pointA = point(e);
      if (!dragged && Math.hypot(grab.pointA.x - start.x, grab.pointA.y - start.y) > 8) dragged = true;
    };
    // A link that was dragged was thrown, not tapped: swallow its click.
    const click = e => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } };
    const up = () => {
      if (!grab) return;
      pieces.forEach(p => p.el.classList.remove('is-held'));
      Composite.remove(engine.world, grab);
      grab = null;
    };
    box.addEventListener('pointerdown', down);
    box.addEventListener('click', click, true);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    // A finger that touched a piece before it let go now holds that piece.
    const held = pending.current;
    pending.current = null;
    if (held?.down) { down({ ...held, preventDefault() {} }); move(held); }

    let frame = 0, last = performance.now(), running = true;
    const tick = now => {
      const dt = Math.min(32, now - last); last = now;
      Engine.update(engine, dt);
      for (const p of pieces) {
        const { x, y } = p.body.position;
        p.el.style.transform = `translate3d(${(x - p.w / 2).toFixed(1)}px, ${(y - p.h / 2).toFixed(1)}px, 0) rotate(${p.body.angle.toFixed(4)}rad)`;
      }
      frame = running ? requestAnimationFrame(tick) : 0;
    };
    const io = new IntersectionObserver(([entry]) => {
      running = entry.isIntersecting;
      if (running && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
    });
    io.observe(box);
    frame = requestAnimationFrame(tick);
    setState('falling');
    loading.current = false;

    world.current = () => {
      running = false; cancelAnimationFrame(frame); io.disconnect();
      box.removeEventListener('pointerdown', down);
      box.removeEventListener('click', click, true);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      Engine.clear(engine);
      pieces.forEach(({ el }) => { el.classList.remove('is-physical', 'is-held'); el.style.cssText = el.dataset.style || ''; });
    };
  }, []);

  const rebuild = () => { auto.current = false; world.current?.(); world.current = null; setState('composed'); };

  // Load the physics a moment after the page opens, so the first touch never waits on the network.
  useEffect(() => {
    const t = setTimeout(() => { import('matter-js').catch(() => {}); }, 1200);
    return () => clearTimeout(t);
  }, []);

  // Before the drop, touching (or clicking) any piece lets everything go and
  // puts that piece straight into the finger.
  useEffect(() => {
    if (state !== 'composed') return undefined;
    const box = stage.current;
    const onDown = e => {
      if (!e.target.closest('[data-piece]')) return;
      pending.current = { target: e.target, pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY, down: true };
      release();
    };
    const onMove = e => { const p = pending.current; if (p && e.pointerId === p.pointerId) { p.clientX = e.clientX; p.clientY = e.clientY; } };
    const onUp = e => { const p = pending.current; if (p && e.pointerId === p.pointerId) p.down = false; };
    box.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      box.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [state, release]);

  // Drop the poster once most of it is on screen.
  // A drop that has been queued is only called off if the poster leaves the
  // screen, so scrolling through it on a phone cannot keep postponing it.
  useEffect(() => {
    if (state !== 'composed' || !auto.current) return undefined;
    let timer = 0, visible = 0, eager = false;
    const shown = performance.now();
    const queue = delay => { clearTimeout(timer); timer = setTimeout(release, delay); };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio;
      if (eager) return;
      if (visible > 0.55 && !timer) queue(wait);
      else if (visible < 0.2 && timer) { clearTimeout(timer); timer = 0; }
    }, { threshold: [0, 0.2, 0.55] });
    io.observe(stage.current);
    // Any sign of life (a touch, a scroll, the mouse) lets it go early, but
    // never before the headline has been on screen for a moment.
    const nudge = () => { if (visible > 0.2 && !eager) { eager = true; queue(Math.max(0, 700 - (performance.now() - shown))); } };
    const events = ['pointerdown', 'pointermove', 'wheel', 'touchstart', 'scroll', 'keydown'];
    if (onIntent) events.forEach(name => window.addEventListener(name, nudge, { passive: true }));
    return () => { io.disconnect(); clearTimeout(timer); events.forEach(name => window.removeEventListener(name, nudge)); };
  }, [state, release, wait, onIntent]);

  // A resized window gets a fresh composition rather than pieces stuck in walls.
  useEffect(() => {
    let w = window.innerWidth;
    const onResize = () => { if (Math.abs(window.innerWidth - w) > 40) { w = window.innerWidth; rebuild(); } };
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); world.current?.(); };
  }, []);

  return (
    <section className={`gravity ${className} ${state === 'falling' ? 'is-falling' : ''}`}>
      {createElement(heading, { className: 'sr-only' }, title)}
      {backdrop}
      <div ref={stage} className="gravity-stage">
        {items.map(item => {
          const props = { 'data-piece': item.shape || 'box', 'data-angle': item.angle || 0, 'data-style': styleText(item), style: styleObject(item), className: `gravity-piece gravity-piece--${item.kind}` };
          const body = item.image ? <><img src={item.image} alt="" draggable="false" />{item.caption && <span>{item.caption}</span>}</> : item.text;
          if (item.href?.startsWith('#')) return <a key={item.id} {...props} href={item.href} draggable="false">{body}</a>;
          if (item.href) return <Link key={item.id} {...props} to={item.href} draggable="false">{body}</Link>;
          return <div key={item.id} {...props} aria-hidden="true">{body}</div>;
        })}
      </div>
      {(children || controls) && <div className="gravity-ui">
        {children}
        {controls && (
          <button type="button" className="gravity-reset" onClick={state === 'falling' ? rebuild : release}>
            <RotateCcw size={14} strokeWidth={1.6} />{state === 'falling' ? 'Put it back' : 'Drop it'}
          </button>
        )}
      </div>}
    </section>
  );
}

function styleObject(item) {
  return { left: item.x, top: item.y, transform: `rotate(${item.angle || 0}deg)`, ...(item.style || {}) };
}
function styleText(item) {
  const extra = Object.entries(item.style || {}).map(([k, v]) => `${k.replace(/[A-Z]/g, m => `-${m.toLowerCase()}`)}:${v}`).join(';');
  return `left:${item.x};top:${item.y};transform:rotate(${item.angle || 0}deg);${extra}`;
}
