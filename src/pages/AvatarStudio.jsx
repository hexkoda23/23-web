import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Camera, Download, Dices, Glasses, Maximize2, Move, Palette, Pause, Play, RotateCcw, RotateCw, ScanFace, Shirt, ShoppingBag, SlidersHorizontal, Smile, Undo2, Waves, X } from 'lucide-react';
import { Stage, hairThumbs, shoeThumbs, faceCrop } from '../avatar/stage';
import { RAIL, SHOES, EXTRAS, dress, wornProducts, wearProduct } from '../avatar/wardrobe';
import * as O from '../avatar/options';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { findCharacter, guestCharacter, localCharacter, safePath, saveCharacter } from '../lib/character';
import { PRODUCTS } from '../data/products';
import { canOrder, naira, priceLabel } from '../lib/price';

const whole = c => (c ? { ...O.PLAYERS.ada, ...c, hair: O.fitHair(c.hair, c.gender), body: { ...O.PLAYERS.ada.body, ...c.body } } : null);
const TABS = [['outfit', 'Outfit', Shirt], ['face', 'Face', Smile], ['hair', 'Hair', Waves], ['body', 'Body', SlidersHorizontal], ['extras', 'Extras', Glasses], ['pose', 'Pose', Camera]];
const RACKS = [['jackets', 'Jackets'], ['tops', 'Tops'], ['bottoms', 'Trousers'], ['sets', 'Sets'], ['shoes', 'Shoes'], ['extras', 'Extras']];
const onRack = id => (id === 'shoes' ? SHOES : RAIL[id]);
const FITS = PRODUCTS.filter(p => !p.hidden).length;
const WHO = [['woman', 'Woman'], ['man', 'Man'], ['neutral', 'Neutral']];

const Group = ({ title, children }) => <div className="av-group"><h3>{title}</h3>{children}</div>;
const Pills = ({ label, list, value, onPick }) => <div className="av-pills" role="group" aria-label={label}>{list.map(([id, name]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onPick(id)}>{name}</button>)}</div>;
function Swatches({ label, list, value, onPick, custom = true, none }) {
  return <div className="av-swatches" role="group" aria-label={label}>
    {none && <button type="button" className="is-none" aria-label={none} title={none} aria-pressed={!value || value === 'none'} onClick={() => onPick('none')} />}
    {list.filter(Boolean).map((c, i) => <button key={c} type="button" style={{ '--c': c }} aria-label={`${label} ${i + 1}`} aria-pressed={value === c} onClick={() => onPick(c)} />)}
    {custom && <label className="av-custom" title="Any colour"><input type="color" value={value?.startsWith?.('#') ? value : '#8d7757'} onChange={e => onPick(e.target.value)} aria-label={`${label}, any colour`} /></label>}
  </div>;
}
const Slider = ({ name, low, high, value, onChange }) => <label className="av-slider"><span>{name}</span><input type="range" min="0" max="1" step="0.01" value={value} onChange={e => onChange(Number(e.target.value))} aria-label={name} style={{ '--v': `${value * 100}%` }} /><small><i>{low}</i><i>{high}</i></small></label>;

function Look({ products, onClose, onRemoveAll }) {
  const { addToCart } = useCart();
  const [sizes, setSizes] = useState({}), [note, setNote] = useState('');
  const box = useRef(null);
  const ready = products.filter(p => canOrder(p) && p.sizes[0] !== 'coming soon'), total = ready.reduce((sum, p) => sum + p.price, 0);
  useEffect(() => { const before = document.activeElement; box.current?.focus(); return () => before?.focus?.(); }, []);
  const add = () => {
    const missing = ready.find(p => p.sizes.length > 1 && !sizes[p.id]);
    if (missing) { setNote(`Choose a size for ${missing.collectionName || missing.name}.`); return; }
    ready.forEach(p => addToCart(p, sizes[p.id] || p.sizes[0], 1)); onRemoveAll();
  };
  return <div className="av-look" onClick={onClose}><section ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Your look" onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === 'Escape') onClose(); }}>
    <header><h2>Your look</h2><button type="button" onClick={onClose} aria-label="Close"><X size={20} strokeWidth={1.4} /></button></header>
    {products.length === 0 && <p className="av-empty">Nothing on yet. Pick a piece from the Outfit tab.</p>}
    <ul>{products.map(p => <li key={p.id}><img src={p.image} alt="" /><div><Link to={`/product/${p.id}`}>{p.collectionName || p.name}</Link><span>{p.colorName ? `${p.colorName} · ` : ''}{priceLabel(p)}</span>{ready.includes(p) && p.sizes.length > 1 ? <div className="av-sizes" role="group" aria-label={`Size for ${p.name}`}>{p.sizes.map(s => <button key={s} type="button" aria-pressed={sizes[p.id] === s} onClick={() => { setSizes({ ...sizes, [p.id]: s }); setNote(''); }}>{s}</button>)}</div> : !ready.includes(p) && <em>{p.priceOnRelease ? 'Unreleased. Try it now, buy it at release.' : 'Sizes coming soon.'}</em>}</div></li>)}</ul>
    {note && <p className="av-note" role="alert">{note}</p>}
    {ready.length > 0 && <button type="button" className="btn btn--ink" onClick={add}>Add {ready.length === 1 ? 'it' : `all ${ready.length}`} to bag · {naira(total)}</button>}
  </section></div>;
}

