import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { User } from 'firebase/auth';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  storage,
} from './firebase';
import {
  Address,
  CartItem,
  CategoryItem,
  Coupon,
  NotificationItem,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  ProductQuestion,
  ProductReview,
  ReturnRequest,
  SiteConfig,
  UserAccount,
  UserPrivateProfile,
} from '../types/ecommerce';
import {
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_PRODUCTS,
  INITIAL_SITE_CONFIG,
} from '../data/seedCatalog';
import { BLUEPRINT_LIMITS, sanitizeString } from './validation';

function formatTimestamp(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

export async function checkIsUserAdmin(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (
    user.emailVerified &&
    user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  ) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function ensureUserAccount(user: User): Promise<{
  account: UserAccount;
  privateProfile: UserPrivateProfile;
  isNew: boolean;
}> {
  const userPath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/profile`;

  let accountSnap;
  try {
    accountSnap = await getDoc(doc(db, 'users', user.uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  let isNew = false;
  const isBootstrappedAdmin =
    user.emailVerified &&
    user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  if (!accountSnap.exists()) {
    isNew = true;
    const newAccount = {
      uid: user.uid,
      displayName: sanitizeString(user.displayName || 'Style Member', 100),
      photoURL: sanitizeString(user.photoURL || '', 500),
      role: isBootstrappedAdmin ? 'admin' : 'customer',
      loyaltyPoints: 0,
      referralCode: `DEVRAJ-${user.uid.slice(0, 6).toUpperCase()}`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'users', user.uid), newAccount);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }
  }

  let privateSnap;
  try {
    privateSnap = await getDoc(doc(db, 'users', user.uid, 'private', 'profile'));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, privatePath);
  }

  if (!privateSnap.exists() && user.email) {
    try {
      await setDoc(doc(db, 'users', user.uid, 'private', 'profile'), {
        userId: user.uid,
        email: sanitizeString(user.email, 160),
        phone: sanitizeString(user.phoneNumber || '', 20),
        marketingConsent: false,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, privatePath);
    }
  }

  const latestAccountSnap = await getDoc(doc(db, 'users', user.uid)).catch((err) =>
    handleFirestoreError(err, OperationType.GET, userPath),
  );
  const latestPrivateSnap = await getDoc(
    doc(db, 'users', user.uid, 'private', 'profile'),
  ).catch((err) => handleFirestoreError(err, OperationType.GET, privatePath));

  const aData = latestAccountSnap.data() || {};
  const pData = latestPrivateSnap.data() || {};

  if (isNew && user.email) {
    try {
      const idToken = await user.getIdToken();
      await fetch('/api/notifications/dispatch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          email: user.email,
          eventType: 'welcome',
          summary: 'Welcome to DEVRAJ STYLE HUB! Enjoy 10% off your first order with WELCOME10.',
        }),
      });
    } catch {
      // Non-blocking engagement email
    }
  }

  return {
    isNew,
    account: {
      uid: user.uid,
      displayName: String(aData.displayName || user.displayName || 'Member'),
      photoURL: String(aData.photoURL || user.photoURL || ''),
      role: isBootstrappedAdmin || aData.role === 'admin' ? 'admin' : 'customer',
      loyaltyPoints: Number(aData.loyaltyPoints || 0),
      referralCode: String(aData.referralCode || `DEVRAJ-${user.uid.slice(0, 6).toUpperCase()}`),
      createdAt: formatTimestamp(aData.createdAt),
    },
    privateProfile: {
      userId: user.uid,
      email: String(pData.email || user.email || ''),
      phone: String(pData.phone || ''),
      marketingConsent: Boolean(pData.marketingConsent),
    },
  };
}

export async function updateUserProfileDetails(
  uid: string,
  displayName: string,
  phone: string,
  email: string,
  marketingConsent: boolean,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeString(displayName, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }

  try {
    await setDoc(doc(db, 'users', uid, 'private', 'profile'), {
      userId: uid,
      email: sanitizeString(email, 160),
      phone: sanitizeString(phone, 20),
      marketingConsent,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/profile`);
  }
}

