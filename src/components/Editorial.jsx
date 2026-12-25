import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { PRODUCTS } from '../data/products';
import { priceLabel } from '../lib/price';

const LINE = 'Your work, on your back.';

const COVER = PRODUCTS.find(p => p.id === 'top-2');

// The magazine cover: the line runs behind one wearer.
export function Cover() {
  return (
    <section className="cover" aria-label={LINE}>
      <div className="cover-line" aria-hidden="true"><div>{[0, 1, 2, 3].map(i => <span key={i}>{LINE}</span>)}</div></div>
      <img src="/lookbook/cover-dreamer.webp" width="1350" height="1445" alt="A Twenty3 wearer in sunglasses leaning back in The Dreamer, a red candy-striped shirt with 23 at the hem and a code on the pocket" loading="lazy" />
      <div className="cover-name"><h2>{COVER.name}</h2><p>Candy stripes, a boxy cut, and your code on the pocket.</p><b>{priceLabel(COVER)}</b></div>
      <div className="cover-links"><Link to={`/product/${COVER.id}`} className="btn btn--ink">Shop {COVER.name}</Link><Link to="/lookbook" className="btn btn--line">See the lookbook</Link></div>
    </section>
  );
}

const LOOKS = [['top-1', '16', '15'], ['top-20', 'JF-2', 'JF-3'], ['top-4', '13', '14'], ['top-21', 'JF-26', 'JF-27'], ['top-3', '10', '17']]
  .map(([id, front, back]) => ({ product: PRODUCTS.find(p => p.id === id), front, back })).filter(look => look.product);

// Real wearers, one after another turning from front to back while on screen.
export function Looks() {
  const holder = useRef(null);
  const [turned, setTurned] = useState(-1);
  useEffect(() => {
    let timer, step = 0;
    const seen = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (entry.isIntersecting) timer = setInterval(() => { step += 1; setTurned(step % (LOOKS.length + 1) - 1); }, 1900);
    }, { threshold: 0.25 });
    seen.observe(holder.current);
    return () => { seen.disconnect(); clearInterval(timer); };
  }, []);
  return (
    <section className="looks" ref={holder}>
      <div className="section-head"><div><p className="eyebrow">As worn in Lagos</p><h2>The back says <em>the rest.</em></h2></div><Link className="text-link" to="/shop">Shop all <ArrowUpRight size={13} /></Link></div>
      <div className="looks-row">{LOOKS.map(({ product, front, back }, i) => <Link key={product.id} to={`/product/${product.id}`} className={turned === i ? 'is-turned' : ''}>
        <span className="looks-photo">
          <img src={`/lookbook/sm/${front}.jpg`} srcSet={`/lookbook/sm/${front}.jpg 600w, /lookbook/web/${front}.jpg 1080w`} sizes="(max-width: 767px) 74vw, 25vw" alt={`${product.name}, worn, front`} loading="lazy" />
          <img src={`/lookbook/sm/${back}.jpg`} srcSet={`/lookbook/sm/${back}.jpg 600w, /lookbook/web/${back}.jpg 1080w`} sizes="(max-width: 767px) 74vw, 25vw" alt={`${product.name}, worn, back`} loading="lazy" />
        </span>
        <span className="looks-name">{product.name}<small>{priceLabel(product)}</small></span>
      </Link>)}</div>
    </section>
  );
}
