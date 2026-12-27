
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import { PRODUCTS } from '../data/products';
import { inferFunctionalCategory } from '../lib/styleEngine';

const CATEGORIES = [
  { id: 'all', name: 'All' },
  { id: 'new', name: 'New arrivals' },
  { id: 'unreleased', name: 'Unreleased' },
  { id: 'tops', name: 'Tops' },
  { id: 'sets', name: 'Sets', type: 'fullFit' },
  { id: 'bottoms', name: 'Bottoms' },
  { id: 'outerwear', name: 'Outerwear' },
  { id: 'accessories', name: 'Accessories' },
  { id: 'shoes', name: 'Shoes' },
];
const MAX_PRICE = 110000;

const inCategory = (product, id) => {
  if (id === 'new' || id === 'unreleased') return product.category === id;
  const category = CATEGORIES.find(c => c.id === id);
  return inferFunctionalCategory(product) === (category?.type || id);
};
const VISIBLE = PRODUCTS.filter(p => !p.hidden);
// A category with nothing in it is not offered.
const TABS = CATEGORIES.filter(c => c.id === 'all' || VISIBLE.some(p => inCategory(p, c.id)));

const REPRESENTATIVE_BY_GROUP = {
  'wrap-jacket': 'jacket-wrap-orange',
  '23x-gym': 'gym-1',
  '23x-twentythree': 'top-xxiii-coll',
  '23x-xxiii': 'top-20',
  '23x-motion': 'top-29',
  '23x-ascend': 'top-30',
};

const compressByVariantGroup = (list) => {
  const out = [];
  const seen = new Set();
  const indexById = new Map(list.map(p => [p.id, p]));
  for (const p of list) {
    if (p.variantGroup) {
      if (seen.has(p.variantGroup)) continue;
      const preferredId = REPRESENTATIVE_BY_GROUP[p.variantGroup];
      const preferred = preferredId && indexById.get(preferredId);
      out.push(preferred || p);
      seen.add(p.variantGroup);
    } else {
      out.push(p);
    }
  }
  return out;
};

export default function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const current = searchParams.get('category') || 'all';
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [priceRange, setPriceRange] = useState(MAX_PRICE);
  const tabs = useRef(null);

  const sections = useMemo(() => {
    const affordable = VISIBLE.filter(p => p.price <= priceRange);
    const list = id => compressByVariantGroup(affordable.filter(p => inCategory(p, id)));
    const all = current === 'all'
      ? [
        { id: 'new', title: 'New arrivals', products: list('new') },
        { id: 'unreleased', title: 'Unreleased', products: list('unreleased') },
        { id: 'finishing', title: 'Finishing pieces', products: affordable.filter(p => p.category === 'accessories' || p.category === 'shoes') },
      ]
      : [{ id: current, title: CATEGORIES.find(c => c.id === current)?.name || 'The collection', products: list(current) }];
    return all.filter(section => section.products.length);
  }, [current, priceRange]);
  const count = sections.reduce((sum, section) => sum + section.products.length, 0);

  // Keep the chosen category in sight in the swiping row.
  useEffect(() => {
    const row = tabs.current, active = row?.querySelector('.active');
    if (active) row.scrollTo({ left: active.offsetLeft - row.offsetLeft - (row.clientWidth - active.offsetWidth) / 2, behavior: 'smooth' });
  }, [current]);

  const choose = id => {
    setSearchParams(id === 'all' ? {} : { category: id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="shop">
      <section className="shop-intro"><p className="eyebrow">Twenty3 · Ready-to-wear</p><h1>The collection</h1><p>Premium essentials, crafted for the modern individual.</p></section>
      <div className="shop-bar">
        <nav ref={tabs} className="shop-categories" aria-label="Product categories">{TABS.map(cat => <button key={cat.id} onClick={() => choose(cat.id)} className={current === cat.id ? 'active' : ''} aria-pressed={current === cat.id}>{cat.name}</button>)}</nav>
        <button className="shop-refine" onClick={() => setIsFilterOpen(!isFilterOpen)} aria-expanded={isFilterOpen} aria-label="Filter by price"><SlidersHorizontal size={16} strokeWidth={1.5} /><span>Price</span></button>
        {isFilterOpen && <div className="shop-price">
          <label htmlFor="max-price">Up to <b>₦{priceRange.toLocaleString('en-NG')}</b></label>
          <input id="max-price" type="range" min="10000" max={MAX_PRICE} step="5000" value={priceRange} onChange={e => setPriceRange(Number(e.target.value))} />
          <button onClick={() => setIsFilterOpen(false)}>Show {count} {count === 1 ? 'piece' : 'pieces'}</button>
        </div>}
      </div>
      {sections.map(section => <section key={section.id} className="shop-section">
        <div className="shop-section-head"><h2>{section.title}</h2><span>{section.products.length} {section.products.length === 1 ? 'piece' : 'pieces'}</span></div>
        <div className="shop-grid">{section.products.map(product => <ProductCard key={product.id} product={product} />)}</div>
      </section>)}
      {!count && <div className="shop-empty"><p>No pieces match that yet.</p><button className="btn btn--line" onClick={() => { setSearchParams({}); setPriceRange(MAX_PRICE); }}>See everything</button></div>}
    </div>
  );
}
