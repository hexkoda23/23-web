import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { billOf } from './offers';

// Whether this customer still has their first order ahead of them, asked once a visit.
const known = new Map();
const ask = user => {
  if (!known.has(user.uid)) known.set(user.uid, import('./account').then(m => m.loadOrders(user)).then(rows => rows.length === 0).catch(error => { known.delete(user.uid); throw error; }));
  return known.get(user.uid);
};
const USED = 'twenty3-first-order-used';
export const firstOrderUsed = user => { known.set(user.uid, Promise.resolve(false)); window.dispatchEvent(new Event(USED)); };

export function useBill() {
  const { currentUser } = useAuth(), { cart, getCartTotal } = useCart();
  const [answer, setAnswer] = useState({}), [tries, setTries] = useState(0);
  const waiting = Boolean(currentUser && cart.length);
  useEffect(() => {
    if (!waiting) return undefined;
    let live = true; const say = first => { if (live) setAnswer({ uid: currentUser.uid, first }); };
    ask(currentUser).then(say).catch(error => { console.error('First order not checked', error.code || error); say('unknown'); });
    return () => { live = false; };
  }, [currentUser, waiting, tries]);
  // Once an order is placed, every open bag forgets the discount.
  useEffect(() => { const again = () => setTries(n => n + 1); window.addEventListener(USED, again); return () => window.removeEventListener(USED, again); }, []);
  // guest: not signed in. checking: still asking. unknown: could not be checked. Otherwise true or false.
  const first = !currentUser ? 'guest' : answer.uid === currentUser.uid ? answer.first : 'checking';
  return { ...billOf(getCartTotal(), first === true), first, retry: () => { setAnswer({}); setTries(n => n + 1); } };
}
