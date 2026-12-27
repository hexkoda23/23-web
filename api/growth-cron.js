import { getAuth } from 'firebase-admin/auth';
import { database, isCron, respondError, timestamp } from '../server/growth-store.js';
import { sendDailyOrderMails } from '../server/tracking-store.js';
import { runResearch, pruneAnalytics } from '../server/growth-research.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET required.' });
  if (!isCron(req)) return res.status(401).json({ error: 'Unauthorized.' });
  // Customers first: their emails go out even when research is off or fails.
  let orderMails;
  try { const db = database(); orderMails = await sendDailyOrderMails(db, getAuth(), ms => timestamp.fromMillis(ms)); }
  catch (error) { console.error('Order emails did not run', error.message); orderMails = { problem: true }; }
  try { const removed = await pruneAnalytics(); return res.status(200).json({ orderMails, removed, ...await runResearch({ scheduled: true }) }); }
  catch (error) { if (error.status === 409) return res.status(200).json({ orderMails, skipped: true }); return respondError(res, error); }
}
