import test from 'node:test';
import assert from 'node:assert/strict';
import { checkEmail, checkGender, checkName, checkPassword, checkPhone, initials, problem, showPhone, tidyName, tidyPhone } from '../src/lib/accountRules.js';

test('a Nigerian number is understood however it is typed', () => {
  for (const typed of ['08012345678', '0801 234 5678', '+234 801 234 5678', '2348012345678', '002348012345678', '+234 (0)801 234 5678', '8012345678']) {
    assert.equal(tidyPhone(typed), '08012345678', typed); assert.equal(checkPhone(typed), '', typed);
  }
  assert.equal(showPhone('08012345678'), '0801 234 5678');
  for (const wrong of ['', '0801234567', '080123456789', '01234567890', 'abc', '+447700900123']) assert.ok(checkPhone(wrong), wrong);
});
test('names are tidied and checked', () => {
  assert.equal(tidyName('  Ada   Obi '), 'Ada Obi'); assert.equal(checkName("Adé O'Neil-Obi"), '');
  assert.ok(checkName('   ')); assert.ok(checkName('a'.repeat(61))); assert.ok(checkName('<b>Ada</b>'));
  assert.equal(initials('ada mary obi'), 'AO'); assert.equal(initials('ada'), 'A'); assert.equal(initials(''), '');
});
test('email, gender and password are checked before anything is sent', () => {
  assert.equal(checkEmail(' New@Example.com ', 'old@example.com'), ''); assert.ok(checkEmail('OLD@example.com', 'old@example.com')); assert.ok(checkEmail('nope', 'a@b.co'));
  assert.equal(checkGender('Female'), ''); assert.ok(checkGender('')); assert.ok(checkGender('something else'));
  assert.equal(checkPassword('longenough', 'longenough', 'old'), ''); assert.ok(checkPassword('short', 'short', 'old')); assert.ok(checkPassword('longenough', 'different1', 'old')); assert.ok(checkPassword('samesame1', 'samesame1', 'samesame1'));
});
test('a failed save says what to do', () => {
  assert.match(problem({ code: 'auth/invalid-credential' }), /current password/); assert.match(problem({ code: 'timeout' }), /connection/); assert.match(problem(new Error('x')), /try again/);
});
