import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, RotateCw, X } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { RAIL } from '../avatar/wardrobe';
import WEAR from '../data/wear.json';
import { SCRIPT_CAPSULE, WRAP_JACKETS } from '../data/drop26';
import { priceLabel } from '../lib/price';

// Each picture is one garment already on its hanger, hook and peg included, so
// the hanger always sits inside the neck or clips the waistband.
const hung = product => {
  const back = WEAR[product.id]?.back && (product.functionalCategory !== 'bottoms' || product.id === 'script-denim-charcoal') && !product.id.startsWith('top-21');
  return { product, front: `/wardrobe/rail/${product.id}.webp`, back: back ? `/wardrobe/rail/${product.id}-b.webp` : null };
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
  const { addToCart } = useCart();
  const [tab, setTab] = useState('drop');
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [back, setBack] = useState(false);
  const [size, setSize] = useState('');
  const [note, setNote] = useState('');
  const [room, setRoom] = useState({ width: 1000, height: 560 });
  const stage = useRef(null), drag = useRef(null), panel = useRef(null);
  const items = RAILS.find(r => r.id === tab).items, item = items[active], product = item.product;

  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setRoom({ width: entry.contentRect.width, height: entry.contentRect.height }));
    watch.observe(stage.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => { if (open) panel.current?.focus({ preventScroll: true }); }, [open]);

  const count = items.length;
  const fresh = () => { setBack(false); setSize(''); setNote(''); };
  const go = index => { setActive((index + count) % count); fresh(); };
  const change = id => { setTab(id); setActive(0); setOpen(false); fresh(); };
  const variants = useMemo(() => items.map((entry, index) => ({ ...entry, index })).filter(entry => product.variantGroup && entry.product.variantGroup === product.variantGroup && entry.product.swatch), [items, product]);

  // One piece faces you. Its neighbours hang either side with clear wall between.
  const small = room.width < 768;
  const piece = Math.min(room.height * 0.8, room.width * (small ? 0.94 : 0.42));
  const shown = Math.min(small ? 1 : 2, Math.floor((count - 1) / 2));
  const steps = small ? [0, 0.72, 1.4, 2.1] : [0, 0.9, 1.62, 2.4];
  const away = i => { const half = Math.floor(count / 2); return ((i - active + half + count) % count) - half; };

  const down = event => { drag.current = { x: event.clientX, moved: false }; };
  const move = event => {
    const d = drag.current;
    if (!d || Math.abs(event.clientX - d.x) < (small ? 44 : 90)) return;
    go(active + (event.clientX < d.x ? 1 : -1)); d.x = event.clientX; d.moved = true;
  };
  const press = index => {
    const moved = drag.current?.moved; drag.current = null;
    if (moved) return;
    if (index === active) setOpen(true); else go(index);
  };
  const keys = event => {
    if (event.key === 'ArrowRight') { event.preventDefault(); go(active + 1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); go(active - 1); }
    if (event.key === 'Escape') setOpen(false);
  };
  const orderable = product.inStock && product.sizes[0] !== 'coming soon';
  const buy = () => { if (!size) { setNote('Choose a size first.'); return; } addToCart(product, size, 1); setNote(''); };

  return (
    <section className={`rack ${open ? 'is-open' : ''}`} aria-label="The rail" onKeyDown={keys}>
      <div className="rack-head"><p className="eyebrow">The rail</p><h2>Take one <em>off the hanger.</em></h2></div>
      <div className="rack-tabs" role="group" aria-label="Choose a rail">{RAILS.map(r => <button key={r.id} type="button" aria-pressed={tab === r.id} onClick={() => change(r.id)}>{r.name}</button>)}</div>
      <div ref={stage} className="rack-stage" style={{ '--w': `${piece}px` }} onPointerDown={down} onPointerMove={move} onPointerUp={() => { window.setTimeout(() => { drag.current = null; }, 0); }} onPointerCancel={() => { drag.current = null; }}>
        <div className="rack-bar" aria-hidden="true" />
        {items.map((entry, i) => {
          const d = away(i), far = Math.abs(d), on = far === 0;
          if (far > shown + 1) return null;
          return (
            <button key={entry.product.id} type="button" className={`rack-item ${on ? 'is-active' : ''}`} style={{ '--x': `${Math.sign(d) * steps[Math.min(far, 3)] * piece}px`, '--s': on ? 1 : 0.7, opacity: far > shown ? 0 : 1, zIndex: 10 - far }} onClick={() => press(i)} aria-label={on ? `Open ${entry.product.name}` : `Look at ${entry.product.name}`} aria-current={on || undefined} aria-hidden={far > shown || undefined} tabIndex={on ? 0 : -1}>
              <span className="rack-swing">
                <span className={`rack-turn ${on && back ? 'is-back' : ''}`}>
                  <img src={entry.front} alt="" width="800" height="1000" draggable="false" />
                  {entry.back && on && <img className="rack-back" src={entry.back} alt="" draggable="false" />}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="rack-foot">
        <button type="button" className="rack-arrow" onClick={() => go(active - 1)} aria-label="Previous piece"><ArrowLeft size={18} strokeWidth={1.4} /></button>
        <p className="rack-name" aria-live="polite"><strong>{product.collectionName || product.name}</strong><span>{product.colorName ? `${product.colorName} · ` : ''}{priceLabel(product)}</span></p>
        <button type="button" className="rack-arrow" onClick={() => go(active + 1)} aria-label="Next piece"><ArrowRight size={18} strokeWidth={1.4} /></button>
      </div>

      <aside ref={panel} className="rack-panel" aria-label={product.name} inert={!open} tabIndex={-1}>
        <button type="button" className="rack-close" onClick={() => setOpen(false)} aria-label="Put it back"><X size={20} strokeWidth={1.4} /></button>
        <p className="eyebrow">{product.priceOnRelease ? 'Unreleased' : product.isNew ? 'New' : 'The collection'}</p>
        <h3>{product.collectionName || product.name}</h3>
        <p className="rack-price">{priceLabel(product)}</p>
        <p className="rack-text">{product.description}</p>
        {variants.length > 1 && <div className="rack-colors" role="group" aria-label="Colour">{variants.map(v => <button key={v.product.id} type="button" aria-label={v.product.colorName} aria-pressed={v.index === active} title={v.product.colorName} onClick={() => go(v.index)}><span style={{ background: v.product.swatch }} /></button>)}<span>{product.colorName}</span></div>}
        {orderable && <div className="rack-sizes" role="group" aria-label="Size">{product.sizes.map(s => <button key={s} type="button" aria-pressed={size === s} onClick={() => { setSize(s); setNote(''); }}>{s}</button>)}</div>}
        {note && <p className="rack-note" role="alert">{note}</p>}
        {orderable ? <button type="button" className="btn btn--ink" onClick={buy}>Add to bag</button> : <Link className="btn btn--ink" to={`/product/${product.id}`}>See the piece</Link>}
        <div className="rack-links">
          {item.back && <button type="button" onClick={() => setBack(!back)}><RotateCw size={13} /> {back ? 'See the front' : 'Turn it around'}</button>}
          <Link to={`/ai-studio?style=${product.id}`}>Try it on</Link>
          {orderable && <Link to={`/product/${product.id}`}>Full details</Link>}
        </div>
      </aside>
    </section>
  );
}
