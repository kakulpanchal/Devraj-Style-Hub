import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, CreditCard, Lock, ShieldCheck, Truck } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  Address,
  CartItem,
  Coupon,
  IntegrationHealth,
  Order,
  PaymentMethod,
  SiteConfig,
} from '../types/ecommerce';
import { evaluateCoupon, formatINR, isValidEmail, isValidPincode } from '../lib/validation';
import { createAuthenticatedOrder, fetchUserAddresses } from '../lib/firestoreService';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

interface CheckoutPageProps {
  items: CartItem[];
  coupons: Coupon[];
  siteConfig: SiteConfig;
  appliedCouponCode: string;
  currentUser: User | null;
  integrationHealth: IntegrationHealth;
  onApplyCoupon: (code: string) => void;
  onBackToStore: () => void;
  onOrderCompleted: (order: Order, isGuest: boolean) => void;
  onSignInPrompt: () => void;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  items,
  coupons,
  siteConfig,
  appliedCouponCode,
  currentUser,
  integrationHealth,
  onApplyCoupon,
  onBackToStore,
  onOrderCompleted,
  onSignInPrompt,
}) => {
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [customerName, setCustomerName] = useState(currentUser?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(currentUser?.email || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    integrationHealth.razorpay ? 'razorpay' : siteConfig.codEnabled ? 'cod' : 'razorpay',
  );
  const [couponField, setCouponField] = useState(appliedCouponCode);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoNotice, setInfoNotice] = useState('');
  const [processing, setProcessing] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (currentUser) {
      setCustomerName((prev) => prev || currentUser.displayName || '');
      setCustomerEmail((prev) => prev || currentUser.email || '');
      fetchUserAddresses(currentUser.uid)
        .then((list) => {
          setSavedAddresses(list);
          const def = list.find((a) => a.isDefault) || list[0];
          if (def && !addressLine) {
            setCustomerName(def.fullName);
            setCustomerPhone(def.phone);
            setAddressLine([def.line1, def.line2].filter(Boolean).join(', '));
            setCity(def.city);
            setStateName(def.state);
            setPincode(def.pincode);
          }
        })
        .catch(() => {});
    }
  }, [currentUser]);

  const subtotal = items.reduce((sum, it) => sum + it.price * it.quantity, 0);
  const matchedCoupon = coupons.find(
    (c) => c.code.toUpperCase() === appliedCouponCode.trim().toUpperCase(),
  );
  const couponEval = appliedCouponCode
    ? evaluateCoupon(matchedCoupon, subtotal)
    : { valid: false, discountAmount: 0, message: '' };
  const freeThreshold = siteConfig.freeShippingThreshold || 1499;
  const deliveryCharge = subtotal === 0 || subtotal >= freeThreshold ? 0 : 99;
  const totalAmount = Math.max(0, subtotal - couponEval.discountAmount + deliveryCharge);

  const selectSavedAddress = (addr: Address) => {
    setCustomerName(addr.fullName);
    setCustomerPhone(addr.phone);
    setAddressLine([addr.line1, addr.line2].filter(Boolean).join(', '));
    setCity(addr.city);
    setStateName(addr.state);
    setPincode(addr.pincode);
  };

  const finalizeOrderPersistence = async (
    method: PaymentMethod,
    payStatus: 'paid' | 'pending',
    razorpayIds?: { orderId: string; paymentId: string },
  ) => {
    const orderItems = items.map((it) => ({
      productId: it.productId,
      productName: it.productName,
      size: it.size,
      color: it.color,
      quantity: it.quantity,
      price: it.price,
    }));

    if (currentUser) {
      const created = await createAuthenticatedOrder(currentUser, {
        customerName,
        customerEmail,
        customerPhone,
        shippingAddressLine: addressLine,
        shippingCity: city,
        shippingState: stateName,
        shippingPincode: pincode,
        items: orderItems,
        subtotal,
        ...(couponEval.valid ? { couponCode: appliedCouponCode } : {}),
        discountAmount: couponEval.discountAmount,
        deliveryCharge,
        totalAmount,
        paymentMethod: method,
        paymentStatus: payStatus,
        ...(razorpayIds
          ? { razorpayOrderId: razorpayIds.orderId, razorpayPaymentId: razorpayIds.paymentId }
          : {}),
      });
      // Fire non-blocking email confirmation dispatch
      try {
        const idToken = await currentUser.getIdToken();
        await fetch('/api/notifications/dispatch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({
            email: customerEmail,
            eventType: 'order_confirmation',
            summary: `Order ${created.orderNumber} for ${formatINR(totalAmount)} placed with DEVRAJ STYLE HUB.`,
          }),
        });
      } catch {
        // Non-blocking
      }
      setConfirmedOrder(created);
      onOrderCompleted(created, false);
    } else {
      const resp = await fetch('/api/orders/guest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          shippingAddressLine: addressLine,
          shippingCity: city,
          shippingState: stateName,
          shippingPincode: pincode,
          items: orderItems,
          subtotal,
          couponCode: couponEval.valid ? appliedCouponCode : undefined,
          discountAmount: couponEval.discountAmount,
          deliveryCharge,
          totalAmount,
          paymentMethod: method,
          razorpayOrderId: razorpayIds?.orderId,
          razorpayPaymentId: razorpayIds?.paymentId,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not place guest order.');
      }
      const createdOrder: Order = {
        ...data.order,
        id: data.order.orderNumber,
        userId: 'guest',
        updatedAt: data.order.createdAt,
      };
      setConfirmedOrder(createdOrder);
      onOrderCompleted(createdOrder, true);
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoNotice('');

    if (items.length === 0) {
      setErrorMsg('Your shopping bag is empty.');
      return;
    }
    if (customerName.trim().length < 2) {
      setErrorMsg('Please enter the recipient full name.');
      return;
    }
    if (!isValidEmail(customerEmail)) {
      setErrorMsg('Please enter a valid email address for order confirmation.');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (addressLine.trim().length < 5 || city.trim().length < 2 || stateName.trim().length < 2) {
      setErrorMsg('Please complete your street address, city, and state.');
      return;
    }
    if (!isValidPincode(pincode)) {
      setErrorMsg('Please enter a valid 6-digit Indian PIN code.');
      return;
    }

    setProcessing(true);
    try {
      if (paymentMethod === 'cod') {
        await finalizeOrderPersistence('cod', 'pending');
        setProcessing(false);
        return;
      }

      // Razorpay Flow via secure backend
      const orderResp = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountInInr: totalAmount,
          receipt: `dsh_${Date.now()}`,
          customerEmail,
        }),
      });
      const orderData = await orderResp.json();

      if (!orderResp.ok) {
        throw new Error(orderData.error || 'Unable to start Razorpay checkout.');
      }

      if (!orderData.configured) {
        setInfoNotice(
          orderData.message ||
            'Razorpay server keys are not configured yet. Please select Cash on Delivery or configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
        );
        setProcessing(false);
        return;
      }

      if (!window.Razorpay) {
        throw new Error('Razorpay Checkout SDK failed to load. Please refresh or use Cash on Delivery.');
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'DEVRAJ STYLE HUB',
        description: 'Western Fashion Order',
        order_id: orderData.orderId,
        prefill: {
          name: customerName,
          email: customerEmail,
          contact: customerPhone,
        },
        theme: { color: '#111111' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyResp = await fetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(response),
            });
            const verifyData = await verifyResp.json();
            if (!verifyResp.ok || !verifyData.verified) {
              setErrorMsg('Payment signature verification failed.');
              setProcessing(false);
              return;
            }
            await finalizeOrderPersistence('razorpay', 'paid', {
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
            });
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Order confirmation failed.');
          } finally {
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: () => {
            setProcessing(false);
            setInfoNotice('Payment window closed before completion.');
          },
        },
      });
      rzp.open();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout error occurred.');
      setProcessing(false);
    }
  };

  if (confirmedOrder) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-[#E4E1DA] rounded-2xl p-8 space-y-6">
          <div className="flex items-center gap-3 text-[#166534]">
            <CheckCircle2 className="w-7 h-7 shrink-0" />
            <div>
              <p className="text-xs uppercase tracking-wider font-semibold">Order Confirmed</p>
              <h1 className="font-display text-2xl font-bold text-[#111111]">
                Order #{confirmedOrder.orderNumber} Confirmed — Preparing Shipment
              </h1>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-[#FAF9F6] border border-[#E4E1DA] rounded-xl text-xs">
            <div>
              <p className="text-[#6B6760]">Payment</p>
              <p className="font-semibold text-[#111111] mt-0.5 uppercase">
                {confirmedOrder.paymentMethod === 'cod'
                  ? 'Cash on Delivery'
                  : `Razorpay (${confirmedOrder.paymentStatus})`}
              </p>
            </div>
            <div>
              <p className="text-[#6B6760]">Tracking Number</p>
              <p className="font-mono font-semibold text-[#111111] mt-0.5">
                {confirmedOrder.trackingNumber || 'Pending Dispatch'}
              </p>
            </div>
            <div>
              <p className="text-[#6B6760]">Total Amount</p>
              <p className="font-mono font-semibold text-[#111111] mt-0.5 tabular-nums">
                {formatINR(confirmedOrder.totalAmount)}
              </p>
            </div>
          </div>

          <div className="space-y-2 text-xs text-[#57534E]">
            <p className="font-semibold text-[#111111]">Delivering to:</p>
            <p>
              {confirmedOrder.customerName} · {confirmedOrder.customerPhone}
            </p>
            <p>
              {confirmedOrder.shippingAddressLine}, {confirmedOrder.shippingCity},{' '}
              {confirmedOrder.shippingState} — {confirmedOrder.shippingPincode}
            </p>
          </div>

          <div className="border-t border-[#EFECE6] pt-4 space-y-2">
            {confirmedOrder.items.map((it, idx) => (
              <div key={idx} className="flex justify-between text-xs tabular-nums">
                <span>
                  {it.productName} ({it.size}, {it.color}) × {it.quantity}
                </span>
                <span className="font-semibold">{formatINR(it.price * it.quantity)}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={onBackToStore}
              className="px-6 py-2.5 bg-[#111111] text-white text-xs font-medium rounded-lg"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <button
        type="button"
        onClick={onBackToStore}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#57534E] hover:text-[#111111] mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Return to Storefront
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Shipping & Payment Form */}
        <form
          onSubmit={handleCheckoutSubmit}
          className="lg:col-span-7 bg-white border border-[#E4E1DA] rounded-2xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#EFECE6]">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#111111]">Secure Checkout</h1>
              <p className="text-xs text-[#6B6760] mt-0.5">
                {currentUser
                  ? `Signed in as ${currentUser.email}`
                  : 'Checking out as Guest · Or sign in to earn loyalty points'}
              </p>
            </div>
            {!currentUser && (
              <button
                type="button"
                onClick={onSignInPrompt}
                className="px-3.5 py-2 bg-[#F2EFE9] text-[#111111] text-xs font-medium rounded-lg hover:bg-[#E7E2D8]"
              >
                Sign in with Google
              </button>
            )}
          </div>

          {savedAddresses.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#111111]">Use Saved Address</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => selectSavedAddress(addr)}
                    className="p-3 text-left border border-[#E4E1DA] rounded-xl bg-[#FAF9F6] hover:border-[#111111] text-xs space-y-0.5"
                  >
                    <p className="font-semibold text-[#111111]">{addr.fullName}</p>
                    <p className="text-[#57534E] truncate">{addr.line1}</p>
                    <p className="text-[#6B6760]">
                      {addr.city}, {addr.state} — {addr.pincode}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Aarav Mehta"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1">Mobile Number</label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#111111] mb-1">Email Address</label>
              <input
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#111111] mb-1">Shipping Address</label>
              <input
                type="text"
                required
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder="Flat 402, Indiranagar 100ft Road"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1">City</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Bengaluru"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1">State</label>
              <input
                type="text"
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="Karnataka"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1">PIN Code</label>
              <input
                type="text"
                required
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                placeholder="560038"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg tabular-nums"
              />
            </div>
          </div>

          {/* Payment Options */}
          <div className="pt-4 border-t border-[#EFECE6] space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#111111]">
              Payment Method
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod('razorpay')}
                className={`p-4 rounded-xl border text-left transition-colors ${
                  paymentMethod === 'razorpay'
                    ? 'border-[#111111] bg-[#FAF9F6]'
                    : 'border-[#E4E1DA] bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#111111]">
                    UPI / Card / Net Banking
                  </span>
                  <CreditCard className="w-4 h-4 text-[#111111]" />
                </div>
                <p className="text-[11px] text-[#6B6760] mt-1">
                  {integrationHealth.razorpay
                    ? 'Secured via Razorpay Gateway'
                    : 'Requires RAZORPAY_KEY_ID & SECRET'}
                </p>
              </button>

              {siteConfig.codEnabled && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cod')}
                  className={`p-4 rounded-xl border text-left transition-colors ${
                    paymentMethod === 'cod'
                      ? 'border-[#111111] bg-[#FAF9F6]'
                      : 'border-[#E4E1DA] bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#111111]">Cash on Delivery</span>
                    <Truck className="w-4 h-4 text-[#111111]" />
                  </div>
                  <p className="text-[11px] text-[#6B6760] mt-1">
                    Pay via cash or UPI on doorstep delivery
                  </p>
                </button>
              )}
            </div>
          </div>

          {errorMsg && <p className="text-xs text-[#B91C1C] font-medium">{errorMsg}</p>}
          {infoNotice && (
            <div className="p-3.5 bg-[#FEF3C7] border border-[#F59E0B]/40 rounded-lg text-xs text-[#92400E]">
              {infoNotice}
            </div>
          )}

          <button
            type="submit"
            disabled={processing || items.length === 0}
            className="w-full py-3.5 bg-[#111111] text-white text-sm font-semibold rounded-lg hover:bg-[#27272A] disabled:bg-[#D6D2C9] inline-flex items-center justify-center gap-2"
          >
            <Lock className="w-4 h-4" />
            {processing
              ? 'Processing Order...'
              : paymentMethod === 'cod'
              ? `Place COD Order · ${formatINR(totalAmount)}`
              : `Pay ${formatINR(totalAmount)} via Razorpay`}
          </button>

          <p className="text-[11px] text-[#6B6760] flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> Server-verified HMAC payment signatures · Card details are never stored on our servers
          </p>
        </form>

        {/* Order Summary */}
        <aside className="lg:col-span-5 bg-white border border-[#E4E1DA] rounded-2xl p-6 space-y-5">
          <h2 className="font-display text-lg font-bold text-[#111111]">Order Summary</h2>
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {items.map((it) => (
              <div key={it.id} className="flex justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#111111]">{it.productName}</p>
                  <p className="text-[#6B6760]">
                    Size {it.size} · {it.color} · Qty {it.quantity}
                  </p>
                </div>
                <span className="font-semibold tabular-nums">
                  {formatINR(it.price * it.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-3 border-t border-[#EFECE6]">
            <input
              type="text"
              value={couponField}
              onChange={(e) => setCouponField(e.target.value.toUpperCase())}
              placeholder="Coupon code (VIBE15)"
              className="flex-1 px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg uppercase"
            />
            <button
              type="button"
              onClick={() => onApplyCoupon(couponField.trim().toUpperCase())}
              className="px-4 py-2 bg-[#F2EFE9] text-[#111111] text-xs font-semibold rounded-lg"
            >
              Apply
            </button>
          </div>

          <div className="space-y-2 text-xs tabular-nums pt-3 border-t border-[#EFECE6]">
            <div className="flex justify-between text-[#57534E]">
              <span>Subtotal</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            {couponEval.discountAmount > 0 && (
              <div className="flex justify-between text-[#166534] font-medium">
                <span>Discount ({appliedCouponCode})</span>
                <span>-{formatINR(couponEval.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#57534E]">
              <span>Delivery</span>
              <span>{deliveryCharge === 0 ? 'Free' : formatINR(deliveryCharge)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-[#111111] pt-2 border-t border-[#EFECE6]">
              <span>Total Payable</span>
              <span>{formatINR(totalAmount)}</span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
};