export async function fetchStorefrontCatalog(): Promise<{
  products: Product[];
  categories: CategoryItem[];
  coupons: Coupon[];
  siteConfig: SiteConfig;
}> {
  try {
    const [prodSnap, catSnap, coupSnap, cfgSnap] = await Promise.all([
      getDocs(query(collection(db, 'products'), limit(50))),
      getDocs(query(collection(db, 'categories'), limit(30))),
      getDocs(query(collection(db, 'coupons'), limit(20))),
      getDoc(doc(db, 'siteConfig', 'storefront')),
    ]);

    const products: Product[] = prodSnap.empty
      ? INITIAL_PRODUCTS
      : prodSnap.docs.map((d) => {
          const data = d.data() as Product;
          return { ...data, id: d.id };
        });

    const categories: CategoryItem[] = catSnap.empty
      ? INITIAL_CATEGORIES
      : (catSnap.docs.map((d) => ({ ...(d.data() as CategoryItem), id: d.id })) as CategoryItem[]).sort(
          (a, b) => a.sortOrder - b.sortOrder,
        );

    const coupons: Coupon[] = coupSnap.empty
      ? INITIAL_COUPONS
      : coupSnap.docs.map((d) => ({ ...(d.data() as Coupon), id: d.id }));

    const siteConfig: SiteConfig = cfgSnap.exists()
      ? ({ ...(cfgSnap.data() as SiteConfig), id: cfgSnap.id } as SiteConfig)
      : INITIAL_SITE_CONFIG;

    return { products, categories, coupons, siteConfig };
  } catch (err) {
    console.warn('Using bundled catalog fallback while Firestore initializes:', err);
    return {
      products: INITIAL_PRODUCTS,
      categories: INITIAL_CATEGORIES,
      coupons: INITIAL_COUPONS,
      siteConfig: INITIAL_SITE_CONFIG,
    };
  }
}

export async function seedInitialCatalogToFirestore(): Promise<number> {
  const batch = writeBatch(db);
  const itemsToSeed = INITIAL_PRODUCTS.slice(0, 10);
  for (const prod of itemsToSeed) {
    batch.set(doc(db, 'products', prod.id), {
      ...prod,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const coupon of INITIAL_COUPONS) {
    batch.set(doc(db, 'coupons', coupon.id), {
      ...coupon,
      createdAt: serverTimestamp(),
    });
  }
  batch.set(doc(db, 'siteConfig', 'storefront'), {
    promoBannerText: INITIAL_SITE_CONFIG.promoBannerText,
    promoBannerActive: INITIAL_SITE_CONFIG.promoBannerActive,
    freeShippingThreshold: INITIAL_SITE_CONFIG.freeShippingThreshold,
    codEnabled: INITIAL_SITE_CONFIG.codEnabled,
    heroHeadline: INITIAL_SITE_CONFIG.heroHeadline || 'Wear Your Vibe. Own Your Style.',
    featuredCollectionTitle: INITIAL_SITE_CONFIG.featuredCollectionTitle || 'Drop 04 Utility',
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
    return itemsToSeed.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'products');
  }
}

export async function upsertProductAdmin(product: Product, isNew: boolean): Promise<void> {
  const id = sanitizeString(product.id, BLUEPRINT_LIMITS.MAX_ID_LENGTH).replace(/[^a-zA-Z0-9_\-]/g, '_');
  const payload = {
    id,
    slug: sanitizeString(product.slug, 160),
    name: sanitizeString(product.name, 160),
    brand: sanitizeString(product.brand, 80),
    gender: product.gender,
    category: sanitizeString(product.category, 60),
    collection: sanitizeString(product.collection, 80),
    description: sanitizeString(product.description, 2000),
    price: Number(product.price),
    discountPrice: Number(product.discountPrice),
    discountPercent: Number(product.discountPercent),
    images: product.images.length ? product.images.slice(0, 8) : ['/src/assets/images/streetwear_utility_kit_1797231169569.jpg'],
    colors: product.colors.slice(0, 12),
    sizes: product.sizes.slice(0, 10),
    totalStock: Number(product.totalStock),
    ratingAvg: Number(product.ratingAvg || 4.8),
    ratingCount: Number(product.ratingCount || 1),
    isNewArrival: Boolean(product.isNewArrival),
    isTrending: Boolean(product.isTrending),
    isBestSeller: Boolean(product.isBestSeller),
    fabric: sanitizeString(product.fabric || '100% Combed Cotton', 120),
    fit: sanitizeString(product.fit || 'Relaxed Fit', 80),
    care: sanitizeString(product.care || 'Cold machine wash', 160),
    ...(product.visualKey ? { visualKey: sanitizeString(product.visualKey, 80) } : {}),
    ...(isNew ? { createdAt: serverTimestamp() } : {}),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'products', id), payload);
    } else {
      await updateDoc(doc(db, 'products', id), payload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `products/${id}`);
  }
}

