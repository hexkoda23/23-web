import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Check, Eye, EyeOff, LogOut } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import PageTransition from '../components/PageTransition';
import SignatureCode from '../components/SignatureCode';
import OrderTrack from '../components/OrderTrack';
import { isStoreOwner } from '../lib/growth-api';
import { naira } from '../lib/price';
import { billFrom } from '../lib/offers';
import { changePassword, loadDetails, loadOrders, loadProfiles, requestNewEmail, saveDetails, saveDisplayName } from '../lib/account';
import { checkEmail, checkGender, checkName, checkPassword, checkPhone, GENDERS, initials, PASSWORD_MIN, problem, showPhone, tidyName, tidyPhone } from '../lib/accountRules';
import '../account.css';

function Field({ label, hint, secret, alone, ...input }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="acc-field">
      <label htmlFor={id} className={alone ? 'sr-only' : undefined}>{label}</label>
      <div className="acc-input">
        <input id={id} {...input} type={secret && !shown ? 'password' : secret ? 'text' : input.type || 'text'} aria-describedby={hint ? `${id}-hint` : undefined} />
        {secret && <button type="button" onClick={() => setShown(s => !s)} aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}>{shown ? <EyeOff size={17} strokeWidth={1.5} /> : <Eye size={17} strokeWidth={1.5} />}</button>}
      </div>
      {hint && <p id={`${id}-hint`} className="acc-hint">{hint}</p>}
    </div>
  );
}

// One detail. It reads as a line until it is opened, then it becomes its own small form.
function Row({ label, value, empty = 'Not added yet', note, saved, open, onOpen, onClose, onSave, saveLabel = 'Save', locked, children }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const formRef = useRef(null);
  const editRef = useRef(null);
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (open) (formRef.current?.querySelector('input:checked') || formRef.current?.querySelector('.acc-input input, .acc-choices input'))?.focus({ preventScroll: true });
    else if (wasOpenRef.current && !document.querySelector('.acc-row form')) editRef.current?.focus({ preventScroll: true });
    wasOpenRef.current = open;
  }, [open]);
  const close = () => { setError(''); onClose(); };
  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    setError(''); setBusy(true);
    try { const wrong = await onSave(); if (wrong) setError(wrong); } catch (e) { console.error(`${label} not saved`, e.code || e); setError(problem(e)); }
    setBusy(false);
  };
  return (
    <div className={`acc-row${open ? ' is-open' : ''}`}>
      <h3>{label}</h3>
      {open ? (
        <form ref={formRef} onSubmit={submit} onKeyDown={e => { if (e.key === 'Escape' && !busy) close(); }} noValidate>
          {children}
          {error && <p role="alert" className="acc-error">{error}</p>}
          <div className="acc-actions">
            <button type="submit" className="btn btn--ink" disabled={busy}>{busy ? 'Saving…' : saveLabel}</button>
            <button type="button" className="acc-cancel" onClick={close} disabled={busy}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <div className="acc-value"><p className={value ? '' : 'is-empty'}>{value || empty}</p>{note && <p className="acc-hint">{note}</p>}</div>
          <div className="acc-edit"><span role="status">{saved && <><Check size={14} strokeWidth={1.8} aria-hidden="true" /> Saved</>}</span>{!locked && <button ref={editRef} type="button" onClick={onOpen} aria-label={`${value ? 'Edit' : 'Add'} ${label.toLowerCase()}`}>{value ? 'Edit' : 'Add'}</button>}</div>
        </>
      )}
    </div>
  );
}

