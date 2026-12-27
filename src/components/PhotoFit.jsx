import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Download, Image as ImageIcon, Lock, Move, RefreshCw, X } from 'lucide-react';
import { FITS, fitGroup } from '../lib/fit/shapes';
import { priceLabel } from '../lib/price';
import { trackStyleEvent } from '../lib/styleEngine';
import '../photofit.css';

const GROUPS = [['jackets', 'Jackets'], ['tops', 'Tops'], ['bottoms', 'Trousers'], ['sets', 'Sets']], LOOSE = [['close', 'Closer', 0.94], ['true', 'As made', 1], ['roomy', 'Roomier', 1.07]];
const nameOf = p => (p.product.collectionName ? `${p.product.collectionName}, ${p.product.colorName}` : p.product.name);
const pieces = worn => ['bottoms', 'sets', 'tops', 'jackets'].map(g => worn[g] && FITS[g].find(p => p.id === worn[g])).filter(Boolean);
const still = () => new Promise(resolve => setTimeout(resolve, 30));

export default function PhotoFit({ product }) {
  const first = product && fitGroup(product.id), cannot = product && !first ? product.name : '';
  const [group, setGroup] = useState(first || 'tops'), [worn, setWorn] = useState(() => (first ? { [first]: product.id } : { tops: 'top-raglan-green' }));
  const [adult, setAdult] = useState(false), [step, setStep] = useState('start'), [line, setLine] = useState(''), [error, setError] = useState(''), [note, setNote] = useState('');
  const [solo, setSolo] = useState(false), [turn, setTurn] = useState(0), [loose, setLoose] = useState('true'), [shape, setShape] = useState(null), [before, setBefore] = useState(false), [saving, setSaving] = useState(false);
  const canvas = useRef(null), view = useRef(null), box = useRef(null), tools = useRef(null), last = useRef(worn), run = useRef(0), tilt = useRef(0);
  const list = useMemo(() => pieces(worn), [worn]), ready = step === 'ready';

  // The scanner is fetched while the visitor is still choosing a photo.
  useEffect(() => { const id = setTimeout(() => { tools.current ||= Promise.all([import('../lib/fit/scan'), import('../lib/fit/view')]); tools.current.then(([s]) => s.loadScanner()).catch(() => { tools.current = null; }); }, 600); return () => clearTimeout(id); }, []);
  useEffect(() => () => { run.current += 1; view.current?.dispose(); view.current = null; }, []);

  const fit = useCallback(() => {
    const el = box.current, v = view.current; if (!el || !shape) return; const wide = el.clientWidth, tall = el.clientHeight, k = Math.min(wide / shape.w, tall / shape.h), w = Math.floor(shape.w * k);
    canvas.current.style.width = `${w}px`; canvas.current.style.height = `${Math.floor(shape.h * k)}px`; v?.resize(w);
  }, [shape]);
  useEffect(() => { if (!shape) return undefined; fit(); const watch = new ResizeObserver(fit); watch.observe(box.current); return () => watch.disconnect(); }, [fit, shape]);

  const aim = (x, on = solo) => { setTurn(x); view.current?.aim(x, tilt.current, on ? 1 : 0); };
  const dressIn = async (next, size = loose) => {
    const v = view.current; if (!v?.scan) return; const parts = pieces(next).flatMap(p => p.parts); let shown = parts, hint = '';
    if (!v.scan.legs && next.sets) { shown = parts.filter(p => p.kind !== 'legs'); hint = 'Only the top half fits in this photo. Use a full-length photo to see the trousers too.'; }
    setError('');
    try { if (await v.wear(shown, LOOSE.find(l => l[0] === size)[2])) { last.current = next; setNote(hint); trackStyleEvent('tryon_preview_ready', { productId: Object.values(next).filter(Boolean).join(',') || 'none', mode: 'body-scan-3d' }); } } catch (e) { setError(e.message || 'This piece could not be fitted. Try another one.'); setWorn(last.current); }
  };

  const open = async event => {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; const mine = ++run.current, live = () => mine === run.current;
    setError(''); setNote(''); setStep('scanning'); setLine('Opening your photo'); setSolo(false); setTurn(0); tilt.current = 0; setBefore(false); const url = URL.createObjectURL(file);
    try {
      if (file.type && !file.type.startsWith('image/')) throw new Error('Please choose a photo, for example a JPG or PNG.');
      tools.current ||= Promise.all([import('../lib/fit/scan'), import('../lib/fit/view')]);
      const [{ scanPhoto }, { FitView }] = await tools.current.catch(() => { tools.current = null; throw new Error('The fitting room could not load. Check your connection and try again.'); }); await still();
      const scan = await scanPhoto(url, text => live() && setLine(text)); if (!live()) return;
      if (!view.current) { try { view.current = new FitView(canvas.current); } catch { throw new Error('This browser cannot show 3D. Try another browser or device.'); } }
      const v = view.current; v.compare(false); v.shared.turn.value.set(0, 0); v.shared.solo.value = 0; v.setScan(scan); if (import.meta.env.DEV) window.__fit = v;
      setShape({ w: scan.w, h: scan.h }); box.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); setLine('Mapping your body in 3D'); trackStyleEvent('tryon_started', { productId: Object.values(worn).filter(Boolean).join(',') });
      await v.scanning(2600); if (!live()) return; setLine('Wrapping the cloth around you');
      let look = worn; if (!scan.legs && look.bottoms) { look = { tops: 'top-raglan-green' }; setWorn(look); setGroup('tops'); }
      if (scan.back) { const all = pieces(look); if (all.some(p => p.parts.some(q => !q.back))) { look = { tops: 'top-raglan-green' }; setWorn(look); } }
      last.current = {}; await dressIn(look); if (!live()) return; v.settle(); setStep('ready');
      if (look !== worn) setNote(scan.legs ? 'This photo shows your back, so we started with a piece we can show from behind.' : 'This photo stops above the knees, so we started with a top. Use a full-length photo for trousers.'); else if (scan.people > 1) setNote('We dressed the person who takes up most of the photo.');
      // One slow look round, so it is clear the clothes have depth.
      v.aim(0.8, 0, 0); setTimeout(() => live() && view.current?.aim(-0.7, 0, 0), 700); setTimeout(() => live() && view.current?.aim(0, 0, 0), 1500);
    } catch (e) { if (live()) { setError(e.message || 'This photo could not be scanned. Try another one.'); setStep('start'); setShape(null); } } finally { URL.revokeObjectURL(url); }
  };

  const pick = (g, id) => {
    const on = worn[g] === id, next = { ...worn, [g]: on ? null : id }; if (!on && g === 'sets') { next.tops = null; next.bottoms = null; next.jackets = null; } if (!on && (g === 'tops' || g === 'bottoms')) next.sets = null;
    setWorn(next); if (ready) dressIn(next);
  };
  const drag = e => {
    if (!ready || (e.pointerType === 'mouse' && e.button)) return; const el = e.currentTarget, x0 = e.clientX, y0 = e.clientY, from = turn, low = tilt.current, wide = Math.max(220, el.clientWidth * 0.55); el.setPointerCapture?.(e.pointerId);
    const move = m => { tilt.current = m.pointerType === 'mouse' ? Math.max(-1, Math.min(1, low - (m.clientY - y0) / wide)) : low; aim(Math.max(-1, Math.min(1, from + (m.clientX - x0) / wide))); }, end = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  };
  const save = async () => {
    setSaving(true);
    try { const blob = await view.current.picture(), file = new File([blob], 'twenty3-on-me.jpg', { type: 'image/jpeg' }); if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); } } catch { /* closing the share sheet is not an error */ } finally { setSaving(false); }
  };
  const reset = () => { run.current += 1; view.current?.clear(); setStep('start'); setShape(null); setError(''); setNote(''); setTurn(0); };

  const chooser = (icon, label, extra, kind) => <label className={`btn ${kind} ${adult ? '' : 'is-off'}`}>{icon} {label}<input type="file" accept="image/*" {...extra} disabled={!adult} onChange={open} /></label>;
  return (
    <div className="fit">
      <div className="fit-stage">
        <div className={`fit-box ${shape ? 'has-photo' : ''}`} ref={box} onPointerDown={drag}>
          <canvas ref={canvas} hidden={!shape} role="img" aria-label={ready ? `Your photo, wearing ${list.map(nameOf).join(', ') || 'your own clothes'}` : 'Your photo being scanned'} />
          {step === 'start' && <div className="fit-start">
            <h2>See it <em>on you.</em></h2>
            <p>Add a photo. We scan your body in 3D, then wrap the clothes around it.</p>
            <label className="fit-ok"><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} /><span>The person in this photo is 18 or over, and it is me or I have their permission.</span></label>
            <div className="fit-buttons">{chooser(<ImageIcon size={16} strokeWidth={1.5} />, 'Choose a photo', {}, 'btn--ink')}<span className="fit-camera">{chooser(<Camera size={16} strokeWidth={1.5} />, 'Take a photo', { capture: 'environment' }, 'btn--line')}</span></div>
            {error && <p className="fit-error" role="alert">{error}</p>}
            <p className="fit-private"><Lock size={13} strokeWidth={1.6} /> Your photo stays on this device. It is never uploaded.</p>
          </div>}
          {step === 'scanning' && <p className="fit-line" role="status">{line}</p>}
          {ready && before && <p className="fit-line">Before</p>}
        </div>
        {ready && <div className="fit-bar">
          <div className="fit-switch" role="group" aria-label="How to look at it">{[[false, 'Photo'], [true, '3D']].map(([on, name]) => <button key={name} type="button" aria-pressed={solo === on} onClick={() => { setSolo(on); aim(on ? 0.45 : 0, on); }}>{name}</button>)}</div>
          <label className="fit-turn"><Move size={14} strokeWidth={1.5} /><input type="range" min="-1" max="1" step="0.01" value={turn} onChange={e => aim(Number(e.target.value))} aria-label="Turn" /></label>
          <div className="fit-acts">
            <button type="button" aria-pressed={before} onClick={() => { setBefore(!before); view.current?.compare(!before); }}>{before ? 'After' : 'Before'}</button>
            <button type="button" onClick={save} disabled={saving} aria-label="Save the picture" title="Save the picture"><Download size={18} strokeWidth={1.5} /></button>
            <button type="button" onClick={reset} aria-label="Use another photo" title="Use another photo"><RefreshCw size={17} strokeWidth={1.5} /></button>
          </div>
        </div>}
      </div>

      <div className="fit-side">
        {cannot && <p className="fit-note">{cannot} cannot be tried on a photo yet. Everything below can.</p>}
        {step !== 'start' && error && <p className="fit-error" role="alert">{error}</p>}
        {note && !error && <p className="fit-note" role="status">{note}</p>}
        <div className="fit-tabs" role="group" aria-label="Kind of piece">{GROUPS.map(([id, name]) => <button key={id} type="button" aria-pressed={group === id} onClick={() => setGroup(id)}>{name}</button>)}</div>
        <div className="fit-list">{FITS[group].map(p => <button key={p.id} type="button" aria-pressed={worn[group] === p.id} disabled={step === 'scanning'} onClick={() => pick(group, p.id)}><img src={p.product.image} alt="" loading="lazy" /><span>{nameOf(p)}</span><small>{priceLabel(p.product)}</small></button>)}</div>
        <div className="fit-size"><h3>Fit</h3><div className="fit-switch" role="group" aria-label="Fit">{LOOSE.map(([id, name]) => <button key={id} type="button" aria-pressed={loose === id} onClick={() => { setLoose(id); if (ready) dressIn(worn, id); }}>{name}</button>)}</div></div>
        {list.length > 0 && <ul className="fit-worn" aria-label="What you are trying on">{list.map(p => { const g = fitGroup(p.id); return <li key={p.id}><span>{nameOf(p)}<small>{priceLabel(p.product)}</small></span><Link className="btn btn--ink" to={`/product/${p.id}`}>Choose a size</Link><button type="button" onClick={() => pick(g, p.id)} aria-label={`Take off ${nameOf(p)}`}><X size={16} strokeWidth={1.5} /></button></li>; })}</ul>}
        <p className="fit-tip">Works best standing up, facing the camera, in close-fitting clothes with your arms a little away from your body. It is a picture of the style, not a measurement: use the <Link to="/size-guide">size guide</Link> for your size.</p>
      </div>
    </div>
  );
}
