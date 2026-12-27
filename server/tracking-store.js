// Each order's place in its five days, and the emails about it. The tracking
// records are server-only; customers see their own through /api/track.
import { HttpError, hash, milliseconds } from './growth-store.js';
import { emailConfigured, firstName, deliverable, siteUrl, stopOrdersUrl, orderOptOutRef } from './email-store.js';
import { cleanMail, MAIL_KINDS, MAILS, trackingEmail } from './tracking-email.js';
import { DAYS, dayNumber, isTracked, kindOf, mailDue, TRACK_FROM, trackOf } from '../src/lib/tracking.js';
import { PRODUCTS } from '../src/data/products.js';

const RUN_MS = 40000; // the daily job has 60 seconds in all
const RUN_LIMIT = 80; // Resend's free plan allows 100 a day, and new orders need room for theirs
const settingsRef = db => db.collection('_growth_settings').doc('tracking');
const trackRef = (db, id) => db.collection('_growth_order_tracking').doc(id);
const reviewRef = (db, id) => db.collection('_growth_order_reviews').doc(id);
const sleep = ms => new Promise(done => setTimeout(done, ms));
export const trackingSettings = async db => ({ enabled: true, edits: {}, ...(await settingsRef(db).get()).data() });

// Orders are written by the customer's browser, so names and pictures come from the catalogue and never from the order.
function tidy(id, o) {
  const items = (Array.isArray(o.items) ? o.items : []).slice(0, 30).map(i => {
    const piece = PRODUCTS.find(p => p.id === i?.id), image = [piece?.image, ...(piece?.images || [])].find(src => /\.jpe?g$/i.test(src || ''));
    return { name: piece?.name || 'A Twenty3 piece', image: image || piece?.image || '', size: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', 'One Size'].includes(i?.size) || /^\d{1,2}$/.test(i?.size) ? i.size : '', quantity: Math.min(99, Math.max(1, Math.floor(Number(i?.quantity)) || 1)) };
  });
  return { id, userId: String(o.userId || ''), email: String(o.email || '').slice(0, 200), total: Number(o.total) || 0, createdAt: milliseconds(o.createdAt), items };
}
async function withTracks(db, orders) {
  if (!orders.length) return [];
  const [reviews, tracks] = await Promise.all([db.getAll(...orders.map(o => reviewRef(db, o.id))), db.getAll(...orders.map(o => trackRef(db, o.id)))]);
  return orders.map((order, i) => ({ order, review: reviews[i].data() || null, track: tracks[i].data() || {} }));
}
async function recentOrders(db, stamp, now) {
  const from = Math.max(TRACK_FROM, now - 30 * 86400000);
  const found = await db.collection('orders').where('createdAt', '>=', stamp(from)).orderBy('createdAt', 'desc').limit(300).get();
  return withTracks(db, found.docs.map(d => tidy(d.id, d.data())));
}
// The address always comes from the sign-in account, never from the order.
async function customer(auth, uid) {
  try { const user = await auth.getUser(uid); return user.disabled || !deliverable(user.email) ? null : { email: user.email.toLowerCase(), firstName: firstName(user.displayName) }; } catch (error) { if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-uid') return null; throw error; }
}
const post = async (message, key, fetcher) => (await fetcher('https://api.resend.com/emails', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Idempotency-Key': key }, body: JSON.stringify(message) })).ok;
function build(person, order, kind, place, note, edits) {
  const stopUrl = stopOrdersUrl(person.email), mail = trackingEmail({ kind, place, order, firstName: person.firstName, note, edits, siteUrl: siteUrl(), stopUrl });
  return { from: process.env.EMAIL_FROM, to: [person.email], ...mail, headers: { 'List-Unsubscribe': `<${stopUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } };
}
// The day is claimed before the email goes, so two runs at once cannot send it twice. A failed send gives it back.
async function deliver(db, auth, { order, review }, { now, fetcher, edits, force = false }) {
  const person = await customer(auth, order.userId);
  if (!person) return 'nobody';
  if ((await orderOptOutRef(db, person.email).get()).exists) return 'stopped';
  const claim = await db.runTransaction(async tx => {
    const track = (await tx.get(trackRef(db, order.id))).data() || {}, place = trackOf(review, track, now);
    const kind = force ? (place.state === 'closed' ? null : kindOf(place)) : mailDue(place, track, now);
    const last = track.mails?.at(-1);
    if (!kind || (force && last?.kind === kind && now - last.at < 60000)) return null; // a double click
    tx.set(trackRef(db, order.id), { ...track, lastDay: dayNumber(now), lastKind: kind, mails: [...(track.mails || []), { kind, at: now }].slice(-30), problem: null });
    return { before: track, kind, place };
  });
  if (!claim) return 'none';
  let ok = false;
  try { ok = await post(build(person, order, claim.kind, claim.place, claim.before.note, edits), `order-${hash(order.id).slice(0, 24)}-${claim.kind}-${force ? now : dayNumber(now)}`, fetcher); } catch { ok = false; }
  if (!ok) await db.runTransaction(async tx => {
    const track = (await tx.get(trackRef(db, order.id))).data() || {};
    tx.set(trackRef(db, order.id), { ...track, lastDay: claim.before.lastDay ?? null, lastKind: claim.before.lastKind ?? null, mails: (track.mails || []).filter(m => m.at !== now), problem: 'The last email did not go out.' });
  });
  return ok ? 'sent' : 'failed';
}
export async function sendDailyOrderMails(db, auth, stamp, { now = Date.now(), fetcher = fetch, pause = 550 } = {}) {
  const started = Date.now();
  const settings = await trackingSettings(db), result = { at: now, sent: 0, failed: 0, left: 0 };
  if (!settings.enabled || !emailConfigured()) return { ...result, skipped: true };
  const due = (await recentOrders(db, stamp, now)).filter(row => mailDue(trackOf(row.review, row.track, now), row.track, now));
  // Oldest first, so a full day never leaves the same people out.
  due.sort((a, b) => (a.track.lastDay || 0) - (b.track.lastDay || 0) || a.order.createdAt - b.order.createdAt);
  for (const row of due) {
    if (result.sent + result.failed >= RUN_LIMIT || Date.now() - started > RUN_MS) { result.left += 1; continue; }
    let answer = 'failed'; const began = Date.now();
    try { answer = await deliver(db, auth, row, { now, fetcher, edits: settings.edits }); } catch (error) { console.error('Order email not sent', error.code || error.message); }
    if (answer === 'sent') result.sent += 1;
    if (answer === 'failed') result.failed += 1;
    if (pause && (answer === 'sent' || answer === 'failed')) await sleep(Math.max(0, pause - (Date.now() - began)));
  }
  await settingsRef(db).set({ ...(await settingsRef(db).get()).data(), lastRun: result });
  return result;
}
const oneOrder = async (db, id) => {
  const doc = await db.collection('orders').doc(id).get();
  if (!doc.exists) throw new HttpError(404, 'Order not found.');
  const order = tidy(id, doc.data());
  if (!isTracked(order)) throw new HttpError(400, 'This order was made before tracking began.');
  return (await withTracks(db, [order]))[0];
};
// The first email, as soon as an order is made.
export async function orderPlaced(db, auth, user, id, { now = Date.now(), fetcher = fetch } = {}) {
  const row = await oneOrder(db, id);
  if (row.order.userId !== user.uid) throw new HttpError(404, 'Order not found.');
  const settings = await trackingSettings(db);
  if (!settings.enabled || !emailConfigured() || row.track.mails?.length || now - row.order.createdAt > 3600000) return false;
  return await deliver(db, auth, row, { now, fetcher, edits: settings.edits }) === 'sent';
}
export async function customerTracks(db, uid, now = Date.now()) {
  const found = await db.collection('orders').where('userId', '==', uid).get();
  const rows = await withTracks(db, found.docs.map(d => tidy(d.id, d.data())).filter(isTracked).slice(0, 100));
  return Object.fromEntries(rows.map(({ order, review, track }) => [order.id, { ...trackOf(review, track, now), note: track.note || '' }]));
}

// What the owner can do to one order.
export async function changeTrack(db, auth, input, { now = Date.now(), fetcher = fetch } = {}) {
  const row = await oneOrder(db, input.id), ref = trackRef(db, input.id), today = dayNumber(now);
  if (input.change === 'send') {
    if (!emailConfigured()) throw new HttpError(400, 'Connect Resend first: add RESEND_API_KEY and EMAIL_FROM, then redeploy.');
    const answer = await deliver(db, auth, row, { now, fetcher, edits: (await trackingSettings(db)).edits, force: true });
    if (answer !== 'sent') throw new HttpError(answer === 'failed' ? 502 : 400, { nobody: 'This customer has no email we can write to.', stopped: 'This customer asked us to stop order emails.', none: 'Nothing to send: the order is closed, or this email went out in the last minute.', failed: 'Resend did not accept the email. Try again in a minute.' }[answer]);
    return;
  }
  if (input.change === 'start') return startOnPayment(db, auth, input.id, { now, fetcher });
  await db.runTransaction(async tx => {
    const track = (await tx.get(ref)).data() || {}, place = trackOf(row.review, track, now);
    if (place.state === 'closed' && !['note', 'mail'].includes(input.change)) throw new HttpError(400, 'This order was cancelled or refunded. Change its payment review first.');
    let change;
    if (input.change === 'day') {
      const day = Number(input.day);
      if (!Number.isInteger(day) || day < 1 || day > DAYS) throw new HttpError(400, 'Choose a day from 1 to 5.');
      change = { anchor: { day, on: today }, deliveredAt: null };
    } else if (input.change === 'pause') {
      if (!place.day) throw new HttpError(400, 'Start the five days first.');
      change = { anchor: { day: place.day, on: today }, paused: input.on === true };
    } else if (input.change === 'delivered') change = input.on === true ? { deliveredAt: now, paused: false } : { deliveredAt: null, anchor: { day: DAYS, on: today }, paused: true };
    else if (input.change === 'note') change = { note: String(input.note || '').trim().slice(0, 400) };
    else if (input.change === 'mail') change = { mailOff: input.on !== true };
    else throw new HttpError(400, 'Unknown change.');
    tx.set(ref, { ...track, ...change, updatedAt: now });
  });
  if (input.change === 'delivered' && input.on === true) await tellNow(db, auth, input.id, { now, fetcher });
}
// Good news does not wait for tomorrow's run: the countdown starting, and the order arriving.
async function tellNow(db, auth, id, { now, fetcher }) {
  try {
    const settings = await trackingSettings(db), row = await oneOrder(db, id);
    if (settings.enabled && emailConfigured() && !row.track.mailOff) await deliver(db, auth, row, { now, fetcher, edits: settings.edits, force: true });
  } catch (error) { console.error('Order email not sent', error.code || error.message); }
}
// Recording a payment starts day 1, unless the owner has already started the order themselves.
export async function startOnPayment(db, auth, id, { now = Date.now(), fetcher = fetch } = {}) {
  const started = await db.runTransaction(async tx => {
    const track = (await tx.get(trackRef(db, id))).data() || {};
    if (track.anchor || track.deliveredAt) return false;
    tx.set(trackRef(db, id), { ...track, anchor: { day: 1, on: dayNumber(now) }, updatedAt: now });
    return true;
  });
  if (started) await tellNow(db, auth, id, { now, fetcher });
}
export async function trackingOverview(db, stamp, now = Date.now()) {
  const [settings, rows] = await Promise.all([trackingSettings(db), recentOrders(db, stamp, now)]);
  return { enabled: settings.enabled, ready: emailConfigured(), edits: settings.edits, lastRun: settings.lastRun || null,
    orders: rows.map(({ order, review, track }) => ({ id: order.id, email: order.email, total: order.total, pieces: order.items.map(i => `${i.name}${i.size ? `, ${i.size}` : ''}${i.quantity > 1 ? ` × ${i.quantity}` : ''}`).join('; '), createdAt: order.createdAt, ...trackOf(review, track, now), paid: review?.status === 'paid', note: track.note || '', mailOff: track.mailOff === true, sent: track.mails?.length || 0, last: track.mails?.at(-1) || null, problem: track.problem || null })) };
}
export async function setTracking(db, input) {
  const now = await trackingSettings(db);
  if (typeof input.enabled === 'boolean') now.enabled = input.enabled;
  if (input.kind) {
    if (!MAIL_KINDS.includes(input.kind)) throw new HttpError(400, 'Choose an email.');
    const words = cleanMail(input), plain = MAILS[input.kind];
    if (input.reset === true || (words.subject === plain.subject && words.message === plain.message)) delete now.edits[input.kind];
    else if (!words.subject || !words.message) throw new HttpError(400, 'Add a subject and a message.');
    else now.edits[input.kind] = words;
  }
  await settingsRef(db).set(now);
}
export const sampleOrder = () => ({ id: 'SAMPLE23', total: 35000, items: [{ name: 'The Club', image: '/wardrobe/23xpolo.jpg', size: 'L', quantity: 1 }] });
export const samplePlace = (kind, now = Date.now()) => /^day/.test(kind) ? { state: 'moving', day: Number(kind.slice(3)), arrives: dayNumber(now) + DAYS - Number(kind.slice(3)) } : { state: kind, day: { waiting: 0, paused: 2 }[kind] ?? DAYS };
export async function sendSample(db, owner, kind, { now = Date.now(), fetcher = fetch } = {}) {
  if (!emailConfigured()) throw new HttpError(400, 'Connect Resend first: add RESEND_API_KEY and EMAIL_FROM, then redeploy.');
  if (!MAIL_KINDS.includes(kind)) throw new HttpError(400, 'Choose an email.');
  const { edits } = await trackingSettings(db);
  if (!await post(build({ email: owner.email, firstName: firstName(owner.name) }, sampleOrder(), kind, samplePlace(kind, now), '', edits), `order-sample-${now}`, fetcher)) throw new HttpError(502, 'Resend did not accept the test email.');
}
