import React, { useEffect, useState } from 'react';
import {
  Bell,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  RotateCcw,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  Address,
  NotificationItem,
  Order,
  Product,
  ReturnRequest,
  UserAccount,
  UserPrivateProfile,
} from '../types/ecommerce';
import {
  cancelPlacedOrder,
  deleteUserAddress,
  fetchUserAddresses,
  fetchUserNotifications,
  fetchUserOrders,
  fetchUserReturns,
  markNotificationRead,
  saveUserAddress,
  submitReturnRequest,
  updateUserProfileDetails,
} from '../lib/firestoreService';
import { formatINR, isValidPincode } from '../lib/validation';
import { ProductCard } from './ProductCard';

interface AccountPageProps {
  currentUser: User | null;
  userAccount: UserAccount | null;
  privateProfile: UserPrivateProfile | null;
  products: Product[];
  wishlistIds: string[];
  compareIds?: string[];
  onSignIn: () => void;
  onSignOut: () => void;
  onSelectProduct: (p: Product) => void;
  onQuickAdd: (p: Product, size: string, color: string, hex?: string) => void;
  onBuyNow?: (p: Product, size: string, color: string, hex?: string) => void;
  onQuickView?: (p: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onToggleCompare?: (p: Product) => void;
  onProfileUpdated: () => Promise<void>;
}

export const AccountPage: React.FC<AccountPageProps> = ({
  currentUser,
  userAccount,
  privateProfile,
  products,
  wishlistIds,
  compareIds = [],
  onSignIn,
  onSignOut,
  onSelectProduct,
  onQuickAdd,
  onBuyNow,
  onQuickView,
  onToggleWishlist,
  onToggleCompare,
  onProfileUpdated,
}) => {
  const [tab, setTab] = useState<'orders' | 'profile' | 'addresses' | 'wishlist' | 'notifications'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Profile edit state
  const [displayName, setDisplayName] = useState(userAccount?.displayName || '');
  const [phone, setPhone] = useState(privateProfile?.phone || '');
  const [marketingConsent, setMarketingConsent] = useState(Boolean(privateProfile?.marketingConsent));
  const [profileSavedMsg, setProfileSavedMsg] = useState('');

  // New Address state
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrName, setAddrName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPin, setAddrPin] = useState('');
  const [addrError, setAddrError] = useState('');

  // Return Request modal
  const [returnTargetOrder, setReturnTargetOrder] = useState<Order | null>(null);
  const [returnType, setReturnType] = useState<'return' | 'exchange'>('exchange');
  const [returnReason, setReturnReason] = useState('Size does not fit');
  const [returnDetails, setReturnDetails] = useState('');

  useEffect(() => {
    setDisplayName(userAccount?.displayName || '');
    setPhone(privateProfile?.phone || '');
    setMarketingConsent(Boolean(privateProfile?.marketingConsent));
  }, [userAccount, privateProfile]);

