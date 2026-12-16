// The site chat. Answers customers with Claude Sonnet, using everything on the
// Twenty3 site (server/chat-knowledge.js). The reply streams back as plain
// text. Any failure before the first word returns a JSON error, and the chat
// window then answers from its built-in store knowledge instead.
import Anthropic from '@anthropic-ai/sdk';
import { Timestamp } from 'firebase-admin/firestore';
import { database, hash, HttpError, respondError } from '../server/growth-store.js';
import { CHAT_MODEL, chatKey } from '../server/chat-store.js';
import { CHAT_SYSTEM } from '../server/chat-knowledge.js';

const PER_MINUTE = 8;
const PER_DAY = 120;
const MAX_TURNS = 12;
const MAX_CHARS = 1500;
const memory = new Map(); // rate limits when the database is not connected (local preview)

function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
}

// Only this site may use the chat: the request must come from the same origin.
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) throw new HttpError(403, 'Request origin is not allowed.');
  let host;
  try { host = new URL(origin).host; } catch { throw new HttpError(403, 'Request origin is not allowed.'); }
  const site = process.env.SITE_URL ? new URL(process.env.SITE_URL).host : null;
  if (host !== req.headers.host && host !== site) throw new HttpError(403, 'Request origin is not allowed.');
}

async function limit(db, ip) {
  const id = hash(`chat:${ip}`);
  const minute = Math.floor(Date.now() / 60000), day = Math.floor(Date.now() / 86400000);
  const buckets = [[`${id}:m:${minute}`, PER_MINUTE], [`${id}:d:${day}`, PER_DAY]];
  if (!db) {
    for (const [key, max] of buckets) {
      const count = (memory.get(key) || 0) + 1;
      if (count > max) throw new HttpError(429, 'You are sending messages quickly. Please wait a moment.');
      memory.set(key, count);
    }
    if (memory.size > 5000) memory.clear();
    return;
  }
  await db.runTransaction(async tx => {
    const refs = buckets.map(([key]) => db.collection('_growth_limits').doc(hash(key)));
    const snaps = await Promise.all(refs.map(ref => tx.get(ref)));
    snaps.forEach((snap, i) => { if ((snap.data()?.count || 0) >= buckets[i][1]) throw new HttpError(429, 'You are sending messages quickly. Please wait a moment.'); });
    refs.forEach((ref, i) => tx.set(ref, { count: (snaps[i].data()?.count || 0) + 1, expiresAt: Timestamp.fromMillis(Date.now() + 2 * 86400000) }));
  });
}

// Keeps the last turns of plain text, starting with the customer and ending
// with their newest message.
function conversation(input) {
  const raw = Array.isArray(input?.messages) ? input.messages : [];
  const turns = raw.slice(-MAX_TURNS)
    .filter(m => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map(m => ({ role: m.role, content: m.content.trim().slice(0, MAX_CHARS) }));
  while (turns.length && turns[0].role !== 'user') turns.shift();
  if (!turns.length || turns.at(-1).role !== 'user') throw new HttpError(400, 'Send a message.');
  return turns;
}

function parse(req) {
  if (Number(req.headers['content-length'] || 0) > 24000) throw new HttpError(413, 'Message too long.');
  try { return typeof req.body === 'string' ? JSON.parse(req.body) : req.body; } catch { throw new HttpError(400, 'Invalid request.'); }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST required.' });
  let db = null;
  try {
    sameOrigin(req);
    const messages = conversation(parse(req));
    try { db = database(); } catch { db = null; }
    const credential = await chatKey(db);
    if (!credential) throw new HttpError(503, 'The assistant is not connected yet.');
    await limit(db, clientIp(req));

    const client = new Anthropic({ apiKey: credential.key, maxRetries: 1, timeout: 60000 });
    const stream = client.beta.messages.stream({
      model: CHAT_MODEL,
      max_tokens: 4096, // a cap for a public endpoint; replies are a few sentences
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // if Sonnet declines, the API retries on a fallback model
      output_config: { effort: 'medium' },
      system: [{ type: 'text', text: CHAT_SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages,
    });
    req.on?.('close', () => { if (!res.writableEnded) stream.abort(); });

    let started = false;
    const write = text => {
      if (!started) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('X-Accel-Buffering', 'no');
        started = true;
      }
      res.write(text);
    };
    try {
      for await (const event of stream) {
        if (event.type === 'content_block_start' && event.content_block.type === 'fallback' && started) write('\n\n');
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') write(event.delta.text);
      }
      const final = await stream.finalMessage();
      if (final.stop_reason === 'refusal' && !started) write('I can only help with Twenty3, shopping and style. For anything else, message the team on WhatsApp: https://wa.me/2348107869063');
      else if (final.stop_reason === 'max_tokens') write('…');
      if (!started) throw new HttpError(502, 'The assistant could not answer.');
      return res.end();
    } catch (error) {
      if (!started) throw error;
      res.write('\n\n(Connection dropped. Please ask again.)');
      return res.end();
    }
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return res.status(503).json({ error: 'The assistant key needs attention in the admin page.' });
    if (error instanceof Anthropic.RateLimitError) return res.status(429).json({ error: 'The assistant is busy. Please try again shortly.' });
    if (error instanceof Anthropic.APIError) return res.status(502).json({ error: 'The assistant could not answer.' });
    return respondError(res, error);
  }
}
