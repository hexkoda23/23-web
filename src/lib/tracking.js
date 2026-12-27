// The five-day order tracker. No server code here: the account page, the admin
// page, the emails and the daily job all read an order's place from trackOf.
export const DAYS = 5;
export const TRACK_FROM = Date.parse('2026-12-24T00:00:00+01:00'); // orders from this day on are tracked
export const STEPS = ['Order confirmed', 'Getting your pieces ready', 'Final checks', 'Packing', 'Delivery day'];
export const WAITING_MAILS = 5; // after this many reminders, an unpaid order is left in peace

// Days are counted in Nigerian time.
export const dayNumber = ms => Math.floor((ms + 3600000) / 86400000);
export const isTracked = order => order.createdAt >= TRACK_FROM;

// anchor is "this was day N on this date". Every later date moves it on by itself, unless it is paused.
export function trackOf(review, track = {}, now = Date.now()) {
  const today = dayNumber(now);
  if (['cancelled', 'refunded'].includes(review?.status)) return { state: 'closed', day: 0 };
  if (track.deliveredAt) return { state: 'delivered', day: DAYS };
  const anchor = track.anchor || (review?.status === 'paid' ? { day: 1, on: dayNumber(review.updatedAt || now) } : null);
  if (!anchor) return { state: 'waiting', day: 0 };
  if (track.paused) return { state: 'paused', day: anchor.day };
  const day = anchor.day + Math.max(0, today - anchor.on);
  return day > DAYS ? { state: 'late', day: DAYS } : { state: 'moving', day, arrives: today + DAYS - day };
}
export const showDay = number => new Date(number * 86400000).toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
export function trackLine({ state, day, arrives }) {
  if (state === 'waiting') return 'Waiting for your payment to be confirmed.';
  if (state === 'moving') return day === DAYS ? 'Day 5 of 5. Your delivery is planned for today.' : `Day ${day} of ${DAYS}: ${STEPS[day - 1].toLowerCase()}. Delivery is planned for ${showDay(arrives)}.`;
  if (state === 'paused') return `Day ${day} of ${DAYS}. On hold for now.`;
  if (state === 'late') return 'This is taking longer than five days. Message us with your Order ID and we will tell you where it is.';
  return state === 'delivered' ? 'Delivered.' : 'This order is closed.';
}

// Which email is due. Reminders and tracker days go out once a day; the others once each.
export function mailDue(place, track = {}, now = Date.now()) {
  if (track.mailOff || track.lastDay === dayNumber(now) || place.state === 'closed') return null;
  if (place.state === 'waiting') return (track.mails || []).filter(m => m.kind === 'waiting').length < WAITING_MAILS ? 'waiting' : null;
  const kind = kindOf(place);
  return place.state !== 'moving' && track.lastKind === kind ? null : kind;
}
export const kindOf = place => place.state === 'moving' ? `day${place.day}` : place.state;
