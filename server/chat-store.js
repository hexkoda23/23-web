// The Claude API key for the site chat. The owner pastes it into /admin; it is
// checked against the API, encrypted, and kept in the server-only
// _growth_settings collection. It is never sent back to any browser, the owner
// included: the admin page only sees its last four characters.
// An ANTHROPIC_API_KEY server environment variable is used when no key has been
// saved from the admin page (handy for local testing).
import Anthropic from '@anthropic-ai/sdk';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { HttpError } from './growth-store.js';
import { CHAT_SYSTEM } from './chat-knowledge.js';

export const CHAT_MODEL = 'claude-sonnet-5-6';
const DOC = ['_growth_settings', 'chatbot'];
let cached = null; // { key, source, problem, at }

// Every call to Claude is built here, so checking a key and answering a
// customer send the same kind of request.
export const chatRequest = (messages, system = CHAT_SYSTEM, max = 4096) => ({
  model: CHAT_MODEL,
  max_tokens: max, // a cap for a public endpoint; replies are a few sentences
  betas: ['server-side-fallback-2026-07-01'],
  fallbacks: 'default', // if Sonnet declines, the API retries on a fallback model
  output_config: { effort: 'medium' },
  system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
  messages,
});

// Copied keys often arrive with quotes, spaces, a line break or the name of the
// setting in front.
export const tidyKey = value => String(value || '').replace(/\s+/g, '').match(/sk-ant-[A-Za-z0-9_-]{20,250}/)?.[0] || null;

// What went wrong, in one word the admin page can explain.
export function findProblem(error) {
  const text = String(error?.message || '');
  if (error?.status === 402 || /credit balance|billing/i.test(text)) return 'credit';
  if (/usage limit/i.test(text)) return 'limit';
  return { 401: 'key', 403: 'access', 404: 'model', 429: 'busy' }[error?.status] || (!error?.status || error.status >= 500 ? 'busy' : 'other');
}
export const PROBLEMS = {
  key: 'Claude no longer accepts this key. Create a new one in the Claude Console and paste it here.',
  credit: 'The Claude account has no credit left. Add credit under Billing in the Claude Console; the chat starts again by itself.',
  limit: 'The Claude account has reached its spending limit. Raise it in the Claude Console.',
  access: 'This key is not allowed to use Claude Sonnet. Check its workspace in the Claude Console.',
  model: 'This key cannot use this version of Claude Sonnet yet. Check its workspace in the Claude Console.',
  busy: 'Claude was busy or could not be reached. This usually passes in a few minutes.',
  other: 'Claude refused the request. Try the question below, and send the time to your developer if it keeps happening.',
};
// Remembered beside the key, so the owner sees it. Never stops an answer.
export async function noteProblem(db, problem) {
  if (!db || !cached || cached.source !== 'admin' || (cached.problem || null) === problem) return;
  cached.problem = problem;
  try { await db.collection(DOC[0]).doc(DOC[1]).update({ problem, problemAt: problem ? Date.now() : null }); } catch { /* the chat matters more than the note */ }
}

// The encryption key comes from the Firebase Admin private key, which only the
// server holds. Replacing the service account means pasting the API key again.
function secret() {
  const account = process.env.FIREBASE_SERVICE_ACCOUNT || '';
  let material = account;
  try { material = JSON.parse(account).private_key || account; } catch { /* use the raw value */ }
  return createHash('sha256').update(`twenty3-chat:${material}`).digest();
}
function seal(text) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', secret(), iv);
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map(part => part.toString('base64')).join('.');
}
function open(sealed) {
  const [iv, tag, data] = String(sealed || '').split('.').map(part => Buffer.from(part, 'base64'));
  const decipher = createDecipheriv('aes-256-gcm', secret(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

const envKey = () => tidyKey(process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY);

// Returns { key, source } or null.
export async function chatKey(db) {
  // A found key is reused for a minute; a missing one is looked up again after
  // 15 seconds, so a key saved from the admin page starts working quickly.
  if (cached && Date.now() - cached.at < (cached.key ? 60000 : 15000)) return cached.key ? cached : null;
  let key = null, source = null, problem = null;
  if (db) {
    let doc;
    // A slow database must not switch the chat off: the last key is kept.
    try { doc = await db.collection(DOC[0]).doc(DOC[1]).get(); } catch (error) { if (cached?.key) { cached.at = Date.now(); return cached; } if (!envKey()) throw error; }
    if (doc?.exists && doc.data().sealed) {
      try { key = open(doc.data().sealed); source = 'admin'; problem = doc.data().problem || null; } catch { key = null; }
    }
  }
  if (!key && envKey()) { key = envKey(); source = 'env'; }
  cached = { key, source, problem, at: Date.now() };
  return key ? cached : null;
}

export async function chatStatus(db) {
  const doc = await db.collection(DOC[0]).doc(DOC[1]).get();
  const saved = doc.exists ? doc.data() : {};
  let readable = false;
  if (saved.sealed) { try { open(saved.sealed); readable = true; } catch { readable = false; } }
  return {
    model: CHAT_MODEL,
    connected: readable || !!envKey(),
    source: readable ? 'admin' : envKey() ? 'env' : null,
    problem: readable && saved.problem ? PROBLEMS[saved.problem] || PROBLEMS.other : null,
    problemAt: readable && saved.problem ? saved.problemAt : null,
    last4: readable ? saved.last4 : null,
    savedAt: readable ? saved.savedAt : null,
    unreadable: !!saved.sealed && !readable,
  };
}

// Asks Claude a real question with the key before saving it, so a saved key is
// one that can answer customers: a valid key with no credit is caught here.
export async function saveChatKey(db, value, owner) {
  const key = tidyKey(value);
  if (!key) throw new HttpError(400, 'That does not look like a Claude API key. Copy the whole key from the Claude Console. It starts with sk-ant-.');
  const client = new Anthropic({ apiKey: key, maxRetries: 2, timeout: 30000 });
  try {
    await client.beta.messages.create(chatRequest([{ role: 'user', content: 'Reply with the word ready.' }], 'You check that a connection works.', 512));
  } catch (error) {
    const problem = findProblem(error);
    throw new HttpError(problem === 'busy' ? 503 : 400, problem === 'key' ? 'Claude did not accept that key. Copy it again from the Claude Console.' : problem === 'busy' ? 'Could not reach Claude to check the key. Try again in a minute.' : PROBLEMS[problem]);
  }
  await db.collection(DOC[0]).doc(DOC[1]).set({ sealed: seal(key), last4: key.slice(-4), savedAt: Date.now(), savedBy: owner.uid, problem: null, problemAt: null });
  cached = null;
}

export async function removeChatKey(db) {
  await db.collection(DOC[0]).doc(DOC[1]).delete();
  cached = null;
}
