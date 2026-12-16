// The Claude API key for the site chat. The owner pastes it into /admin; it is
// checked against the API, encrypted, and kept in the server-only
// _growth_settings collection. It is never sent back to any browser, the owner
// included: the admin page only sees its last four characters.
// An ANTHROPIC_API_KEY server environment variable is used when no key has been
// saved from the admin page (handy for local testing).
import Anthropic from '@anthropic-ai/sdk';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { HttpError } from './growth-store.js';

export const CHAT_MODEL = 'claude-sonnet-5-5';
const DOC = ['_growth_settings', 'chatbot'];
let cached = null; // { key, source, at }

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

// Returns { key, source } or null.
export async function chatKey(db) {
  // A found key is reused for a minute; a missing one is looked up again after
  // 15 seconds, so a key saved from the admin page starts working quickly.
  if (cached && Date.now() - cached.at < (cached.key ? 60000 : 15000)) return cached.key ? cached : null;
  let key = null, source = null;
  if (db) {
    const doc = await db.collection(DOC[0]).doc(DOC[1]).get();
    if (doc.exists && doc.data().sealed) {
      try { key = open(doc.data().sealed); source = 'admin'; } catch { key = null; }
    }
  }
  if (!key && process.env.ANTHROPIC_API_KEY) { key = process.env.ANTHROPIC_API_KEY; source = 'env'; }
  cached = { key, source, at: Date.now() };
  return key ? cached : null;
}

export async function chatStatus(db) {
  const doc = await db.collection(DOC[0]).doc(DOC[1]).get();
  const saved = doc.exists ? doc.data() : {};
  let readable = false;
  if (saved.sealed) { try { open(saved.sealed); readable = true; } catch { readable = false; } }
  return {
    model: CHAT_MODEL,
    connected: readable || !!process.env.ANTHROPIC_API_KEY,
    source: readable ? 'admin' : process.env.ANTHROPIC_API_KEY ? 'env' : null,
    last4: readable ? saved.last4 : null,
    savedAt: readable ? saved.savedAt : null,
    unreadable: !!saved.sealed && !readable,
  };
}

// Checks the key against the API before saving: a key that cannot reach the
// model is refused, so a saved key always works.
export async function saveChatKey(db, value, owner) {
  const key = String(value || '').trim();
  if (!/^sk-ant-[A-Za-z0-9_-]{20,200}$/.test(key)) throw new HttpError(400, 'That does not look like a Claude API key. It starts with sk-ant-.');
  const client = new Anthropic({ apiKey: key, maxRetries: 1, timeout: 20000 });
  try {
    await client.models.retrieve(CHAT_MODEL);
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) throw new HttpError(400, 'Claude did not accept that key. Copy it again from the Claude Console.');
    if (error instanceof Anthropic.PermissionDeniedError) throw new HttpError(400, 'That key is not allowed to use Claude Sonnet. Check its workspace in the Claude Console.');
    if (error instanceof Anthropic.NotFoundError) throw new HttpError(400, 'Claude Sonnet is not available to that key yet.');
    if (error instanceof Anthropic.RateLimitError) throw new HttpError(429, 'Claude is busy. Try saving again in a minute.');
    if (error instanceof Anthropic.APIConnectionError) throw new HttpError(503, 'Could not reach Claude to check the key. Try again.');
    throw new HttpError(502, 'Claude could not check that key. Try again.');
  }
  await db.collection(DOC[0]).doc(DOC[1]).set({ sealed: seal(key), last4: key.slice(-4), savedAt: Date.now(), savedBy: owner.uid });
  cached = null;
}

export async function removeChatKey(db) {
  await db.collection(DOC[0]).doc(DOC[1]).delete();
  cached = null;
}
