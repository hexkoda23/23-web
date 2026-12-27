export const FIRST_SEEN = 'twenty3-first-order-seen';
// Without storage there is no way to show the welcome offer only once, so it stays closed.
export const seenOffer = () => { try { return localStorage.getItem(FIRST_SEEN) === 'true'; } catch { return true; } };
