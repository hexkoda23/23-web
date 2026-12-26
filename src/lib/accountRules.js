// What counts as a valid detail on the account page, and how each one is shown.
export const GENDERS = ['Female', 'Male', 'Another gender', 'Prefer not to say'];
export const PASSWORD_MIN = 8;

export const tidyName = value => String(value || '').replace(/\s+/g, ' ').trim();
// Nigerian numbers, however they are typed: 0801…, +234 801…, 234801… or 801…
export function tidyPhone(value) {
  const digits = String(value || '').replace(/\D/g, '').replace(/^(?:00)?234(?=0?\d{10}$)/, '');
  return digits.length === 10 && digits[0] !== '0' ? `0${digits}` : digits;
}
export const showPhone = value => { const p = tidyPhone(value); return p.length === 11 ? `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}` : String(value || ''); };
export const initials = value => { const words = tidyName(value).split(' ').filter(Boolean); return [words[0], words.length > 1 ? words.at(-1) : ''].map(w => [...(w || '')][0] || '').join('').toUpperCase(); };

export const checkName = value => { const v = tidyName(value); return !v ? 'Please enter your name.' : v.length > 60 ? 'Please keep it under 60 characters.' : /[<>]/.test(v) ? 'Please use letters only.' : ''; };
export const checkPhone = value => (/^0[789]\d{9}$/.test(tidyPhone(value)) ? '' : 'Enter a Nigerian mobile number, like 0801 234 5678.');
export const checkGender = value => (GENDERS.includes(value) ? '' : 'Please choose one.');
export function checkEmail(value, current) {
  const v = String(value || '').trim().toLowerCase();
  return !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? 'Enter a full email address, like you@example.com.' : v === String(current || '').toLowerCase() ? 'That is already your email.' : '';
}
export function checkPassword(next, again, current) {
  return next.length < PASSWORD_MIN ? `Use at least ${PASSWORD_MIN} characters.` : next === current ? 'Choose a password you are not using now.' : next !== again ? 'The two new passwords do not match.' : '';
}

const MESSAGES = {
  'auth/wrong-password': 'That is not your current password.',
  'auth/invalid-credential': 'That is not your current password.',
  'auth/invalid-login-credentials': 'That is not your current password.',
  'auth/too-many-requests': 'Too many tries. Please wait a few minutes and try again.',
  'auth/network-request-failed': 'You seem to be offline. Check your connection and try again.',
  'auth/email-already-in-use': 'Another account already uses that email.',
  'auth/invalid-email': 'Enter a full email address, like you@example.com.',
  'auth/invalid-new-email': 'Enter a full email address, like you@example.com.',
  'auth/weak-password': 'Please choose a stronger password.',
  'auth/password-does-not-meet-requirements': 'Please choose a stronger password.',
  'auth/user-token-expired': 'Please log in again, then make this change.',
  'auth/requires-recent-login': 'Please log in again, then make this change.',
  timeout: 'This is taking too long. Check your connection and try again.',
};
export const problem = error => MESSAGES[error?.code] || 'We could not save that. Please try again.';
