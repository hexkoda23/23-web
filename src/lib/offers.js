import { naira } from './price.js';

// The offers, in one place. All are judged on what the clothes come to
// before the discount, the same as free delivery.
export const FIRST_ORDER_OFF = 15; // per cent, on a signed-up customer's first order
export const GIFT_FROM = 500000;   // above this, a free unreleased piece made in the customer's own style
export const PUZZLE_OFF = 50;       // per cent, on one order, for whoever solves the puzzle first
export const hasGift = subtotal => subtotal > GIFT_FROM;
// The puzzle prize takes the place of the first-order offer; they never add up.
export const billOf = (subtotal, first, prize = false) => {
  const discount = Math.round(subtotal * (prize ? PUZZLE_OFF : first ? FIRST_ORDER_OFF : 0) / 100);
  return { subtotal, discount, total: subtotal - discount, gift: hasGift(subtotal) };
};
// An order keeps its pieces at full price and the total to pay, so the discount and the gift can always be read back from it.
export const billFrom = order => {
  const subtotal = (order.items || []).reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0), total = Number(order.total) || 0;
  return { subtotal, discount: Math.max(0, subtotal - total), total, gift: hasGift(subtotal) };
};
export const isPrizeOrder = order => { const { subtotal, discount } = billFrom(order); return discount > 0 && discount === billOf(subtotal, false, true).discount; };
// What the owner should know before confirming a payment. Totals come from the customer's browser, so anything odd is named.
export function offerNotes(order, all = [], winners = []) {
  const { subtotal, discount, gift } = billFrom(order), notes = [];
  if (discount > 0) {
    notes.push(`${naira(subtotal)} less ${naira(discount)}`);
    const earlier = all.filter(o => o.id !== order.id && o.email && o.email === order.email && o.createdAt < order.createdAt), before = earlier.length > 0;
    const wins = winners.filter(w => w.email && w.email === order.email && w.at <= order.createdAt);
    if (isPrizeOrder(order)) notes.push(!wins.length ? `Check this: ${PUZZLE_OFF}% off, but they did not win the puzzle` : earlier.filter(o => o.createdAt >= wins[0].at && isPrizeOrder(o)).length >= wins.length ? `Check this: they have already used their ${PUZZLE_OFF}% puzzle prize` : `Puzzle winner, ${PUZZLE_OFF}% off`);
    else notes.push(discount !== billOf(subtotal, true).discount ? `Check this: it is not the ${FIRST_ORDER_OFF}% offer` : before ? `Check this: ${FIRST_ORDER_OFF}% off, but they have ordered before` : `${FIRST_ORDER_OFF}% first-order offer`);
  }
  if (gift) notes.push('Owes them a free custom piece');
  return notes;
}
