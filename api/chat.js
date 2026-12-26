// The site chat. Answers customers with Claude Sonnet, using everything on the
// Twenty3 site (server/chat-knowledge.js). The reply streams back as plain
// text. Any failure before the first word returns a JSON error with a reason, so
// the chat window can wait, retry or pass the customer to the team.
import Anthropic from '@anthropic-ai/sdk';
import { Timestamp } from 'firebase-admin/firestore';
import { database, hash, HttpError, respondError } from '../server/growth-store.js';
import { chatKey, chatRequest, findProblem, noteProblem } from '../server/chat-store.js';

// Phones on one Nigerian network often share an address, so these are per
// address rather than per person.
const PER_MINUTE = 20;
const PER_DAY = 500;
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
  const local = () => {
    for (const [key, max] of buckets) {
      const count = (memory.get(key) || 0) + 1;
      if (count > max) throw new HttpError(429, 'You are sending messages quickly. Please wait a moment.');
      memory.set(key, count);
    }
    if (memory.size > 5000) memory.clear();
  };
  if (!db) { local(); return; }
  try { await db.runTransaction(async tx => {
    const refs = buckets.map(([key]) => db.collection('_growth_limits').doc(hash(key)));
    const snaps = await Promise.all(refs.map(ref => tx.get(ref)));
    snaps.forEach((snap, i) => { if ((snap.data()?.count || 0) >= buckets[i][1]) throw new HttpError(429, 'You are sending messages quickly. Please wait a moment.'); });
    refs.forEach((ref, i) => tx.set(ref, { count: (snaps[i].data()?.count || 0) + 1, expiresAt: Timestamp.fromMillis(Date.now() + 2 * 86400000) }));
  }); } catch (error) { if (error instanceof HttpError) throw error; local(); } // a busy database never blocks an answer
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
  if (Number(req.headers['content-length'] || 0) > 90000) throw new HttpError(413, 'Message too long.');
  try { return typeof req.body === 'string' ? JSON.parse(req.body) : req.body; } catch { throw new HttpError(400, 'Invalid request.'); }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST required.' });
  let db = null;
  const fail = (status, reason, error) => res.status(status).json({ error, reason });
  try {
    sameOrigin(req);
    const messages = conversation(parse(req));
    try { db = database(); } catch { db = null; }
    const credential = await chatKey(db);
    if (!credential) return fail(503, 'not_connected', 'The assistant is not connected yet.');
    await limit(db, clientIp(req));

    const client = new Anthropic({ apiKey: credential.key, maxRetries: 2, timeout: 60000 });
    const stream = client.beta.messages.stream(chatRequest(messages));
    // Stop paying for an answer nobody is reading. The response closes when the
    // visitor leaves; the request can close as soon as its body has been read.
    res.on?.('close', () => { if (!res.writableEnded) stream.abort(); });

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
      res.end();
      return noteProblem(db, null);
    } catch (error) {
      if (!started) throw error;
      res.write('\n\n(Connection dropped. Please ask again.)');
      return res.end();
    }
  } catch (error) {
    if (error instanceof HttpError) return fail(error.status, error.status === 429 ? 'slow_down' : 'request', error.message);
    if (error instanceof Anthropic.APIError) {
      const problem = findProblem(error);
      console.error('chat', problem, error.status || '', error.requestID || '');
      if (problem !== 'busy') await noteProblem(db, problem);
      return problem === 'busy' ? fail(503, 'busy', 'The assistant is busy. Please try again shortly.') : fail(503, problem, 'The assistant key needs attention in the admin page.');
    }
    return respondError(res, error);
  }
}
