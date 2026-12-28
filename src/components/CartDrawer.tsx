import React, { useState } from 'react';
import { Bookmark, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { CartItem, Coupon, Product, SiteConfig } from '../types/ecommerce';
import { evaluateCoupon, formatINR } from '../lib/validation';
import { ProductVisual } from './ProductVisual';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  products: Product[];
  wishlistIds: string[];
  coupons: Coupon[];
  siteConfig: SiteConfig;
  appliedCouponCode: string;
  abandonedConsent: boolean;
  isSignedIn: boolean;
  onClose: () => void;
  onUpdateQuantity: (itemId: string, delta: number) => void;
  onUpdateVariant: (itemId: string, newSize: string, newColor: string, colorHex?: string) => void;
  onRemoveItem: (itemId: string) => void;
  onSaveForLater: (item: CartItem) => void;
  onMoveSavedToBag: (product: Product) => void;
  onRemoveSaved: (productId: string) => void;
  onApplyCoupon: (code: string) => void;
  onToggleAbandonedConsent: (consent: boolean) => void;
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  products,
  wishlistIds,
  coupons,
  siteConfig,
  appliedCouponCode,
  abandonedConsent,
  isSignedIn,
  onClose,
  onUpdateQuantity,
  onUpdateVariant,
  onRemoveItem,
  onSaveForLater,
  onMoveSavedToBag,
  onRemoveSaved,
  onApplyCoupon,
  onToggleAbandonedConsent,
  onProceedToCheckout,
}) => {
  const [couponInput, setCouponInput] = useState(appliedCouponCode);
  const [couponFeedback, setCouponFeedback] = useState<string>('');

  if (!open) return null;

  const savedProducts = products.filter(
    (p) => wishlistIds.includes(p.id) && !items.some((it) => it.productId === p.id),
  );

  const subtotal = items.reduce((sum, it) => sum + it.price * it.quantity, 0);
  const matchedCoupon = coupons.find(
    (c) => c.code.toUpperCase() === appliedCouponCode.trim().toUpperCase(),
  );
  const couponEval = appliedCouponCode
    ? evaluateCoupon(matchedCoupon, subtotal)
    : { valid: false, discountAmount: 0, message: '' };

  const freeThreshold = siteConfig.freeShippingThreshold || 1499;
  const deliveryCharge = subtotal === 0 || subtotal >= freeThreshold ? 0 : 99;
  const finalTotal = Math.max(0, subtotal - couponEval.discountAmount + deliveryCharge);
  const remainingForFree = Math.max(0, freeThreshold - subtotal);

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = couponInput.trim().toUpperCase();
    if (!trimmed) {
      onApplyCoupon('');
      setCouponFeedback('');
      return;
    }
    const found = coupons.find((c) => c.code.toUpperCase() === trimmed);
    const res = evaluateCoupon(found, subtotal);
    setCouponFeedback(res.message);
    if (res.valid) {
      onApplyCoupon(trimmed);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
      <div className="w-full max-w-md bg-[#FAF9F6] h-full flex flex-col border-l border-[#E4E1DA]">
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#E4E1DA] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#111111]" />
            <h2 className="font-display text-lg font-bold text-[#111111]">
              Shopping Bag ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="p-2 rounded-lg border border-[#E4E1DA] hover:bg-[#EFECE6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Free Shipping Progress */}
        {items.length > 0 && (
          <div className="px-6 py-3 bg-[#F2EFE9] border-b border-[#E4E1DA] space-y-1.5">
            <p className="text-xs font-medium text-[#111111]">
              {remainingForFree === 0
                ? 'Unlocked: Free Express Pan-India Delivery'
                : `Add ${formatINR(remainingForFree)} more for free express shipping`}
            </p>
            <div className="h-1.5 bg-[#DFDBD2] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#111111] transition-all duration-300"
                style={{ width: `${Math.min(100, (subtotal / freeThreshold) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Line Items & Saved for Later */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {items.length === 0 ? (
            <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-[#8A857E] stroke-[1.25]" />
              <p className="font-display text-lg font-semibold text-[#111111]">Your bag is empty</p>
              <p className="text-xs text-[#6B6760] max-w-xs">
                Explore our heavyweight hoodies, wide-leg denim, and linen co-ord sets.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium rounded-lg"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            items.map((item) => {
              const prod = products.find((p) => p.id === item.productId);
              const sizes = prod?.sizes || ['S', 'M', 'L', 'XL'];
              const colors = prod?.colors || [{ name: item.color, hex: item.colorHex || '#111111' }];

              return (
                <div
                  key={item.id}
                  className="bg-white border border-[#E4E1DA] rounded-xl p-4 flex gap-3.5"
                >
                  <div className="w-20 h-24 rounded-lg overflow-hidden bg-[#EFECE6] shrink-0">
                    <ProductVisual
                      image={item.image || prod?.images[0]}
                      visualKey={item.visualKey || prod?.visualKey}
                      colorHex={item.colorHex}
                      alt={item.productName}
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#111111] truncate">
                        {item.productName}
                      </p>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Remove ${item.productName}`}
                        className="text-[#8A857E] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Inline Size & Color Selectors */}
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={item.size}
                        aria-label="Change size"
                        onChange={(e) =>
                          onUpdateVariant(item.id, e.target.value, item.color, item.colorHex)
                        }
                        className="px-2 py-1 text-[11px] bg-[#FAF9F6] border border-[#E4E1DA] rounded"
                      >
                        {sizes.map((sz) => (
                          <option key={sz} value={sz}>
                            Size: {sz}
                          </option>
                        ))}
                      </select>

                      <select
                        value={item.color}
                        aria-label="Change color"
                        onChange={(e) => {
                          const found = colors.find((c) => c.name === e.target.value);
                          onUpdateVariant(item.id, item.size, e.target.value, found?.hex);
                        }}
                        className="px-2 py-1 text-[11px] bg-[#FAF9F6] border border-[#E4E1DA] rounded max-w-[130px]"
                      >
                        {colors.map((c) => (
                          <option key={c.name} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="inline-flex items-center border border-[#E4E1DA] rounded-md">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, -1)}
                          aria-label="Decrease quantity"
                          className="p-1.5 hover:bg-[#EFECE6]"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2.5 text-xs font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, 1)}
                          aria-label="Increase quantity"
                          className="p-1.5 hover:bg-[#EFECE6]"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <span className="text-sm font-semibold text-[#111111] tabular-nums">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSaveForLater(item)}
                      className="text-[11px] font-medium text-[#57534E] hover:text-[#111111] inline-flex items-center gap-1 pt-0.5"
                    >
                      <Bookmark className="w-3 h-3" /> Save for Later
                    </button>
                  </div>
                </div>
              );
            })
          )}

          {savedProducts.length > 0 && (
            <div className="pt-4 border-t border-[#E4E1DA] space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6B6760]">
                Saved for Later ({savedProducts.length})
              </p>
              {savedProducts.slice(0, 4).map((prod) => (
                <div
                  key={`saved_${prod.id}`}
                  className="bg-white border border-[#E4E1DA] rounded-xl p-3 flex items-center gap-3"
                >
                  <div className="w-12 h-14 rounded-lg overflow-hidden bg-[#EFECE6] shrink-0">
                    <ProductVisual
                      image={prod.images[0]}
                      visualKey={prod.visualKey}
                      colorHex={prod.colors[0]?.hex}
                      alt={prod.name}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[#111111] truncate">{prod.name}</p>
                    <p className="text-[11px] text-[#57534E] tabular-nums">{formatINR(prod.discountPrice)}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onMoveSavedToBag(prod)}
                      className="px-2.5 py-1.5 bg-[#111111] text-white text-[11px] font-medium rounded-md whitespace-nowrap"
                    >
                      Move to Bag
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveSaved(prod.id)}
                      aria-label={`Remove ${prod.name} from saved`}
                      className="p-1 text-[#8A857E] hover:text-[#B91C1C]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Summary & Checkout Footer */}
        {items.length > 0 && (
          <div className="bg-white border-t border-[#E4E1DA] p-6 space-y-4">
            <form onSubmit={handleApplyCoupon} className="space-y-1.5">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-[#6B6760] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Coupon (VIBE15, WELCOME10)"
                    className="w-full pl-8 pr-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg uppercase"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#F2EFE9] text-[#111111] text-xs font-semibold rounded-lg hover:bg-[#E7E2D8]"
                >
                  Apply
                </button>
              </div>
              {couponFeedback && (
                <p
                  className={`text-[11px] ${
                    couponEval.valid ? 'text-[#166534]' : 'text-[#B91C1C]'
                  }`}
                >
                  {couponFeedback}
                </p>
              )}
            </form>

            {isSignedIn && (
              <label className="flex items-start gap-2 text-[11px] text-[#57534E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={abandonedConsent}
                  onChange={(e) => onToggleAbandonedConsent(e.target.checked)}
                  className="mt-0.5 rounded border-[#D6D2C9]"
                />
                <span>Send me a reminder if items in my bag go on low stock (optional).</span>
              </label>
            )}

            <div className="space-y-1.5 text-xs tabular-nums pt-2 border-t border-[#F0EDE6]">
              <div className="flex justify-between text-[#57534E]">
                <span>Subtotal</span>
                <span>{formatINR(subtotal)}</span>
              </div>
              {couponEval.discountAmount > 0 && (
                <div className="flex justify-between text-[#166534] font-medium">
                  <span>Coupon ({appliedCouponCode})</span>
                  <span>-{formatINR(couponEval.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#57534E]">
                <span>Shipping</span>
                <span>{deliveryCharge === 0 ? 'Free' : formatINR(deliveryCharge)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-[#111111] pt-1.5 border-t border-[#F0EDE6]">
                <span>Total Payable</span>
                <span>{formatINR(finalTotal)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full py-3 bg-[#111111] text-white text-sm font-semibold rounded-lg hover:bg-[#27272A] transition-colors"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