export async function deleteProductAdmin(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
  }
}

export async function fetchProductReviews(productId: string): Promise<ProductReview[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'products', productId, 'reviews'), orderBy('createdAt', 'desc'), limit(25)),
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        productId: String(data.productId || productId),
        userId: String(data.userId || ''),
        userName: String(data.userName || 'Verified Shopper'),
        rating: Number(data.rating || 5),
        title: String(data.title || ''),
        comment: String(data.comment || ''),
        verifiedPurchase: Boolean(data.verifiedPurchase),
        createdAt: formatTimestamp(data.createdAt).slice(0, 10),
      };
    });
  } catch {
    return [];
  }
}

export async function submitProductReview(
  productId: string,
  user: User,
  rating: number,
  title: string,
  comment: string,
): Promise<ProductReview> {
  const reviewId = `rev_${Date.now()}_${user.uid.slice(0, 6)}`;
  const path = `products/${productId}/reviews/${reviewId}`;
  const payload = {
    id: reviewId,
    productId,
    userId: user.uid,
    userName: sanitizeString(user.displayName || 'Verified Customer', 80),
    rating: Math.max(1, Math.min(5, Math.round(rating))),
    title: sanitizeString(title, 120),
    comment: sanitizeString(comment, 1000),
    verifiedPurchase: true,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'products', productId, 'reviews', reviewId), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString().slice(0, 10),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchProductQuestions(productId: string): Promise<ProductQuestion[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'products', productId, 'questions'), orderBy('createdAt', 'desc'), limit(25)),
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        productId: String(data.productId || productId),
        userId: String(data.userId || ''),
        userName: String(data.userName || 'Shopper'),
        question: String(data.question || ''),
        answer: String(data.answer || ''),
        answeredBy: data.answeredBy ? String(data.answeredBy) : undefined,
        answeredAt: data.answeredAt ? String(data.answeredAt) : undefined,
        createdAt: formatTimestamp(data.createdAt).slice(0, 10),
      };
    });
  } catch {
    return [];
  }
}

