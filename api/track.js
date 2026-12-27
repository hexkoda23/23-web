import { getAuth } from 'firebase-admin/auth';
import { body, database, HttpError, respondError, throttle, verifyUser } from '../server/growth-store.js';
import { customerTracks, orderPlaced } from '../server/tracking-store.js';

// GET: where the signed-in customer's orders are. POST: an order was just made, so send its first email.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'GET or POST required.' });
  try {
    const user = await verifyUser(req), db = database();
    if (req.method === 'GET') return res.status(200).json({ orders: await customerTracks(db, user.uid) });
    const { id } = body(req);
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id || '')) throw new HttpError(400, 'Invalid order.');
    await throttle(db, `track:${user.uid}`, 5);
    return res.status(200).json({ sent: await orderPlaced(db, getAuth(), user, id) });
  } catch (error) { return respondError(res, error); }
}