const picture = w => (w.upper || w.slot || w.kind ? w.product.image : `/wardrobe/cutouts/${w.alias || w.id}-f.webp`);

export default function AvatarStudio() {
  const [params] = useSearchParams();
  const wanted = params.get('style') || params.get('tryOn');
  const { currentUser } = useAuth(), uid = currentUser.uid;
  const [saved, setSaved] = useState(() => whole(localCharacter(uid)));
  const guest = useMemo(() => whole(guestCharacter()), []);
  const next = params.get('next') ? safePath(params.get('next')) : null;
  const asked = wanted ? wearProduct(saved || O.PLAYERS.ada, wanted) : null;
  const missing = wanted && !asked ? PRODUCTS.find(p => p.id === wanted) : null;
  const [cfg, setCfg] = useState(asked || saved || O.PLAYERS.ada);
  const [picking, setPicking] = useState(!asked || !saved || params.has('welcome'));
  const [tab, setTab] = useState('outfit');
  const [rack, setRack] = useState(() => (asked ? RACKS.find(([id]) => RAIL[id]?.some(w => w.id === wanted))?.[0] : null) || 'all');
  const [view, setView] = useState('body'), [full, setFull] = useState(false), [paint, setPaint] = useState(false), [spin, setSpin] = useState(false), [look, setLook] = useState(false), [busy, setBusy] = useState(false), [broken, setBroken] = useState(false);
  const [thumbs, setThumbs] = useState({}), [shoePics, setShoePics] = useState({}), [canUndo, setCanUndo] = useState(false);
  const holder = useRef(null), stage = useRef(null), past = useRef([]), lastEdit = useRef(0), panel = useRef(null), looks = useRef({}), opener = useRef(null), closer = useRef(null);

  useEffect(() => {
    try { stage.current = new Stage(holder.current); } catch { setBroken(true); return undefined; }
    if (import.meta.env.DEV) window.__stage = stage.current;
    return () => { stage.current?.dispose(); stage.current = null; };
  }, []);
  // On a new device, the character saved on the account is offered again.
  useEffect(() => { let live = true; if (!saved) findCharacter(uid).then(found => { if (live && found) setSaved(whole(found)); }); return () => { live = false; }; }, [uid, saved]);
  // Several changes in one frame (a slider being dragged) are drawn once.
  useEffect(() => {
    const id = requestAnimationFrame(() => stage.current?.show(picking ? [O.PLAYERS.ada, O.PLAYERS.tobi] : [cfg], picking ? O.WHITE : undefined));
    return () => cancelAnimationFrame(id);
  }, [cfg, picking]);
  useEffect(() => { if (!picking) saveCharacter(uid, cfg); }, [cfg, picking, uid]);
  useEffect(() => { stage.current?.setFocus(picking ? 'body' : view); }, [view, picking]);
  useEffect(() => { stage.current?.spin(spin); }, [spin]);
  // Full view covers the whole screen. Escape or the cross brings the studio back.
  useEffect(() => {
    if (!full) return undefined;
    const back = opener.current, keys = e => {
      if (e.key === 'Escape') setFull(false);
      if (e.key === 'ArrowLeft') stage.current?.turn(-0.6);
      if (e.key === 'ArrowRight') stage.current?.turn(0.6);
    };
    const before = document.documentElement.style.overflow;
    stage.current?.setFull(true); document.documentElement.style.overflow = 'hidden'; window.addEventListener('keydown', keys); closer.current?.focus({ preventScroll: true });
    return () => { stage.current?.setFull(false); document.documentElement.style.overflow = before; window.removeEventListener('keydown', keys); setSpin(false); requestAnimationFrame(() => back?.focus({ preventScroll: true })); };
  }, [full]);

  const set = useCallback(change => setCfg(now => {
    const t = Date.now();
    if (t - lastEdit.current > 500) { past.current = [...past.current.slice(-24), now]; setCanUndo(true); }
    lastEdit.current = t;
    return { ...now, ...(typeof change === 'function' ? change(now) : change) };
  }), []);
  const undo = () => { const last = past.current.pop(); if (last) setCfg(last); lastEdit.current = 0; setCanUndo(past.current.length > 0); };
  const choose = id => { setTab(id); setView(id === 'face' || id === 'hair' ? 'head' : id === 'outfit' && rack === 'shoes' ? 'feet' : 'body'); panel.current?.scrollTo({ top: 0 }); };
  const start = who => { setCfg(who); setPicking(false); choose('outfit'); };
  const setBody = (key, value) => set(now => ({ body: { ...now.body, [key]: value } }));
  // Switching keeps the outfit and remembers each face, so going back loses nothing.
  const setGender = id => set(now => {
    if (now.gender === id) return {};
    looks.current[now.gender] = { ...Object.fromEntries(O.LOOK_KEYS.map(k => [k, now[k]])), name: now.name };
    const swap = { Ada: 'Tobi', Tobi: 'Ada' }[now.name];
    return looks.current[id] || { ...O.lookFor(id), ...(swap && id !== 'neutral' ? { name: id === 'man' ? 'Tobi' : 'Ada' } : {}) };
  });

  // Hairstyle pictures are drawn on this character the first time the tab opens.
  useEffect(() => {
    if (tab !== 'hair' || picking) return undefined;
    let live = true; const key = `${cfg.gender}${cfg.skin}${cfg.hairColor}`, styles = O.hairFor(cfg.gender);
    if (thumbs.key === key && Object.keys(thumbs).length > styles.length) return undefined;
    const wait = setTimeout(() => hairThumbs(styles, cfg, (id, src) => { if (live) setThumbs(now => ({ ...(now.key === key ? now : {}), key, [id]: src })); return live; }).catch(() => {}), 380);
    return () => { live = false; clearTimeout(wait); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, picking, cfg.gender, cfg.skin, cfg.hairColor]);
  // The shoes are drawn as they are worn, so every tile shows the real pair.
  useEffect(() => {
    if (tab !== 'outfit' || picking || !['all', 'shoes'].includes(rack) || shoePics.key === cfg.skin) return undefined;
    let live = true; const key = cfg.skin;
    const wait = setTimeout(() => { const made = { key }; shoeThumbs(SHOES, cfg, (id, src) => { made[id] = src; return live; }).then(() => { if (live) setShoePics(made); }).catch(() => {}); }, rack === 'shoes' ? 60 : 900);
    return () => { live = false; clearTimeout(wait); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, picking, rack, cfg.skin, shoePics.key]);
  const eyeThumbs = useMemo(() => (tab === 'face' && !picking ? Object.fromEntries(O.EYES.map(([id]) => [id, faceCrop({ ...cfg, eyes: id, expression: 'calm' }, [548, 470, 300, 200])])) : {}), [tab, picking, cfg]);

  const products = useMemo(() => wornProducts(cfg), [cfg]);
  const total = products.filter(canOrder).reduce((sum, p) => sum + p.price, 0);
  const clothes = dress(cfg), jacketAway = cfg.jacketOff && dress({ ...cfg, jacketOff: false }).jacket;
  const wear = (kind, id) => set(now => {
    if (kind === 'shoes') return { shoes: now.shoes === id ? 'none' : id };
    if (kind === 'extras') { const e = RAIL.extras.find(x => x.id === id); return { [e.slot]: now[e.slot] === e.value ? 'none' : e.value }; }
    if (kind === 'sets') return now.set === id ? { set: null } : { set: id, jacket: null, jacketOpen: false, jacketOff: false };
    if (kind === 'jackets' && id === 'off') return { jacketOff: true };
    if (kind === 'jackets' && now.jacket === id && !now.set) return { jacketOff: !now.jacketOff };
    const key = { jackets: 'jacket', tops: 'top', bottoms: 'bottom' }[kind];
    return { [key]: now[key] === id && !now.set ? null : id, set: null, ...(kind === 'jackets' ? { jacketOff: false, ...(now.set ? { jacketOpen: true } : {}) } : {}) };
  });
  const isOn = (kind, id) => (kind === 'jackets' && (id === 'off' || cfg.jacketOff) ? id === 'off' && !clothes.jacket : kind === 'extras' ? RAIL.extras.some(x => x.id === id && cfg[x.slot] === x.value) : kind === 'shoes' ? cfg.shoes === id : kind === 'sets' ? cfg.set === id : !cfg.set && cfg[{ jackets: 'jacket', tops: 'top', bottoms: 'bottom' }[kind]] === id) || (kind === 'tops' && cfg.set && clothes.top?.id === id);
  const save = async () => {
    setBusy(true);
    try {
      const blob = await stage.current.snapshot({ name: cfg.name || 'you', line: products.map(p => p.collectionName || p.name).join('  ·  ') || 'Twenty3' }), file = new File([blob], `twenty3-${(cfg.name || 'look').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`, { type: 'image/png' });
      if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    } catch { /* closing the share sheet is not an error */ } finally { setBusy(false); }
  };
  const backgrounds = <Swatches label="Background colour" list={O.BACKGROUNDS} value={cfg.scene} onPick={scene => set({ scene })} />;
  const scene = O.sceneOf(picking ? O.WHITE : cfg.scene);

  return (
    <div className="av" style={{ '--s1': scene.stops[0], '--s2': scene.stops[1], '--s3': scene.stops[2], '--si': scene.ink }}>
      <section className={`av-app ${picking ? 'is-picking' : ''} ${full ? 'is-full' : ''}`} {...(full ? { role: 'dialog', 'aria-modal': true, 'aria-label': `${cfg.name || 'Your character'}, full view` } : {})}>
        <div className="av-stage">
          <div ref={holder} className="av-canvas" role="img" aria-label={picking ? 'Two characters, Ada and Tobi' : `${cfg.name || 'Your character'} wearing ${products.map(p => p.name).join(', ') || 'no pieces yet'}`} />
          {broken && <p className="av-broken">This browser cannot show 3D. <Link to="/stylist">Use the stylist instead</Link>.</p>}
          {picking ? (
            <>
              <div className="av-title"><p className="eyebrow">{currentUser.displayName ? `Welcome, ${currentUser.displayName.split(' ')[0]}` : '23 Studio'}</p><h1>Choose your <em>character.</em></h1></div>
              <div className="av-pick">
                <button type="button" onClick={() => start(wanted ? wearProduct(O.PLAYERS.ada, wanted) || O.PLAYERS.ada : O.PLAYERS.ada)}>Ada<small>Woman</small></button>
                <button type="button" onClick={() => start(wanted ? wearProduct(O.PLAYERS.tobi, wanted) || O.PLAYERS.tobi : O.PLAYERS.tobi)}>Tobi<small>Man</small></button>
                <div>{(saved || guest) && <button type="button" onClick={() => start(wanted ? wearProduct(saved || guest, wanted) || saved || guest : saved || guest)}>Continue as {(saved || guest).name || 'yours'}</button>}<button type="button" onClick={() => start(O.randomCharacter())}><Dices size={15} strokeWidth={1.5} /> Surprise me</button></div>
                {missing && <p>{missing.name} cannot be worn in 3D yet. Everything else on the rail can.</p>}
              </div>
            </>
          ) : (
            <>
              <input className="av-name" value={cfg.name} maxLength={16} aria-label="Character name" placeholder="Name" onChange={e => set({ name: e.target.value })} />
              <div className="av-who" role="group" aria-label="Woman, man or neutral">{WHO.map(([id, name]) => <button key={id} type="button" aria-pressed={cfg.gender === id} onClick={() => setGender(id)}>{name}</button>)}</div>
              <div className="av-tools">
                <button type="button" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo"><Undo2 size={18} strokeWidth={1.5} /></button>
                <button type="button" onClick={() => set(O.randomOutfit())} aria-label="Style me at random" title="Style me"><Dices size={18} strokeWidth={1.5} /></button>
                <button type="button" onClick={() => setView(view === 'head' ? 'body' : 'head')} aria-pressed={view === 'head'} aria-label={view === 'head' ? 'Show the whole outfit' : 'Look closer at the face'} title="Face or full look"><ScanFace size={18} strokeWidth={1.5} /></button>
                <button type="button" onClick={() => stage.current?.turn(Math.PI)} aria-label="Turn around" title="Turn around"><RotateCw size={18} strokeWidth={1.5} /></button>
                <button type="button" onClick={() => setPaint(!paint)} aria-expanded={paint} aria-pressed={paint} aria-label="Background colour" title="Background colour"><Palette size={18} strokeWidth={1.5} /></button>
              </div>
              {paint && <div className="av-paint"><p>Background <button type="button" onClick={() => setPaint(false)} aria-label="Close background colours"><X size={16} strokeWidth={1.5} /></button></p>{backgrounds}</div>}
              <button ref={opener} type="button" className="av-open" onClick={() => { setView('body'); setFull(true); }}><Maximize2 size={15} strokeWidth={1.6} /> Full view</button>
              {next && <Link className="av-next" to={next}>Done, continue</Link>}
              {(clothes.jacket || jacketAway) && <div className="av-zip">
                {clothes.jacket && <button type="button" onClick={() => set({ jacketOpen: !cfg.jacketOpen })}>{cfg.jacketOpen ? 'Close jacket' : 'Open jacket'}</button>}
                <button type="button" onClick={() => set({ jacketOff: !cfg.jacketOff })}>{clothes.jacket ? 'Take off jacket' : 'Put jacket on'}</button>
              </div>}
              <p className="av-hint"><Move size={12} strokeWidth={1.5} /> {full ? 'Drag to turn and tilt. Pinch or scroll to zoom.' : 'Drag to turn'}</p>
              {full && <>
                <button ref={closer} type="button" className="av-close" onClick={() => setFull(false)} aria-label="Close full view"><X size={22} strokeWidth={1.4} /></button>
                <div className="av-full">
                  <div className="av-views" role="group" aria-label="Look at">{[['body', 'Whole look'], ['head', 'Face'], ['feet', 'Shoes']].map(([id, name]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => { if (view === id) stage.current?.setFocus(id); setView(id); }}>{name}</button>)}</div>
                  <div className="av-turns">
                    <button type="button" onClick={() => stage.current?.turn(-Math.PI / 4)} aria-label="Turn left"><RotateCcw size={19} strokeWidth={1.5} /></button>
                    <button type="button" onClick={() => setSpin(!spin)} aria-pressed={spin} aria-label={spin ? 'Stop turning' : 'Keep turning'}>{spin ? <Pause size={19} strokeWidth={1.5} /> : <Play size={19} strokeWidth={1.5} />}</button>
                    <button type="button" onClick={() => stage.current?.turn(Math.PI / 4)} aria-label="Turn right"><RotateCw size={19} strokeWidth={1.5} /></button>
                    <button type="button" onClick={save} disabled={busy} aria-label="Save the picture"><Download size={19} strokeWidth={1.5} /></button>
                  </div>
                </div>
              </>}
            </>
          )}
        </div>

        {!picking && (
          <div className="av-side">
            <div className="av-tabs" role="tablist" aria-label="Edit">{TABS.map(([id, name, icon]) => { const TabIcon = icon; return <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => choose(id)}><TabIcon size={19} strokeWidth={1.4} /><span>{name}</span></button>; })}</div>
            <div className="av-panel" ref={panel} role="tabpanel" aria-label={tab}>
              {tab === 'outfit' && <>
                <div className="av-racks" role="group" aria-label="Kind of piece">{[['all', `All ${FITS}`], ...RACKS].map(([id, name]) => <button key={id} type="button" aria-pressed={rack === id} onClick={() => { setRack(id); setView(id === 'shoes' ? 'feet' : 'body'); panel.current?.scrollTo({ top: 0 }); }}>{name}</button>)}</div>
                {RACKS.filter(([id]) => rack === 'all' || rack === id).map(([kind, title]) => {
                  const list = rack === 'all' && kind !== 'shoes' ? onRack(kind).filter(w => w.product) : onRack(kind);
                  return <section key={kind} className="av-rack" aria-label={title}>
                    {rack === 'all' && <h3>{title} <span>{list.length}</span></h3>}
                    <div className="av-clothes">{kind === 'jackets' && <button type="button" aria-pressed={isOn('jackets', 'off')} onClick={() => wear('jackets', 'off')}><i className="is-off" /><span>No jacket</span><small>Show what is under it</small></button>}{list.map(w => <button key={w.id} type="button" aria-pressed={Boolean(isOn(kind, w.id))} onClick={() => wear(kind, w.id)}>
                      {kind === 'shoes' ? (shoePics[w.id] ? <img className="is-shoe" src={shoePics[w.id]} alt="" /> : <i />) : w.product ? <img src={picture(w)} alt="" loading="lazy" /> : <i />}
                      <span>{w.product ? (w.product.collectionName ? `${w.product.collectionName}, ${w.product.colorName}` : w.product.name) : w.name}</span>
                      <small>{w.product ? priceLabel(w.product) : w.kind ? 'For styling only' : ''}</small></button>)}</div>
                  </section>;
                })}
              </>}
              {tab === 'face' && <>
                <Group title="Skin"><Swatches label="Skin" list={O.SKINS} value={cfg.skin} onPick={skin => set({ skin })} /></Group>
                <Group title="Expression"><Pills label="Expression" list={O.EXPRESSIONS} value={cfg.expression} onPick={expression => set({ expression })} /></Group>
                <Group title="Eyes"><div className="av-eyes" role="group" aria-label="Eye shape">{O.EYES.map(([id, name]) => <button key={id} type="button" aria-pressed={cfg.eyes === id} aria-label={name} onClick={() => set({ eyes: id })}><img src={eyeThumbs[id]} alt="" /></button>)}</div>
                  <Swatches label="Eye colour" list={O.EYE_COLORS} value={cfg.eyeColor} onPick={eyeColor => set({ eyeColor })} />
                  <Slider name="Size" low="Small" high="Large" value={cfg.eyeSize} onChange={eyeSize => set({ eyeSize })} /><Slider name="Spacing" low="Close" high="Wide" value={cfg.eyeGap} onChange={eyeGap => set({ eyeGap })} /><Slider name="Position" low="Low" high="High" value={cfg.eyeHeight} onChange={eyeHeight => set({ eyeHeight })} />
                  <Pills label="Lashes" list={[[false, 'Natural lashes'], [true, 'Long lashes']]} value={cfg.lashes} onPick={lashes => set({ lashes })} /></Group>
                <Group title="Face shape"><Pills label="Face shape" list={O.FACES} value={cfg.face} onPick={face => set({ face })} /><Slider name="Jaw" low="Soft" high="Strong" value={cfg.jaw} onChange={jaw => set({ jaw })} /><Slider name="Head size" low="Natural" high="Anime" value={cfg.headSize} onChange={headSize => set({ headSize })} /></Group>
                <Group title="Brows"><Pills label="Brows" list={O.BROWS} value={cfg.brows} onPick={brows => set({ brows })} /><Slider name="Thickness" low="Fine" high="Bold" value={cfg.browWeight} onChange={browWeight => set({ browWeight })} /><Swatches label="Brow colour" list={O.HAIR_COLORS.slice(0, 9)} value={cfg.browColor} onPick={browColor => set({ browColor })} /></Group>
                <Group title="Nose and mouth"><Slider name="Nose" low="Small" high="Full" value={cfg.nose} onChange={nose => set({ nose })} /><Slider name="Lips" low="Thin" high="Full" value={cfg.lips} onChange={lips => set({ lips })} /><Slider name="Mouth" low="Small" high="Wide" value={cfg.mouthSize} onChange={mouthSize => set({ mouthSize })} /><Swatches label="Lip colour" none="Natural lips" list={O.LIP_COLORS} value={cfg.lipColor} onPick={c => set({ lipColor: c === 'none' ? '' : c })} /></Group>
                <Group title="Make-up"><Pills label="Make-up" list={O.MAKEUP} value={cfg.makeup} onPick={makeup => set({ makeup })} />{cfg.makeup !== 'none' && <Swatches label="Shadow colour" list={O.SHADOW_COLORS} value={cfg.makeupColor} onPick={makeupColor => set({ makeupColor })} />}<Slider name="Blush" low="None" high="Warm" value={cfg.blush} onChange={blush => set({ blush })} /></Group>
                <Group title="Facial hair"><Pills label="Facial hair" list={O.FACIAL_HAIR} value={cfg.facialHair} onPick={facialHair => set({ facialHair })} /></Group>
                <Group title="Marks"><Pills label="Marks" list={O.MARKS} value={cfg.mark} onPick={mark => set({ mark })} /></Group>
              </>}
              {tab === 'hair' && <>
                <div className="av-hair" role="group" aria-label="Hairstyle">{O.hairFor(cfg.gender).map(([id, name]) => <button key={id} type="button" aria-pressed={cfg.hair === id} onClick={() => set({ hair: id })}>{thumbs[id] ? <img src={thumbs[id]} alt="" /> : <i />}<span>{name}</span></button>)}</div>
                <Group title="Colour"><Swatches label="Hair colour" list={O.HAIR_COLORS} value={cfg.hairColor} onPick={hairColor => set({ hairColor })} /></Group>
                <Group title="Tips"><Swatches label="Tip colour" none="No tip colour" list={O.HAIR_COLORS.slice(5)} value={cfg.hairTips} onPick={hairTips => set({ hairTips })} /></Group>
                <Group title="Cut"><Slider name="Length" low="Short" high="Long" value={cfg.hairLength} onChange={hairLength => set({ hairLength })} /><Slider name="Volume" low="Sleek" high="Big" value={cfg.hairVolume} onChange={hairVolume => set({ hairVolume })} /></Group>
              </>}
              {tab === 'body' && <>
                <Group title="Woman, man or neutral"><Pills label="Woman, man or neutral" list={WHO} value={cfg.gender} onPick={setGender} /></Group>
                <Group title="Shape">{O.BODY.map(([key, name, low, high]) => <Slider key={key} name={name} low={low} high={high} value={cfg.body[key]} onChange={v => setBody(key, v)} />)}</Group>
                <Group title="Skin"><Swatches label="Skin" list={O.SKINS} value={cfg.skin} onPick={skin => set({ skin })} /></Group>
              </>}
              {tab === 'extras' && <>
                {[['headwear', 'Headwear'], ['eyewear', 'Eyewear'], ['neckwear', 'Neck'], ['earrings', 'Earrings'], ['wrist', 'Wrist']].map(([key, name]) => <Group key={key} title={name}><Pills label={name} list={EXTRAS[key]} value={cfg[key] || 'none'} onPick={v => set({ [key]: v })} /></Group>)}
                <Group title="Metal"><Pills label="Metal" list={[['gold', 'Gold'], ['silver', 'Silver']]} value={cfg.metal} onPick={metal => set({ metal })} /></Group>
                <Group title="Base layer"><Swatches label="Base layer" list={['#2b2a2c', '#f1efea', '#8f8b84', '#5c1122', '#123a28', '#e4551f']} value={cfg.base} onPick={base => set({ base })} /></Group>
              </>}
              {tab === 'pose' && <>
                <Group title="Pose"><Pills label="Pose" list={O.POSE_LIST} value={cfg.pose} onPick={pose => set({ pose })} /></Group>
                <Group title="Background colour">{backgrounds}</Group>
                <Group title="Film sets"><div className="av-scenes" role="group" aria-label="Film sets">{O.SCENES.map(s => <button key={s.id} type="button" aria-pressed={cfg.scene === s.id} onClick={() => set({ scene: s.id })}><i style={{ background: `linear-gradient(${(s.film.stops || s.stops).join(',')})` }} /><span>{s.name}</span></button>)}</div></Group>
                <button type="button" className="btn btn--line av-save" onClick={save} disabled={busy}><Download size={15} strokeWidth={1.5} /> {busy ? 'Saving' : 'Save the picture'}</button>
                <button type="button" className="av-again" onClick={() => { setPicking(true); setView('body'); }}>Start with someone new</button>
              </>}
            </div>
            <div className="av-bar"><p><strong>{products.length} {products.length === 1 ? 'piece' : 'pieces'}</strong><span>{total ? naira(total) : 'Nothing to buy yet'}</span></p><button type="button" className="av-icon" onClick={save} disabled={busy} aria-label="Save the picture"><Download size={18} strokeWidth={1.5} /></button><button type="button" className="btn btn--ink" onClick={() => setLook(true)}><ShoppingBag size={15} strokeWidth={1.5} /> Get the look</button></div>
          </div>
        )}
      </section>
      {look && <Look products={products} onClose={() => setLook(false)} onRemoveAll={() => setLook(false)} />}
      <section className="av-more"><p>Rather see it on yourself?</p><Link className="text-link" to="/stylist?tab=tryon">Try a piece on your own photo</Link><Link className="text-link" to="/stylist">Ask the stylist</Link></section>
    </div>
  );
}
