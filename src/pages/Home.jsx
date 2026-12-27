import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import { PRODUCTS } from '../data/products';
import HangingRail from '../components/HangingRail';
import WrapJacket from '../components/WrapJacket';
import PlayerTeaser from '../components/PlayerTeaser';
import { SCRIPT_CAPSULE } from '../data/drop26';
import { naira } from '../lib/price';
import { Cover, Looks } from '../components/Editorial';
import NewDropPopup from '../components/NewDropPopup';
import ScanFilm from '../components/ScanFilm';
import ParticleScatter from '../components/ParticleScatter';
import * as QRCode from 'qrcode';
import { SAMPLE_PROFILE } from '../../server/profile-model';


// Phones show the black shirt portrait; from tablets up two photos sit side by side.
function Hero() {
  return (
    <section className="hero">
      <div className="hero-photos">
        <picture>
          <source media="(max-width: 767px)" srcSet="/lookbook/web/6.jpg" />
          <img src="/lookbook/web/JF-11.jpg" alt="A Twenty3 wearer in 23" fetchPriority="high" />
        </picture>
        <div className="hero-cycle">
          <img src="/lookbook/web/6.jpg" alt="A Twenty3 wearer in the black 23 shirt with a scannable code" loading="lazy" />
          <img src="/lookbook/web/16.jpg" alt="A Twenty3 wearer in The Scarlet" loading="lazy" />
          <img src="/lookbook/web/13.jpg" alt="A Twenty3 wearer in The Ashante" loading="lazy" />
        </div>
      </div>
      <div className="hero-copy">
        <p className="eyebrow">The Twenty3 collection · 2026</p>
        <h1>Wear your <em>world.</em></h1>
        <p className="hero-line">Your work, on your back.</p>
        <div className="hero-actions">
          <Link to="/shop" className="btn btn--sun">Shop the collection</Link>
          <Link to="/ai-studio" className="btn btn--line-light">Dress a character</Link>
        </div>
        <a href="#how-it-works" className="hero-discover">Discover Twenty3 ↓</a>
      </div>
    </section>
  );
}

