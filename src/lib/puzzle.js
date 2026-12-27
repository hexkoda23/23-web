import { auth } from './firebase';

// Remembered on this device only, so a winner whose prize cannot be checked is told so and never quietly charged full price.
const WON = 'twenty3-puzzle-won';
const wonHere = user => { try { return localStorage.getItem(WON) === user.uid; } catch { return false; } };

async function call(url, options = {}, signedIn = true) {
  const token = signedIn ? await auth.currentUser?.getIdToken() : null;
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(12000), headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'We could not reach the puzzle. Please try again.');
  return data;
}
export const loadPuzzle = piece => call(`/api/puzzle?piece=${encodeURIComponent(piece)}`, {}, false);
export async function sendAnswer(user, piece, answer) {
  const result = await call('/api/puzzle', { method: 'POST', body: JSON.stringify({ piece, answer }) });
  if (result.correct) try { localStorage.setItem(WON, user.uid); } catch { /* The server remembers the win. */ }
  return result;
}
export async function myPrize(user) {
  try { return (await call('/api/puzzle?mine=1')).prize === true; } catch (error) { if (wonHere(user)) throw error; return false; }
}
