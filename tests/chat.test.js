import test from 'node:test';
import assert from 'node:assert/strict';
import { offlineAnswer } from '../src/lib/chatOffline.js';
import { CHAT_SYSTEM } from '../server/chat-knowledge.js';
import { chatRequest, findProblem, tidyKey } from '../server/chat-store.js';
import { PRODUCTS } from '../src/data/products.js';
import { naira } from '../src/lib/price.js';

test('the assistant is told the real price of every piece on sale', () => {
  PRODUCTS.filter(p => !p.hidden && !p.priceOnRelease).forEach(p => {
    const entry = CHAT_SYSTEM.split(`(id ${p.id})`)[1]?.slice(0, 400) || '';
    assert.ok(entry.includes(`Price: ${naira(p.price)}`), p.id);
  });
});
test('unreleased pieces are never given a price', () => {
  PRODUCTS.filter(p => p.priceOnRelease).forEach(p => assert.ok(CHAT_SYSTEM.split(`(id ${p.id})`)[1].slice(0, 300).includes('not announced yet'), p.id));
});
test('removed pieces are gone', () => { assert.ok(!/The Courier|acc-7/.test(CHAT_SYSTEM)); assert.ok(!PRODUCTS.some(p => p.id === 'acc-7')); });
test('without Claude, exact questions get exact answers', () => {
  assert.match(offlineAnswer('how much is the orange wrap jacket?'), /^The Wrap Jacket — Orange: ₦110,000\./);
  assert.match(offlineAnswer('Do you deliver to Abuja, is delivery free?'), /₦50,000 and above/);
  assert.match(offlineAnswer('what is your account number'), /9034212617/);
  assert.match(offlineAnswer('can I return something?'), /within 7 days/);
  assert.match(offlineAnswer('price of The Eclipse'), /The Eclipse: ₦35,000/);
});
test('without Claude, anything else is passed on, never guessed', () => {
  ['what should I wear to a wedding in the sun season', 'do you have hoodies?', 'is my order on the way', 'name a good club in Lagos'].forEach(q => assert.match(offlineAnswer(q), /don't want to guess/, q));
});
test('a pasted key is found inside quotes, spaces or a setting line', () => {
  const key = `sk-ant-api03-${'a1_-'.repeat(20)}`;
  [key, ` "${key}" `, `ANTHROPIC_API_KEY=${key}\n`, `${key.slice(0, 40)}\n${key.slice(40)}`].forEach(v => assert.equal(tidyKey(v), key));
  assert.equal(tidyKey('hello'), null);
});
test('problems with the key are named', () => {
  assert.equal(findProblem({ status: 401 }), 'key');
  assert.equal(findProblem({ status: 402 }), 'credit');
  assert.equal(findProblem({ status: 400, message: 'Your credit balance is too low to access the Anthropic API.' }), 'credit');
  assert.equal(findProblem({ status: 529 }), 'busy');
  assert.equal(findProblem({ status: 404 }), 'model');
});
test('requests use Claude Sonnet and the full store knowledge', () => {
  const r = chatRequest([{ role: 'user', content: 'hi' }]);
  assert.match(r.model, /^claude-sonnet-/); assert.equal(r.system[0].text, CHAT_SYSTEM); assert.equal(r.fallbacks, 'default');
});
