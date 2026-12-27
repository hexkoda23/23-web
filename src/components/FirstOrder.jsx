import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { FIRST_ORDER_OFF } from '../lib/offers';
import { FIRST_SEEN, seenOffer } from '../lib/firstVisit';

// The welcome offer. Each new visitor sees it once, on whichever page their link opened.
const QUIET = /^\/(admin|login|signup|checkout|account|ai-studio|profile|identity-forge|privacy)/;

export default function FirstOrder() {
  const { pathname } = useLocation(), { currentUser, loading } = useAuth();
  const [open, setOpen] = useState(false), dialog = useRef(null), quiet = QUIET.test(pathname);
  const remember = () => { try { localStorage.setItem(FIRST_SEEN, 'true'); } catch { /* It may show again next time. */ } };
  const close = () => setOpen(false);
  useEffect(() => {
    if (loading || seenOffer()) return undefined;
    if (currentUser) { remember(); return undefined; }
    if (quiet) return undefined;
    const timer = setTimeout(() => { remember(); setOpen(true); }, 1400);
    return () => clearTimeout(timer);
  }, [loading, currentUser, quiet]);
  useEffect(() => {
    if (!open) return undefined;
    const overflow = document.body.style.overflow, before = document.activeElement; document.body.style.overflow = 'hidden'; dialog.current?.focus();
    const key = event => {
      if (event.key === 'Escape') setOpen(false);
      if (event.key !== 'Tab') return;
      const all = dialog.current.querySelectorAll('a[href],button'), first = all[0], last = all[all.length - 1], at = document.activeElement;
      if (event.shiftKey && (at === first || at === dialog.current)) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && at === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', key);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', key); if (before?.isConnected) before.focus(); };
  }, [open]);
  if (!open || quiet || currentUser) return null;
  const back = encodeURIComponent(pathname === '/' ? '/shop' : pathname);
  return (
    <div className="first-overlay" onClick={close}>
      <section ref={dialog} tabIndex={-1} className="first" role="dialog" aria-modal="true" aria-labelledby="first-title" onClick={event => event.stopPropagation()}>
        <button type="button" className="first-close" aria-label="Close" onClick={close}><X size={22} strokeWidth={1.3} /></button>
        <div className="first-art" aria-hidden="true"><img src="/wardrobe/rail/top-xxiii-skyblue-s.webp" alt="" /><img src="/wardrobe/rail/top-7-s.webp" alt="" /><img src="/wardrobe/rail/top-xxiii-orange-s.webp" alt="" /></div>
        <div className="first-copy">
          <p className="eyebrow">Welcome to Twenty3</p>
          <h2 id="first-title">{FIRST_ORDER_OFF}% off<br />your first order</h2>
          <p>Create a free account and it comes off by itself at checkout. There is no code to remember.</p>
          <Link to={`/signup?redirect=${back}`} className="btn btn--ink" onClick={close}>Create my account</Link>
          <button type="button" className="first-later" onClick={close}>Keep looking</button>
        </div>
      </section>
    </div>
  );
}
