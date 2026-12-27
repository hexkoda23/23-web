import { PRODUCTS } from '../data/products.js';
import { BRAND_FACTS } from '../data/brandFacts.js';
import { priceLabel, sizesLabel, stockLabel } from './price.js';

// What the chat says when Claude cannot be reached. It only repeats confirmed
// store facts and exact catalogue entries. It never guesses: anything it does
// not recognise is passed to the team.
const WHATSAPP = 'https://wa.me/2348107869063';
const plain = text => ` ${String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
const LIVE = PRODUCTS.filter(product => !product.hidden);
const describe = product => `${product.name}: ${priceLabel(product)}. Sizes: ${sizesLabel(product)}. ${stockLabel(product)}. /product/${product.id}`;

const SHOPPING = / (price|cost|costs|much|size|sizes|stock|available|colou?rs?|buy|order|sell|tell me|show me|link) /;

// Every distinctive word of the name has to be there, so "The Sun" is only
// matched by "the sun" and colours narrow a family down to one piece.
function named(text) {
  const groups = new Map();
  LIVE.forEach(product => {
    const [family, colour = ''] = product.name.split(/\s+—\s+|,\s+/), key = plain(family);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ product, colour: plain(colour).trim() });
  });
  const found = [];
  [...groups].sort((a, b) => b[0].length - a[0].length).forEach(([key, list]) => {
    const words = key.trim().split(' '), short = words.length > 2 ? plain(words.slice(1).join(' ')) : key;
    // "The Sky" and "The Club" are also ordinary words, so those need a shopping word too.
    if (!text.includes(short) || (words.length < 3 && text !== key && !SHOPPING.test(text))) return;
    const exact = list.filter(item => item.colour && text.includes(` ${item.colour.split(' ').at(-1)} `));
    found.push(...(exact.length ? exact : list).map(item => item.product));
  });
  return found.slice(0, 5);
}

const FACTS = [
  [/ (discount|puzzle|discounts|promo|coupon|offer|offers|sale|first order|free piece|free gift|15) /, BRAND_FACTS.offers],
  [/ (return|returns|refund|refunds|exchange|exchanges) /, BRAND_FACTS.policies],
  [/ (deliver|delivers|delivery|delivered|ship|ships|shipping) /, BRAND_FACTS.shipping],
  [/ (opay|bank|account number|account name|transfer|how (do|can) i pay|how to pay|payment|pay) /, BRAND_FACTS.payment],
  [/ (whatsapp|instagram|email|phone|contact|reach you) /, BRAND_FACTS.contact],
  [/ (who owns|owner|founder|who made|ceo) /, BRAND_FACTS.owner],
];

export function offlineAnswer(question) {
  const text = plain(question);
  if (/^ (hi|hello|hey|yo|sup|good (morning|afternoon|evening)) (there )?$/.test(text)) return "Hey. I'm 23. Ask me about any piece, a price, sizing, delivery or payment.";
  if (/^ (ok|okay|thanks|thank you|cool)( so much| very much)? $/.test(text)) return 'You are welcome.';
  const answers = [...named(text).map(describe), ...FACTS.filter(([pattern]) => pattern.test(text)).map(([, fact]) => fact)];
  if (answers.length) return answers.join('\n\n');
  return `I can't look that up properly right now, and I don't want to guess. The team will give you the right answer on WhatsApp: ${WHATSAPP}. You can also see every piece and price in /shop.`;
}
