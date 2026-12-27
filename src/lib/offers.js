import { naira } from './price.js';

// The two offers, in one place. Both are judged on what the clothes come to
// before the discount, the same as free delivery.
export const FIRST_ORDER_OFF = 15; // per cent, on a signed-up customer's first order
export const GIFT_FROM = 500000;   // above this, a free unreleased piece made in the customer's own style
export const hasGift = subtotal => subtotal > GIFT_FROM;
export const billOf = (subtotal, first) => {
  const discount = first ? Math.round(subtotal * FIRST_ORDER_OFF / 100) : 0;
  return { subtotal, discount, total: subtotal - discount, gift: hasGift(subtotal) };
};
// An order keeps its pieces at full price and the total to pay, so the discount and the gift can always be read back from it.
export const billFrom = order => {
  const subtotal = (order.items || []).reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0), total = Number(order.total) || 0;
  return { subtotal, discount: Math.max(0, subtotal - total), total, gift: hasGift(subtotal) };
};
// What the owner should know before confirming a payment. Totals come from the customer's browser, so anything odd is named.
export function offerNotes(order, all = []) {
  const { subtotal, discount, gift } = billFrom(order), notes = [];
  if (discount > 0) {
    notes.push(`${naira(subtotal)} less ${naira(discount)}`);
    const before = all.some(o => o.id !== order.id && o.email && o.email === order.email && o.createdAt < order.createdAt);
    notes.push(discount !== billOf(subtotal, true).discount ? `Check this: it is not the ${FIRST_ORDER_OFF}% offer` : before ? `Check this: ${FIRST_ORDER_OFF}% off, but they have ordered before` : `${FIRST_ORDER_OFF}% first-order offer`);
  }
  if (gift) notes.push('Owes them a free custom piece');
  return notes;
}
