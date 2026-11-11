import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptCreative, savedTemplate, setApplicationStatus } from '../server/acceptance.js';
import { ACCEPT_DEFAULT, acceptanceEmail } from '../server/acceptance-email.js';

process.env.RESEND_API_KEY = 'test-key';
process.env.EMAIL_FROM = 'Twenty3 <letter@example.com>';
process.env.SITE_URL = 'https://shop.example.com';

function fakeDb(seed = {}) {
  const rows = new Map(Object.entries(seed));
  const ref = path => ({ async get() { return { exists: rows.has(path), data: () => rows.get(path) }; }, async set(value) { rows.set(path, value); } });
  return { rows, collection: name => ({ doc: id => ref(`${name}/${id}`) }) };
}
const recorder = (ok = true) => { const calls = []; return { calls, fetcher: async (url, options) => { calls.push({ url, headers: options.headers, body: JSON.parse(options.body) }); return { ok }; } }; };
const ada = { name: 'Ada Obi', email: 'ada@x.co', craft: 'Photographer', status: 'new', at: 1 };
const owner = { email: 'owner@x.co' };

test('the acceptance email greets them by first name, escapes their words and links to the profile builder', () => {
  const email = acceptanceEmail({ ...ada, name: '<b>Ada</b> Obi' }, { subject: 'Welcome {name}', message: 'Hi {name}, we love your {craft} work.' }, 'https://s.example');
  assert.equal(email.subject, 'Welcome <b>Ada</b>');
  assert.equal(email.html.includes('<b>Ada</b>'), false);
  assert.match(email.html, /we love your Photographer work/);
  assert.match(email.html, /href="https:\/\/s\.example\/identity-forge"/);
  assert.match(email.text, /https:\/\/s\.example\/identity-forge/);
});
test('accepting sends one email with replies to the owner, then marks them accepted and keeps the wording', async () => {
  const db = fakeDb({ '_growth_applications/a1': ada });
  const { calls, fetcher } = recorder();
  await acceptCreative(db, 'a1', { subject: 'You are in', message: 'Hi {name}' }, owner, { fetcher, now: 50 });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.resend.com/emails');
  assert.deepEqual([calls[0].body.to, calls[0].body.reply_to, calls[0].body.subject], [['ada@x.co'], ['owner@x.co'], 'You are in']);
  assert.match(calls[0].body.html, /Hi Ada/);
  const saved = db.rows.get('_growth_applications/a1');
  assert.deepEqual([saved.status, saved.acceptedAt, saved.emailedAt, saved.acceptanceSends, saved.name], ['accepted', 50, 50, 1, 'Ada Obi']);
  assert.deepEqual(await savedTemplate(db), { subject: 'You are in', message: 'Hi {name}' });
});
test('a second press does not email them twice unless the owner sends it again on purpose', async () => {
  const db = fakeDb({ '_growth_applications/a1': ada });
  const { calls, fetcher } = recorder();
  await acceptCreative(db, 'a1', ACCEPT_DEFAULT, owner, { fetcher, now: 50 });
  await assert.rejects(acceptCreative(db, 'a1', ACCEPT_DEFAULT, owner, { fetcher, now: 60 }), error => error.status === 400);
  await acceptCreative(db, 'a1', { ...ACCEPT_DEFAULT, again: true }, owner, { fetcher, now: 70 });
  assert.equal(calls.length, 2);
  assert.notEqual(calls[0].headers['Idempotency-Key'], calls[1].headers['Idempotency-Key']);
  assert.deepEqual([db.rows.get('_growth_applications/a1').acceptedAt, db.rows.get('_growth_applications/a1').emailedAt], [50, 70]);
});
test('a failed email leaves them unaccepted, and empty wording or unknown people are refused', async () => {
  const db = fakeDb({ '_growth_applications/a1': ada });
  await assert.rejects(acceptCreative(db, 'a1', ACCEPT_DEFAULT, owner, { fetcher: recorder(false).fetcher }), error => error.status === 502);
  assert.equal(db.rows.get('_growth_applications/a1').status, 'new');
  await assert.rejects(acceptCreative(db, 'a1', { subject: ' ', message: 'x' }, owner, { fetcher: recorder().fetcher }), error => error.status === 400);
  await assert.rejects(acceptCreative(db, 'nobody', ACCEPT_DEFAULT, owner, { fetcher: recorder().fetcher }), error => error.status === 404);
  assert.deepEqual(await savedTemplate(db), ACCEPT_DEFAULT);
});
test('the owner can mark someone not a fit and move them back without emailing', async () => {
  const db = fakeDb({ '_growth_applications/a1': ada });
  await setApplicationStatus(db, 'a1', 'declined');
  assert.equal(db.rows.get('_growth_applications/a1').status, 'declined');
  await setApplicationStatus(db, 'a1', 'new');
  assert.deepEqual(db.rows.get('_growth_applications/a1'), ada);
  await assert.rejects(setApplicationStatus(db, 'a1', 'deleted'), error => error.status === 400);
});