const day = date => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export default function Account() {
  const { currentUser, loading, logout, resetPassword } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState(null);
  const [details, setDetails] = useState(null);
  const [failed, setFailed] = useState(false);
  const [orders, setOrders] = useState(null);
  const [tracks, setTracks] = useState({});
  const [profiles, setProfiles] = useState([]);
  const [scans, setScans] = useState({});
  const [open, setOpen] = useState('');
  const [saved, setSaved] = useState('');
  const [draft, setDraft] = useState({});
  const [sentTo, setSentTo] = useState('');
  const [reset, setReset] = useState('');

  useEffect(() => {
    if (!loading && !currentUser) navigate(`/login?redirect=${window.location.hash === '#orders' ? '/account%23orders' : '/account'}`, { replace: true });
  }, [currentUser, loading, navigate]);
  // Order emails open the page at the orders, once they have loaded.
  const ready = Boolean(orders);
  useEffect(() => { if (ready && window.location.hash === '#orders') document.getElementById('orders')?.scrollIntoView(); }, [ready]);

  const fetchDetails = useCallback(() => {
    if (!currentUser) return;
    loadDetails(currentUser).then(data => { setDetails(data); setFailed(false); }).catch(error => { console.error('Details not loaded', error.code || error); setFailed(true); });
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) return undefined;
    let live = true;
    fetchDetails();
    loadOrders(currentUser).then(rows => { if (live) setOrders(rows); }).catch(() => { /* The section stays hidden. */ });
    loadProfiles(currentUser).then(rows => { if (live) setProfiles(rows); }).catch(error => console.error('Profiles not loaded', error.code || error));
    currentUser.getIdToken().then(token => fetch('/api/track', { headers: { Authorization: `Bearer ${token}` } })).then(async r => { if (r.ok && live) setTracks((await r.json()).orders || {}); }).catch(() => { /* The orders still show without their days. */ });
    currentUser.getIdToken().then(token => fetch('/api/profile-scans', { headers: { Authorization: `Bearer ${token}` } })).then(async r => { if (r.ok && live) setScans((await r.json()).scans || {}); }).catch(() => { /* Scan totals are optional. */ });
    return () => { live = false; };
  }, [currentUser, fetchDetails]);

  if (!currentUser) return null;

  const displayName = name ?? currentUser.displayName ?? '';
  const owner = isStoreOwner(currentUser);
  const joined = currentUser.metadata?.creationTime ? new Date(currentUser.metadata.creationTime) : null;
  const set = (key, value) => setDraft(d => ({ ...d, [key]: value }));
  const typed = key => ({ value: draft[key] || '', onChange: e => set(key, e.target.value) });
  const row = (id, start = {}) => ({ open: open === id, saved: saved === id, onOpen: () => { setDraft(start); setSaved(''); setReset(''); setOpen(id); }, onClose: () => setOpen('') });
  const done = id => { setOpen(''); setSaved(id); };
  // Name, gender and phone live on the customer record, so they wait for it to load.
  const onRecord = { locked: !details, empty: details ? 'Not added yet' : failed ? 'Not loaded' : 'Loading…' };
  const saveOne = async (id, wrong, change) => { if (wrong) return wrong; await saveDetails(currentUser, change); setDetails(d => ({ ...d, ...change })); done(id); return ''; };

  const saveEmail = async () => {
    const wrong = checkEmail(draft.email, currentUser.email) || (!draft.password && 'Enter your current password.');
    if (wrong) return wrong;
    const email = draft.email.trim().toLowerCase();
    await requestNewEmail(currentUser, email, draft.password);
    setSentTo(email); setDraft({}); setOpen('');
    return '';
  };
  const savePassword = async () => {
    const wrong = !draft.current ? 'Enter your current password.' : checkPassword(draft.next || '', draft.again || '', draft.current);
    if (wrong) return wrong;
    await changePassword(currentUser, draft.current, draft.next);
    setDraft({}); done('password');
    return '';
  };
  const forgot = async () => {
    setReset('Sending…');
    try { await resetPassword(currentUser.email); setReset(`We sent a reset link to ${currentUser.email}.`); } catch (e) { setReset(problem(e)); }
  };
  // Home first, or this page would see nobody signed in and open the login page.
  const leave = async () => { navigate('/'); try { await logout(); } catch (error) { console.error('Failed to log out', error); } };

  const sections = [['details', 'Personal details'], ['security', 'Sign-in & security'], ...(orders ? [['orders', 'Orders']] : []), ['world', 'Your Twenty3']];

  return (
    <PageTransition>
      <div className="acc">
        <header className="acc-head">
          <span className="acc-mark" aria-hidden="true">{initials(displayName || details?.fullName || currentUser.email)}</span>
          <div>
            <p className="eyebrow">My account</p>
            <h1>{displayName ? <>Hello, <em>{displayName.split(' ')[0]}</em></> : <>Hello <em>there</em></>}</h1>
            {joined && <p className="acc-since">With Twenty3 since {joined.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</p>}
          </div>
        </header>

        <div className="acc-body">
          <nav className="acc-nav" aria-label="Account sections">
            {sections.map(([id, label]) => <a key={id} href={`#${id}`} onClick={e => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); }}>{label}</a>)}
            <button type="button" onClick={leave}><LogOut size={15} strokeWidth={1.5} aria-hidden="true" /> Log out</button>
          </nav>

          <div className="acc-main">
            <section id="details">
              <h2>Personal details</h2>
              <p className="acc-lead">Keep these up to date. They never appear on your public creative profile.</p>
              {failed && <p role="alert" className="acc-notice">We could not load all your details. <button type="button" onClick={() => { setFailed(false); fetchDetails(); }}>Try again</button></p>}
              <Row label="Full name" value={details?.fullName} {...onRecord} {...row('fullName', { fullName: details?.fullName || displayName })} onSave={() => saveOne('fullName', checkName(draft.fullName), { fullName: tidyName(draft.fullName) })}>
                <Field alone label="Full name" autoComplete="name" maxLength={80} {...typed('fullName')} hint="The name we should use for your deliveries." />
              </Row>
              <Row label="Display name" value={displayName} {...row('displayName', { displayName })} onSave={async () => { const next = tidyName(draft.displayName), wrong = checkName(next); if (wrong) return wrong; await saveDisplayName(currentUser, next); setName(next); done('displayName'); return ''; }}>
                <Field alone label="Display name" autoComplete="nickname" maxLength={80} {...typed('displayName')} hint="How we greet you on the site and in our letter." />
              </Row>
              <Row label="Gender" value={details?.gender} {...onRecord} {...row('gender', { gender: details?.gender || '' })} onSave={() => saveOne('gender', checkGender(draft.gender), { gender: draft.gender })}>
                <fieldset className="acc-choices"><legend className="sr-only">Gender</legend>{GENDERS.map(g => <label key={g}><input type="radio" name="gender" value={g} checked={draft.gender === g} onChange={() => set('gender', g)} /><span>{g}</span></label>)}</fieldset>
              </Row>
              <Row label="Phone number" value={details?.phone && showPhone(details.phone)} {...onRecord} {...row('phone', { phone: details?.phone ? showPhone(details.phone) : '' })} onSave={() => saveOne('phone', checkPhone(draft.phone), { phone: tidyPhone(draft.phone) })}>
                <Field alone label="Phone number" type="tel" inputMode="tel" autoComplete="tel" maxLength={22} placeholder="0801 234 5678" {...typed('phone')} />
              </Row>
            </section>

            <section id="security">
              <h2>Sign-in &amp; security</h2>
              <p className="acc-lead">We ask for your current password before changing either of these.</p>
              <Row label="Email" value={currentUser.email} note={sentTo && <>Open the link we sent to <strong>{sentTo}</strong> to finish. Until then, keep using this email.</>} saveLabel="Send confirmation" {...row('email')} onSave={saveEmail}>
                {owner && <p className="acc-notice">Your admin pages open only with {currentUser.email}. If you change it, you will lose them.</p>}
                <Field label="New email" type="email" autoComplete="email" {...typed('email')} hint="We send a link to the new address. Your email changes when you open it, then you log in again." />
                <Field label="Current password" secret autoComplete="current-password" {...typed('password')} />
              </Row>
              <Row label="Password" value="••••••••••" {...row('password')} saveLabel="Change password" onSave={savePassword}>
                <input type="email" autoComplete="username" value={currentUser.email} readOnly hidden />
                <Field label="Current password" secret autoComplete="current-password" {...typed('current')} />
                <Field label="New password" secret autoComplete="new-password" {...typed('next')} hint={`At least ${PASSWORD_MIN} characters.`} />
                <Field label="New password again" secret autoComplete="new-password" {...typed('again')} />
                <p className="acc-hint"><button type="button" onClick={forgot} disabled={reset === 'Sending…'}>Forgot your current password?</button> <span role="status">{reset}</span></p>
              </Row>
            </section>

            {orders && <section id="orders">
              <h2>Orders</h2>
              {orders.length === 0 ? <div className="acc-empty"><p>No orders yet. When you buy a piece, it will be listed here.</p><Link to="/shop" className="btn btn--line">Shop the collection</Link></div>
                : <>
                  <ul className="acc-orders">{orders.map(o => (
                    <li key={o.id}>
                      <div className="acc-thumbs">{(o.items || []).slice(0, 3).map((item, i) => (item.image ? <img key={i} src={item.image} alt="" loading="lazy" /> : null))}</div>
                      <div><p>{(o.items || []).map(item => `${item.name}${item.size ? `, ${item.size}` : ''}${item.quantity > 1 ? ` × ${item.quantity}` : ''}`).join(' · ')}</p><p className="acc-hint">{o.createdAt?.toDate ? `${day(o.createdAt.toDate())} · ` : ''}Order ID {o.id}</p>{billFrom(o).discount > 0 && <p className="acc-hint">Discount: −{naira(billFrom(o).discount)}</p>}{billFrom(o).gift && <p className="acc-hint">Comes with your free unreleased piece</p>}</div>
                      <strong>{naira(o.total || 0)}</strong>
                      <OrderTrack track={tracks[o.id]} />
                    </li>))}</ul>
                  <p className="acc-hint">For payment or delivery news, <Link to="/contact">message us</Link> with your Order ID.</p>
                </>}
            </section>}

            <section id="world">
              <h2>Your Twenty3</h2>
              {profiles.map(profile => (
                <article key={profile.id} className="acc-profile">
                  <div>
                    <p className="eyebrow">Creative profile</p>
                    <h3>{profile.name}</h3>
                    {(profile.craft || profile.city) && <p className="acc-hint">{[profile.craft, profile.city].filter(Boolean).join(' · ')}</p>}
                    {scans[profile.id] && <p className="acc-scans"><strong>{scans[profile.id].week}</strong> scans and visits this week, <strong>{scans[profile.id].total}</strong> all time</p>}
                    <p className="acc-links"><Link to={`/profile/${profile.id}`}>View</Link><Link to={`/identity-forge?edit=${profile.id}`}>Edit</Link></p>
                  </div>
                  <div className="acc-code"><SignatureCode profile={profile} imageClass="acc-signature" buttonClass="acc-cancel" label="Save my signature" /></div>
                </article>
              ))}
              <div className="acc-doors">
                {profiles.length === 0 && <Link to="/identity-forge"><span><strong>Create your creative profile</strong>The page your 23 code opens, so people who scan your outfit can see your work.</span><ArrowUpRight size={18} strokeWidth={1.4} /></Link>}
                <Link to="/ai-studio"><span><strong>Your character</strong>Change their look and dress them in Twenty3.</span><ArrowUpRight size={18} strokeWidth={1.4} /></Link>
                <Link to="/size-guide"><span><strong>Size guide</strong>Find the fit that suits you.</span><ArrowUpRight size={18} strokeWidth={1.4} /></Link>
                {owner && <Link to="/admin/growth"><span><strong>Growth Room</strong>Run the store.</span><ArrowUpRight size={18} strokeWidth={1.4} /></Link>}
                {owner && <Link to="/messages"><span><strong>Contact messages</strong>Read what customers sent.</span><ArrowUpRight size={18} strokeWidth={1.4} /></Link>}
              </div>
            </section>
            <button type="button" className="btn btn--line acc-out" onClick={leave}>Log out</button>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
