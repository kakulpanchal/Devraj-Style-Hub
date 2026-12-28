import { Coupon } from '../types/ecommerce';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  PINCODE_PATTERN: /^[1-9][0-9]{5}$/,
  EMAIL_PATTERN: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  MAX_ID_LENGTH: 128,
  MAX_NAME_LENGTH: 160,
  MAX_DESCRIPTION_LENGTH: 2000,
  MAX_ADDRESS_LINE_LENGTH: 200,
  MAX_CITY_LENGTH: 80,
  MAX_REVIEW_COMMENT_LENGTH: 1000,
  MAX_COUPON_CODE_LENGTH: 32,
};

export function sanitizeString(value: string, maxLength: number): string {
  return value.replace(/[<>]/g, '').trim().slice(0, maxLength);
}

export function isValidPincode(pin: string): boolean {
  return BLUEPRINT_LIMITS.PINCODE_PATTERN.test(pin.trim());
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return (
    trimmed.length >= 5 &&
    trimmed.length <= 160 &&
    BLUEPRINT_LIMITS.EMAIL_PATTERN.test(trimmed)
  );
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function evaluateCoupon(
  coupon: Coupon | undefined,
  subtotal: number,
): { valid: boolean; discountAmount: number; message: string } {
  if (!coupon) {
    return { valid: false, discountAmount: 0, message: 'Coupon code not recognized.' };
  }
  if (!coupon.active) {
    return { valid: false, discountAmount: 0, message: 'This coupon is currently inactive.' };
  }
  const expiry = new Date(coupon.expiryDate);
  if (!Number.isNaN(expiry.getTime()) && expiry.getTime() < Date.now()) {
    return { valid: false, discountAmount: 0, message: 'This coupon has expired.' };
  }
  if (subtotal < coupon.minOrderAmount) {
    return {
      valid: false,
      discountAmount: 0,
      message: `Minimum bag value of ${formatINR(coupon.minOrderAmount)} required for ${coupon.code}.`,
    };
  }
  const rawDiscount = Math.round((subtotal * coupon.discountPercent) / 100);
  const discountAmount = Math.min(rawDiscount, coupon.maxDiscountAmount || rawDiscount);
  return {
    valid: true,
    discountAmount,
    message: `${coupon.code} applied — you save ${formatINR(discountAmount)}.`,
  };
}