// A product row. "rail" makes it a side-swiping row with arrows on desktop;
// otherwise it is a grid, two across on phones.
function Collection({ label, title, products, to, rail }) {
  const row = useRef(null);
  const move = direction => row.current.scrollBy({ left: direction * row.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <section className="home-collection">
      <div className="section-head">
        <div><p className="eyebrow">{label}</p><h2>{title}</h2></div>
        <div className="section-tools">
          {to && <Link className="text-link" to={to}>View all <ArrowUpRight size={13} /></Link>}
          {rail && <div className="carousel-controls"><button aria-label={`Previous, ${title}`} onClick={() => move(-1)}><ArrowLeft size={18} strokeWidth={1.4} /></button><button aria-label={`Next, ${title}`} onClick={() => move(1)}><ArrowRight size={18} strokeWidth={1.4} /></button></div>}
        </div>
      </div>
      <div ref={row} className={rail ? 'rail' : 'home-product-grid'}>{products.map(product => <ProductCard key={product.id} product={product} />)}</div>
    </section>
  );
}

function Scatter() {
  const [count, setCount] = useState(0);
  return (
    <section className="scatter">
      <div className="scatter-copy">
        <p className="eyebrow">The Eclipse · {naira(PRODUCTS.find(p => p.id === 'top-xxiii-black').price)}</p>
        <h2>A piece of you,<br /><em>in {count ? count.toLocaleString('en-NG') : 'thousands of'} points.</em></h2>
        <p>Every Twenty3 garment carries its own code, bound to the person wearing it. Move through it. It always finds its way back to you.</p>
        <div className="rh-actions"><Link to="/identity-forge" className="btn btn--sun">Create your identity</Link><Link to="/product/top-xxiii-black" className="btn btn--line-light">See The Eclipse</Link></div>
      </div>
      <div className="scatter-stage">
        <ParticleScatter src="/wardrobe/23x23black.jpg" label="The Eclipse tee drawn in points of light" onCount={setCount} />
        <span className="scatter-hint">Move through it</span>
      </div>
    </section>
  );
}

// Two rows of real wearers drifting past each other. People the owner has
// approved come first; the lookbook fills the rest.
const WALL = [['JF-10', '6', 'JF-19', '3', 'JF-13', '9', 'JF-24', '11'], ['JF-15', '7', 'JF-12', '1', 'JF-20', '2', 'JF-6', '5']];
function Community() {
  const [people, setPeople] = useState([]);
  useEffect(() => {
    fetch('/api/community').then(response => response.ok ? response.json() : { people: [] }).then(result => setPeople(result.people || [])).catch(() => {});
  }, []);
  return <section className="community-story"><div className="section-head"><div><p className="eyebrow">From Lagos to the world</p><h2>The community</h2></div><Link to="/lookbook" className="text-link">Lookbook <ArrowUpRight size={13} /></Link></div>
    <div className="wall">{WALL.map((looks, row) => <div key={row} className="wall-row"><div className="wall-track">{[0, 1].map(copy => <div key={copy} className="wall-set" aria-hidden={copy === 1 || undefined}>
      {people.filter((_, i) => i % 2 === row).map(person => <Link key={person.id} to={`/profile/${person.id}`} tabIndex={copy ? -1 : undefined}><img src={person.image} alt={person.name} loading="lazy" /><span><strong>{person.name}</strong>{[person.craft, person.city].filter(Boolean).join(' · ')}</span></Link>)}
      {looks.map(look => <Link key={look} to="/lookbook" tabIndex={copy ? -1 : undefined}><img src={`/lookbook/sm/${look}.jpg`} alt="A Twenty3 wearer" loading="lazy" /></Link>)}
    </div>)}</div></div>)}</div>
  </section>;
}

// The scan section: a real, working code built from points of light. Move
// through it and it breaks apart; it always settles back into a code a phone
// camera can read.
function ScanDemo() {
  const [code, setCode] = useState('');
  const path = `/profile/${SAMPLE_PROFILE.id}`;
  useEffect(() => {
    QRCode.toDataURL(`${import.meta.env.VITE_PUBLIC_SITE_URL || window.location.origin}${path}`, { width: 480, margin: 0, errorCorrectionLevel: 'Q', color: { dark: '#000000', light: '#ffffff' } }).then(setCode).catch(() => {});
  }, [path]);
  return (
    <section className="scanfield" id="how-it-works">
      <div className="scanfield-copy">
        <p className="eyebrow">How it works</p>
        <h2>Scan this.<br /><em>Meet the wearer.</em></h2>
        <p>Every Twenty3 piece carries a code. Someone notices your fit, scans it, and lands on your work, with a way to hire you.</p>
        <div className="rh-actions"><Link to="/creatives" className="btn btn--sun">For creatives</Link><Link to={path} className="btn btn--line-light">See a sample profile</Link></div>
      </div>
      <div className="scanfield-stage">
        <span className="scanfield-corner is-tl" /><span className="scanfield-corner is-tr" /><span className="scanfield-corner is-bl" /><span className="scanfield-corner is-br" />
        <span className="scanfield-laser" aria-hidden="true" />
        {code && <ParticleScatter mode="code" src={code} label="A working code drawn in points of light. It opens a sample Twenty3 profile." />}
        <Link to={path} className="scanfield-hint">Point your camera here, or tap to open <ArrowUpRight size={12} /></Link>
      </div>
      <div className="scanfield-watch">
        <div className="scanfield-film"><ScanFilm /><span className="scanfield-rec">Watch it happen</span></div>
        <div className="scanfield-story">
          <p className="eyebrow">Thirty seconds, start to finish</p>
          <ol className="scanfield-steps">
            <li><b>01</b><span>They notice the fit<small>Your piece starts the conversation before you do.</small></span></li>
            <li><b>02</b><span>They scan the code<small>Any phone camera reads it. No app to download.</small></span></li>
            <li><b>03</b><span>They meet you<small>Your name, your work, your socials, and a way to hire you.</small></span></li>
          </ol>
        </div>
      </div>
    </section>
  );
}

function Join() {
  return (
    <section className="join">
      <div className="join-photos" aria-hidden="true"><span><img src="/lookbook/web/JF-14.jpg" alt="" loading="lazy" /></span><span><img src="/lookbook/web/JF-5.jpg" alt="" loading="lazy" /></span></div>
      <div className="join-copy">
        <p className="eyebrow">Exclusive access · Applications open</p>
        <h2>Join the <em>First 23.</em></h2>
        <p>Twenty-three creatives. One code each, stitched to their name. Be part of the next chapter.</p>
        <div className="rh-actions"><Link to="/signup" className="btn btn--ink">Join Twenty3</Link><Link to="/creatives" className="btn btn--line">For creatives</Link></div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="home">
      <NewDropPopup />
      <Hero />
      <div id="new-arrivals"><HangingRail /></div>
      <WrapJacket />
      <Cover />
      <Looks />
      <ScanDemo />
      <PlayerTeaser />
      <Collection rail label="Unreleased" title="The Script capsule" products={SCRIPT_CAPSULE} to="/shop?category=unreleased" />
      <Scatter />
      <Community />
      <Join />
    </div>
  );
}