export async function submitProductQuestion(
  productId: string,
  user: User,
  question: string,
): Promise<ProductQuestion> {
  const questionId = `q_${Date.now()}_${user.uid.slice(0, 6)}`;
  const path = `products/${productId}/questions/${questionId}`;
  const payload = {
    id: questionId,
    productId,
    userId: user.uid,
    userName: sanitizeString(user.displayName || 'Customer', 80),
    question: sanitizeString(question, 400),
    answer: '',
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'products', productId, 'questions', questionId), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString().slice(0, 10),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function answerProductQuestion(
  productId: string,
  questionId: string,
  user: User,
  answer: string,
): Promise<{ answer: string; answeredBy: string; answeredAt: string }> {
  const path = `products/${productId}/questions/${questionId}`;
  const answeredBy = sanitizeString(user.displayName || 'Style Specialist', 80);
  const answeredAt = new Date().toISOString().slice(0, 10);
  const cleanAnswer = sanitizeString(answer, 600);
  try {
    await updateDoc(doc(db, 'products', productId, 'questions', questionId), {
      answer: cleanAnswer,
      answeredBy,
      answeredAt,
    });
    return { answer: cleanAnswer, answeredBy, answeredAt };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchUserAddresses(uid: string): Promise<Address[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'addresses'), limit(15)));
    return snap.docs.map((d) => ({ ...(d.data() as Address), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/addresses`);
  }
}

export async function saveUserAddress(uid: string, addr: Omit<Address, 'userId'>): Promise<Address> {
  const id = addr.id || `addr_${Date.now()}`;
  const path = `users/${uid}/addresses/${id}`;
  const payload = {
    id,
    userId: uid,
    fullName: sanitizeString(addr.fullName, 100),
    phone: sanitizeString(addr.phone, 20),
    line1: sanitizeString(addr.line1, 200),
    line2: sanitizeString(addr.line2 || '', 200),
    city: sanitizeString(addr.city, 80),
    state: sanitizeString(addr.state, 80),
    pincode: sanitizeString(addr.pincode, 10),
    isDefault: Boolean(addr.isDefault),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'addresses', id), payload);
    return { ...addr, id, userId: uid };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteUserAddress(uid: string, addressId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', addressId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/addresses/${addressId}`);
  }
}

export async function fetchUserWishlistIds(uid: string): Promise<string[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'wishlist'), limit(50)));
    return snap.docs.map((d) => d.id);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/wishlist`);
  }
}

export async function toggleWishlistFirestore(uid: string, productId: string, add: boolean): Promise<void> {
  const path = `users/${uid}/wishlist/${productId}`;
  try {
    if (add) {
      await setDoc(doc(db, 'users', uid, 'wishlist', productId), {
        userId: uid,
        productId,
        addedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'users', uid, 'wishlist', productId));
    }
  } catch (err) {
    handleFirestoreError(err, add ? OperationType.CREATE : OperationType.DELETE, path);
  }
}

export async function syncCartItemsToFirestore(uid: string, items: CartItem[]): Promise<void> {
  try {
    const existingSnap = await getDocs(query(collection(db, 'users', uid, 'cart'), limit(50)));
    const batch = writeBatch(db);
    existingSnap.docs.forEach((d) => batch.delete(d.ref));
    items.slice(0, 30).forEach((item) => {
      const safeId = item.id.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
      batch.set(doc(db, 'users', uid, 'cart', safeId), {
        id: safeId,
        userId: uid,
        productId: item.productId,
        productName: sanitizeString(item.productName, 160),
        size: sanitizeString(item.size, 20),
        color: sanitizeString(item.color, 40),
        quantity: Math.max(1, Math.min(20, item.quantity)),
        price: Number(item.price),
        ...(item.image ? { image: sanitizeString(item.image, 500) } : {}),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/cart`);
  }
}

