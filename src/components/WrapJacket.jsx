import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { WRAP_JACKETS } from '../data/drop26';
import { naira } from '../lib/price';

const WALL = { orange: '#f1c9b0', black: '#d9d7d2', green: '#bdd0c3', wine: '#e2c1c8' };

// The jacket in its four colours, front and back.
export default function WrapJacket() {
  const [index, setIndex] = useState(0);
  const jacket = WRAP_JACKETS[index], key = jacket.id.replace('jacket-wrap-', '');
  return (
    <section className="wrap" style={{ '--wall': WALL[key] }} aria-label="The Wrap Jacket">
      <div className="wrap-photos">
        {WRAP_JACKETS.map((j, i) => <figure key={j.id} className={i === index ? 'is-on' : ''} aria-hidden={i !== index}>
          <img className="wrap-back" src={j.images[1]} alt={i === index ? `The Wrap Jacket in ${j.colorName.toLowerCase()}, back` : ''} loading="lazy" />
          <img className="wrap-front" src={j.images[0]} alt={i === index ? `The Wrap Jacket in ${j.colorName.toLowerCase()}, front` : ''} loading="lazy" />
        </figure>)}
      </div>
      <div className="wrap-copy">
        <p className="eyebrow">New · Leather</p>
        <h2>The Wrap <em>Jacket.</em></h2>
        <p>One long line from collar to hem, closed with a single snap. Your code sits over the heart.</p>
        <div className="wrap-colors" role="group" aria-label="Colour">{WRAP_JACKETS.map((j, i) => <button key={j.id} type="button" aria-pressed={i === index} aria-label={j.colorName} title={j.colorName} onClick={() => setIndex(i)}><span style={{ background: j.swatch }} /></button>)}<b aria-live="polite">{jacket.colorName}</b></div>
        <p className="wrap-price">{naira(jacket.price)}</p>
        <div className="rh-actions"><Link to={`/product/${jacket.id}`} className="btn btn--ink">Shop in {jacket.colorName.toLowerCase()}</Link><Link to={`/ai-studio?style=${jacket.id}`} className="btn btn--line">Try it on</Link></div>
      </div>
    </section>
  );
}

