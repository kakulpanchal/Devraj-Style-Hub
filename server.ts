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

// Capture raw body for Razorpay webhook signature verification
app.use(
  express.json({
    limit: '256kb',
    verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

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
  const routes = ['', '/?view=men', '/?view=women', '/?view=catalog', '/?view=track'];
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
Sitemap: ${baseUrl}/sitemap.xml
`);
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
