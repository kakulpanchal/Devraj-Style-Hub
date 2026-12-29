import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import Razorpay from 'razorpay';
import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const app = express();
app.set('trust proxy', 1);

// Load Firebase projectId safely for stateless ID token verification (no IAM required)
let firebaseProjectId = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
    if (raw.projectId && raw.projectId !== 'remixed-project-id') {
      firebaseProjectId = raw.projectId;
    }
  }
} catch {
  firebaseProjectId = '';
}

const adminApp = firebaseProjectId
  ? (getApps().length ? getApp() : initializeApp({ projectId: firebaseProjectId }))
  : null;

// Security headers (iframe-safe)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Rate limiters
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a moment and try again.' },
});

const strictActionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit reached for sensitive checkout operations.' },
});

app.use('/api', apiLimiter);

const defaultJsonParser = express.json({
  limit: '256kb',
  verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
    req.rawBody = buf;
  },
});

// Capture raw body for Razorpay webhook signature verification (bypass global limit for photo uploads)
app.use((req: Request, res: Response, next) => {
  if (req.path === '/api/wp/media/upload') {
    next();
    return;
  }
  defaultJsonParser(req, res, next);
});

// Guest checkout runtime store (for non-logged-in guest orders with orderNumber + contact verification)
interface GuestOrderRecord {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddressLine: string;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  items: Array<{
    productId: string;
    productName: string;
    size: string;
    color: string;
    quantity: number;
    price: number;
  }>;
  subtotal: number;
  couponCode?: string;
  discountAmount: number;
  deliveryCharge: number;
  totalAmount: number;
  paymentMethod: 'razorpay' | 'cod';
  paymentStatus: 'pending' | 'paid';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  orderStatus: 'placed' | 'confirmed' | 'packed' | 'shipped' | 'delivered';
  trackingNumber: string;
  courierName: string;
  createdAt: string;
}

const guestOrdersStore = new Map<string, GuestOrderRecord>();

async function verifyOptionalFirebaseUser(req: Request): Promise<{ uid: string; email?: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ') || !adminApp) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    return { uid: decoded.uid, email: decoded.email };
  } catch {
    return null;
  }
}

function isRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

// 1. Health & Integration Readiness
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'devraj-style-hub-api',
    integrations: {
      razorpay: isRazorpayConfigured(),
      razorpayWebhook: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
      transactionalEmail: Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST),
      analytics: Boolean(process.env.VITE_GA_MEASUREMENT_ID),
      whatsappSupport: Boolean(process.env.VITE_WHATSAPP_NUMBER),
    },
  });
});

// 2. Indian PIN Code Serviceability & Delivery Estimator
const PINCODE_ZONES: Record<string, { zone: string; days: string; cod: boolean }> = {
  '1': { zone: 'Delhi NCR & North India', days: '2–3 business days', cod: true },
  '2': { zone: 'Uttar Pradesh & Uttarakhand', days: '3–4 business days', cod: true },
  '3': { zone: 'Rajasthan & Gujarat', days: '3–4 business days', cod: true },
  '4': { zone: 'Mumbai, Maharashtra & Madhya Pradesh', days: '2–3 business days', cod: true },
  '5': { zone: 'Bengaluru, Hyderabad & South-Central', days: '2–4 business days', cod: true },
  '6': { zone: 'Chennai, Tamil Nadu & Kerala', days: '3–4 business days', cod: true },
  '7': { zone: 'Kolkata, Odisha & East India', days: '3–5 business days', cod: true },
  '8': { zone: 'Bihar & Jharkhand', days: '4–5 business days', cod: true },
};

app.post('/api/delivery/check-pincode', (req: Request, res: Response) => {
  const pincode = typeof req.body?.pincode === 'string' ? req.body.pincode.trim() : '';
  if (!/^[1-9][0-9]{5}$/.test(pincode)) {
    res.status(400).json({
      serviceable: false,
      error: 'Please enter a valid 6-digit Indian PIN code.',
    });
    return;
  }
  const zoneInfo = PINCODE_ZONES[pincode[0]] || {
    zone: 'Pan-India Express Network',
    days: '4–6 business days',
    cod: true,
  };
  res.json({
    serviceable: true,
    pincode,
    zone: zoneInfo.zone,
    estimatedDays: zoneInfo.days,
    codAvailable: zoneInfo.cod,
    standardShippingFee: 99,
    freeShippingThreshold: 1499,
  });
});

