import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';

// Each customer has one character. It lives on this device under their account
// and, when the database allows it, on their account so it follows them.
const OLD = '23_character';
const keyFor = uid => `${OLD}_${uid}`;
const read = key => { try { const c = JSON.parse(localStorage.getItem(key)); return c?.body && c.skin ? c : null; } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* works without storage */ } };
const within = (promise, ms) => Promise.race([promise, new Promise(resolve => { setTimeout(() => resolve(null), ms); })]);

export const localCharacter = uid => read(keyFor(uid));
// A character made on this device before accounts were needed.
export const guestCharacter = () => read(OLD);

export async function findCharacter(uid) {
  const here = localCharacter(uid);
  if (here) return here;
  try {
    const found = (await within(getDoc(doc(db, 'users', uid)), 3000))?.data()?.character;
    if (found?.body && found.skin) { write(keyFor(uid), JSON.stringify(found)); return found; }
  } catch { /* offline or not allowed: they choose again */ }
  return null;
}

let waiting;
export function saveCharacter(uid, cfg) {
  write(keyFor(uid), JSON.stringify(cfg));
  clearTimeout(waiting);
  waiting = setTimeout(() => { setDoc(doc(db, 'users', uid), { character: cfg, characterAt: serverTimestamp() }, { merge: true }).catch(() => {}); }, 1500);
}

// Only ever send people to a page of this site.
export const safePath = path => (path?.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\') ? path : '/');

// Where to go after signing in. Someone without a character chooses one first;
// a customer in the middle of paying is never interrupted.
export async function afterSignIn(user, path) {
  const next = safePath(path);
  if (next.startsWith('/checkout') || next.startsWith('/ai-studio')) return next;
  return (await findCharacter(user.uid)) ? next : `/ai-studio?welcome=1&next=${encodeURIComponent(next)}`;
}
