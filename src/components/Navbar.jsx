import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShoppingBag, X, User, Search, ArrowUpRight } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import BrandLogo from './BrandLogo';
import MusicPlayer from './MusicPlayer';
import SearchModal from './SearchModal';

const links = [['New arrivals', '/shop?category=new'], ['Collection', '/shop'], ['Lookbook', '/lookbook'], ['For creatives', '/creatives'], ['23 Studio', '/ai-studio'], ['Ask the stylist', '/stylist'], ['The house', '/about']];
const ticker = [['Your work, on your back. For creatives →', '/creatives'], ['15% off your first order when you create an account →', '/signup'], ['Free delivery in Nigeria on orders of ₦50,000 and above'], ['Above ₦500,000, a free unreleased piece in your own style'], ['Made in Lagos'], ['The 23 Raglan is here →', '/shop?category=new'], ['Every piece carries a code']];
const services = [['Your creative profile', '/identity-forge'], ['My account', '/account'], ['Size guide', '/size-guide'], ['Client services', '/contact'], ['Questions & answers', '/faq']];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { getCartCount, toggleCart } = useCart();
  const { currentUser } = useAuth();
  const location = useLocation();
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const progressRef = useRef(null);
  useEffect(() => {
    let frame = 0;
    const handleScroll = () => {
      setScrolled(window.scrollY > 60);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        progressRef.current?.style.setProperty('--progress', max > 0 ? Math.min(1, window.scrollY / max) : 0);
      });
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', handleScroll); window.removeEventListener('resize', handleScroll); };
  }, [location.pathname]);
  useEffect(() => {
    if (!menuOpen && !searchOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = e => {
      if (e.key === 'Escape') { setMenuOpen(false); setSearchOpen(false); triggerRef.current?.focus(); }
      if (e.key === 'Tab' && menuOpen) {
        const controls = menuRef.current?.querySelectorAll('a, button');
        if (!controls?.length) return;
        const first = controls[0], last = controls[controls.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    if (menuOpen) menuRef.current?.querySelector('button')?.focus();
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onKey); };
  }, [menuOpen, searchOpen]);
  const closeMenu = () => { setMenuOpen(false); triggerRef.current?.focus(); };
  return <>
    <a href="#main-content" className="skip-link">Skip to content</a>
    <header className={`hdr ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="hdr-ticker"><div className="hdr-ticker-track">{[0, 1].map(copy => <div key={copy} className="hdr-ticker-run" aria-hidden={copy === 1 || undefined}>{ticker.map(([text, to]) => to ? <Link key={text} to={to} tabIndex={copy ? -1 : undefined}>{text}</Link> : <span key={text}>{text}</span>)}</div>)}</div></div>
      <div className="hdr-bar">
        <div className="hdr-start"><button ref={triggerRef} className="hdr-menu" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen}><span className="hdr-burger" aria-hidden="true"><i /><i /><i /></span><span>Menu</span></button><MusicPlayer className="hdr-sound" /><nav className="hdr-links" aria-label="Main navigation">{links.slice(0, 4).map(([label, to]) => <Link key={to} to={to} aria-current={`${location.pathname}${location.search}` === to ? 'page' : undefined}>{label}</Link>)}</nav></div>
        <Link to="/" aria-label="Twenty3 home" className="hdr-logo"><BrandLogo /></Link>
        <div className="hdr-actions"><Link to="/ai-studio" className="hdr-pill">23 Studio</Link><button onClick={() => setSearchOpen(true)} aria-label="Search products"><Search size={18} strokeWidth={1.6} /></button><Link to={currentUser ? '/account' : '/login'} className="hdr-account" aria-label={currentUser ? 'My account' : 'Sign in'}><User size={18} strokeWidth={1.6} /></Link><button onClick={toggleCart} aria-label={`Shopping bag, ${getCartCount()} items`} className="bag-action"><ShoppingBag size={18} strokeWidth={1.6} />{getCartCount() > 0 && <span key={getCartCount()} className="bag-count">{getCartCount()}</span>}</button></div>
        <span ref={progressRef} className="hdr-progress" aria-hidden="true" />
      </div>
    </header>
    {menuOpen && <div className="menu-overlay" onClick={closeMenu}><section ref={menuRef} className="house-menu" role="dialog" aria-modal="true" aria-label="Explore Twenty3" onClick={e => e.stopPropagation()}><div className="menu-top"><span className="eyebrow">Explore Twenty3</span><button onClick={closeMenu} aria-label="Close menu"><X size={24} strokeWidth={1.2} /></button></div><nav aria-label="Collection navigation">{links.map(([label, to]) => <Link key={to} to={to} onClick={closeMenu}>{label}<ArrowUpRight size={18} strokeWidth={1} /></Link>)}</nav><div className="menu-services">{services.map(([label, to]) => <Link key={to} to={to} onClick={closeMenu}>{label}</Link>)}</div><p className="menu-note">Luxury. Identity. Exclusivity.<br />Lagos, Nigeria.</p></section></div>}
    <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
  </>;
}
