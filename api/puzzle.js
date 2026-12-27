import { body, database, respondError, throttle, verifyUser } from '../server/growth-store.js';
import { answerPuzzle, hasPrize, showPuzzle } from '../server/puzzle-store.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'GET or POST required.' });
  try {
    if (req.method === 'GET') {
      if (req.query.mine) { const user = await verifyUser(req); return res.status(200).json({ prize: await hasPrize(database(), user.uid) }); }
      const puzzle = await showPuzzle(database(), String(req.query.piece || ''));
      res.setHeader('Cache-Control', 'public, s-maxage=30');
      return res.status(200).json(puzzle);
    }
    const user = await verifyUser(req), input = body(req), db = database();
    await throttle(db, `puzzle:${user.uid}`, 6);
    return res.status(200).json(await answerPuzzle(db, user, String(input.piece || ''), input.answer));
  } catch (error) { return respondError(res, error); }
}
