import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Database,
  Download,
  Lock,
  Megaphone,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  Coupon,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  ReturnRequest,
  SiteConfig,
  UserAccount,
} from '../types/ecommerce';
import {
  deleteCouponAdmin,
  deleteProductAdmin,
  fetchAdminDashboardData,
  seedInitialCatalogToFirestore,
  updateOrderAdmin,
  updateReturnAdmin,
  updateSiteConfigAdmin,
  uploadProductImageToStorage,
  upsertCouponAdmin,
  upsertProductAdmin,
} from '../lib/firestoreService';
import { formatINR } from '../lib/validation';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../lib/firebase';

interface AdminDashboardProps {
  currentUser: User | null;
  isAdmin: boolean;
  products: Product[];
  coupons: Coupon[];
  siteConfig: SiteConfig;
  onSignIn: () => void;
  onRefreshCatalog: () => Promise<void>;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentUser,
  isAdmin,
  products,
  coupons,
  siteConfig,
  onSignIn,
  onRefreshCatalog,
}) => {
  const [section, setSection] = useState<'overview' | 'products' | 'orders' | 'customers' | 'marketing' | 'reports'>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<UserAccount[]>([]);
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [subscribers, setSubscribers] = useState<Array<{ id: string; email: string; source: string; subscribedAt: string }>>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');

  // Product Form State
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodGender, setProdGender] = useState<'men' | 'women' | 'unisex'>('men');
  const [prodCategory, setProdCategory] = useState('Hoodies');
  const [prodCollection, setProdCollection] = useState('Monsoon Street');
  const [prodPrice, setProdPrice] = useState(2499);
  const [prodDiscountPrice, setProdDiscountPrice] = useState(1999);
  const [prodStock, setProdStock] = useState(25);
  const [prodImage, setProdImage] = useState('/src/assets/images/mens_oversized_hoodie_1797231166034.jpg');
  const [prodSizes, setProdSizes] = useState('S, M, L, XL');
  const [prodDesc, setProdDesc] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);

  // Coupon Form State
  const [coupCode, setCoupCode] = useState('');
  const [coupPercent, setCoupPercent] = useState(15);
  const [coupMin, setCoupMin] = useState(1499);
  const [coupMax, setCoupMax] = useState(600);
  const [coupExpiry, setCoupExpiry] = useState('2027-12-31');

  // Config Form State
  const [bannerText, setBannerText] = useState(siteConfig.promoBannerText);
  const [bannerActive, setBannerActive] = useState(siteConfig.promoBannerActive);
  const [freeShip, setFreeShip] = useState(siteConfig.freeShippingThreshold);
  const [codEnabled, setCodEnabled] = useState(siteConfig.codEnabled);
  const [heroHeadline, setHeroHeadline] = useState(siteConfig.heroHeadline || 'Wear Your Vibe. Own Your Style.');

  // Selected Customer History
  const [selectedCustomerUid, setSelectedCustomerUid] = useState<string | null>(null);

  const loadAdminData = async () => {
    setLoadingData(true);
    try {
      const data = await fetchAdminDashboardData();
      setOrders(data.orders);
      setCustomers(data.customers);
      setReturns(data.returns);
      setSubscribers(data.subscribers);
    } catch {
      setStatusNotice('Ensure you are signed in with an authorized admin account.');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      void loadAdminData();
    }
  }, [isAdmin]);

  useEffect(() => {
    setBannerText(siteConfig.promoBannerText);
    setBannerActive(siteConfig.promoBannerActive);
    setFreeShip(siteConfig.freeShippingThreshold);
    setCodEnabled(siteConfig.codEnabled);
    setHeroHeadline(siteConfig.heroHeadline || 'Wear Your Vibe. Own Your Style.');
  }, [siteConfig]);

  const metrics = useMemo(() => {
    const totalSales = orders
      .filter((o) => o.orderStatus !== 'cancelled')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const pendingOrders = orders.filter((o) => ['placed', 'confirmed', 'packed', 'shipped'].includes(o.orderStatus)).length;
    const deliveredOrders = orders.filter((o) => o.orderStatus === 'delivered').length;
    const lowStockProducts = products.filter((p) => p.totalStock <= 10);
    return { totalSales, pendingOrders, deliveredOrders, lowStockProducts };
  }, [orders, products]);

  const bestSellingProducts = useMemo(() => {
    const counts = new Map<string, { name: string; units: number; revenue: number }>();
    orders
      .filter((o) => o.orderStatus !== 'cancelled')
      .forEach((ord) => {
        ord.items.forEach((it) => {
          const prev = counts.get(it.productId) || { name: it.productName, units: 0, revenue: 0 };
          counts.set(it.productId, {
            name: it.productName,
            units: prev.units + it.quantity,
            revenue: prev.revenue + it.price * it.quantity,
          });
        });
      });
    return Array.from(counts.values()).sort((a, b) => b.revenue - a.revenue);
  }, [orders]);

  const revenueByDay = useMemo(() => {
    const buckets = new Map<string, number>();
    orders
      .filter((o) => o.orderStatus !== 'cancelled')
      .forEach((o) => {
        const day = o.createdAt.slice(0, 10);
        buckets.set(day, (buckets.get(day) || 0) + o.totalAmount);
      });
    const sorted = Array.from(buckets.entries()).sort((a, b) => a[0].localeCompare(b[0])).slice(-7);
    if (sorted.length === 0) {
      return [
        ['Mon', 0],
        ['Tue', 0],
        ['Wed', 0],
        ['Thu', 0],
        ['Fri', 0],
        ['Sat', 0],
        ['Sun', 0],
      ] as Array<[string, number]>;
    }
    return sorted;
  }, [orders]);

  if (!currentUser || !isAdmin) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white border border-[#E4E1DA] rounded-2xl p-8 text-center space-y-5">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#EFECE6] flex items-center justify-center">
            <Lock className="w-6 h-6 text-[#111111]" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#111111]">
            Admin Studio Access Required
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            {currentUser
              ? `Signed in as ${currentUser.email}. Role-based security rules restrict the Admin Dashboard to verified store administrators (${BOOTSTRAPPED_ADMIN_EMAIL} or listed /admins records).`
              : `Sign in with the verified store administrator Google account (${BOOTSTRAPPED_ADMIN_EMAIL}) to manage inventory, orders, coupons, and sales analytics.`}
          </p>
          {!currentUser && (
            <button
              type="button"
              onClick={onSignIn}
              className="w-full py-3 bg-[#111111] text-white text-sm font-semibold rounded-lg"
            >
              Admin Sign In with Google
            </button>
          )}
        </div>
      </main>
    );
  }

  const handleSeedCatalog = async () => {
    const count = await seedInitialCatalogToFirestore();
    await onRefreshCatalog();
    setStatusNotice(`Synced ${count} flagship products, coupons, and storefront settings to Firestore.`);
  };

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const url = await uploadProductImageToStorage(file);
      setProdImage(url);
      setStatusNotice('Image uploaded to Firebase Storage.');
    } catch {
      setStatusNotice('Storage upload requires Firebase Storage rules enabled; using local/URL image path.');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingProductId || `prod_${Date.now()}`;
    const discountPercent = prodPrice > 0 ? Math.max(0, Math.round(((prodPrice - prodDiscountPrice) / prodPrice) * 100)) : 0;
    const productObj: Product = {
      id,
      slug: prodName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 120),
      name: prodName,
      brand: 'Devraj Core',
      gender: prodGender,
      category: prodCategory,
      collection: prodCollection,
      description: prodDesc || 'Contemporary Western fashion essential tailored for daily comfort.',
      price: Number(prodPrice),
      discountPrice: Number(prodDiscountPrice),
      discountPercent,
      images: [prodImage],
      colors: [{ name: 'Obsidian', hex: '#18181B' }, { name: 'Warm Sand', hex: '#D6C7B2' }],
      sizes: prodSizes.split(',').map((s) => s.trim()).filter(Boolean),
      totalStock: Number(prodStock),
      ratingAvg: 4.8,
      ratingCount: 12,
      isNewArrival: true,
      isTrending: true,
      isBestSeller: false,
    };
    await upsertProductAdmin(productObj, !editingProductId);
    await onRefreshCatalog();
    setEditingProductId(null);
    setProdName('');
    setProdDesc('');
    setStatusNotice(`Saved product "${productObj.name}" to Firestore.`);
  };

  const handleEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setProdName(p.name);
    setProdGender(p.gender);
    setProdCategory(p.category);
    setProdCollection(p.collection);
    setProdPrice(p.price);
    setProdDiscountPrice(p.discountPrice);
    setProdStock(p.totalStock);
    setProdImage(p.images[0] || '/src/assets/images/mens_oversized_hoodie_1797231166034.jpg');
    setProdSizes(p.sizes.join(', '));
    setProdDesc(p.description);
    setSection('products');
  };

  const handleExportCsv = () => {
    const headers = ['Order Number', 'Date', 'Customer', 'City', 'Payment Method', 'Payment Status', 'Order Status', 'Total INR'];
    const rows = orders.map((o) => [
      o.orderNumber,
      o.createdAt.slice(0, 10),
      `"${o.customerName.replace(/"/g, '""')}"`,
      `"${o.shippingCity}"`,
      o.paymentMethod,
      o.paymentStatus,
      o.orderStatus,
      o.totalAmount,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `devraj-style-hub-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const maxRev = Math.max(1, ...revenueByDay.map((d) => d[1]));

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Admin Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E4E1DA] pb-5">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-[#6B6760] font-medium">
            Role-Verified Studio · {currentUser.email}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111111]">
            DEVRAJ STYLE HUB Admin Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSeedCatalog}
            className="px-4 py-2 bg-[#F2EFE9] text-[#111111] text-xs font-semibold rounded-lg hover:bg-[#E7E2D8] inline-flex items-center gap-1.5"
          >
            <Database className="w-3.5 h-3.5" /> Sync Starter Catalog to Firestore
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2 bg-[#111111] text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Sales CSV
          </button>
        </div>
      </div>

      {statusNotice && (
        <div className="p-3.5 bg-white border border-[#111111] rounded-xl text-xs text-[#111111] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-[#EFECE6] rounded-xl w-fit">
        {[
          { id: 'overview', label: 'Overview', icon: BarChart3 },
          { id: 'products', label: `Products (${products.length})`, icon: ShoppingBag },
          { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
          { id: 'customers', label: `Customers (${customers.length})`, icon: Users },
          { id: 'marketing', label: 'Marketing & Coupons', icon: Megaphone },
          { id: 'reports', label: 'Sales Reports', icon: BarChart3 },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSection(t.id as typeof section)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap ${
              section === t.id ? 'bg-white text-[#111111] shadow-sm' : 'text-[#57534E]'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. OVERVIEW */}
      {section === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Sales', value: formatINR(metrics.totalSales), sub: `${orders.length} total orders` },
              { label: 'Pending / In-Transit', value: String(metrics.pendingOrders), sub: `${metrics.deliveredOrders} delivered` },
              { label: 'Registered Customers', value: String(customers.length), sub: `${subscribers.length} newsletter opt-ins` },
              { label: 'Active Products', value: String(products.length), sub: `${metrics.lowStockProducts.length} low-stock alerts` },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white border border-[#E4E1DA] rounded-xl p-5 space-y-1">
                <p className="text-xs text-[#6B6760] font-medium">{kpi.label}</p>
                <p className="font-display text-2xl font-bold text-[#111111] tabular-nums">{kpi.value}</p>
                <p className="text-[11px] text-[#57534E]">{kpi.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Revenue Chart */}
            <div className="lg:col-span-7 bg-white border border-[#E4E1DA] rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#111111]">
                  Recent Daily Revenue (INR)
                </h2>
                <span className="text-xs text-[#6B6760] tabular-nums">
                  {loadingData ? 'Refreshing...' : `${orders.length} orders tracked`}
                </span>
              </div>
              <div className="h-48 flex items-end gap-3 pt-4 border-b border-[#EFECE6]">
                {revenueByDay.map(([day, val]) => (
                  <div key={day} className="flex-1 flex flex-col items-center gap-2">
                    <span className="text-[10px] font-mono text-[#57534E] tabular-nums">
                      {val > 0 ? formatINR(val) : '₹0'}
                    </span>
                    <div
                      className="w-full max-w-[44px] bg-[#111111] rounded-t-md transition-all"
                      style={{ height: `${Math.max(8, (val / maxRev) * 120)}px` }}
                    />
                    <span className="text-[10px] text-[#6B6760] pb-2 truncate max-w-full">
                      {day.slice(5) || day}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Low-Stock Alerts */}
            <div className="lg:col-span-5 bg-white border border-[#E4E1DA] rounded-xl p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-[#111111] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#8C5E3C]" /> Low-Stock Products (&le; 10 units)
              </h2>
              <div className="space-y-2.5">
                {metrics.lowStockProducts.length === 0 ? (
                  <p className="text-xs text-[#6B6760]">All catalog SKUs are comfortably stocked.</p>
                ) : (
                  metrics.lowStockProducts.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs p-2.5 bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
                    >
                      <span className="font-medium text-[#111111] truncate pr-2">{p.name}</span>
                      <span className="font-mono font-semibold text-[#B91C1C] tabular-nums shrink-0">
                        {p.totalStock} left
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. PRODUCTS CRUD */}
      {section === 'products' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveProduct}
            className="lg:col-span-5 bg-white border border-[#E4E1DA] rounded-xl p-6 space-y-3.5"
          >
            <h2 className="font-display text-lg font-bold text-[#111111]">
              {editingProductId ? 'Edit Product' : 'Add New Product'}
            </h2>
            <input
              type="text"
              required
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              placeholder="Product Name"
              className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={prodGender}
                onChange={(e) => setProdGender(e.target.value as 'men' | 'women' | 'unisex')}
                className="px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              >
                <option value="men">Men</option>
                <option value="women">Women</option>
                <option value="unisex">Unisex</option>
              </select>
              <input
                type="text"
                required
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value)}
                placeholder="Category (Hoodies, Dresses...)"
                className="px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
            </div>
            <input
              type="text"
              required
              value={prodCollection}
              onChange={(e) => setProdCollection(e.target.value)}
              placeholder="Collection Name"
              className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
            />
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] text-[#6B6760]">MRP (₹)</label>
                <input
                  type="number"
                  required
                  value={prodPrice}
                  onChange={(e) => setProdPrice(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#6B6760]">Sale (₹)</label>
                <input
                  type="number"
                  required
                  value={prodDiscountPrice}
                  onChange={(e) => setProdDiscountPrice(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#6B6760]">Stock</label>
                <input
                  type="number"
                  required
                  value={prodStock}
                  onChange={(e) => setProdStock(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg tabular-nums"
                />
              </div>
            </div>
            <input
              type="text"
              value={prodSizes}
              onChange={(e) => setProdSizes(e.target.value)}
              placeholder="Sizes (e.g. S, M, L, XL)"
              className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
            />
            <div className="space-y-1.5">
              <input
                type="text"
                value={prodImage}
                onChange={(e) => setProdImage(e.target.value)}
                placeholder="Image URL"
                className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
              <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#111111] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadingImg ? 'Uploading...' : 'Upload Image to Firebase Storage'}
                <input type="file" accept="image/*" onChange={handleProductImageUpload} className="hidden" />
              </label>
            </div>
            <textarea
              rows={3}
              required
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              placeholder="Product fabric, fit, and styling description..."
              className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 py-2.5 bg-[#111111] text-white text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> {editingProductId ? 'Update Product' : 'Create Product'}
              </button>
              {editingProductId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingProductId(null);
                    setProdName('');
                    setProdDesc('');
                  }}
                  className="px-4 py-2.5 border border-[#E4E1DA] text-xs rounded-lg"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E4E1DA] rounded-xl p-6 overflow-x-auto">
            <table className="w-full text-xs text-left tabular-nums">
              <thead>
                <tr className="border-b border-[#E4E1DA] text-[#6B6760]">
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Price</th>
                  <th className="py-2 pr-3">Stock</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE6]">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-3 font-medium text-[#111111]">{p.name}</td>
                    <td className="py-3 pr-3 capitalize">
                      {p.gender} · {p.category}
                    </td>
                    <td className="py-3 pr-3">{formatINR(p.discountPrice)}</td>
                    <td className="py-3 pr-3">{p.totalStock}</td>
                    <td className="py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleEditProduct(p)}
                        className="text-[#111111] underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteProductAdmin(p.id);
                          await onRefreshCatalog();
                          setStatusNotice(`Deleted ${p.name}.`);
                        }}
                        className="text-[#B91C1C]"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. ORDERS & RETURNS */}
      {section === 'orders' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E4E1DA] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Manage Orders</h2>
            {orders.length === 0 ? (
              <p className="text-xs text-[#6B6760]">No authenticated Firestore orders recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 border border-[#E4E1DA] rounded-xl bg-[#FAF9F6] flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="text-xs space-y-1">
                      <p className="font-mono font-bold text-[#111111]">
                        {ord.orderNumber} · {formatINR(ord.totalAmount)}
                      </p>
                      <p className="text-[#57534E]">
                        {ord.customerName} ({ord.customerPhone}) — {ord.shippingCity}, {ord.shippingPincode}
                      </p>
                      <p className="text-[#6B6760]">
                        {ord.items.map((i) => `${i.productName} (${i.size}×${i.quantity})`).join(', ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={ord.orderStatus}
                        onChange={async (e) => {
                          const nextStatus = e.target.value as OrderStatus;
                          await updateOrderAdmin(ord.id, {
                            orderStatus: nextStatus,
                            paymentStatus: ord.paymentStatus,
                            trackingNumber: ord.trackingNumber,
                            courierName: ord.courierName,
                          });
                          setOrders((prev) =>
                            prev.map((o) => (o.id === ord.id ? { ...o, orderStatus: nextStatus } : o)),
                          );
                          setStatusNotice(`Updated ${ord.orderNumber} status to ${nextStatus}.`);
                        }}
                        className="px-2.5 py-1.5 text-xs bg-white border border-[#E4E1DA] rounded-lg capitalize"
                      >
                        {['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'].map((s) => (
                          <option key={s} value={s}>
                            Order: {s}
                          </option>
                        ))}
                      </select>

                      <select
                        value={ord.paymentStatus}
                        onChange={async (e) => {
                          const nextPay = e.target.value as PaymentStatus;
                          await updateOrderAdmin(ord.id, {
                            orderStatus: ord.orderStatus,
                            paymentStatus: nextPay,
                          });
                          setOrders((prev) =>
                            prev.map((o) => (o.id === ord.id ? { ...o, paymentStatus: nextPay } : o)),
                          );
                        }}
                        className="px-2.5 py-1.5 text-xs bg-white border border-[#E4E1DA] rounded-lg capitalize"
                      >
                        {['pending', 'paid', 'failed', 'refunded'].map((s) => (
                          <option key={s} value={s}>
                            Pay: {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E4E1DA] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Return &amp; Exchange Requests</h2>
            {returns.length === 0 ? (
              <p className="text-xs text-[#6B6760]">No return requests submitted.</p>
            ) : (
              <div className="space-y-2.5">
                {returns.map((ret) => (
                  <div
                    key={ret.id}
                    className="p-3.5 border border-[#E4E1DA] rounded-xl flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#111111]">
                        {ret.orderNumber} · {ret.type.toUpperCase()} — {ret.reason}
                      </p>
                      <p className="text-[#6B6760]">{ret.details || 'No extra notes'}</p>
                    </div>
                    <select
                      value={ret.status}
                      onChange={async (e) => {
                        const next = e.target.value as ReturnRequest['status'];
                        await updateReturnAdmin(ret.id, next);
                        setReturns((prev) =>
                          prev.map((r) => (r.id === ret.id ? { ...r, status: next } : r)),
                        );
                      }}
                      className="px-2.5 py-1.5 bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg capitalize"
                    >
                      {['requested', 'approved', 'rejected', 'completed'].map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. CUSTOMERS */}
      {section === 'customers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white border border-[#E4E1DA] rounded-xl p-6 space-y-3">
            <h2 className="font-display text-lg font-bold">Customer Directory</h2>
            {customers.map((c) => (
              <button
                key={c.uid}
                type="button"
                onClick={() => setSelectedCustomerUid(c.uid)}
                className={`w-full p-3.5 rounded-xl border text-left text-xs flex items-center justify-between ${
                  selectedCustomerUid === c.uid
                    ? 'border-[#111111] bg-[#FAF9F6]'
                    : 'border-[#E4E1DA] bg-white'
                }`}
              >
                <div>
                  <p className="font-semibold text-[#111111]">{c.displayName}</p>
                  <p className="text-[#6B6760]">Role: {c.role} · Ref: {c.referralCode}</p>
                </div>
                <span className="tabular-nums font-medium">{c.loyaltyPoints} pts</span>
              </button>
            ))}
          </div>
          <div className="lg:col-span-6 bg-white border border-[#E4E1DA] rounded-xl p-6 space-y-3">
            <h2 className="font-display text-lg font-bold">Customer Order History</h2>
            {selectedCustomerUid ? (
              orders.filter((o) => o.userId === selectedCustomerUid).length === 0 ? (
                <p className="text-xs text-[#6B6760]">No orders found for this customer.</p>
              ) : (
                orders
                  .filter((o) => o.userId === selectedCustomerUid)
                  .map((o) => (
                    <div key={o.id} className="p-3 border border-[#E4E1DA] rounded-lg text-xs flex justify-between">
                      <span>
                        {o.orderNumber} · {o.orderStatus}
                      </span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatINR(o.totalAmount)}
                      </span>
                    </div>
                  ))
              )
            ) : (
              <p className="text-xs text-[#6B6760]">Select a customer to view their order history.</p>
            )}
          </div>
        </div>
      )}

      {/* 5. MARKETING & SITE CONFIG */}
      {section === 'marketing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await upsertCouponAdmin(
                {
                  id: `coupon_${coupCode.toLowerCase()}`,
                  code: coupCode.toUpperCase(),
                  discountPercent: coupPercent,
                  minOrderAmount: coupMin,
                  maxDiscountAmount: coupMax,
                  expiryDate: coupExpiry,
                  active: true,
                  description: `${coupPercent}% off orders ₹${coupMin}+`,
                },
                true,
              );
              await onRefreshCatalog();
              setCoupCode('');
              setStatusNotice('Coupon saved to Firestore.');
            }}
            className="lg:col-span-5 bg-white border border-[#E4E1DA] rounded-xl p-6 space-y-3"
          >
            <h2 className="font-display text-lg font-bold">Create Promo Coupon</h2>
            <input
              type="text"
              required
              value={coupCode}
              onChange={(e) => setCoupCode(e.target.value.toUpperCase())}
              placeholder="Code (e.g. FESTIVE20)"
              className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg uppercase"
            />
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] text-[#6B6760]">% Off</label>
                <input
                  type="number"
                  value={coupPercent}
                  onChange={(e) => setCoupPercent(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#6B6760]">Min ₹</label>
                <input
                  type="number"
                  value={coupMin}
                  onChange={(e) => setCoupMin(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#6B6760]">Max ₹</label>
                <input
                  type="number"
                  value={coupMax}
                  onChange={(e) => setCoupMax(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg tabular-nums"
                />
              </div>
            </div>
            <input
              type="date"
              value={coupExpiry}
              onChange={(e) => setCoupExpiry(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
            />
            <button type="submit" className="w-full py-2.5 bg-[#111111] text-white text-xs font-medium rounded-lg">
              Save Coupon
            </button>

            <div className="pt-4 border-t border-[#EFECE6] space-y-2">
              {coupons.map((c) => (
                <div key={c.id} className="flex items-center justify-between text-xs p-2.5 bg-[#FAF9F6] rounded-lg">
                  <span>
                    <strong className="font-mono">{c.code}</strong> · {c.discountPercent}% off (exp {c.expiryDate})
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteCouponAdmin(c.id);
                      await onRefreshCatalog();
                    }}
                    className="text-[#B91C1C]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </form>

          <div className="lg:col-span-7 space-y-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await updateSiteConfigAdmin({
                  id: 'storefront',
                  promoBannerText: bannerText,
                  promoBannerActive: bannerActive,
                  freeShippingThreshold: freeShip,
                  codEnabled,
                  heroHeadline,
                });
                await onRefreshCatalog();
                setStatusNotice('Storefront banner and checkout settings updated.');
              }}
              className="bg-white border border-[#E4E1DA] rounded-xl p-6 space-y-3.5"
            >
              <h2 className="font-display text-lg font-bold">Storefront Banner &amp; Rules</h2>
              <input
                type="text"
                value={heroHeadline}
                onChange={(e) => setHeroHeadline(e.target.value)}
                placeholder="Hero Headline"
                className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
              <input
                type="text"
                value={bannerText}
                onChange={(e) => setBannerText(e.target.value)}
                placeholder="Top Promo Bar Text"
                className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[10px] text-[#6B6760]">Free Shipping Threshold (₹)</label>
                  <input
                    type="number"
                    value={freeShip}
                    onChange={(e) => setFreeShip(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg tabular-nums"
                  />
                </div>
                <div className="flex flex-col justify-end gap-2">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={bannerActive} onChange={(e) => setBannerActive(e.target.checked)} />
                    Show Promo Bar
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={codEnabled} onChange={(e) => setCodEnabled(e.target.checked)} />
                    Enable Cash on Delivery
                  </label>
                </div>
              </div>
              <button type="submit" className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium rounded-lg">
                Publish Storefront Settings
              </button>
            </form>

            <div className="bg-white border border-[#E4E1DA] rounded-xl p-6 space-y-2">
              <h2 className="font-display text-base font-bold">
                Newsletter Subscribers ({subscribers.length})
              </h2>
              <div className="max-h-40 overflow-y-auto space-y-1.5 text-xs">
                {subscribers.map((s) => (
                  <div key={s.id} className="flex justify-between py-1 border-b border-[#F0EDE6]">
                    <span>{s.email}</span>
                    <span className="text-[#6B6760]">{s.source} · {s.subscribedAt.slice(0, 10)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. SALES REPORTS */}
      {section === 'reports' && (
        <div className="bg-white border border-[#E4E1DA] rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Best-Selling Products &amp; Revenue Breakdown</h2>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-4 py-2 bg-[#111111] text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Download CSV Report
            </button>
          </div>
          {bestSellingProducts.length === 0 ? (
            <p className="text-xs text-[#6B6760]">Place test orders to populate live best-seller revenue rankings.</p>
          ) : (
            <table className="w-full text-xs text-left tabular-nums">
              <thead>
                <tr className="border-b border-[#E4E1DA] text-[#6B6760]">
                  <th className="py-2">Product</th>
                  <th className="py-2">Units Sold</th>
                  <th className="py-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE6]">
                {bestSellingProducts.map((item) => (
                  <tr key={item.name}>
                    <td className="py-2.5 font-medium text-[#111111]">{item.name}</td>
                    <td className="py-2.5">{item.units}</td>
                    <td className="py-2.5 text-right font-semibold">{formatINR(item.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </main>
  );
};
