// One prize for each round: 50% off one order, for the first correct answer from any piece.
import { randomBytes } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { HttpError, milliseconds } from './growth-store.js';
import { encode, isRight, secretWords } from './puzzle.js';
import { PRODUCTS } from '../src/data/products.js';
import { isPrizeOrder } from '../src/lib/offers.js';

const ref = db => db.collection('_growth_settings').doc('puzzle');
const fresh = round => ({ round, seed: randomBytes(32).toString('hex') });
const winnerOf = state => (state.winners || []).find(w => w.round === state.round) || null;
const pieces = PRODUCTS.filter(p => !p.hidden && p.writeUp);
// The name in large letters on the piece's own page, since that is the one customers work with.
export const shownName = p => p.collectionName || p.name;
const pieceOf = id => { const piece = pieces.find(p => p.id === id); if (!piece) throw new HttpError(404, 'This piece has no puzzle.'); return piece; };

async function load(db) {
  const found = (await ref(db).get()).data();
  if (found?.seed) return found;
  return db.runTransaction(async tx => {
    const now = (await tx.get(ref(db))).data();
    if (now?.seed) return now;
    const state = { ...fresh(1), enabled: true, winners: [], tries: 0 };
    tx.set(ref(db), state);
    return state;
  });
}
export async function showPuzzle(db, id) {
  const piece = pieceOf(id), state = await load(db);
  if (!state.enabled) return { open: false };
  const winner = winnerOf(state);
  return { open: true, letters: encode(secretWords(state.seed, state.round, id), shownName(piece)), wonAt: winner ? winner.at : null };
}
export async function answerPuzzle(db, user, id, answer) {
  pieceOf(id);
  if (!String(answer || '').trim()) throw new HttpError(400, 'Type your answer first.');
  await load(db);
  return db.runTransaction(async tx => {
    const state = (await tx.get(ref(db))).data();
    if (!state.enabled) throw new HttpError(409, 'The puzzle is closed right now.');
    if (winnerOf(state)) return { won: true, correct: false };
    const correct = isRight(String(answer).slice(0, 200), secretWords(state.seed, state.round, id));
    tx.update(ref(db), { tries: FieldValue.increment(1), ...(correct ? { winners: [...(state.winners || []), { uid: user.uid, email: String(user.email || '').toLowerCase(), piece: id, round: state.round, at: Date.now() }] } : {}) });
    return { won: false, correct };
  });
}
// A win is good for one order. The orders themselves say whether it has been used.
export async function hasPrize(db, uid) {
  const wins = ((await ref(db).get()).data()?.winners || []).filter(w => w.uid === uid);
  if (!wins.length) return false;
  const since = Math.min(...wins.map(w => w.at)), orders = await db.collection('orders').where('userId', '==', uid).get();
  return orders.docs.map(d => d.data()).filter(o => milliseconds(o.createdAt) >= since && isPrizeOrder(o)).length < wins.length;
}
// For the owner's page only: it holds the answers.
export async function puzzleOverview(db) {
  const state = await load(db), name = id => pieces.find(p => p.id === id)?.name || id;
  return { enabled: state.enabled, round: state.round, tries: state.tries || 0, solved: !!winnerOf(state),
    winners: (state.winners || []).map(w => ({ email: w.email, piece: name(w.piece), round: w.round, at: w.at })),
    answers: pieces.map(p => ({ id: p.id, name: p.name, shown: shownName(p), answer: secretWords(state.seed, state.round, p.id).join(' ') })) };
}
export async function setPuzzle(db, enabled) { await load(db); await ref(db).update({ enabled: enabled === true }); }
export async function nextRound(db) {
  await load(db);
  await db.runTransaction(async tx => { const state = (await tx.get(ref(db))).data(); tx.update(ref(db), { ...fresh(state.round + 1), tries: 0, enabled: true }); });
}