// 3. Razorpay Order Creation (Server-side secret only)
app.post('/api/payments/create-order', strictActionLimiter, async (req: Request, res: Response) => {
  const amountInInr = Number(req.body?.amountInInr);
  const receipt = typeof req.body?.receipt === 'string' ? req.body.receipt.slice(0, 40) : `dsh_${Date.now()}`;

  if (!Number.isFinite(amountInInr) || amountInInr < 1 || amountInInr > 500000) {
    res.status(400).json({ error: 'Invalid order amount.' });
    return;
  }

  if (!isRazorpayConfigured()) {
    res.json({
      configured: false,
      message:
        'Razorpay live/test credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured on the server yet. Add them in Secrets to accept UPI, Card, and Net Banking payments, or select Cash on Delivery.',
    });
    return;
  }

  try {
    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID as string,
      key_secret: process.env.RAZORPAY_KEY_SECRET as string,
    });

    const rzpOrder = await razorpay.orders.create({
      amount: Math.round(amountInInr * 100),
      currency: 'INR',
      receipt,
      notes: {
        store: 'DEVRAJ STYLE HUB',
      },
    });

    res.json({
      configured: true,
      keyId: process.env.RAZORPAY_KEY_ID,
      orderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
    });
  } catch (err) {
    console.error('Razorpay order creation failed:', err);
    res.status(502).json({ error: 'Unable to initialize Razorpay payment order right now.' });
  }
});

// 4. Razorpay Signature Verification (HMAC SHA-256, timing-safe)
app.post('/api/payments/verify', strictActionLimiter, (req: Request, res: Response) => {
  if (!isRazorpayConfigured()) {
    res.status(503).json({ verified: false, error: 'Razorpay credentials are not configured on the server.' });
    return;
  }

  const orderId = typeof req.body?.razorpay_order_id === 'string' ? req.body.razorpay_order_id : '';
  const paymentId = typeof req.body?.razorpay_payment_id === 'string' ? req.body.razorpay_payment_id : '';
  const signature = typeof req.body?.razorpay_signature === 'string' ? req.body.razorpay_signature : '';

  if (!orderId || !paymentId || !signature) {
    res.status(400).json({ verified: false, error: 'Missing payment verification parameters.' });
    return;
  }

  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET as string)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(signature, 'utf8');
  const isValid =
    expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!isValid) {
    res.status(400).json({ verified: false, error: 'Invalid payment signature.' });
    return;
  }

  res.json({ verified: true, paymentId, orderId });
});

// 5. Razorpay Webhook Endpoint
app.post('/api/payments/webhook', (req: Request & { rawBody?: Buffer }, res: Response) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const signature = req.headers['x-razorpay-signature'];

  if (!webhookSecret) {
    res.status(503).json({ error: 'Webhook secret not configured.' });
    return;
  }
  if (typeof signature !== 'string' || !req.rawBody) {
    res.status(400).json({ error: 'Missing webhook signature or payload.' });
    return;
  }

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(req.rawBody)
    .digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(signature, 'utf8');

  if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    res.status(401).json({ error: 'Invalid webhook signature.' });
    return;
  }

  res.json({ received: true });
});

