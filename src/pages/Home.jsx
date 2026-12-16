import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowDown, ArrowUpRight } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import { PRODUCTS } from '../data/products';
import NewDropPopup from '../components/NewDropPopup';
import ScanFilm from '../components/ScanFilm';
import ParticleScatter from '../components/ParticleScatter';
import GravityPoster from '../components/GravityPoster';
import * as QRCode from 'qrcode';
import { SAMPLE_PROFILE } from '../../server/profile-model';

const pick = ids => ids.map(id => PRODUCTS.find(p => p.id === id)).filter(Boolean);
const arrivals = pick(['top-raglan-green', 'top-xxiii-black', 'top-21', 'top-30']);
const unreleased = pick(['acc-5', 'top-29', 'gym-1', 'top-8']);
const bestsellers = PRODUCTS.filter(p => p.inStock && !p.hidden && !p.collectionName).slice(2, 8);

// The landing hero is a gravity page laid over the two campaign portraits:
// the headline and stickers let go and pile up on the floor, ready to throw.
const heroSize = 'clamp(66px, min(15vw, 24svh), 250px)';
const heroWord = { fontSize: heroSize };
// On phones the headline sits a little higher, and the former hero's lines and
// buttons hang below it in a chain, so short screens never overlap them.
const phoneOnly = amount => `clamp(0%, (640px - 100vw) * 100, ${amount})`;
const heroTop = `(40% - ${phoneOnly('6%')})`;
const belowHeadline = gap => `calc(${heroTop} + 1.9 * ${heroSize} + ${gap})`;
const heroItems = [
  { id: 'eyebrow', kind: 'label phone', text: 'The Twenty3 collection · 2026', x: '4%', y: `calc(${heroTop} - 34px)` },
  { id: 'wear', kind: 'word', text: 'Wear', x: '4%', y: `calc${heroTop}`, angle: -2, style: heroWord },
  { id: 'your', kind: 'word', text: 'your', x: `calc(4% + 2.3 * ${heroSize})`, y: `calc${heroTop}`, angle: 1.5, style: heroWord },
  { id: 'world', kind: 'word sun', text: 'world.', x: '4%', y: `calc(${heroTop} + 0.98 * ${heroSize})`, angle: -1, style: heroWord },
  { id: 'tagline', kind: 'pill serif phone', shape: 'pill', text: 'Your work, on your back.', x: '4%', y: belowHeadline('16px'), angle: -3 },
  { id: 'shop', kind: 'btn light phone', text: 'Shop the collection', href: '/shop', x: '4%', y: belowHeadline('78px'), angle: -2 },
  { id: 'fit', kind: 'btn line phone', text: 'Find your 23 fit', href: '/ai-studio', x: '4%', y: belowHeadline('134px'), angle: 2 },
  { id: 'discover', kind: 'link phone', text: 'Discover Twenty3 ↓', href: '#how-it-works', x: '4%', y: belowHeadline('192px') },
  { id: 'lagos', kind: 'pill desk', shape: 'pill', text: 'Made in Lagos', x: '64%', y: '30%', angle: 8 },
  { id: 'back', kind: 'pill serif desk', shape: 'pill', text: 'Your work, on your back.', x: '58%', y: '60%', angle: -5 },
  { id: 'price', kind: 'sticker sun', shape: 'round', text: 'From ₦25k', x: 'calc(95% - clamp(96px, 10vw, 156px))', y: `calc(42% + ${phoneOnly('24%')})`, angle: 12 },
  { id: 'scan', kind: 'pill ink', shape: 'pill', text: 'Scan me →', x: 'min(72%, calc(100% - 170px))', y: '80%', angle: -9 },
  { id: 'year', kind: 'sticker desk', shape: 'round', text: '2026', x: '47%', y: '22%', angle: -14 },
  { id: 'tee', kind: 'product desk', image: '/wardrobe/23x23white.jpg', x: '84%', y: '64%', angle: 7 },
];

function Hero() {
  return (
    <GravityPoster
      className="ghero"
      heading="h1"
      title="Wear your world."
      items={heroItems}
      wait={3400}
      onIntent
      backdrop={(
        <div className="ghero-photos">
          <img src="/lookbook/JF-11.JPG" alt="" fetchPriority="high" />
          <img src="/lookbook/6.jpg" alt="" fetchPriority="high" />
          <div className="ghero-shade" />
        </div>
      )}
      controls={false}
    />
  );
}

function Collection({ label, title, products, to }) {
  return (
    <section className="home-collection">
      <div className="section-head"><p className="eyebrow">{label}</p><h2>{title}</h2><Link className="text-link" to={to}>Discover the collection <ArrowUpRight size={12} /></Link></div>
      <div className="home-product-grid">{products.map(product => <ProductCard key={product.id} product={product} />)}</div>
    </section>
  );
}

