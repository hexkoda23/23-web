import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Move, Rotate3d, RotateCw } from 'lucide-react';
import { RAIL } from '../avatar/wardrobe';
import WEAR from '../data/wear.json';
import { SCRIPT_CAPSULE, WRAP_JACKETS } from '../data/drop26';
import { priceLabel } from '../lib/price';
import { Glide } from './railGlide';
import RailView from './RailView';

// Each picture is one garment already on its hanger, hook and peg included, so
// the hanger always sits inside the neck or clips the waistband.
// These began as flat drawings. Their still is taken from the 3D cloth, so they look the same on the rail as in the hand.
const DRAWN = /^top-(7|8|20|xxiii-(blue|orange|pink|skyblue|yellow))$/;
const hung = product => {
  // Pieces whose back was never photographed get a plain one, and say so.
  const photo = product.id === 'top-21' || (WEAR[product.id]?.back && (product.functionalCategory !== 'bottoms' || product.id === 'script-denim-charcoal') && !product.id.startsWith('top-21'));
  return { product, front: `/wardrobe/rail/${product.id}.webp`, still: `/wardrobe/rail/${product.id}${DRAWN.test(product.id) ? '-s' : ''}.webp`, back: `/wardrobe/rail/${product.id}-b.webp`, plain: !photo };
};
const real = list => list.filter(w => !w.alias).map(w => hung(w.product));
const RAILS = [
  { id: 'drop', name: 'The drop', items: [...WRAP_JACKETS, ...SCRIPT_CAPSULE].map(hung) },
  { id: 'jackets', name: 'Jackets', items: real(RAIL.jackets) },
  { id: 'tops', name: 'Tops', items: real(RAIL.tops) },
  { id: 'bottoms', name: 'Trousers', items: real(RAIL.bottoms) },
  { id: 'sets', name: 'Sets', items: real(RAIL.sets.filter(s => s.upper.layer === 'outer')) },
];

