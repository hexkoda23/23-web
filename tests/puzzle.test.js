import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, isRight, secretWords, solve } from '../server/puzzle.js';
import { answerPuzzle, hasPrize, nextRound, puzzleOverview, setPuzzle, showPuzzle } from '../server/puzzle-store.js';
import { PRODUCTS } from '../src/data/products.js';
import { billOf, offerNotes } from '../src/lib/offers.js';

// A small stand-in for the database, with one document and a list of orders.
export function fakeDb(orders = []) {
  let state; const doc = { get: async () => ({ data: () => state && structuredClone(state) }), update: async change => apply(change) };
  const apply = change => { for (const [k, v] of Object.entries(change)) state[k] = v?.constructor?.name === 'NumericIncrementTransform' ? (state[k] || 0) + v.operand : v; };
  let line = Promise.resolve();
  return { orders, collection: name => name === 'orders' ? { where: (_, __, uid) => ({ get: async () => ({ docs: orders.filter(o => o.userId === uid).map(o => ({ data: () => o })) }) }) } : { doc: () => doc },
    runTransaction: work => { const run = line.then(() => work({ get: () => doc.get(), set: (_, value) => { state = structuredClone(value); }, update: (_, change) => apply(change) })); line = run.catch(() => {}); return run; } };
}
const pieces = PRODUCTS.filter(p => !p.hidden && p.writeUp), ada = { uid: 'ada', email: 'Ada@x.test' }, obi = { uid: 'obi', email: 'obi@x.test' };

test('every piece has a puzzle whose letters lead back to its answer', async () => {
  const db = fakeDb(), { answers } = await puzzleOverview(db); assert.equal(answers.length, pieces.length);
  for (const { id, name, shown, answer } of answers) {
    const { letters } = await showPuzzle(db, id);
    assert.equal(solve(letters, shown), answer.replaceAll(' ', '').toUpperCase(), name); assert.ok(isRight(solve(letters, shown), answer.split(' ')));
  }
  assert.equal(new Set(answers.map(a => a.answer)).size, answers.length);
});
test('the clue, followed by hand, gives the letters', () => {
  // "AB" back to front is "BA"; plus the name "BC" (1, 2) is "CC"; twenty-three steps on is "ZZ".
  assert.equal(encode(['ab'], 'BC'), 'ZZ'); assert.equal(solve('ZZ', 'BC'), 'AB');
});
test('spaces, capitals and commas in an answer do not matter', () => { const words = secretWords('seed', 1, 'top-7'); assert.ok(isRight(` ${words.join(', ').toUpperCase()} `, words)); assert.ok(!isRight('', words)); assert.ok(!isRight([...words].reverse().join(' '), words)); });
test('customers are never sent the answer, and only one of two correct answers wins', async () => {
  const db = fakeDb(), { answers } = await puzzleOverview(db), id = answers[0].id;
  assert.deepEqual(Object.keys(await showPuzzle(db, id)).sort(), ['letters', 'open', 'wonAt']);
  assert.deepEqual(await answerPuzzle(db, ada, id, 'one two three'), { won: false, correct: false });
  const both = await Promise.all([answerPuzzle(db, ada, id, answers[0].answer), answerPuzzle(db, obi, answers[1].id, answers[1].answer)]);
  assert.deepEqual(both, [{ won: false, correct: true }, { won: true, correct: false }]);
  assert.ok((await showPuzzle(db, id)).wonAt); assert.equal(await hasPrize(db, 'ada'), true); assert.equal(await hasPrize(db, 'obi'), false);
  assert.equal((await puzzleOverview(db)).tries, 2);
});
test('the prize is good for one order, and a new round has new answers', async () => {
  const db = fakeDb(), { answers } = await puzzleOverview(db), order = total => ({ userId: 'ada', createdAt: Date.now() + 1000, total, items: [{ price: 35000, quantity: 1 }] });
  await answerPuzzle(db, ada, answers[0].id, answers[0].answer);
  db.orders.push(order(35000)); assert.equal(await hasPrize(db, 'ada'), true);
  db.orders.push(order(17500)); assert.equal(await hasPrize(db, 'ada'), false);
  await nextRound(db); const after = await puzzleOverview(db);
  assert.equal(after.round, 2); assert.equal(after.solved, false); assert.equal(after.winners.length, 1); assert.notEqual(after.answers[0].answer, answers[0].answer);
  await setPuzzle(db, false); assert.deepEqual(await showPuzzle(db, answers[0].id), { open: false }); await assert.rejects(answerPuzzle(db, obi, answers[0].id, after.answers[0].answer), /closed/);
});
test('the prize replaces the first-order offer, and the owner is told who really won', () => {
  assert.equal(billOf(35000, true, true).total, 17500);
  const order = (id, email, createdAt) => ({ id, email, createdAt, total: 17500, items: [{ price: 35000, quantity: 1 }] }), winners = [{ email: 'ada@x.test', at: 5 }];
  const first = order('1', 'ada@x.test', 6), again = order('2', 'ada@x.test', 7), fake = order('3', 'obi@x.test', 8), all = [first, again, fake];
  assert.match(offerNotes(first, all, winners)[1], /Puzzle winner/); assert.match(offerNotes(again, all, winners)[1], /already used/); assert.match(offerNotes(fake, all, winners)[1], /did not win/);
});
