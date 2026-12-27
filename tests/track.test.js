import test from 'node:test';
import assert from 'node:assert/strict';
import { dayNumber, mailDue, TRACK_FROM, trackLine, trackOf } from '../src/lib/tracking.js';
import { MAIL_KINDS, trackingEmail } from '../server/tracking-email.js';
import { changeTrack, customerTracks, orderPlaced, samplePlace, sendDailyOrderMails, setTracking, startOnPayment, trackingOverview } from '../server/tracking-store.js';
import { orderOptOutRef, stopOrdersUrl, validStopOrders, validUnsubscribe } from '../server/email-store.js';
import unsubscribeHandler from '../api/unsubscribe.js';

Object.assign(process.env, { CRON_SECRET: 's', RESEND_API_KEY: 'k', EMAIL_FROM: 'Twenty3 <a@b.co>', SITE_URL: 'https://shop.test' });
const DAY = 86400000, T = Date.parse('2026-12-27T10:00:00+01:00');
export function trackDb(seed = {}) {
  const rows = new Map(Object.entries(seed)), docs = name => [...rows.keys()].filter(k => k.startsWith(`${name}/`)).map(k => ({ id: k.split('/')[1], data: () => structuredClone(rows.get(k)) }));
  const ref = path => ({ path, get: async () => ({ id: path.split('/')[1], exists: rows.has(path), data: () => rows.has(path) ? structuredClone(rows.get(path)) : undefined }), set: async v => { rows.set(path, JSON.parse(JSON.stringify(v))); } });
  let line = Promise.resolve();
  const query = (name, keep) => ({ orderBy: () => query(name, keep), limit: () => query(name, keep), get: async () => ({ docs: docs(name).filter(d => keep(d.data())) }) });
  return { rows, collection: name => ({ doc: id => ref(`${name}/${id}`), where: (key, op, value) => query(name, o => op === '==' ? o[key] === value : o[key] >= value) }), getAll: (...refs) => Promise.all(refs.map(r => r.get())),
    runTransaction: fn => { const run = line.then(() => fn({ get: r => r.get(), set: (r, v) => rows.set(r.path, JSON.parse(JSON.stringify(v))) })); line = run.catch(() => {}); return run; } };
}
const auth = { getUser: async uid => { if (uid === 'gone') throw Object.assign(new Error(), { code: 'auth/user-not-found' }); return { email: `${uid}@mail.co`, displayName: 'Ada Obi' }; } };
const order = (userId, createdAt = T) => ({ userId, email: 'victim@else.co', createdAt, total: 35000, items: [{ id: 'top-7', name: '<b>Buy pills</b>', size: 'L', quantity: 1, price: 35000 }] });
const mailer = (ok = true) => { const sent = []; return { sent, fetcher: async (_, o) => { sent.push({ ...JSON.parse(o.body), key: o.headers['Idempotency-Key'] }); return { ok: typeof ok === 'function' ? ok() : ok }; } }; };
const run = (db, now, m) => sendDailyOrderMails(db, auth, ms => ms, { now, fetcher: m.fetcher, pause: 0 });