  const loadAccountData = async (uid: string) => {
    setLoading(true);
    try {
      const [ordList, retList, addrList, notifList] = await Promise.all([
        fetchUserOrders(uid),
        fetchUserReturns(uid),
        fetchUserAddresses(uid),
        fetchUserNotifications(uid),
      ]);
      setOrders(ordList);
      setReturns(retList);
      setAddresses(addrList);
      setNotifications(notifList);
    } catch {
      // Handled by ErrorBoundary/service logs
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      void loadAccountData(currentUser.uid);
    }
  }, [currentUser]);

  if (!currentUser) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white border border-[#E4E1DA] rounded-2xl p-8 text-center space-y-5">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#EFECE6] flex items-center justify-center">
            <UserIcon className="w-6 h-6 text-[#111111]" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#111111]">
            Sign in to Your DEVRAJ Account
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            Access your saved delivery addresses, wishlist, live order tracking, returns, and referral rewards.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="w-full py-3 bg-[#111111] text-white text-sm font-semibold rounded-lg hover:bg-[#27272A]"
          >
            Continue with Google
          </button>
          <p className="text-xs text-[#6B6760]">
            Account security &amp; password recovery are handled safely through your Google Account.
          </p>
        </div>
      </main>
    );
  }

  const wishlistedProducts = products.filter((p) => wishlistIds.includes(p.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateUserProfileDetails(
      currentUser.uid,
      displayName,
      phone,
      privateProfile?.email || currentUser.email || '',
      marketingConsent,
    );
    await onProfileUpdated();
    setProfileSavedMsg('Profile preferences updated.');
    setTimeout(() => setProfileSavedMsg(''), 2500);
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddrError('');
    if (!isValidPincode(addrPin)) {
      setAddrError('Enter a valid 6-digit Indian PIN code.');
      return;
    }
    const created = await saveUserAddress(currentUser.uid, {
      id: `addr_${Date.now()}`,
      fullName: addrName,
      phone: addrPhone,
      line1: addrLine1,
      city: addrCity,
      state: addrState,
      pincode: addrPin,
      isDefault: addresses.length === 0,
    });
    setAddresses((prev) => [created, ...prev]);
    setShowAddrForm(false);
    setAddrName('');
    setAddrPhone('');
    setAddrLine1('');
    setAddrCity('');
    setAddrState('');
    setAddrPin('');
  };

  const handleDeleteAddress = async (id: string) => {
    await deleteUserAddress(currentUser.uid, id);
    setAddresses((prev) => prev.filter((a) => a.id !== id));
  };

  const handleCancelOrder = async (order: Order) => {
    await cancelPlacedOrder(order.id);
    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, orderStatus: 'cancelled' } : o)),
    );
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTargetOrder) return;
    const created = await submitReturnRequest(
      currentUser.uid,
      returnTargetOrder,
      returnType,
      returnReason,
      returnDetails,
    );
    setReturns((prev) => [created, ...prev]);
    setReturnTargetOrder(null);
    setReturnDetails('');
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Summary */}
      <div className="bg-white border border-[#E4E1DA] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {currentUser.photoURL ? (
            <img
              src={currentUser.photoURL}
              alt={currentUser.displayName || 'Customer avatar'}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full object-cover border border-[#E4E1DA]"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-[#EFECE6] flex items-center justify-center">
              <UserIcon className="w-6 h-6 text-[#111111]" />
            </div>
          )}
          <div>
            <h1 className="font-display text-xl font-bold text-[#111111]">
              {userAccount?.displayName || currentUser.displayName}
            </h1>
            <p className="text-xs text-[#6B6760]">
              {currentUser.email} · Loyalty Points:{' '}
              <span className="font-semibold text-[#111111] tabular-nums">
                {userAccount?.loyaltyPoints || 0}
              </span>{' '}
              · Referral:{' '}
              <span className="font-mono font-semibold text-[#111111]">
                {userAccount?.referralCode}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="px-4 py-2 border border-[#E4E1DA] rounded-lg text-xs font-medium text-[#111111] hover:bg-[#EFECE6] inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-[#EFECE6] rounded-xl w-fit">
        {[
          { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
          { id: 'addresses', label: `Addresses (${addresses.length})`, icon: MapPin },
          { id: 'wishlist', label: `Wishlist (${wishlistedProducts.length})`, icon: Heart },
          { id: 'notifications', label: `Alerts (${notifications.filter((n) => !n.read).length})`, icon: Bell },
          { id: 'profile', label: 'Profile & Security', icon: UserIcon },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              tab === t.id ? 'bg-white text-[#111111] shadow-sm' : 'text-[#57534E]'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {loading ? (
            <div className="bg-white border border-[#E4E1DA] rounded-xl p-8 text-xs text-[#6B6760]">
              Loading your orders...
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-[#E4E1DA] rounded-xl p-10 text-center space-y-2">
              <p className="font-display text-lg font-semibold">No orders placed yet</p>
              <p className="text-xs text-[#6B6760]">
                Your placed orders, AWB tracking numbers, and return requests will appear here.
              </p>
            </div>
          ) : (
            orders.map((ord) => {
              const existingReturn = returns.find((r) => r.orderId === ord.id);
              return (
                <div key={ord.id} className="bg-white border border-[#E4E1DA] rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EDE6] pb-3">
                    <div>
                      <p className="font-mono text-sm font-bold text-[#111111]">{ord.orderNumber}</p>
                      <p className="text-xs text-[#6B6760]">
                        Placed {ord.createdAt.slice(0, 10)} · {ord.courierName || 'Delhivery Express'} ·{' '}
                        {ord.trackingNumber || 'AWB Pending'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-semibold uppercase tracking-wide text-[#111111]">
                        Status: {ord.orderStatus}
                      </span>
                      <span className="font-mono font-bold text-sm tabular-nums">
                        {formatINR(ord.totalAmount)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-[#57534E]">
                    {ord.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between tabular-nums">
                        <span>
                          {it.productName} ({it.size}, {it.color}) × {it.quantity}
                        </span>
                        <span>{formatINR(it.price * it.quantity)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#F0EDE6]">
                    {ord.orderStatus === 'placed' && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(ord)}
                        className="px-3.5 py-1.5 border border-[#E4E1DA] rounded-lg text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
                      >
                        Cancel Order
                      </button>
                    )}
                    {(ord.orderStatus === 'delivered' || ord.orderStatus === 'shipped') && !existingReturn && (
                      <button
                        type="button"
                        onClick={() => setReturnTargetOrder(ord)}
                        className="px-3.5 py-1.5 border border-[#E4E1DA] rounded-lg text-xs font-medium text-[#111111] hover:bg-[#EFECE6] inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Request Return / Exchange
                      </button>
                    )}
                    {existingReturn && (
                      <span className="text-xs font-medium text-[#8C5E3C] capitalize">
                        {existingReturn.type} request: {existingReturn.status}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="font-display text-lg font-bold">Saved Shipping Addresses</h2>
            <button
              type="button"
              onClick={() => setShowAddrForm((p) => !p)}
              className="px-4 py-2 bg-[#111111] text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Add Address
            </button>
          </div>

          {showAddrForm && (
            <form
              onSubmit={handleAddAddress}
              className="bg-white border border-[#E4E1DA] rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <input
                type="text"
                required
                placeholder="Full Name"
                value={addrName}
                onChange={(e) => setAddrName(e.target.value)}
                className="px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
              <input
                type="tel"
                required
                placeholder="Mobile Number"
                value={addrPhone}
                onChange={(e) => setAddrPhone(e.target.value)}
                className="px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="House No, Street, Landmark"
                value={addrLine1}
                onChange={(e) => setAddrLine1(e.target.value)}
                className="sm:col-span-2 px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="City"
                value={addrCity}
                onChange={(e) => setAddrCity(e.target.value)}
                className="px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="State"
                value={addrState}
                onChange={(e) => setAddrState(e.target.value)}
                className="px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
              />
              <input
                type="text"
                required
                maxLength={6}
                placeholder="6-Digit PIN Code"
                value={addrPin}
                onChange={(e) => setAddrPin(e.target.value.replace(/\D/g, ''))}
                className="px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg tabular-nums"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#111111] text-white text-xs font-medium rounded-lg"
                >
                  Save Address
                </button>
              </div>
              {addrError && <p className="sm:col-span-2 text-xs text-[#B91C1C]">{addrError}</p>}
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="bg-white border border-[#E4E1DA] rounded-xl p-5 flex justify-between items-start gap-3"
              >
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-sm text-[#111111]">{addr.fullName}</p>
                  <p className="text-[#57534E]">{addr.line1}</p>
                  <p className="text-[#57534E]">
                    {addr.city}, {addr.state} — {addr.pincode}
                  </p>
                  <p className="text-[#6B6760]">Phone: {addr.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAddress(addr.id)}
                  aria-label="Delete address"
                  className="p-1.5 text-[#8A857E] hover:text-[#B91C1C]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'wishlist' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {wishlistedProducts.length === 0 ? (
            <div className="col-span-full bg-white border border-[#E4E1DA] rounded-xl p-10 text-center text-xs text-[#6B6760]">
              No items in your wishlist yet. Tap the heart icon on any style to save it here.
            </div>
          ) : (
            wishlistedProducts.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                isWishlisted={true}
                isCompared={compareIds.includes(p.id)}
                onSelectProduct={onSelectProduct}
                onQuickAdd={onQuickAdd}
                onBuyNow={onBuyNow}
                onQuickView={onQuickView}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
              />
            ))
          )}
        </div>
      )}

      {tab === 'notifications' && (
        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="bg-white border border-[#E4E1DA] rounded-xl p-8 text-xs text-[#6B6760]">
              No order or promo alerts yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`border rounded-xl p-4 flex items-center justify-between gap-4 ${
                  n.read ? 'bg-white border-[#E4E1DA]' : 'bg-[#F2EFE9] border-[#111111]/30'
                }`}
              >
                <div className="text-xs space-y-0.5">
                  <p className="font-semibold text-[#111111]">{n.title}</p>
                  <p className="text-[#57534E]">{n.message}</p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={async () => {
                      await markNotificationRead(currentUser.uid, n.id);
                      setNotifications((prev) =>
                        prev.map((item) => (item.id === n.id ? { ...item, read: true } : item)),
                      );
                    }}
                    className="px-3 py-1.5 bg-white border border-[#E4E1DA] rounded-lg text-[11px] font-medium whitespace-nowrap"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-[#E4E1DA] rounded-xl p-6 max-w-xl space-y-4"
        >
          <h2 className="font-display text-lg font-bold text-[#111111]">Profile Preferences</h2>
          <div>
            <label className="block text-xs font-medium mb-1">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-3.5 py-2 text-sm bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
            />
          </div>
          <label className="flex items-start gap-2.5 text-xs text-[#57534E] cursor-pointer">
            <input
              type="checkbox"
              checked={marketingConsent}
              onChange={(e) => setMarketingConsent(e.target.checked)}
              className="mt-0.5 rounded"
            />
            <span>Receive email reminders for restocks, wishlist items, and drop launches.</span>
          </label>
          <div className="pt-2 flex items-center justify-between gap-4">
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium rounded-lg"
            >
              Save Changes
            </button>
            <a
              href="https://myaccount.google.com/security"
              target="_blank"
              rel="noreferrer"
              className="text-xs text-[#57534E] underline"
            >
              Password &amp; Google Security
            </a>
          </div>
          {profileSavedMsg && <p className="text-xs text-[#166534] font-medium">{profileSavedMsg}</p>}
        </form>
      )}

      {/* Return/Exchange Request Modal */}
      {returnTargetOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleReturnSubmit}
            className="bg-white border border-[#E4E1DA] rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold">
              Return / Exchange for {returnTargetOrder.orderNumber}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {(['exchange', 'return'] as const).map((rt) => (
                <button
                  key={rt}
                  type="button"
                  onClick={() => setReturnType(rt)}
                  className={`py-2 text-xs font-medium rounded-lg border capitalize ${
                    returnType === rt
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-[#FAF9F6] border-[#E4E1DA]'
                  }`}
                >
                  {rt}
                </button>
              ))}
            </div>
            <select
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
            >
              <option>Size does not fit</option>
              <option>Color / fit different than expected</option>
              <option>Damaged or defective piece</option>
              <option>Changed mind</option>
            </select>
            <textarea
              rows={3}
              value={returnDetails}
              onChange={(e) => setReturnDetails(e.target.value)}
              placeholder="Optional pickup notes or desired replacement size..."
              className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturnTargetOrder(null)}
                className="px-4 py-2 border border-[#E4E1DA] text-xs rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#111111] text-white text-xs font-medium rounded-lg"
              >
                Submit Request
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
};
