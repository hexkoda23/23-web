import { PRODUCTS } from '../data/products';
import WEAR from '../data/wear.json';

const find = id => PRODUCTS.find(p => p.id === id && !p.hidden);
const art = (key, extra) => ({ ...WEAR[key], sleeveColor: WEAR[key]?.sleeve, ...extra, sleeve: extra.sleeve });
const top = (id, extra, key = id) => ({ id, layer: 'inner', ...art(key, extra) });
const many = (ids, extra) => ids.map(id => top(id, typeof extra === 'function' ? extra(id) : extra));

const POLO = { sleeve: 'half', collar: 'polo', ease: 0.026, hem: 0.90, boxy: 0.92, sleeveEase: 0.034 };
const TEE = { sleeve: 'half', collar: 'crew', ease: 0.026, hem: 0.89, boxy: 0.92, sleeveEase: 0.032 };
const OUTER = { layer: 'outer', sleeve: 'long', ease: 0.034, hem: 0.965, boxy: 1, sleeveEase: 0.030, cuff: true };

const TOPS = [
  ...many(['jacket-wrap-orange', 'jacket-wrap-black', 'jacket-wrap-green', 'jacket-wrap-wine'], { ...OUTER, cuff: false, collar: 'kimono', leather: true, hem: 0.95, sleeveEase: 0.026, zoom: 1.2 }),
  ...many(['top-26', 'top-27', 'top-28', 'top-29'], { ...OUTER, collar: 'polo' }),
  ...many(['script-longsleeve-black', 'script-longsleeve-bone'], { sleeve: 'long', collar: 'crew', ease: 0.028, hem: 0.89, boxy: 0.92, sleeveEase: 0.024, cuff: true }),
  // Two products that share a garment with another one.
  { ...top('top-xxiii-coll', TEE, 'top-xxiii-black'), alias: 'top-xxiii-black' }, { ...top('top-19', { ...OUTER, collar: 'polo' }, 'top-29'), alias: 'top-29' },
  ...many(['monogram-tee-black', 'washed-tee-charcoal', 'halo-tee-white', 'top-xxiii-black', 'top-xxiii-white'], TEE),
  ...many(['top-raglan-green', 'top-raglan-black', 'top-raglan-red'], id => ({ ...TEE, trim: { 'top-raglan-green': '#3b8350', 'top-raglan-black': '#222120', 'top-raglan-red': '#b53036' }[id] })),
  ...many(['top-20', 'top-xxiii-blue', 'top-xxiii-orange', 'top-xxiii-pink', 'top-xxiii-skyblue', 'top-xxiii-yellow', 'top-7'], id => ({ ...POLO, trim: { 'top-xxiii-pink': '#f7a3cb' }[id] || '#f6f5f2' })),
  ...many(['top-4', 'top-1', 'top-2', 'top-3', 'top-5', 'top-25'], POLO),
  ...many(['top-8'], { ...TEE, sleeve: 'long', trim: '#1c1b1b' }),
];
const BOTTOMS = [
  ['script-barrel-bone', 'wide', 0.25], ['script-wide-black', 'wide'], ['cargo-white', 'wide'], ['cargo-bone', 'wide'], ['script-denim-charcoal', 'straight'], ['top-21', 'barrel', 0.36],
].map(([id, fit, rise]) => ({ id, fit, rise, ...WEAR[id] }));
// A tracksuit top falls over the waistband and gathers into its own hem, so
// the two halves read as one outfit.
const SUIT = { collar: 'stand', hem: 0.895, gather: 0.93, hemBand: false };
const SETS = [
  ...['top-30', 'top-31', 'top-32', 'top-33'].map(id => ({ id, upper: top(id, { ...OUTER, ...SUIT, collarColor: WEAR[`${id}~top`].color, sleeveTip: WEAR[`${id}~top`].color }, `${id}~top`), lower: { id, fit: 'track', ...WEAR[`${id}~pant`] } })),
  ...['gym-1', 'gym-2', 'gym-3', 'gym-4'].map(id => ({ id, upper: top(id, { sleeve: 'none', collar: 'crew', trim: id === 'gym-1' ? '#8b8a8a' : '#f3f1ec', ease: 0.024, hem: 0.905, boxy: 0.86 }, `${id}~top`), lower: { id, fit: 'track', ...WEAR[`${id}~pant`] } })),
];
const known = list => list.filter(w => find(w.id) && (w.front || w.upper?.front)).map(w => ({ ...w, product: find(w.id) }));
export const RAIL = { jackets: known(TOPS.filter(w => w.layer === 'outer')), tops: known(TOPS.filter(w => w.layer !== 'outer')), bottoms: known(BOTTOMS), sets: known(SETS) };

