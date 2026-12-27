import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Truck } from "lucide-react";
import PageTransition from "../components/PageTransition";
import { useCart } from "../contexts/CartContext";
import { useAuth } from "../contexts/AuthContext";
import { track } from '../lib/analytics';
import { freeDelivery, naira, FREE_DELIVERY_FROM } from '../lib/price';
import { firstOrderUsed, useBill } from '../lib/useBill';
import { FIRST_ORDER_OFF, PUZZLE_OFF } from '../lib/offers';
import { DiscountRow, GiftNote } from '../components/BillRows';
import { PAY } from '../data/payment';
import { Link } from 'react-router-dom';


// Opening WhatsApp can make a phone reload this page. The order just made for the same bag is then shown again, not lost.
const PLACED = 'twenty3-placed-order';
const bagKey = (user, cart) => JSON.stringify([user?.uid, ...cart.map(i => [i.id, i.size, i.quantity, i.price])]);
const lastPlaced = key => { try { const saved = JSON.parse(sessionStorage.getItem(PLACED)); return saved?.key === key ? saved : null; } catch { return null; } };

export default function Checkout() {
  const { cart, getCartTotal, clearCart } = useCart();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [placed, setPlaced] = useState(() => lastPlaced(bagKey(currentUser, cart)));
  const now = useBill();
  // After the order is made, its amount no longer changes, even though the first order is now used.
  const order = placed?.key === bagKey(currentUser, cart) ? placed : null;
  const orderId = order?.id || '';
  const bill = order ? { ...order.bill, first: order.bill.unchecked ? 'unknown' : order.bill.discount > 0 } : now;
  const [creating, setCreating] = useState(false);
  const [orderError, setOrderError] = useState('');
  const hasCart = cart.length > 0;
  const free = freeDelivery(getCartTotal());
  // If the check itself fails, the order still goes through and the team looks at the discount before payment.
  const checking = bill.first === 'checking';
  useEffect(() => {
    if (!hasCart) return;
    const timer = setTimeout(() => track('checkout_start'), 0);
    return () => clearTimeout(timer);
  }, [hasCart]);

  const createOrder = async () => {
    if (!currentUser || cart.length === 0 || checking) return;
    setCreating(true);
    setOrderError('');
    try {
      const { placeOrder } = await import("../lib/account");
      const id = await placeOrder({
        userId: currentUser.uid,
        email: currentUser.email?.toLowerCase() || "",
        items: cart.map(i => ({
          id: i.id,
          name: i.name,
          size: i.size || "",
          quantity: i.quantity,
          price: i.price,
          image: i.image || "",
          signature: i.customization?.profileId || "",
        })),
        total: bill.total,
        status: "awaiting_payment",
      });
      const made = { key: bagKey(currentUser, cart), id, bill: { subtotal: bill.subtotal, discount: bill.discount, total: bill.total, gift: bill.gift, prize: bill.prize, unchecked: bill.first === 'unknown' } };
      setPlaced(made);
      try { sessionStorage.setItem(PLACED, JSON.stringify(made)); } catch { /* The order is still on screen and in the account. */ }
      firstOrderUsed(currentUser);
      track('order_created');
      // The first email. The order stands whether or not it goes out.
      currentUser.getIdToken().then(token => fetch('/api/track', { method: 'POST', keepalive: true, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) })).catch(() => {});
    } catch (e) {
      console.error("Failed to create order", e);
      setOrderError('We could not create your order. Please try again, or contact us on WhatsApp.');
    } finally {
      setCreating(false);
    }
  };

  const openWhatsApp = () => {
    track('whatsapp_click');
    const phoneIntl = PAY.whatsapp;
    const text = encodeURIComponent(
      order?.bill.unchecked ? `Hello, I made Order ID: ${orderId}. The site could not check my discount. Please confirm the amount before I pay.` : `Hello, I have paid ${naira(bill.total)} for Order ID: ${orderId}${bill.discount ? (bill.prize ? ` (${PUZZLE_OFF}% off, I solved the puzzle)` : ` (${FIRST_ORDER_OFF}% off my first order)`) : ''}. Attaching receipt now.${bill.gift ? ' My order is above ₦500,000, so it comes with a free unreleased piece in my own style. My style is: ' : ''}`
    );
    window.open(`https://wa.me/${phoneIntl}?text=${text}`, "_blank");
  };

  const copyOrderId = async () => {
    try {
      await navigator.clipboard.writeText(orderId);
    } catch {}
  };

  if (cart.length === 0) {
    return (
      <PageTransition>
        <div className="pt-32 pb-20 min-h-screen flex flex-col items-center justify-center text-center px-6">
          <p className="eyebrow mb-5">The final details</p>
            <h1 className="text-2xl font-bold uppercase tracking-tighter mb-4">Your Cart is Empty</h1>
          <p className="text-gray-500 mb-8">Add items to your cart to continue to checkout.</p>
          <button onClick={() => navigate("/shop")} className="bg-black text-white px-8 py-3 text-sm font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors">
            Go to Shop
          </button>
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="pt-32 pb-20 min-h-screen bg-white">
        <div className="container mx-auto px-6 max-w-4xl">
          <h1 className="text-4xl font-bold tracking-tighter uppercase mb-12">Checkout</h1>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            <div className="lg:col-span-2 space-y-8">
              {free ? <div className="rounded-md bg-green-50 border border-green-200 p-4 flex items-start gap-3">
                <Truck size={18} className="text-green-800 mt-0.5 shrink-0" />
                <div className="text-xs text-green-900">
                  <p className="font-semibold uppercase tracking-widest">Free delivery</p>
                  <p className="mt-1">Your order is {naira(FREE_DELIVERY_FROM)} or more, so delivery anywhere in Nigeria is free. The total below is all you pay.</p>
                </div>
              </div> : <div className="rounded-md bg-yellow-50 border border-yellow-200 p-4 flex items-start gap-3">
                <AlertTriangle size={18} className="text-yellow-700 mt-0.5 shrink-0" />
                <div className="text-xs text-yellow-800">
                  <p className="font-semibold uppercase tracking-widest">Delivery Fee Notice</p>
                  <p className="mt-1">
                    Delivery fee is estimated separately based on your location. It is not included in the clothing price shown here.
                  </p>
                  <p className="mt-1">
                    We will calculate and communicate your delivery fee after confirming your address, and before delivery. Delivery in Nigeria is free on orders of {naira(FREE_DELIVERY_FROM)} and above.
                  </p>
                </div>
              </div>}
              <div className="bg-gray-50 p-8">
                <h2 className="text-lg font-bold uppercase tracking-widest mb-6">Order Summary</h2>
                <div className="space-y-4">
                  {cart.map((item) => (
                    <div key={`${item.id}-${item.size}`} className="flex justify-between border-b border-gray-200 py-3 text-sm">
                      <div>
                        <p className="font-medium uppercase">{item.name}</p>
                        <p className="text-gray-500 capitalize">{item.category} {item.size ? `— ${item.size}` : ""}</p>
                      </div>
                      <div className="text-right">
                        <p>Qty: {item.quantity}</p>
                        <p className="font-medium">₦{Number(item.price * item.quantity).toLocaleString("en-NG")}</p>
                      </div>
                    </div>
                  ))}
                </div>
                {bill.discount > 0 && <div className="flex justify-between gap-4 text-sm pt-4"><span>Subtotal</span><span>{naira(bill.subtotal)}</span></div>}
                <div className="pt-4"><DiscountRow bill={bill} /></div>
                <div className="flex justify-between gap-4 text-sm pt-4">
                  <span>Delivery</span>
                  <span className="text-right">{free ? "Free in Nigeria" : "Confirmed after address"}</span>
                </div>
                <div className="flex justify-between font-bold text-lg pt-4">
                  <span>Total</span>
                  <span>{naira(bill.total)}</span>
                </div>
                {bill.gift && <div className="pt-4"><GiftNote bill={bill} /></div>}
              </div>

              <div className="bg-gray-50 p-8">
                <h2 className="text-lg font-bold uppercase tracking-widest mb-6">Payment Instructions</h2>
                <div className="space-y-3 text-sm">
                  <p>1. Create your Order ID.</p>
                  <p>2. Pay {naira(bill.total)} to the OPay account below.</p>
                  <p>3. Send the payment receipt screenshot to WhatsApp 08107869063 with your Order ID.</p>
                  <p>4. Keep your phone reachable; we will confirm and follow up.</p>
                </div>
                <div className="mt-6 border border-gray-200 p-6">
                  <p className="text-xs uppercase tracking-widest text-gray-500">OPay Account</p>
                  <div className="mt-2">
                    <p className="text-sm"><span className="font-bold">Name:</span> {PAY.name}</p>
                    <p className="text-sm"><span className="font-bold">Number:</span> {PAY.number}</p>
                  </div>
                </div>

                <div className="mt-6">
                  {orderError && <p role="alert" className="mb-4 text-sm text-red-700">{orderError}</p>}
                  {orderId ? (
                    <div className="bg-white border border-gray-200 p-6">
                      <p className="text-xs uppercase tracking-widest text-gray-500">Your Order ID</p>
                      <div className="flex items-center justify-between mt-2">
                        <p className="font-mono text-sm">{orderId}</p>
                        <button onClick={copyOrderId} className="text-xs uppercase font-bold border-b border-black">Copy</button>
                      </div>
                      <p className="mt-4 text-sm text-gray-600">Once we confirm your payment, your five-day countdown starts. We’ll email you every day, and you can <Link to="/account#orders" className="underline">follow it in your account</Link>.</p>
                      <div className="mt-6 flex gap-3">
                        <button onClick={openWhatsApp} className="bg-black text-white px-6 py-3 text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors">
                          Open WhatsApp
                        </button>
                        <button onClick={() => { clearCart(); navigate("/shop"); }} className="px-6 py-3 text-xs font-bold uppercase tracking-widest border border-black hover:bg-black hover:text-white transition-colors">
                          Done
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={createOrder}
                      disabled={creating || checking}
                      className="bg-black text-white px-8 py-4 text-sm font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:bg-gray-400"
                    >
                      {creating ? "Creating..." : "Create Order ID"}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-1">
              <div className="bg-gray-50 p-8 sticky top-32">
                <h3 className="text-lg font-bold uppercase tracking-widest mb-6">Need Help?</h3>
                <p className="text-sm text-gray-600">If you have any issues, send us a message on the Contact page or WhatsApp 08107869063.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
