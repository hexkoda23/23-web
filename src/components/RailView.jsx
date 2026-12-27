import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Move, Pause, Play, RotateCw, X } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { priceLabel } from '../lib/price';

const EASE = 'cubic-bezier(.2, .8, .2, 1)';

// The piece you picked, big, on the whole screen. Drag it and it turns all the way round.
export default function RailView({ item, solid, back, spinning, hangerRef, slot, variants, from, onTurn, onGo, onStep, onClose, onSize }) {
  const { addToCart, setIsCartOpen } = useCart(), { product } = item;
  const [size, setSize] = useState(''), [note, setNote] = useState(''), [added, setAdded] = useState(false), [width, setWidth] = useState(0);
  const view = useRef(null), stage = useRef(null), piece = useRef(null), closer = useRef(null), drag = useRef(null), leaving = useRef(0);
  const [seen, setSeen] = useState(product.id);
  if (seen !== product.id) { setSeen(product.id); setSize(''); setNote(''); setAdded(false); }

  useLayoutEffect(() => {
    const fit = () => { const { clientWidth: w, clientHeight: h } = stage.current; setWidth(Math.round(Math.min(w * 0.96, h / 1.25 * 0.97))); };
    fit(); const watch = new ResizeObserver(fit); watch.observe(stage.current); return () => watch.disconnect();
  }, []);
  useEffect(() => { if (width) onSize(width); }, [width, onSize]);

  // It grows out of its place on the rail, and goes back there.
  const place = useCallback(() => {
    const a = from(), b = piece.current?.getBoundingClientRect(); if (!a || !b?.width) return null;
    return `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width})`;
  }, [from]);
  const arrived = useRef(false);
  useLayoutEffect(() => {
    if (!width || arrived.current) return; arrived.current = true;
    const start = place(); if (start) piece.current.animate([{ transform: start }, { transform: 'none' }], { duration: 700, easing: EASE });
  }, [width, place]);
  const close = useCallback(() => {
    if (leaving.current) return;
    hangerRef.current?.face(); const end = place();
    if (end) piece.current.animate([{ transform: 'none' }, { transform: end }], { duration: 420, easing: EASE, fill: 'forwards' });
    view.current.classList.add('is-leaving'); leaving.current = setTimeout(onClose, 380);
  }, [hangerRef, place, onClose]);
  useEffect(() => () => clearTimeout(leaving.current), []);

  useEffect(() => {
    const keys = event => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowLeft') hangerRef.current?.nudge(-0.6);
      if (event.key === 'ArrowRight') hangerRef.current?.nudge(0.6);
      if (event.key !== 'Tab') return;
      const all = [...view.current.querySelectorAll('button, a[href]')], first = all[0], last = all.at(-1);
      if (event.shiftKey ? document.activeElement === first : document.activeElement === last) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
      else if (!view.current.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', keys); return () => window.removeEventListener('keydown', keys);
  }, [close, hangerRef]);
  useEffect(() => {
    const page = document.documentElement, before = page.style.overflow, opener = document.activeElement;
    page.style.overflow = 'hidden'; closer.current.focus({ preventScroll: true });
    return () => { page.style.overflow = before; opener?.focus?.({ preventScroll: true }); };
  }, []);

  const down = event => { if (!event.isPrimary || event.target.closest('button')) return; drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, speed: 0 }; try { stage.current.setPointerCapture(event.pointerId); } catch { /* the pointer has already gone */ } };
  const move = event => {
    const d = drag.current; if (!d || event.pointerId !== d.id) return;
    const by = (event.clientX - d.x) / width * 4.4, dt = Math.max(1, event.timeStamp - d.at) / 1000;
    d.speed = d.speed * 0.6 + by / dt * 0.4; hangerRef.current?.drag(by, (event.clientY - d.y) / width * 1.4);
    d.x = event.clientX; d.y = event.clientY; d.at = event.timeStamp;
  };
  const lift = event => { const d = drag.current; if (!d || event.pointerId !== d.id) return; drag.current = null; hangerRef.current?.release(event.type === 'pointerup' && event.timeStamp - d.at < 90 ? d.speed : 0); };

  const orderable = product.inStock && product.sizes[0] !== 'coming soon', is3d = solid === product.id;
  const buy = () => { if (!size) { setNote('Choose a size first.'); return; } addToCart(product, size, 1); setNote(''); setAdded(true); };

  return (
    <div ref={view} className="rail-view" role="dialog" aria-modal="true" aria-label={`${product.name}, 3D view`}>
      <button ref={closer} type="button" className="av-close" onClick={close} aria-label="Put it back on the rail"><X size={22} strokeWidth={1.4} /></button>
      <div ref={stage} className="rail-view-stage" onPointerDown={down} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift}>
        <div ref={piece} className={`rail-view-piece ${is3d ? 'is-3d' : ''}`} style={{ '--w': `${width}px` }}>
          <span className={`rack-turn ${back ? 'is-back' : ''}`}>
            <img src={item.still} alt={product.name} width="800" height="1000" draggable="false" />
            <img className="rack-back" src={item.back} alt="" draggable="false" />
          </span>
          <span ref={slot} className="rack-solid" />
        </div>
        <button type="button" className="rack-arrow is-prev" onClick={() => onStep(-1)} aria-label="Previous piece"><ArrowLeft size={18} strokeWidth={1.4} /></button>
        <button type="button" className="rack-arrow is-next" onClick={() => onStep(1)} aria-label="Next piece"><ArrowRight size={18} strokeWidth={1.4} /></button>
      </div>
      <div className="rail-view-turn">
        <button type="button" onClick={onTurn}><RotateCw size={15} strokeWidth={1.5} /> {back ? 'Front' : 'Back'}</button>
        <button type="button" onClick={() => (spinning ? hangerRef.current?.stop() : hangerRef.current?.spin('on'))} disabled={!is3d} aria-pressed={spinning}>{spinning ? <Pause size={15} strokeWidth={1.5} /> : <Play size={15} strokeWidth={1.5} />} {spinning ? 'Stop' : 'Keep turning'}</button>
        <p><Move size={13} strokeWidth={1.5} /> {back && item.plain ? 'Back design, not a photo' : 'Drag to turn 360°'}</p>
      </div>
      <div className="rail-view-info">
        <p className="eyebrow">{product.priceOnRelease ? 'Unreleased' : product.isNew ? 'New' : 'The collection'}</p>
        <h3>{product.collectionName || product.name}</h3>
        <p className="rack-price">{priceLabel(product)}</p>
        <p className="rack-text">{product.description}</p>
        {variants.length > 1 && <div className="rack-colors" role="group" aria-label="Colour">{variants.map(v => <button key={v.product.id} type="button" aria-label={v.product.colorName} aria-pressed={v.product.id === product.id} title={v.product.colorName} onClick={() => onGo(v.index)}><span style={{ background: v.product.swatch }} /></button>)}<span>{product.colorName}</span></div>}
        {orderable && <div className="rack-sizes" role="group" aria-label="Size">{product.sizes.map(s => <button key={s} type="button" aria-pressed={size === s} onClick={() => { setSize(s); setNote(''); setAdded(false); }}>{s}</button>)}</div>}
        {note && <p className="rack-note" role="alert">{note}</p>}
        {!orderable ? <Link className="btn btn--ink" to={`/product/${product.id}`}>See the piece</Link>
          : added ? <button type="button" className="btn btn--ink" onClick={() => { close(); setIsCartOpen(true); }}>Added. See your bag</button>
            : <button type="button" className="btn btn--ink" onClick={buy}>Add to bag</button>}
        <div className="rack-links"><Link to={`/ai-studio?style=${product.id}`}>Try it on</Link>{orderable && <Link to={`/product/${product.id}`}>Full details</Link>}</div>
      </div>
    </div>
  );
}