// 6. Guest Order Creation & Secure Lookup
app.post('/api/orders/guest', strictActionLimiter, (req: Request, res: Response) => {
  const b = req.body ?? {};
  const customerName = typeof b.customerName === 'string' ? b.customerName.trim() : '';
  const customerEmail = typeof b.customerEmail === 'string' ? b.customerEmail.trim().toLowerCase() : '';
  const customerPhone = typeof b.customerPhone === 'string' ? b.customerPhone.trim() : '';
  const shippingAddressLine = typeof b.shippingAddressLine === 'string' ? b.shippingAddressLine.trim() : '';
  const shippingCity = typeof b.shippingCity === 'string' ? b.shippingCity.trim() : '';
  const shippingState = typeof b.shippingState === 'string' ? b.shippingState.trim() : '';
  const shippingPincode = typeof b.shippingPincode === 'string' ? b.shippingPincode.trim() : '';
  const paymentMethod = b.paymentMethod === 'razorpay' ? 'razorpay' : b.paymentMethod === 'cod' ? 'cod' : null;
  const items = Array.isArray(b.items) ? b.items : [];
  const subtotal = Number(b.subtotal);
  const discountAmount = Number(b.discountAmount ?? 0);
  const deliveryCharge = Number(b.deliveryCharge ?? 0);
  const totalAmount = Number(b.totalAmount);

  if (
    customerName.length < 2 ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(customerEmail) ||
    customerPhone.length < 8 ||
    shippingAddressLine.length < 5 ||
    shippingCity.length < 2 ||
    shippingState.length < 2 ||
    !/^[1-9][0-9]{5}$/.test(shippingPincode) ||
    !paymentMethod ||
    items.length === 0 ||
    items.length > 50 ||
    !Number.isFinite(subtotal) ||
    subtotal <= 0 ||
    !Number.isFinite(totalAmount) ||
    totalAmount < 0
  ) {
    res.status(400).json({ error: 'Invalid guest checkout details. Please verify all fields.' });
    return;
  }

  if (paymentMethod === 'razorpay' && (!b.razorpayPaymentId || !b.razorpayOrderId)) {
    res.status(400).json({ error: 'Verified Razorpay payment is required for online payment orders.' });
    return;
  }

  const orderNumber = `DSH-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
  const record: GuestOrderRecord = {
    orderNumber,
    customerName: customerName.slice(0, 100),
    customerEmail: customerEmail.slice(0, 160),
    customerPhone: customerPhone.slice(0, 20),
    shippingAddressLine: shippingAddressLine.slice(0, 300),
    shippingCity: shippingCity.slice(0, 80),
    shippingState: shippingState.slice(0, 80),
    shippingPincode,
    items: items.slice(0, 50).map((it: Record<string, unknown>) => ({
      productId: String(it.productId ?? '').slice(0, 128),
      productName: String(it.productName ?? '').slice(0, 160),
      size: String(it.size ?? 'M').slice(0, 20),
      color: String(it.color ?? 'Black').slice(0, 40),
      quantity: Math.max(1, Math.min(20, Number(it.quantity ?? 1))),
      price: Math.max(1, Number(it.price ?? 0)),
    })),
    subtotal,
    couponCode: typeof b.couponCode === 'string' ? b.couponCode.slice(0, 40) : undefined,
    discountAmount: Math.max(0, discountAmount),
    deliveryCharge: Math.max(0, deliveryCharge),
    totalAmount,
    paymentMethod,
    paymentStatus: paymentMethod === 'razorpay' ? 'paid' : 'pending',
    razorpayOrderId: typeof b.razorpayOrderId === 'string' ? b.razorpayOrderId.slice(0, 120) : undefined,
    razorpayPaymentId: typeof b.razorpayPaymentId === 'string' ? b.razorpayPaymentId.slice(0, 120) : undefined,
    orderStatus: 'placed',
    trackingNumber: `IND-${crypto.randomInt(1000000, 9999999)}`,
    courierName: 'Delhivery Express',
    createdAt: new Date().toISOString(),
  };

  guestOrdersStore.set(orderNumber, record);
  res.status(201).json({ order: record });
});

app.get('/api/orders/track/:orderNumber', (req: Request, res: Response) => {
  const orderNumber = String(req.params.orderNumber ?? '').trim().toUpperCase();
  const contact = typeof req.query.contact === 'string' ? req.query.contact.trim().toLowerCase() : '';
  if (!orderNumber || !contact) {
    res.status(400).json({ error: 'Order number and email or phone are required to view tracking.' });
    return;
  }

  const record = guestOrdersStore.get(orderNumber);
  if (!record) {
    res.status(404).json({ error: 'Order not found in guest tracker. Signed-in customers can view orders in My Account.' });
    return;
  }

  const emailMatches = record.customerEmail.toLowerCase() === contact;
  const phoneMatches = record.customerPhone.replace(/\D/g, '').endsWith(contact.replace(/\D/g, '').slice(-10));
  if (!emailMatches && !phoneMatches) {
    res.status(403).json({ error: 'Contact verification failed for this order number.' });
    return;
  }

  res.json({ order: record });
});

// 7. Customer Engagement Email Dispatch (Resend / SMTP ready)
app.post('/api/notifications/dispatch', strictActionLimiter, async (req: Request, res: Response) => {
  const user = await verifyOptionalFirebaseUser(req);
  const toEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : user?.email || '';
  const eventType = typeof req.body?.eventType === 'string' ? req.body.eventType : '';

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(toEmail)) {
    res.status(400).json({ error: 'Valid recipient email is required.' });
    return;
  }
  if (!['welcome', 'order_confirmation', 'order_status', 'newsletter'].includes(eventType)) {
    res.status(400).json({ error: 'Unsupported notification event type.' });
    return;
  }

  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    res.json({
      dispatched: false,
      configured: false,
      message: 'In-app notification recorded. Configure RESEND_API_KEY in server secrets for automated email delivery.',
    });
    return;
  }

  const subjectMap: Record<string, string> = {
    welcome: 'Welcome to DEVRAJ STYLE HUB — Your 10% Welcome Code Inside',
    newsletter: 'You are on the DEVRAJ STYLE HUB Drop List',
    order_confirmation: 'Order Confirmed — DEVRAJ STYLE HUB',
    order_status: 'Order Status Update — DEVRAJ STYLE HUB',
  };

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'DEVRAJ STYLE HUB <onboarding@resend.dev>',
        to: [toEmail],
        subject: subjectMap[eventType],
        text: typeof req.body?.summary === 'string' ? req.body.summary.slice(0, 600) : 'Thank you for shopping with DEVRAJ STYLE HUB. Wear Your Vibe. Own Your Style.',
      }),
    });

    res.json({ dispatched: resp.ok, configured: true });
  } catch {
    res.status(502).json({ dispatched: false, configured: true, error: 'Email provider request failed.' });
  }
});

// 8. Dynamic SEO XML Sitemap & Robots.txt
app.get('/sitemap.xml', (_req: Request, res: Response) => {
  const baseUrl = (process.env.APP_URL || 'https://devrajstylehub.in').replace(/\/$/, '');
  const routes = ['', '/?view=men', '/?view=women', '/?view=catalog', '/?view=posts', '/?view=track'];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    (route) => `  <url>
    <loc>${baseUrl}${route}</loc>
    <changefreq>daily</changefreq>
    <priority>${route === '' ? '1.0' : '0.8'}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>`;
  res.type('application/xml').send(xml);
});

app.get('/robots.txt', (_req: Request, res: Response) => {
  const baseUrl = (process.env.APP_URL || 'https://devrajstylehub.in').replace(/\/$/, '');
  res.type('text/plain').send(`User-agent: *
Allow: /
Disallow: /api/
Disallow: /wp-admin
Sitemap: ${baseUrl}/sitemap.xml
`);
});

// ---------------------------------------------------------------------------
// 9. Password-Protected WordPress-Style Admin Panel (Auth, Media & CMS API)
// ---------------------------------------------------------------------------
const ADMIN_EMAIL_OWNER = 'manjupanchal605@gmail.com';
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

interface ClaimedAdminCredential {
  username: string;
  saltHex: string;
  hashHex: string;
  claimedAt: string;
}

let claimedAdminCred: ClaimedAdminCredential | null = null;
const revokedTokenIds = new Set<string>();

function hashPasscodeScrypt(passcode: string, saltHex?: string): { saltHex: string; hashHex: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { saltHex: salt, hashHex: hash };
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isEnvPasscodeSet(): boolean {
  return Boolean(process.env.ADMIN_PANEL_PASSCODE && process.env.ADMIN_PANEL_PASSCODE.trim().length > 0);
}

function signWpSessionToken(username: string): { token: string; expiresAt: number } {
  const jti = crypto.randomBytes(16).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payloadB64 = Buffer.from(JSON.stringify({ u: username, jti, exp: expiresAt }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  return { token: `${payloadB64}.${sig}`, expiresAt };
}

function verifyWpSessionToken(token: string): { username: string; jti: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  if (!safeEqualStrings(expectedSig, providedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      u?: string;
      jti?: string;
      exp?: number;
    };
    if (!payload.u || !payload.jti || !payload.exp || Date.now() > payload.exp) return null;
    if (revokedTokenIds.has(payload.jti)) return null;
    return { username: payload.u, jti: payload.jti };
  } catch {
    return null;
  }
}

async function resolveWpAdminCaller(req: Request): Promise<{ username: string; method: 'passcode' | 'firebase'; jti?: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  // 1) Check server-signed WP Admin Bearer token
  const wpPayload = verifyWpSessionToken(token);
  if (wpPayload) {
    return { username: wpPayload.username, method: 'passcode', jti: wpPayload.jti };
  }

  // 2) Check Firebase ID token belonging to bootstrapped store admin
  const fbUser = await verifyOptionalFirebaseUser(req);
  if (fbUser?.email && fbUser.email.toLowerCase() === ADMIN_EMAIL_OWNER) {
    return { username: fbUser.email, method: 'firebase' };
  }
  return null;
}

async function requireWpAdmin(req: Request, res: Response, next: NextFunction) {
  const caller = await resolveWpAdminCaller(req);
  if (!caller) {
    res.status(401).json({ error: 'WP Admin login required. Please sign in with your admin password.' });
    return;
  }
  (req as Request & { wpAdmin?: { username: string; method: string; jti?: string } }).wpAdmin = caller;
  next();
}

// Persistent non-secret CMS Store (products overlay, posts, pages, media metadata)
const DATA_DIR = path.resolve(__dirname, 'data');
const CMS_STORE_PATH = path.resolve(DATA_DIR, 'cms-store.json');
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

interface CmsProductRecord {
  id: string;
  slug: string;
  name: string;
  brand: string;
  gender: 'men' | 'women' | 'unisex';
  category: string;
  collection: string;
  description: string;
  price: number;
  discountPrice: number;
  discountPercent: number;
  images: string[];
  colors: Array<{ name: string; hex: string }>;
  sizes: string[];
  totalStock: number;
  ratingAvg: number;
  ratingCount: number;
  isNewArrival: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  fabric?: string;
  fit?: string;
  care?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface CmsPostRecord {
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

interface CmsPageRecord {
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

interface CmsMediaRecord {
  id: string;
  url: string;
  name: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

interface CmsStoreData {
  products: CmsProductRecord[];
  deletedProductIds: string[];
  posts: CmsPostRecord[];
  pages: CmsPageRecord[];
  media: CmsMediaRecord[];
}

function defaultCmsStore(): CmsStoreData {
  const now = new Date().toISOString();
  return {
    products: [],
    deletedProductIds: [],
    posts: [
      {
        id: 'post_streetwear_guide_2026',
        title: 'How to Style 420 GSM Oversized Hoodies for Indian Winters',
        slug: 'oversized-hoodie-styling-guide',
        excerpt: 'Three clean streetwear layering formulas pairing heavyweight fleece hoodies with wide-leg denim and cargo trousers.',
        content:
          '## Start With Proportions\nHeavyweight 420 GSM fleece holds a boxy shoulder line, which balances best with wide-leg or relaxed straight-fit trousers.\n\n## Layer Like a Stylist\n- Wear a crisp white 260 GSM tee slightly peeking beneath the hoodie hem.\n- Throw on a cropped denim trucker jacket for crisp evening air.\n- Keep footwear grounded with neutral leather sneakers or chunky boots.\n\n## Easy Care Tips\nWash inside out on a cold gentle cycle and dry flat to protect the brushed interior and collar ribbing.',
        featuredImage: '/src/assets/images/mens_oversized_hoodie_1797231166034.jpg',
        category: 'Style Guide',
        author: 'DEVRAJ Editorial',
        status: 'published',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'post_linen_coord_edit',
        title: 'Inside the Sage Linen Co-ord Set Drop',
        slug: 'sage-linen-coord-drop',
        excerpt: 'Breathable coastal tailoring made for college days, brunches, and weekend travel across India.',
        content:
          '## Effortless Two-Piece Dressing\nOur co-ord sets are patterned to feel elevated as a matching set while giving you two versatile wardrobe staples separately.\n\n- Pair the shirt open over a ribbed tank with vintage blue denim.\n- Style the wide-leg trousers with an oversized graphic tee for airport comfort.',
        featuredImage: '/src/assets/images/womens_coord_set_1797231167634.jpg',
        category: 'New Drops',
        author: 'DEVRAJ Editorial',
        status: 'published',
        createdAt: now,
        updatedAt: now,
      },
    ],
    pages: [
      {
        id: 'page_about_us',
        title: 'About DEVRAJ STYLE HUB',
        slug: 'about-us',
        content:
          '## Wear Your Vibe. Own Your Style.\nDEVRAJ STYLE HUB brings contemporary Western fashion, heavyweight streetwear, and everyday co-ord essentials to young men and women across India.\n\nWe obsess over fabric GSM, drop-shoulder tailoring, and honest pricing—so you can build a confident wardrobe starting from ₹899 without luxury markups.\n\n## Our Promises\n- Breathable 260–420 GSM combed cotton and linen blends\n- Express pan-India dispatch with live PIN code checks\n- 7-day easy size exchange and return policy',
        featuredImage: '/src/assets/images/hero_devraj_editorial_1797231166855.jpg',
        showInFooter: true,
        status: 'published',
        createdAt: now,
        updatedAt: now,
      },
    ],
    media: [],
  };
}

function readCmsStore(): CmsStoreData {
  try {
    if (!fs.existsSync(CMS_STORE_PATH)) {
      const seeded = defaultCmsStore();
      fs.writeFileSync(CMS_STORE_PATH, JSON.stringify(seeded, null, 2), 'utf8');
      return seeded;
    }
    const parsed = JSON.parse(fs.readFileSync(CMS_STORE_PATH, 'utf8')) as Partial<CmsStoreData>;
    return {
      products: Array.isArray(parsed.products) ? parsed.products : [],
      deletedProductIds: Array.isArray(parsed.deletedProductIds) ? parsed.deletedProductIds : [],
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      pages: Array.isArray(parsed.pages) ? parsed.pages : [],
      media: Array.isArray(parsed.media) ? parsed.media : [],
    };
  } catch {
    return defaultCmsStore();
  }
}

function writeCmsStore(data: CmsStoreData): void {
  fs.writeFileSync(CMS_STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function sanitizeImageUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim().slice(0, 600);
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
  } catch {
    return '';
  }
  return '';
}

function slugifySafe(value: string, fallback: string): string {
  const s = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return s || fallback;
}

// Serve uploaded images safely (confined strictly inside UPLOADS_DIR)
const SAFE_UPLOAD_FILENAME = /^[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/;
app.get('/uploads/:filename', (req: Request, res: Response) => {
  const filename = String(req.params.filename || '');
  if (!SAFE_UPLOAD_FILENAME.test(filename)) {
    res.status(400).send('Invalid filename');
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).send('Not found');
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(resolved);
});

// WP Admin Auth Status
app.get('/api/wp/auth/status', async (req: Request, res: Response) => {
  const caller = await resolveWpAdminCaller(req);
  res.json({
    envConfigured: isEnvPasscodeSet(),
    passwordClaimed: Boolean(claimedAdminCred),
    authenticated: Boolean(caller),
    username: caller?.username || claimedAdminCred?.username || 'admin',
    method: caller?.method || null,
  });
});

// One-time first-run setup (only works when env passcode is unset AND not yet claimed)
app.post('/api/wp/auth/setup', strictActionLimiter, (req: Request, res: Response) => {
  if (isEnvPasscodeSet()) {
    res.status(409).json({
      error: 'Admin passcode is already configured via server environment (ADMIN_PANEL_PASSCODE). Please log in directly.',
    });
    return;
  }
  if (claimedAdminCred) {
    res.status(409).json({
      error: 'Admin password has already been set. Please log in with your password.',
    });
    return;
  }

  const username = typeof req.body?.username === 'string' && req.body.username.trim().length >= 2
    ? req.body.username.trim().slice(0, 60)
    : 'admin';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Please choose an admin password between 6 and 128 characters.' });
    return;
  }

  const { saltHex, hashHex } = hashPasscodeScrypt(password);
  claimedAdminCred = {
    username,
    saltHex,
    hashHex,
    claimedAt: new Date().toISOString(),
  };

  const session = signWpSessionToken(username);
  res.status(201).json({
    token: session.token,
    expiresAt: session.expiresAt,
    username,
    method: 'passcode',
  });
});

// WP Admin Password Login
app.post('/api/wp/auth/login', strictActionLimiter, (req: Request, res: Response) => {
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const requestedUser = typeof req.body?.username === 'string' && req.body.username.trim()
    ? req.body.username.trim().slice(0, 80)
    : 'admin';

  if (!password) {
    res.status(400).json({ error: 'Please enter your admin password.' });
    return;
  }

  if (isEnvPasscodeSet()) {
    const envPasscode = String(process.env.ADMIN_PANEL_PASSCODE);
    if (!safeEqualStrings(password, envPasscode)) {
      res.status(401).json({ error: 'Incorrect admin password. Please try again.' });
      return;
    }
    const session = signWpSessionToken(requestedUser);
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      username: requestedUser,
      method: 'passcode',
    });
    return;
  }

  if (!claimedAdminCred) {
    res.status(400).json({
      error: 'No admin password has been set yet. Create your first-run admin password first.',
      needsSetup: true,
    });
    return;
  }

  const candidate = hashPasscodeScrypt(password, claimedAdminCred.saltHex);
  if (!safeEqualStrings(candidate.hashHex, claimedAdminCred.hashHex)) {
    res.status(401).json({ error: 'Incorrect admin password. Please try again.' });
    return;
  }

  const session = signWpSessionToken(claimedAdminCred.username);
  res.json({
    token: session.token,
    expiresAt: session.expiresAt,
    username: claimedAdminCred.username,
    method: 'passcode',
  });
});

// Change claimed admin password (when env passcode is not overriding it)
app.post('/api/wp/auth/change-password', strictActionLimiter, requireWpAdmin, (req: Request, res: Response) => {
  if (isEnvPasscodeSet()) {
    res.status(400).json({
      error: 'Your password is managed by ADMIN_PANEL_PASSCODE in server secrets. Update it there to change your passcode.',
    });
    return;
  }
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (newPassword.length < 6 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
    return;
  }
  const caller = (req as Request & { wpAdmin?: { username: string } }).wpAdmin;
  const { saltHex, hashHex } = hashPasscodeScrypt(newPassword);
  claimedAdminCred = {
    username: caller?.username || claimedAdminCred?.username || 'admin',
    saltHex,
    hashHex,
    claimedAt: new Date().toISOString(),
  };
  res.json({ ok: true, message: 'Admin password updated successfully.' });
});

app.post('/api/wp/auth/logout', async (req: Request, res: Response) => {
  const caller = await resolveWpAdminCaller(req);
  if (caller?.jti) {
    revokedTokenIds.add(caller.jti);
  }
  res.json({ ok: true });
});

// Public Storefront CMS Feed (published posts, pages, extra/updated products, deleted product IDs)
app.get('/api/cms/public', (_req: Request, res: Response) => {
  const store = readCmsStore();
  res.json({
    products: store.products,
    deletedProductIds: store.deletedProductIds,
    posts: store.posts.filter((p) => p.status === 'published'),
    pages: store.pages.filter((p) => p.status === 'published'),
  });
});

// Protected WP Admin Full State Fetch
app.get('/api/wp/state', requireWpAdmin, (_req: Request, res: Response) => {
  const store = readCmsStore();
  res.json({
    products: store.products,
    deletedProductIds: store.deletedProductIds,
    posts: store.posts,
    pages: store.pages,
    media: store.media,
  });
});

// Protected Image Upload (JPEG / PNG / WebP, max 3MB, magic-byte verified)
app.post(
  '/api/wp/media/upload',
  strictActionLimiter,
  express.json({ limit: '5mb' }),
  requireWpAdmin,
  (req: Request, res: Response) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const originalName = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : 'upload.jpg';
    const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are allowed.' });
      return;
    }

    const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length === 0 || buf.length > 3 * 1024 * 1024) {
      res.status(400).json({ error: 'Image size must be under 3 MB.' });
      return;
    }

    // Verify file magic bytes match declared MIME type
    let ext = '';
    if (mimeType === 'image/jpeg' && buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      ext = 'jpg';
    } else if (
      mimeType === 'image/png' &&
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    ) {
      ext = 'png';
    } else if (
      mimeType === 'image/webp' &&
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      ext = 'webp';
    } else {
      res.status(400).json({ error: 'Uploaded file does not match a valid image format.' });
      return;
    }

    const id = `media_${Date.now()}_${crypto.randomInt(100, 999)}`;
    const filename = `${id}.${ext}`;
    const resolvedPath = path.resolve(UPLOADS_DIR, filename);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    fs.writeFileSync(resolvedPath, buf);
    const item: CmsMediaRecord = {
      id,
      url: `/uploads/${filename}`,
      name: originalName.replace(/[^a-zA-Z0-9._\-\s]/g, '_') || filename,
      filename,
      mimeType,
      sizeBytes: buf.length,
      createdAt: new Date().toISOString(),
    };
    const store = readCmsStore();
    store.media.unshift(item);
    writeCmsStore(store);

    res.status(201).json({ media: item });
  },
);

app.delete('/api/wp/media/:id', requireWpAdmin, (req: Request, res: Response) => {
  const id = String(req.params.id || '');
  const store = readCmsStore();
  const target = store.media.find((m) => m.id === id);
  if (target && SAFE_UPLOAD_FILENAME.test(target.filename)) {
    const resolved = path.resolve(UPLOADS_DIR, target.filename);
    if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
      try {
        fs.unlinkSync(resolved);
      } catch {
        // ignore missing file
      }
    }
  }
  store.media = store.media.filter((m) => m.id !== id);
  writeCmsStore(store);
  res.json({ ok: true });
});

// Protected Products CRUD (works immediately with WP Admin password or Firebase Admin)
app.post('/api/wp/products', strictActionLimiter, requireWpAdmin, (req: Request, res: Response) => {
  const b = req.body ?? {};
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 160) : '';
  const price = Number(b.price);
  const discountPrice = Number(b.discountPrice);
  if (name.length < 2 || !Number.isFinite(price) || price <= 0 || !Number.isFinite(discountPrice) || discountPrice <= 0) {
    res.status(400).json({ error: 'Valid product name, MRP, and sale price are required.' });
    return;
  }

  const rawId = typeof b.id === 'string' && /^[a-zA-Z0-9_\-]+$/.test(b.id) ? b.id : `prod_${Date.now()}`;
  const images = Array.isArray(b.images)
    ? b.images.map(sanitizeImageUrl).filter(Boolean).slice(0, 8)
    : [];
  const safeImages = images.length > 0 ? images : ['/src/assets/images/mens_oversized_hoodie_1797231166034.jpg'];
  const sizes = Array.isArray(b.sizes)
    ? b.sizes.map((s: unknown) => String(s).trim().slice(0, 16)).filter(Boolean).slice(0, 10)
    : ['S', 'M', 'L', 'XL'];
  const colors = Array.isArray(b.colors) && b.colors.length > 0
    ? b.colors.slice(0, 12).map((c: Record<string, unknown>) => ({
        name: String(c?.name || 'Obsidian').trim().slice(0, 40),
        hex: typeof c?.hex === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c.hex) ? c.hex : '#18181B',
      }))
    : [{ name: 'Obsidian', hex: '#18181B' }, { name: 'Warm Sand', hex: '#D6C7B2' }];

  const safeDiscountPrice = Math.min(price, discountPrice);
  const product: CmsProductRecord = {
    id: rawId,
    slug: slugifySafe(typeof b.slug === 'string' && b.slug ? b.slug : name, rawId),
    name,
    brand: typeof b.brand === 'string' && b.brand.trim() ? b.brand.trim().slice(0, 80) : 'Devraj Core',
    gender: b.gender === 'women' ? 'women' : b.gender === 'unisex' ? 'unisex' : 'men',
    category: typeof b.category === 'string' && b.category.trim() ? b.category.trim().slice(0, 60) : 'Hoodies',
    collection: typeof b.collection === 'string' && b.collection.trim() ? b.collection.trim().slice(0, 80) : 'Drop 04 Utility',
    description: typeof b.description === 'string' && b.description.trim().length >= 5
      ? b.description.trim().slice(0, 2000)
      : 'Contemporary Western fashion essential tailored for daily comfort.',
    price,
    discountPrice: safeDiscountPrice,
    discountPercent: Math.max(0, Math.min(95, Math.round(((price - safeDiscountPrice) / price) * 100))),
    images: safeImages,
    colors,
    sizes: sizes.length > 0 ? sizes : ['S', 'M', 'L', 'XL'],
    totalStock: Math.max(0, Math.min(100000, Number(b.totalStock ?? 20))),
    ratingAvg: Math.max(0, Math.min(5, Number(b.ratingAvg ?? 4.8))),
    ratingCount: Math.max(0, Number(b.ratingCount ?? 12)),
    isNewArrival: Boolean(b.isNewArrival ?? true),
    isTrending: Boolean(b.isTrending ?? true),
    isBestSeller: Boolean(b.isBestSeller ?? false),
    fabric: typeof b.fabric === 'string' ? b.fabric.trim().slice(0, 120) : '100% Combed Cotton',
    fit: typeof b.fit === 'string' ? b.fit.trim().slice(0, 80) : 'Relaxed Fit',
    care: typeof b.care === 'string' ? b.care.trim().slice(0, 160) : 'Cold machine wash inside out',
    createdAt: typeof b.createdAt === 'string' ? b.createdAt : new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const store = readCmsStore();
  store.deletedProductIds = store.deletedProductIds.filter((d) => d !== product.id);
  const existingIdx = store.products.findIndex((p) => p.id === product.id);
  if (existingIdx >= 0) {
    store.products[existingIdx] = product;
  } else {
    store.products.unshift(product);
  }
  writeCmsStore(store);

  res.status(201).json({ product });
});

app.delete('/api/wp/products/:id', strictActionLimiter, requireWpAdmin, (req: Request, res: Response) => {
  const id = String(req.params.id || '');
  if (!/^[a-zA-Z0-9_\-]+$/.test(id)) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }
  const store = readCmsStore();
  store.products = store.products.filter((p) => p.id !== id);
  if (!store.deletedProductIds.includes(id)) {
    store.deletedProductIds.push(id);
  }
  writeCmsStore(store);
  res.json({ ok: true, deletedId: id });
});

// Protected Posts CRUD
app.post('/api/wp/posts', strictActionLimiter, requireWpAdmin, (req: Request, res: Response) => {
  const b = req.body ?? {};
  const title = typeof b.title === 'string' ? b.title.trim().slice(0, 200) : '';
  const content = typeof b.content === 'string' ? b.content.trim().slice(0, 20000) : '';
  if (title.length < 2 || content.length < 1) {
    res.status(400).json({ error: 'Post title and content are required.' });
    return;
  }

  const rawId = typeof b.id === 'string' && /^[a-zA-Z0-9_\-]+$/.test(b.id) ? b.id : `post_${Date.now()}`;
  const now = new Date().toISOString();
  const caller = (req as Request & { wpAdmin?: { username: string } }).wpAdmin;
  const store = readCmsStore();
  const existing = store.posts.find((p) => p.id === rawId);

  const post: CmsPostRecord = {
    id: rawId,
    title,
    slug: slugifySafe(typeof b.slug === 'string' && b.slug ? b.slug : title, rawId),
    excerpt: typeof b.excerpt === 'string' && b.excerpt.trim()
      ? b.excerpt.trim().slice(0, 500)
      : content.replace(/[#*\-]/g, '').slice(0, 160),
    content,
    featuredImage: sanitizeImageUrl(b.featuredImage) || '/src/assets/images/streetwear_utility_kit_1797231169569.jpg',
    category: typeof b.category === 'string' && b.category.trim() ? b.category.trim().slice(0, 80) : 'Style Guide',
    author: typeof b.author === 'string' && b.author.trim() ? b.author.trim().slice(0, 80) : caller?.username || 'Admin',
    status: b.status === 'draft' ? 'draft' : 'published',
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  const idx = store.posts.findIndex((p) => p.id === rawId);
  if (idx >= 0) store.posts[idx] = post;
  else store.posts.unshift(post);
  writeCmsStore(store);

  res.status(201).json({ post });
});

app.delete('/api/wp/posts/:id', strictActionLimiter, requireWpAdmin, (req: Request, res: Response) => {
  const id = String(req.params.id || '');
  const store = readCmsStore();
  store.posts = store.posts.filter((p) => p.id !== id);
  writeCmsStore(store);
  res.json({ ok: true });
});

// Protected Pages CRUD
app.post('/api/wp/pages', strictActionLimiter, requireWpAdmin, (req: Request, res: Response) => {
  const b = req.body ?? {};
  const title = typeof b.title === 'string' ? b.title.trim().slice(0, 200) : '';
  const content = typeof b.content === 'string' ? b.content.trim().slice(0, 20000) : '';
  if (title.length < 2 || content.length < 1) {
    res.status(400).json({ error: 'Page title and content are required.' });
    return;
  }

  const rawId = typeof b.id === 'string' && /^[a-zA-Z0-9_\-]+$/.test(b.id) ? b.id : `page_${Date.now()}`;
  const now = new Date().toISOString();
  const store = readCmsStore();
  const existing = store.pages.find((p) => p.id === rawId);

  const page: CmsPageRecord = {
    id: rawId,
    title,
    slug: slugifySafe(typeof b.slug === 'string' && b.slug ? b.slug : title, rawId),
    content,
    featuredImage: sanitizeImageUrl(b.featuredImage),
    showInFooter: Boolean(b.showInFooter ?? true),
    status: b.status === 'draft' ? 'draft' : 'published',
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  const idx = store.pages.findIndex((p) => p.id === rawId);
  if (idx >= 0) store.pages[idx] = page;
  else store.pages.unshift(page);
  writeCmsStore(store);

  res.status(201).json({ page });
});

app.delete('/api/wp/pages/:id', strictActionLimiter, requireWpAdmin, (req: Request, res: Response) => {
  const id = String(req.params.id || '');
  const store = readCmsStore();
  store.pages = store.pages.filter((p) => p.id !== id);
  writeCmsStore(store);
  res.json({ ok: true });
});

// Vite Dev Middleware vs Static Production Server
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DEVRAJ STYLE HUB server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