export default function HangingRail() {
  const [tab, setTab] = useState('drop');
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [back, setBack] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [calm, setCalm] = useState(true); // the rail has come to rest
  const [solid, setSolid] = useState(null); // the piece that is showing in 3D
  const [room, setRoom] = useState({ width: 1000, height: 560 });
  const stage = useRef(null), drag = useRef(null), hanger = useRef(null), dragged = useRef(-1e4), slot = useRef(null), viewSlot = useRef(null);
  const glide = useRef(null), els = useRef(new Map()), space = useRef({}), opened = useRef(false), mouse = useRef([-1, -1]);
  const items = RAILS.find(r => r.id === tab).items, item = items[active], product = item.product, count = items.length;

  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setRoom({ width: entry.contentRect.width, height: entry.contentRect.height }));
    watch.observe(stage.current);
    return () => watch.disconnect();
  }, []);

  // One piece faces you. The others hang along the rail on both sides of it.
  const small = room.width < 768;
  const piece = Math.min(room.height * 0.8, room.width * (small ? 0.94 : 0.42)), first = small ? 0.72 : 0.9, next = small ? 0.68 : 0.72;
  const shown = Math.min(count / 2 - 0.5, 1 + Math.max(0, (room.width / 2 / piece + 0.35 - first) / next));

  // Puts every piece where the rail is right now. It runs on each frame, outside React.
  const lay = useCallback(() => {
    const g = glide.current, s = space.current; if (!g || !s.piece) return;
    els.current.forEach((el, i) => {
      const d = g.away(i), far = Math.abs(d), t = Math.min(1, far), x = Math.sign(d) * (far < 1 ? far * s.first : s.first + (far - 1) * s.next) * s.piece;
      el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) scale(${(1 - 0.3 * t * t * (3 - 2 * t)).toFixed(4)})`;
      el.style.opacity = Math.max(0, Math.min(1, 1 - (far - s.shown) / 0.5)).toFixed(3);
      el.style.zIndex = 20 - Math.round(far * 2);
      el.style.setProperty('--lean', `${(g.lean * (0.85 + (i % 3) * 0.15)).toFixed(3)}deg`);
    });
  }, []);
  if (!glide.current) glide.current = new Glide({ onMove: lay, onFront: i => { if (!opened.current) { setActive(i); setBack(false); } }, onRest: setCalm });
  useLayoutEffect(() => { space.current = { piece, first, next, shown }; lay(); });
  useLayoutEffect(() => { glide.current.reset(count); }, [tab, count]);
  useEffect(() => { const g = glide.current; g.gone = false; return () => g.dispose(); }, []);

  // The 3D code is fetched when the rail is close. Without it, the piece still
  // turns over as a picture.
  const [near, setNear] = useState(false), [ready, setReady] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setNear(true); watch.disconnect(); } }, { rootMargin: '400px' });
    watch.observe(stage.current); return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!near) return undefined;
    let gone = false;
    import('./hanger3d').then(({ Hanger }) => { if (gone) return; hanger.current = new Hanger(setBack, setSpinning); if (import.meta.env.DEV) window.__hanger = hanger.current; setReady(true); }).catch(() => {});
    return () => { gone = true; hanger.current?.dispose(); hanger.current = null; setReady(false); setSolid(null); };
  }, [near]);
  // A piece becomes solid once the rail rests on it, so gliding past stays smooth.
  const settled = calm || open;
  useEffect(() => {
    if (!ready || !settled || solid === product.id) return undefined;
    let gone = false;
    hanger.current.show(item.front, item.back).then(done => { if (done && !gone) setSolid(product.id); }).catch(() => {});
    return () => { gone = true; };
  }, [ready, settled, solid, item, product.id]);
  useLayoutEffect(() => { if (ready) (open ? viewSlot : slot).current?.appendChild(hanger.current.canvas); }, [ready, open, product.id]);
  useEffect(() => { if (ready && !open) hanger.current.size(piece); }, [piece, ready, open]);
  const resize = useCallback(width => { if (ready) hanger.current?.size(width); }, [ready]);
  // Opened: it goes once all the way round, so you can see it from every side.
  useEffect(() => { if (open && solid === product.id) hanger.current?.spin('once'); }, [open, solid, product.id]);

  const go = index => { setActive(index); setBack(false); glide.current.goTo(index); };
  const change = id => { setTab(id); setActive(0); setBack(false); };
  const pick = index => { opened.current = true; go(index); setOpen(true); };
  const shut = useCallback(() => { opened.current = false; setOpen(false); }, []);
  const spot = useCallback(() => els.current.get(active)?.getBoundingClientRect(), [active]);
  const variants = useMemo(() => items.map((entry, index) => ({ ...entry, index })).filter(entry => product.variantGroup && entry.product.variantGroup === product.variantGroup && entry.product.swatch), [items, product]);
  const turn = () => { if (solid === product.id) hanger.current.flip(); else setBack(!back); };
  const move = n => { hanger.current?.face(); glide.current.step(n); };
  const away = i => { const half = Math.floor(count / 2); return Math.abs(((i - active + half + count) % count) - half); };

  // With a mouse: move towards either end and the clothes glide past, drag the piece
  // in front to turn it, drag anywhere else to pull the rail. With a finger: swipe.
  const down = event => {
    if (!event.isPrimary || event.button) return;
    drag.current = { x: event.clientX, start: event.clientX, at: event.timeStamp, id: event.pointerId, speed: 0, moved: false, turning: event.pointerType === 'mouse' && solid === product.id && Boolean(event.target.closest('.is-active')) };
    glide.current.grab();
  };
  const slide = event => {
    const d = drag.current;
    if (!d) {
      if (event.pointerType !== 'mouse' || open || (mouse.current[0] === event.clientX && mouse.current[1] === event.clientY)) return;
      mouse.current = [event.clientX, event.clientY];
      const box = stage.current.getBoundingClientRect(), x = (event.clientX - box.left) / box.width * 2 - 1, over = Math.max(0, Math.abs(x) - 0.42) / 0.58;
      if (over) hanger.current?.face();
      glide.current.slide(over ? Math.sign(x) * (0.25 + 2.1 * over ** 1.5) : 0); return;
    }
    if (event.pointerId !== d.id) return;
    if (event.pointerType === 'mouse' && !event.buttons) { lift(event); return; }
    if (!d.moved) {
      if (Math.abs(event.clientX - d.start) < 6) return;
      d.moved = true; d.x = event.clientX; if (!d.turning) hanger.current?.face();
      try { stage.current.setPointerCapture(d.id); } catch { /* the pointer has already gone */ }
    }
    const px = event.clientX - d.x, by = d.turning ? px / piece * 4.4 : -px / (piece * first), dt = Math.max(1, event.timeStamp - d.at) / 1000;
    d.speed = d.speed * 0.6 + by / dt * 0.4; d.x = event.clientX; d.at = event.timeStamp;
    if (d.turning) hanger.current?.drag(by); else glide.current.pull(by);
  };
  const lift = event => {
    const d = drag.current; if (!d || event.pointerId !== d.id) return;
    const speed = event.type === 'pointerup' && event.timeStamp - d.at < 90 ? d.speed : 0;
    drag.current = null; dragged.current = d.moved ? event.timeStamp : -1e4;
    if (d.turning && d.moved) hanger.current?.release(speed);
    glide.current.drop(d.turning ? 0 : speed);
  };
  const lost = event => { if (event.target === stage.current) lift(event); };
  const press = (index, event) => { if (!event.detail || event.timeStamp - dragged.current > 350) pick(index); }; // not the click that ends a drag
  // Sideways on a trackpad or wheel moves the clothes. Up and down still scrolls the page.
  const reach = piece * first;
  useEffect(() => {
    const el = stage.current, roll = event => { if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return; event.preventDefault(); hanger.current?.face(); glide.current.wheel(event.deltaX * (event.deltaMode ? 30 : 1) / reach); };
    el.addEventListener('wheel', roll, { passive: false }); return () => el.removeEventListener('wheel', roll);
  }, [reach]);
  const keys = event => {
    if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
  };

  return (
    <>
      <section className="rack" aria-label="The rail" onKeyDown={keys}>
        <div className="rack-head"><p className="eyebrow">The rail</p><h2>Take one <em>off the hanger.</em></h2></div>
        <div className="rack-tabs" role="group" aria-label="Choose a rail">{RAILS.map(r => <button key={r.id} type="button" aria-pressed={tab === r.id} onClick={() => change(r.id)}>{r.name}</button>)}</div>
        <div ref={stage} className="rack-stage" style={{ '--w': `${piece}px` }} onPointerDown={down} onPointerMove={slide} onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lost} onPointerLeave={() => { if (!drag.current) glide.current.slide(0); }}>
          <div className="rack-bar" aria-hidden="true" />
          {items.map((entry, i) => {
            const far = away(i), on = i === active;
            if (far > shown + 1) return null;
            return (
              <button key={entry.product.id} ref={el => { if (el) els.current.set(i, el); else els.current.delete(i); }} type="button" className={`rack-item ${on ? 'is-active' : ''} ${on && !open && solid === entry.product.id ? 'is-3d' : ''}`} onClick={event => press(i, event)} aria-label={`See ${entry.product.name} in 3D`} aria-current={on || undefined} aria-hidden={far > shown || undefined} tabIndex={on ? 0 : -1}>
                <span className="rack-swing">
                  <span className={`rack-turn ${on && back && !open ? 'is-back' : ''}`}>
                    <img src={entry.still} alt="" width="800" height="1000" draggable="false" />
                    {on && <img className="rack-back" src={entry.back} alt="" draggable="false" />}
                  </span>
                  {on && <span ref={slot} className="rack-solid" />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="rack-hint">
          <button type="button" onClick={() => pick(active)}><Rotate3d size={15} strokeWidth={1.5} /> See it in 3D</button>
          <button type="button" onClick={turn}><RotateCw size={14} strokeWidth={1.5} /> {back ? 'See the front' : 'Turn it around'}</button>
          {back && item.plain ? <span>Back design, not a photo</span> : <span className="rack-how"><Move size={12} strokeWidth={1.5} /> Move left or right to browse</span>}
        </div>
        <div className="rack-foot">
          <button type="button" className="rack-arrow" onClick={() => move(-1)} aria-label="Previous piece"><ArrowLeft size={18} strokeWidth={1.4} /></button>
          <p className="rack-name" aria-live="polite"><strong>{product.collectionName || product.name}</strong><span>{product.colorName ? `${product.colorName} · ` : ''}{priceLabel(product)}</span></p>
          <button type="button" className="rack-arrow" onClick={() => move(1)} aria-label="Next piece"><ArrowRight size={18} strokeWidth={1.4} /></button>
        </div>
      </section>
      {open && <RailView item={item} solid={solid} back={back} spinning={spinning} hangerRef={hanger} slot={viewSlot} variants={variants} from={spot} onTurn={turn} onGo={go} onStep={n => go((active + n + count) % count)} onClose={shut} onSize={resize} />}
    </>
  );
}
