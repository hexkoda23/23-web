import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { PUZZLE_OFF } from '../lib/offers';
import { loadPuzzle, sendAnswer } from '../lib/puzzle';
import { prizeWon } from '../lib/useBill';

const draft = id => `twenty3-puzzle-${id}`;
const kept = id => { try { return sessionStorage.getItem(draft(id)) || ''; } catch { return ''; } };

// The puzzle under a piece's story. The answer is only ever known to the server.
export default function Puzzle({ product }) {
  const { currentUser } = useAuth();
  const [puzzle, setPuzzle] = useState(null), [answer, setAnswer] = useState(() => kept(product.id)), [result, setResult] = useState(null), [sending, setSending] = useState(false);
  useEffect(() => {
    let live = true;
    loadPuzzle(product.id).then(found => { if (live) setPuzzle(found); }).catch(error => console.error('Puzzle not loaded', error.message));
    return () => { live = false; };
  }, [product.id]);
  if (!puzzle?.open) return null;

  const type = value => { setAnswer(value); setResult(null); try { sessionStorage.setItem(draft(product.id), value); } catch { /* It stays on screen. */ } };
  const send = async event => {
    event.preventDefault();
    if (!answer.trim() || sending) return;
    if (!currentUser) { setResult('signin'); return; }
    setSending(true); setResult(null);
    try {
      const reply = await sendAnswer(currentUser, product.id, answer);
      if (reply.won) setPuzzle({ ...puzzle, wonAt: Date.now() });
      else { setResult(reply.correct ? 'right' : 'wrong'); if (reply.correct) prizeWon(currentUser); }
    } catch (error) { setResult({ error: error.message }); }
    finally { setSending(false); }
  };
  const back = `?redirect=/product/${product.id}`, won = puzzle.wonAt && result !== 'right';
  return (
    <section className="puzzle" aria-labelledby="puzzle-title">
      <h3 id="puzzle-title">{won ? 'This puzzle has been solved' : `Solve this, get ${PUZZLE_OFF}% off`}</h3>
      <p className="puzzle-code" translate="no">{puzzle.letters.match(/.{1,5}/g).map((part, i) => <span key={i}>{part}</span>)}</p>
      {!won && <p className="puzzle-clue">Three words. We turned them back to front, wore the letters of this piece’s name over them again and again, then took twenty-three steps forward.</p>}
      {result === 'right' ? <p className="puzzle-right" role="status"><strong>You solved it.</strong> {PUZZLE_OFF}% comes off your next order by itself at checkout.</p>
        : won ? <p className="puzzle-note" role="status">Someone sent the first correct answer, so this round’s prize is taken and answers are closed until the next one.</p>
          : <form onSubmit={send}>
            <label htmlFor="puzzle-answer">Your answer</label>
            <div className="puzzle-row">
              <input id="puzzle-answer" value={answer} onChange={e => type(e.target.value)} placeholder="Three words" maxLength={80} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="puzzle-result" />
              <button type="submit" disabled={sending || !answer.trim()}>{sending ? 'Checking…' : 'Submit'}</button>
            </div>
            <p id="puzzle-result" className="puzzle-result" role="status">
              {result === 'wrong' && 'That’s not it. Try again.'}
              {result === 'signin' && <><Link to={`/login${back}`}>Sign in</Link> or <Link to={`/signup${back}`}>create a free account</Link> to submit. We’ll keep your answer here.</>}
              {result?.error}
            </p>
            <p className="puzzle-note">One prize for the first correct answer from any piece. It works on one order and replaces the first-order discount.</p>
          </form>}
    </section>
  );
}