export async function saveAbandonedCartConsent(
  uid: string,
  email: string,
  itemsCount: number,
  subtotal: number,
): Promise<void> {
  const path = `abandonedCarts/${uid}`;
  try {
    await setDoc(doc(db, 'abandonedCarts', uid), {
      userId: uid,
      email: sanitizeString(email, 160),
      consentGiven: true,
      itemsCount,
      subtotal,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createAuthenticatedOrder(
  user: User,
  orderInput: Omit<Order, 'id' | 'orderNumber' | 'userId' | 'createdAt' | 'updatedAt' | 'orderStatus'>,
): Promise<Order> {
  const orderId = `ord_${Date.now()}_${user.uid.slice(0, 5)}`;
  const orderNumber = `DSH-${Date.now().toString().slice(-6)}`;
  const payload = {
    id: orderId,
    orderNumber,
    userId: user.uid,
    customerName: sanitizeString(orderInput.customerName, 100),
    customerEmail: sanitizeString(orderInput.customerEmail, 160),
    customerPhone: sanitizeString(orderInput.customerPhone, 20),
    shippingAddressLine: sanitizeString(orderInput.shippingAddressLine, 300),
    shippingCity: sanitizeString(orderInput.shippingCity, 80),
    shippingState: sanitizeString(orderInput.shippingState, 80),
    shippingPincode: sanitizeString(orderInput.shippingPincode, 10),
    items: orderInput.items.slice(0, 50),
    subtotal: Number(orderInput.subtotal),
    ...(orderInput.couponCode ? { couponCode: sanitizeString(orderInput.couponCode, 40) } : {}),
    discountAmount: Number(orderInput.discountAmount),
    deliveryCharge: Number(orderInput.deliveryCharge),
    totalAmount: Number(orderInput.totalAmount),
    paymentMethod: orderInput.paymentMethod,
    paymentStatus: orderInput.paymentStatus,
    ...(orderInput.razorpayOrderId ? { razorpayOrderId: sanitizeString(orderInput.razorpayOrderId, 120) } : {}),
    ...(orderInput.razorpayPaymentId ? { razorpayPaymentId: sanitizeString(orderInput.razorpayPaymentId, 120) } : {}),
    orderStatus: 'placed' as OrderStatus,
    trackingNumber: `IND-${Math.floor(1000000 + Math.random() * 8999999)}`,
    courierName: 'Delhivery Express',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'orders', orderId), payload);
    const notifId = `notif_${Date.now()}`;
    await setDoc(doc(db, 'users', user.uid, 'notifications', notifId), {
      id: notifId,
      userId: user.uid,
      title: `Order ${orderNumber} Confirmed`,
      message: `Your order of ₹${Math.round(orderInput.totalAmount)} has been placed and is awaiting dispatch.`,
      type: 'order',
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
  }

  return {
    ...payload,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export async function fetchUserOrders(uid: string): Promise<Order[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), where('userId', '==', uid), limit(50)),
    );
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          ...(data as Order),
          id: d.id,
          createdAt: formatTimestamp(data.createdAt),
          updatedAt: formatTimestamp(data.updatedAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function cancelPlacedOrder(orderId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function submitReturnRequest(
  uid: string,
  order: Order,
  type: 'return' | 'exchange' | 'cancel',
  reason: string,
  details: string,
): Promise<ReturnRequest> {
  const returnId = `ret_${Date.now()}`;
  const payload = {
    id: returnId,
    orderId: order.id,
    orderNumber: order.orderNumber,
    userId: uid,
    type,
    reason: sanitizeString(reason, 160),
    details: sanitizeString(details, 600),
    status: 'requested' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'returns', returnId), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `returns/${returnId}`);
  }
}

export async function fetchUserReturns(uid: string): Promise<ReturnRequest[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'returns'), where('userId', '==', uid), limit(30)),
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as ReturnRequest),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'returns');
  }
}

export async function fetchUserNotifications(uid: string): Promise<NotificationItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'notifications'), limit(25)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          ...(data as NotificationItem),
          id: d.id,
          createdAt: formatTimestamp(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/notifications`);
  }
}

export async function markNotificationRead(uid: string, notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notifId), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/notifications/${notifId}`);
  }
}

