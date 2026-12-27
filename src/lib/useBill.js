import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { billOf } from './offers';
import { myPrize } from './puzzle';

// Whether this customer still has their first order ahead of them, or a puzzle prize to use, asked once a visit.
const known = new Map();
const ask = user => {
  if (!known.has(user.uid)) known.set(user.uid, Promise.all([import('./account').then(m => m.loadOrders(user)), myPrize(user)]).then(([rows, prize]) => ({ first: rows.length === 0, prize })).catch(error => { known.delete(user.uid); throw error; }));
  return known.get(user.uid);
};
const USED = 'twenty3-first-order-used';
export const firstOrderUsed = user => { known.set(user.uid, Promise.resolve({ first: false, prize: false })); window.dispatchEvent(new Event(USED)); };
export const prizeWon = user => { known.delete(user.uid); window.dispatchEvent(new Event(USED)); };

export function useBill() {
  const { currentUser } = useAuth(), { cart, getCartTotal } = useCart();
  const [answer, setAnswer] = useState({}), [tries, setTries] = useState(0);
  const waiting = Boolean(currentUser && cart.length);
  useEffect(() => {
    if (!waiting) return undefined;
    let live = true; const say = found => { if (live) setAnswer({ uid: currentUser.uid, ...found }); };
    ask(currentUser).then(say).catch(error => { console.error('Discount not checked', error.code || error); say({ first: 'unknown', prize: false }); });
    return () => { live = false; };
  }, [currentUser, waiting, tries]);
  // Once an order is placed, every open bag forgets the discount.
  useEffect(() => { const again = () => setTries(n => n + 1); window.addEventListener(USED, again); return () => window.removeEventListener(USED, again); }, []);
  // guest: not signed in. checking: still asking. unknown: could not be checked. Otherwise true or false.
  const first = !currentUser ? 'guest' : answer.uid === currentUser.uid ? answer.first : 'checking';
  const prize = Boolean(currentUser && answer.uid === currentUser.uid && answer.prize);
  return { ...billOf(getCartTotal(), first === true, prize), first, prize, retry: () => { setAnswer({}); setTries(n => n + 1); } };
}