function Scatter() {
  const [count, setCount] = useState(0);
  return (
    <section className="scatter">
      <div className="scatter-copy">
        <p className="eyebrow">The Eclipse · ₦25,000</p>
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

// Real wearers the owner has approved come first; the lookbook fills the rest.
function Community() {
  const [people, setPeople] = useState([]);
  useEffect(() => {
    fetch('/api/community').then(response => response.ok ? response.json() : { people: [] }).then(result => setPeople(result.people || [])).catch(() => {});
  }, []);
  const fill = ['1.jpg', '6.jpg', 'JF-15.JPG', 'JF-1.JPG'].slice(0, Math.max(0, 4 - people.length));
  return <section className="community-story"><div className="section-head"><p className="eyebrow">From Lagos to the world</p><h2>The community</h2><Link to="/creatives" className="text-link">Join the First 23 <ArrowUpRight size={12} /></Link></div><div className="community-grid">{people.slice(0, 4).map(person => <Link key={person.id} to={`/profile/${person.id}`}><img src={person.image} alt={person.name} loading="lazy" /><span><strong>{person.name}</strong>{[person.craft, person.city].filter(Boolean).join(' · ')}</span></Link>)}{fill.map(src => <Link key={src} to="/lookbook"><img src={`/lookbook/${src}`} alt="Style from the Twenty3 community" loading="lazy" /></Link>)}</div></section>;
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

const word = { fontSize: 'clamp(64px, 14vw, 236px)' };
const posterItems = [
  { id: 'join', kind: 'word', text: 'Join', x: '4%', y: '37%', style: word },
  { id: 'the', kind: 'word', text: 'the', x: 'max(37%, calc(4% + 2.3 * clamp(64px, 14vw, 236px)))', y: '37%', angle: 2, style: word },
  { id: 'first', kind: 'word', text: 'First', x: '4%', y: 'calc(37% + min(13vw, 220px))', style: word },
  { id: '23', kind: 'word sun', text: '23', x: '44%', y: 'calc(37% + min(13vw, 220px))', angle: -3, style: word },
  { id: 'spots', kind: 'sticker sun burst', shape: 'round', text: '23 spots', x: 'calc(80% - clamp(0%, (640px - 100vw) * 100, 72%))', y: 'calc(20% + clamp(0%, (640px - 100vw) * 100, 32%))', angle: -12 },
  { id: 'lagos', kind: 'pill desk wide', shape: 'pill', text: 'Made in Lagos', x: '52%', y: '17%', angle: -7 },
  { id: 'scan', kind: 'pill ink', shape: 'pill', text: 'Scan me →', x: '64%', y: '60%', angle: 8 },
  { id: 'world', kind: 'pill serif desk wide', shape: 'pill', text: 'Wear your world', x: '60%', y: '5%', angle: -4 },
  { id: 'pola', kind: 'photo', image: '/lookbook/JF-1.JPG', caption: 'First 23 · No. 01', x: 'calc(62% - clamp(0%, (640px - 100vw) * 100, 56%))', y: 'calc(28% + clamp(0%, (640px - 100vw) * 100, 36%))', angle: 6 },
  { id: 'pola-2', kind: 'photo desk wide', image: '/lookbook/JF-15.JPG', caption: 'Studio, Lagos', x: '34%', y: '6%', angle: -7 },
  { id: 'tee', kind: 'product', image: '/wardrobe/23x23white.jpg', x: 'min(82%, calc(100% - 130px))', y: '44%', angle: 6 },
  { id: 'raglan', kind: 'product', image: '/wardrobe/new-drop/raglan-red-front.jpg', x: 'min(72%, calc(100% - 130px))', y: '72%', angle: -8 },
  { id: 'stitched', kind: 'card', text: <><b>Stitched identity</b>One code, one owner.</>, x: '6%', y: '80%', angle: -3 },
  { id: 'meet', kind: 'card ink', text: <><b>Scan to meet me</b>Any phone camera reads it.</>, x: '40%', y: '82%', angle: 4 },
  { id: 'price', kind: 'sticker', shape: 'round', text: '₦25k', x: 'min(90%, calc(100% - 112px))', y: '78%', angle: 14 },
];

export default function Home() {
  const carousel = useRef(null);
  return (
    <div className="home">
      <NewDropPopup />
      <Hero />
      <ScanDemo />
      <div id="new-arrivals"><Collection label="A new chapter" title="New arrivals" products={arrivals} to="/shop?category=new" /></div>
      <Scatter />
      <Collection label="An exclusive first look" title="Unreleased" products={unreleased} to="/shop?category=unreleased" />
      <section className="home-collection trending-section">
        <div className="section-head"><p className="eyebrow">The pieces you return to</p><h2>Trending now</h2><div className="carousel-controls"><button aria-label="Previous products" onClick={() => carousel.current.scrollBy({ left: -carousel.current.clientWidth, behavior: 'smooth' })}><ArrowLeft size={18} strokeWidth={1.4} /></button><button aria-label="Next products" onClick={() => carousel.current.scrollBy({ left: carousel.current.clientWidth, behavior: 'smooth' })}><ArrowRight size={18} strokeWidth={1.4} /></button></div></div>
        <div ref={carousel} className="trending-carousel">{bestsellers.map(product => <ProductCard key={product.id} product={product} />)}</div>
      </section>
      <section className="studio-story"><img src="/lookbook/18.jpg" alt="Twenty3 styling inspiration" loading="lazy" /><div className="studio-shade" /><div className="studio-caption"><p className="eyebrow">Atelier intelligence</p><h2>Your style.<br /><em>A new perspective.</em></h2><p>Discover outfits from the Twenty3 catalogue, try pieces on your own photo, and find a style that is entirely yours.</p><div className="rh-actions"><Link to="/ai-studio" className="btn btn--sun">Explore 23 AI Studio</Link><Link to="/outfit-generator" className="btn btn--line-light">Generate an outfit</Link></div></div></section>
      <Community />
      <GravityPoster className="gravity--join" title="Join the First 23" items={posterItems}>
        <p className="eyebrow">Exclusive access · Applications open</p>
        <p className="gravity-lede">Be part of the next chapter. Grab anything, throw it around.</p>
        <ul className="sr-only"><li>Stitched identity: one code, one owner.</li><li>Scan to meet me: any phone camera reads it.</li><li>Twenty3 pieces are made in Lagos and start at ₦25,000.</li></ul>
        <div className="rh-actions"><Link to="/signup" className="btn btn--ink">Join Twenty3</Link><Link to="/creatives" className="btn btn--line">For creatives</Link></div>
      </GravityPoster>
    </div>
  );
}
