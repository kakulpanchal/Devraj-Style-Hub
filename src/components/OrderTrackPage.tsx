import React, { useState } from 'react';
import { Package, Search, Truck } from 'lucide-react';
import { Order } from '../types/ecommerce';
import { formatINR } from '../lib/validation';

const STATUS_STEPS = ['placed', 'confirmed', 'packed', 'shipped', 'delivered'] as const;

export const OrderTrackPage: React.FC = () => {
  const [orderNumber, setOrderNumber] = useState('');
  const [contact, setContact] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setTrackedOrder(null);
    if (!orderNumber.trim() || !contact.trim()) {
      setError('Enter both your Order Number and Email or Phone number.');
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch(
        `/api/orders/track/${encodeURIComponent(orderNumber.trim().toUpperCase())}?contact=${encodeURIComponent(contact.trim())}`,
      );
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Order could not be verified.');
      } else {
        setTrackedOrder(data.order);
      }
    } catch {
      setError('Unable to reach tracking service right now.');
    } finally {
      setLoading(false);
    }
  };

  const currentIdx = trackedOrder
    ? STATUS_STEPS.indexOf(trackedOrder.orderStatus as (typeof STATUS_STEPS)[number])
    : -1;

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="bg-white border border-[#E4E1DA] rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <Truck className="w-6 h-6 text-[#111111]" />
          <div>
            <h1 className="font-display text-2xl font-bold text-[#111111]">Track Your Order</h1>
            <p className="text-xs text-[#6B6760]">
              Enter your guest order number (e.g. DSH-...) and email/mobile, or sign in to My Account for full order history.
            </p>
          </div>
        </div>

        <form onSubmit={handleLookup} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="Order # (DSH-...)"
            className="px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg uppercase"
          />
          <input
            type="text"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Email or Mobile"
            className="px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 bg-[#111111] text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2"
          >
            <Search className="w-4 h-4" /> {loading ? 'Checking...' : 'Track Order'}
          </button>
        </form>

        {error && <p className="text-xs text-[#B91C1C] font-medium">{error}</p>}
      </div>

      {trackedOrder && (
        <div className="bg-white border border-[#E4E1DA] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE6] pb-4">
            <div>
              <p className="text-xs text-[#6B6760]">Order Number</p>
              <p className="font-mono text-lg font-bold text-[#111111]">{trackedOrder.orderNumber}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#6B6760]">Courier &amp; AWB</p>
              <p className="text-xs font-semibold text-[#111111]">
                {trackedOrder.courierName} · {trackedOrder.trackingNumber}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2 text-center">
            {STATUS_STEPS.map((step, i) => (
              <div key={step} className="space-y-1.5">
                <div
                  className={`h-2 rounded-full ${
                    i <= currentIdx ? 'bg-[#111111]' : 'bg-[#E4E1DA]'
                  }`}
                />
                <p className="text-[11px] capitalize font-medium text-[#111111]">{step}</p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#EFECE6] flex items-center justify-between text-xs tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-[#57534E]">
              <Package className="w-4 h-4" /> {trackedOrder.items.length} item(s) to{' '}
              {trackedOrder.shippingCity}
            </span>
            <span className="font-bold text-[#111111]">{formatINR(trackedOrder.totalAmount)}</span>
          </div>
        </div>
      )}
    </main>
  );
};
