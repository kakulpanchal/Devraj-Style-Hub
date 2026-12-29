export type GenderTarget = 'men' | 'women' | 'unisex';

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'razorpay' | 'cod';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export type SortOption =
  | 'newest'
  | 'popular'
  | 'rating'
  | 'price_asc'
  | 'price_desc';

export type AppView =
  | 'home'
  | 'catalog'
  | 'product'
  | 'checkout'
  | 'account'
  | 'track'
  | 'posts'
  | 'page'
  | 'admin';

export interface ProductColor {
  name: string;
  hex: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  gender: GenderTarget;
  category: string;
  collection: string;
  description: string;
  price: number;
  discountPrice: number;
  discountPercent: number;
  images: string[];
  visualKey?: string;
  colors: ProductColor[];
  sizes: string[];
  stockByVariant?: Record<string, number>;
  totalStock: number;
  ratingAvg: number;
  ratingCount: number;
  isNewArrival: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  fabric?: string;
  fit?: string;
  care?: string;
  createdAt?: string | number;
  updatedAt?: string | number;
}

export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface ProductQuestion {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  question: string;
  answer: string;
  answeredBy?: string;
  answeredAt?: string;
  createdAt: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  gender: GenderTarget;
  description?: string;
  sortOrder: number;
}

export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  size: string;
  color: string;
  quantity: number;
  price: number;
  originalPrice?: number;
  image?: string;
  visualKey?: string;
  colorHex?: string;
}

export interface Address {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrderItemSummary {
  productId: string;
  productName: string;
  size: string;
  color: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddressLine: string;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  items: OrderItemSummary[];
  subtotal: number;
  couponCode?: string;
  discountAmount: number;
  deliveryCharge: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  orderStatus: OrderStatus;
  trackingNumber?: string;
  courierName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReturnRequest {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  type: 'return' | 'exchange' | 'cancel';
  reason: string;
  details?: string;
  status: 'requested' | 'approved' | 'rejected' | 'completed';
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountPercent: number;
  minOrderAmount: number;
  maxDiscountAmount: number;
  expiryDate: string;
  active: boolean;
  description?: string;
  createdAt?: string;
}

export interface SiteConfig {
  id: string;
  promoBannerText: string;
  promoBannerActive: boolean;
  freeShippingThreshold: number;
  codEnabled: boolean;
  heroHeadline?: string;
  featuredCollectionTitle?: string;
  updatedAt?: string;
}

export interface UserAccount {
  uid: string;
  displayName: string;
  photoURL?: string;
  role: 'customer' | 'admin';
  loyaltyPoints: number;
  referralCode?: string;
  createdAt?: string;
}

export interface UserPrivateProfile {
  userId: string;
  email: string;
  phone?: string;
  marketingConsent: boolean;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'order' | 'promo' | 'system';
  read: boolean;
  createdAt: string;
}

export interface FilterState {
  gender: 'all' | 'men' | 'women';
  category: string;
  size: string;
  color: string;
  collection: string;
  minPrice: number;
  maxPrice: number;
  onlyNewArrivals: boolean;
  onlyBestSellers: boolean;
  inStockOnly: boolean;
  minDiscount: number;
  minRating: number;
  searchQuery: string;
  sortBy: SortOption;
}

export interface IntegrationHealth {
  razorpay: boolean;
  razorpayWebhook: boolean;
  transactionalEmail: boolean;
  analytics: boolean;
  whatsappSupport: boolean;
}

export interface CmsPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featuredImage: string;
  category: string;
  author: string;
  status: 'draft' | 'published';
  createdAt: string;
  updatedAt: string;
}

export interface CmsPage {
  id: string;
  title: string;
  slug: string;
  content: string;
  featuredImage: string;
  showInFooter: boolean;
  status: 'draft' | 'published';
  createdAt: string;
  updatedAt: string;
}

export interface MediaItem {
  id: string;
  url: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}
