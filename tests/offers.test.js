import test from 'node:test';
import assert from 'node:assert/strict';
import { billFrom, billOf, offerNotes } from '../src/lib/offers.js';
import { offlineAnswer } from '../src/lib/chatOffline.js';
import { PRODUCTS } from '../src/data/products.js';

const order = (id, price, quantity, total, createdAt = 1) => ({ id, email: 'a@b.test', createdAt, total, items: [{ name: 'x', price, quantity }] });
test('15% comes off a first order only', () => {
  assert.deepEqual(billOf(35000, true), { subtotal: 35000, discount: 5250, total: 29750, gift: false });
  assert.deepEqual(billOf(35000, false), { subtotal: 35000, discount: 0, total: 35000, gift: false });
});
test('the free piece starts above ₦500,000, before the discount', () => {
  assert.equal(billOf(500000, false).gift, false); assert.equal(billOf(505000, false).gift, true); assert.equal(billOf(505000, true).gift, true);
});
test('the discount and gift are read back from a saved order', () => {
  assert.deepEqual(billFrom(order('1', 110000, 5, 467500)), { subtotal: 550000, discount: 82500, total: 467500, gift: true });
  assert.equal(billFrom(order('1', 35000, 1, 35000)).discount, 0);
});
test('the owner is told what to check', () => {
  const first = order('1', 40000, 1, 34000, 1), again = order('2', 40000, 1, 34000, 2), cheap = order('3', 40000, 1, 10000, 3), all = [first, again, cheap];
  assert.match(offerNotes(first, all)[1], /first-order offer/); assert.match(offerNotes(again, all)[1], /ordered before/); assert.match(offerNotes(cheap, all)[1], /not the 15% offer/);
  assert.deepEqual(offerNotes(order('4', 110000, 5, 550000), []), ['Owes them a free custom piece']);
});
test('without Claude, the chat knows the offers', () => { assert.match(offlineAnswer('do you have any discount?'), /15% off their first order/); });
test('The Groove hangs with the pinstripe shirts, not the polos', () => {
  const group = id => PRODUCTS.find(p => p.id === id).variantGroup;
  assert.equal(group('top-19'), group('top-29')); assert.notEqual(group('top-19'), group('top-20'));
});
