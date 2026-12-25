import { Link, useLocation } from 'react-router-dom';
import { House, Images, Shirt, Sparkles, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

// The bottom bar on phones: the main places, always one thumb away. Pages with
// their own bottom bar or a task to finish go without it.
const HIDDEN = ['/product', '/checkout', '/admin', '/profile', '/login', '/signup'];

export default function TabBar() {
  const { pathname } = useLocation();
  const { currentUser } = useAuth();
  if (HIDDEN.some(path => pathname.startsWith(path))) return null;
  const tabs = [['Home', '/', House], ['Shop', '/shop', Shirt], ['Lookbook', '/lookbook', Images], ['Studio', '/ai-studio', Sparkles], currentUser ? ['Account', '/account', User] : ['Sign in', '/login', User]];
  return <nav className="tabbar" aria-label="Quick navigation">{tabs.map(([label, to, Icon]) => <Link key={to} to={to} aria-current={pathname === to ? 'page' : undefined}><Icon size={20} strokeWidth={1.5} /><span>{label}</span></Link>)}</nav>;
}
