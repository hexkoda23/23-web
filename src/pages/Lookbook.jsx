import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronLeft, ChevronRight, LayoutGrid, Pause, Play, Square, X } from 'lucide-react';

const JF = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27].map(n => `JF-${n}`);
const ARCHIVE = Array.from({ length: 20 }, (_, i) => String(i + 1));
const LOOKS = [...JF, ...ARCHIVE];
const FILTERS = [['All looks', LOOKS], ['Collection JF', JF], ['Archive', ARCHIVE]];
const small = look => `/lookbook/sm/${look}.jpg`;
const large = look => `/lookbook/web/${look}.jpg`;
const number = look => String(LOOKS.indexOf(look) + 1).padStart(2, '0');

const EDIT = [
  ['JF-1', 'The Statement', 'For those who enter a room and own it.'],
  ['JF-8', 'Street Sovereign', 'Lagos energy, global aesthetic.'],
  ['JF-15', 'The Quiet Luxury', 'Understated. Unmistakable.'],
];

// Full-screen viewer: swipe, arrow keys or buttons to move, play for a slideshow.
function Viewer({ looks, index, setIndex, onClose }) {
  const [playing, setPlaying] = useState(false);
  const touch = useRef(null);
  const panel = useRef(null);
  const move = useCallback(step => setIndex(i => (i + step + looks.length) % looks.length), [looks.length, setIndex]);

  useEffect(() => {
    const before = document.activeElement, overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    return () => { document.body.style.overflow = overflow; before?.focus?.(); };
  }, []);
  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') move(1);
      if (e.key === 'ArrowLeft') move(-1);
      if (e.key === 'Tab') {
        const buttons = panel.current.querySelectorAll('button');
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move, onClose]);
  useEffect(() => {
    if (!playing) return undefined;
    const timer = setTimeout(() => move(1), 3000);
    return () => clearTimeout(timer);
  }, [playing, index, move]);
  useEffect(() => { new Image().src = large(looks[(index + 1) % looks.length]); }, [index, looks]);

  const onTouchEnd = e => {
    if (touch.current === null) return;
    const distance = touch.current - e.changedTouches[0].clientX;
    touch.current = null;
    if (Math.abs(distance) > 45) move(distance > 0 ? 1 : -1);
  };
  return (
    <div ref={panel} className="viewer" role="dialog" aria-modal="true" aria-label="Lookbook photo" tabIndex={-1} onTouchStart={e => { touch.current = e.touches.length === 1 ? e.touches[0].clientX : null; }} onTouchEnd={onTouchEnd}>
      <div className="viewer-top">
        <span>Look {number(looks[index])} <i>{index + 1} / {looks.length}</i></span>
        <button onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}>{playing ? <Pause size={18} strokeWidth={1.5} /> : <Play size={18} strokeWidth={1.5} />}</button>
        <button onClick={onClose} aria-label="Close photo"><X size={22} strokeWidth={1.4} /></button>
      </div>
      <img key={looks[index]} src={large(looks[index])} alt={`Twenty3 look ${number(looks[index])}`} />
      <div className="viewer-nav">
        <button onClick={() => move(-1)} aria-label="Previous look"><ChevronLeft size={22} strokeWidth={1.4} /></button>
        <Link to="/shop">Shop the collection <ArrowUpRight size={13} /></Link>
        <button onClick={() => move(1)} aria-label="Next look"><ChevronRight size={22} strokeWidth={1.4} /></button>
      </div>
    </div>
  );
}

export default function Lookbook() {
  const [filter, setFilter] = useState(0);
  const [single, setSingle] = useState(false);
  const [open, setOpen] = useState(null); // which list the viewer is showing
  const [index, setIndex] = useState(0);
  const looks = FILTERS[filter][1];
  const view = (list, i) => { setOpen(list); setIndex(i); };
  const close = useCallback(() => setOpen(null), []);

  return (
    <div className="lookbook">
      <section className="look-hero">
        <img src="/lookbook/web/JF-24.jpg" alt="A Twenty3 wearer in white shirt and green trousers with a scannable code" fetchPriority="high" />
        <div className="look-hero-copy"><p className="eyebrow">Visual archive · 2025 — 2026</p><h1>The lookbook</h1><p>An expression of Lagos. A world of your own.</p></div>
      </section>
      <div className="look-bar">
        <div className="look-filters" role="group" aria-label="Filter looks">{FILTERS.map(([name, list], i) => <button key={name} onClick={() => setFilter(i)} aria-pressed={filter === i}>{name} <sup>{list.length}</sup></button>)}</div>
        <div className="look-view" role="group" aria-label="Photo size">
          <button onClick={() => setSingle(false)} aria-pressed={!single} aria-label="Small photos"><LayoutGrid size={17} strokeWidth={1.5} /></button>
          <button onClick={() => setSingle(true)} aria-pressed={single} aria-label="Large photos"><Square size={16} strokeWidth={1.5} /></button>
        </div>
      </div>
      <div className={`look-grid ${single ? 'is-single' : ''}`}>
        {looks.map((look, i) => <button key={look} onClick={() => view(looks, i)} aria-label={`Open look ${number(look)}`}><img src={single ? large(look) : small(look)} alt={`Twenty3 look ${number(look)}`} loading="lazy" /><span>{number(look)}</span></button>)}
      </div>
      <section className="look-edit">
        <div className="section-head"><div><p className="eyebrow">Editor’s pick</p><h2>The 23 Edit</h2></div></div>
        <div className="look-edit-row">{EDIT.map(([look, title, text]) => <button key={look} onClick={() => view(LOOKS, LOOKS.indexOf(look))}><img src={small(look)} srcSet={`${small(look)} 600w, ${large(look)} 1600w`} sizes="(max-width: 767px) 78vw, 33vw" alt="" loading="lazy" /><h3>{title}</h3><p>{text}</p></button>)}</div>
      </section>
      <section className="look-end"><p className="eyebrow">Ready to wear</p><h2>Own the look</h2><p>Limited quantities. Shop before it’s gone.</p><Link to="/shop" className="btn btn--ink">Shop the collection</Link></section>
      {open && <Viewer looks={open} index={index} setIndex={setIndex} onClose={close} />}
    </div>
  );
}