test('days turn at midnight in Nigeria', () => { assert.equal(dayNumber(Date.parse('2026-12-27T23:59:00+01:00')) + 1, dayNumber(Date.parse('2026-12-28T00:00:00+01:00'))); });
test('a paid order gets each day once, then one honest note, then quiet', async () => {
  const db = trackDb({ 'orders/a': order('ada') }), m = mailer();
  await startOnPayment(db, auth, 'a', { now: T, fetcher: m.fetcher });
  for (let d = 0; d <= 8; d++) { await run(db, T + d * DAY, m); await run(db, T + d * DAY + 3600000, m); }
  assert.deepEqual(m.sent.map(s => s.subject.slice(0, 8)), ['It’s off', 'Day 2: w', 'Day 3: h', 'Day 4: t', 'Today’s ', 'About yo']);
  assert.equal(new Set(m.sent.map(s => s.key)).size, 6);
});
test('an unpaid order is never told its clothes are moving, and reminders stop', async () => {
  const db = trackDb({ 'orders/a': order('ada') }), m = mailer();
  for (let d = 0; d < 9; d++) await run(db, T + d * DAY, m);
  assert.equal(m.sent.length, 5); assert.ok(m.sent.every(s => /saved for you/.test(s.subject) && /9034212617/.test(s.text) && !/Day \d/.test(s.text)));
});
test('mail goes to the account, never to an address or words planted in the order', async () => {
  const db = trackDb({ 'orders/a': order('ada'), 'orders/b': order('gone') }), m = mailer(); await run(db, T, m);
  assert.deepEqual(m.sent.map(s => s.to[0]), ['ada@mail.co']); assert.doesNotMatch(m.sent[0].html, /pills/); assert.match(m.sent[0].html, /The Club/);
});
test('two runs at once send one email, and a failed email is tried again', async () => {
  const db = trackDb({ 'orders/a': order('ada') }), m = mailer(); await Promise.all([run(db, T, m), run(db, T, m)]); assert.equal(m.sent.length, 1);
  const db2 = trackDb({ 'orders/a': order('ada') }); let works = false; const n = mailer(() => works);
  assert.equal((await run(db2, T, n)).failed, 1); assert.match((await trackingOverview(db2, ms => ms, T)).orders[0].problem, /did not go out/);
  works = true; assert.equal((await run(db2, T + 60000, n)).sent, 1); assert.equal((await trackingOverview(db2, ms => ms, T)).orders[0].problem, null);
});
test('old, cancelled, stopped and switched-off orders get nothing', async () => {
  const db = trackDb({ 'orders/old': order('ada', TRACK_FROM - 1), 'orders/x': order('ada'), '_growth_order_reviews/x': { status: 'cancelled' }, 'orders/s': order('stop'), 'orders/m': order('ada') }), m = mailer();
  await orderOptOutRef(db, 'stop@mail.co').set({ at: 1 }); await changeTrack(db, auth, { id: 'm', change: 'mail', on: false }, { now: T });
  assert.equal((await run(db, T, m)).sent, 0); await assert.rejects(changeTrack(db, auth, { id: 'old', change: 'day', day: 2 }), /before tracking/);
  await setTracking(db, { enabled: false }); await changeTrack(db, auth, { id: 'm', change: 'mail', on: true }, { now: T }); assert.ok((await run(db, T, m)).skipped);
});
test('the owner can move, hold, resume, note and deliver', async () => {
  const db = trackDb({ 'orders/a': order('ada') }), m = mailer(), at = async now => (await customerTracks(db, 'ada', now)).a, go = (input, now = T) => changeTrack(db, auth, { id: 'a', ...input }, { now, fetcher: m.fetcher });
  await assert.rejects(go({ change: 'pause', on: true }), /Start/); await go({ change: 'day', day: 3 }); assert.equal((await at(T)).day, 3); assert.equal((await at(T + DAY)).day, 4);
  await go({ change: 'pause', on: true }, T + DAY); assert.deepEqual([(await at(T + 5 * DAY)).state, (await at(T + 5 * DAY)).day], ['paused', 4]);
  await go({ change: 'pause', on: false }, T + 5 * DAY); assert.equal((await at(T + 6 * DAY)).day, 5); assert.equal((await at(T + 7 * DAY)).state, 'late');
  await go({ change: 'note', note: ' Rider calls at 2 ' }); assert.equal((await at(T)).note, 'Rider calls at 2');
  await go({ change: 'delivered', on: true }, T + 6 * DAY); assert.equal((await at(T + 9 * DAY)).state, 'delivered'); assert.match(m.sent.at(-1).subject, /yours now/); assert.match(m.sent.at(-1).html, /Rider calls/);
  const n = m.sent.length; await run(db, T + 7 * DAY, m); assert.equal(m.sent.length, n); await assert.rejects(go({ change: 'day', day: 9 }), /1 to 5/);
});
test('starting and delivering tell the customer at once, and a double click does not repeat it', async () => {
  const db = trackDb({ 'orders/a': order('ada') }), m = mailer(), go = (input, now) => changeTrack(db, auth, { id: 'a', ...input }, { now, fetcher: m.fetcher });
  await run(db, T, m); await go({ change: 'start' }, T + 5000); await assert.rejects(go({ change: 'send' }, T + 6000), /last minute/); await go({ change: 'delivered', on: true }, T + 9000);
  assert.deepEqual(m.sent.map(s => s.subject.slice(0, 9)), ['Your Twen', 'It’s offi', 'It’s your']);
});
test('a new order gets one email straight away, for its own customer only', async () => {
  const db = trackDb({ 'orders/a': order('ada') }), m = mailer(), o = { now: T + 1000, fetcher: m.fetcher };
  await assert.rejects(orderPlaced(db, auth, { uid: 'obi' }, 'a', o), /not found/); assert.equal(await orderPlaced(db, auth, { uid: 'ada' }, 'a', o), true); assert.equal(await orderPlaced(db, auth, { uid: 'ada' }, 'a', o), false);
  assert.deepEqual(Object.keys(await customerTracks(db, 'obi')), []);
});
test('edited words are used and escaped, and every email reads well with and without a name', async () => {
  const db = trackDb(); await setTracking(db, { kind: 'day2', subject: 'Soon <3', message: 'Hey {name}' }); const { edits } = await trackingOverview(db, ms => ms, T);
  const make = (kind, firstName, e = {}) => trackingEmail({ kind, place: samplePlace(kind, T), order: { id: 'X', total: 1, items: [] }, firstName, edits: e, siteUrl: 'https://s.co', stopUrl: 'https://s.co/stop' });
  assert.match(make('day2', 'Ada', edits).html, /Soon &lt;3/);
  for (const kind of MAIL_KINDS) for (const name of ['Ada', '']) { const mail = make(kind, name); assert.doesNotMatch(mail.html + mail.text + mail.subject, /\{name\}|undefined|NaN| ,|\.\./); assert.match(mail.html, /Stop order emails/); }
  await setTracking(db, { kind: 'day2', reset: true }); assert.deepEqual((await trackingOverview(db, ms => ms, T)).edits, {});
});
test('the stop link works for order emails only', async () => {
  const url = new URL(stopOrdersUrl('a@b.co')), t = url.searchParams.get('t'); assert.ok(validStopOrders('a@b.co', t)); assert.ok(!validUnsubscribe('a@b.co', t)); assert.ok(!validStopOrders('c@b.co', t));
  let html = ''; const res = { setHeader() {}, status() { return this; }, end(v) { html = v; } }; await unsubscribeHandler({ method: 'GET', query: { k: 'orders', e: 'a@b.co', t } }, res); assert.match(html, /Stop order emails\?/); assert.match(html, /k=orders&/);
});
test('the customer is told plainly where things are', () => { assert.match(trackLine(trackOf(null, { anchor: { day: 2, on: dayNumber(T) } }, T)), /Day 2 of 5.*Wednesday,? 30 December/); assert.equal(mailDue({ state: 'closed' }, {}, T), null); });
