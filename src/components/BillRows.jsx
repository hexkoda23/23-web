import { Link } from 'react-router-dom';
import { Gift } from 'lucide-react';
import { naira } from '../lib/price';
import { FIRST_ORDER_OFF, GIFT_FROM, PUZZLE_OFF } from '../lib/offers';

// The first-order discount and the free piece, worded the same in the bag, the cart and the checkout.
export function DiscountRow({ bill, onLeave }) {
  if (bill.prize) return <div className="flex justify-between gap-4 text-sm text-green-800"><span>You solved the puzzle, {PUZZLE_OFF}% off</span><span className="font-medium">−{naira(bill.discount)}</span></div>;
  if (bill.first === true) return <div className="flex justify-between gap-4 text-sm text-green-800"><span>First order, {FIRST_ORDER_OFF}% off</span><span className="font-medium">−{naira(bill.discount)}</span></div>;
  if (bill.first === 'checking') return <p className="text-xs text-gray-600" role="status">Checking your discount…</p>;
  if (bill.first === 'unknown' && !bill.retry) return <p className="text-xs text-gray-700">Message us on WhatsApp with your Order ID before you pay. We will check your discount and confirm the amount.</p>;
  if (bill.first === 'unknown') return <p className="text-xs text-gray-700" role="status">We couldn’t check your discount. <button type="button" className="underline font-medium" onClick={bill.retry}>Try again</button>, or order now and we will confirm the amount with you on WhatsApp before you pay.</p>;
  if (bill.first === 'guest') return <p className="text-xs text-gray-700">First time here? <Link className="underline font-medium" to="/signup?redirect=/checkout" onClick={onLeave}>Create an account</Link> and {FIRST_ORDER_OFF}% comes off this order.</p>;
  return null;
}
export function GiftNote({ bill }) {
  return bill.gift ? <p className="gift-note"><Gift size={16} strokeWidth={1.5} aria-hidden="true" /><span><strong>A free piece is yours.</strong> Your order is above {naira(GIFT_FROM)}, so we will make you an unreleased piece in your own style and send it free.</span></p> : null;
}