// Shoes and extras. Those with a product can be bought; the rest finish the picture.
export const SHOES = [
  { id: 'sneaker', name: 'White sneaker', kind: 'sneaker', color: '#f6f4ef', sole: '#ffffff', accent: '#d9d5cb', grip: '#c9a877', lace: '#ffffff', tab: '#e4551f' },
  { id: 'sneaker-black', name: 'Black sneaker', kind: 'sneaker', color: '#2a292b', sole: '#f4f1ea', accent: '#f4f1ea', grip: '#c9a877', lace: '#f4f1ea' },
  { id: 'hightop', name: 'Orange high-top', kind: 'hightop', color: '#e4551f', sole: '#f7f4ee', accent: '#f7f4ee', grip: '#c9a877', lace: '#ffffff' },
  { id: 'shoe-1', name: 'The Oxford', kind: 'oxford', color: '#232226', sole: '#1b1a1c', lace: '#3a383c', sock: '#26252a', product: find('shoe-1') },
  { id: 'boots', name: 'Black boot', kind: 'boots', color: '#2b2624', sole: '#1c1a1a', lace: '#4a4340' },
  { id: 'slides', name: 'Slides', kind: 'slides', color: '#29282a', sole: '#efebe2', accent: '#e4551f' },
  { id: 'none', name: 'Barefoot' },
];
export const EXTRAS = {
  headwear: [['none', 'None'], ['cap', 'The Crown cap', 'acc-5'], ['beanie', 'The Alpine beanie', 'acc-6'], ['bucket', 'Bucket hat'], ['durag', 'Durag']],
  eyewear: [['none', 'None'], ['shades', 'The Shield shades', 'acc-1'], ['round', 'Round frames']],
  neckwear: [['none', 'None'], ['chain', 'Chain'], ['pendant', 'Pendant'], ['scarf', 'The Nomad scarf', 'acc-4']],
  earrings: [['none', 'None'], ['studs', 'Studs'], ['hoops', 'Hoops'], ['drops', 'Drops']],
  wrist: [['none', 'None'], ['one', 'One cuff'], ['both', 'Both wrists']],
};

// Accessories from the shop, so the studio can show every active piece in one place.
RAIL.extras = Object.entries(EXTRAS).flatMap(([slot, list]) => list.filter(o => o[2]).map(([value, , id]) => ({ id, slot, value, product: find(id) }))).filter(w => w.product);

const pick = (list, id) => list.find(w => w.id === id) || null;
export function dress(cfg) {
  const set = cfg.set && pick(RAIL.sets, cfg.set);
  let topW = pick(RAIL.tops, cfg.top), jacket = pick(RAIL.jackets, cfg.jacket), bottom = pick(RAIL.bottoms, cfg.bottom);
  if (set) { bottom = set.lower; if (set.upper.layer === 'outer') jacket = set.upper; else topW = set.upper; }
  // Taken off, the jacket stays chosen so it can go straight back on.
  if (cfg.jacketOff) jacket = null;
  const shoes = SHOES.find(s => s.id === cfg.shoes);
  return { top: topW, jacket, bottom, set, shoes: shoes?.kind ? shoes : null };
}
export function wornProducts(cfg) {
  const { set } = dress(cfg), out = [];
  const setOuter = set?.upper.layer === 'outer';
  if (set) out.push(set.product);
  if (cfg.jacket && !setOuter && !cfg.jacketOff) out.push(find(cfg.jacket));
  if (cfg.top && !(set && !setOuter)) out.push(find(cfg.top));
  if (cfg.bottom && !set) out.push(find(cfg.bottom));
  out.push(SHOES.find(s => s.id === cfg.shoes)?.product);
  Object.entries(EXTRAS).forEach(([key, list]) => { const id = list.find(o => o[0] === cfg[key])?.[2]; if (id) out.push(find(id)); });
  return out.filter(Boolean);
}

// Which slot a catalogue piece belongs to, for links from product pages.
export function wearProduct(cfg, id) {
  const next = { ...cfg };
  if (pick(RAIL.sets, id)) return { ...next, set: id, jacket: null, jacketOpen: false, jacketOff: false };
  if (pick(RAIL.jackets, id)) return { ...next, jacket: id, set: null, jacketOff: false };
  if (pick(RAIL.tops, id)) return { ...next, top: id, set: null };
  if (pick(RAIL.bottoms, id)) return { ...next, bottom: id, set: null };
  if (SHOES.some(s => s.id === id)) return { ...next, shoes: id };
  for (const [key, list] of Object.entries(EXTRAS)) { const o = list.find(x => x[2] === id); if (o) return { ...next, [key]: o[0] }; }
  return null;
}
export const canWear = id => Boolean(wearProduct({}, id));