export async function subscribeNewsletterFirestore(email: string, source: string): Promise<void> {
  const cleanEmail = sanitizeString(email.toLowerCase(), 160);
  const subId = `sub_${cleanEmail.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 80)}_${Date.now().toString().slice(-4)}`;
  try {
    await setDoc(doc(db, 'newsletterSubscribers', subId), {
      email: cleanEmail,
      consentAccepted: true,
      source: sanitizeString(source, 40),
      subscribedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `newsletterSubscribers/${subId}`);
  }
}

// ------------------------------------------------------------
// Admin Queries & Mutations (Protected by firestore.rules isAdmin())
// ------------------------------------------------------------
export async function fetchAdminDashboardData(): Promise<{
  orders: Order[];
  customers: UserAccount[];
  returns: ReturnRequest[];
  subscribers: Array<{ id: string; email: string; source: string; subscribedAt: string }>;
}> {
  try {
    const [ordersSnap, usersSnap, returnsSnap, subsSnap] = await Promise.all([
      getDocs(query(collection(db, 'orders'), limit(100))),
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'returns'), limit(50))),
      getDocs(query(collection(db, 'newsletterSubscribers'), limit(100))),
    ]);

    const orders: Order[] = ordersSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          ...(data as Order),
          id: d.id,
          createdAt: formatTimestamp(data.createdAt),
          updatedAt: formatTimestamp(data.updatedAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const customers: UserAccount[] = usersSnap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as UserAccount),
        uid: d.id,
        createdAt: formatTimestamp(data.createdAt),
      };
    });

    const returns: ReturnRequest[] = returnsSnap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as ReturnRequest),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });

    const subscribers = subsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        email: String(data.email || ''),
        source: String(data.source || 'footer'),
        subscribedAt: formatTimestamp(data.subscribedAt),
      };
    });

    return { orders, customers, returns, subscribers };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_dashboard');
  }
}

export async function updateOrderAdmin(
  orderId: string,
  updates: {
    orderStatus: OrderStatus;
    paymentStatus: PaymentStatus;
    trackingNumber?: string;
    courierName?: string;
  },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus: updates.orderStatus,
      paymentStatus: updates.paymentStatus,
      ...(updates.trackingNumber ? { trackingNumber: sanitizeString(updates.trackingNumber, 80) } : {}),
      ...(updates.courierName ? { courierName: sanitizeString(updates.courierName, 80) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function updateReturnAdmin(
  returnId: string,
  status: 'requested' | 'approved' | 'rejected' | 'completed',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'returns', returnId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `returns/${returnId}`);
  }
}

export async function upsertCouponAdmin(coupon: Coupon, isNew: boolean): Promise<void> {
  const id = sanitizeString(coupon.id, 64).replace(/[^a-zA-Z0-9_\-]/g, '_');
  try {
    await setDoc(
      doc(db, 'coupons', id),
      {
        id,
        code: sanitizeString(coupon.code.toUpperCase(), 32),
        discountPercent: Number(coupon.discountPercent),
        minOrderAmount: Number(coupon.minOrderAmount),
        maxDiscountAmount: Number(coupon.maxDiscountAmount),
        expiryDate: sanitizeString(coupon.expiryDate, 40),
        active: Boolean(coupon.active),
        description: sanitizeString(coupon.description || '', 160),
        createdAt: isNew ? serverTimestamp() : coupon.createdAt || serverTimestamp(),
      },
      { merge: !isNew },
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `coupons/${id}`);
  }
}

export async function deleteCouponAdmin(couponId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'coupons', couponId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `coupons/${couponId}`);
  }
}

export async function updateSiteConfigAdmin(config: SiteConfig): Promise<void> {
  try {
    await setDoc(doc(db, 'siteConfig', 'storefront'), {
      promoBannerText: sanitizeString(config.promoBannerText, 180),
      promoBannerActive: Boolean(config.promoBannerActive),
      freeShippingThreshold: Number(config.freeShippingThreshold),
      codEnabled: Boolean(config.codEnabled),
      heroHeadline: sanitizeString(config.heroHeadline || 'Wear Your Vibe. Own Your Style.', 140),
      featuredCollectionTitle: sanitizeString(config.featuredCollectionTitle || 'Drop 04 Utility', 120),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'siteConfig/storefront');
  }
}

export async function uploadProductImageToStorage(file: File): Promise<string> {
  const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_');
  const storageRef = ref(storage, `products/${Date.now()}_${safeName}`);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}
