import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { GitCompareArrows, X } from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  checkIsUserAdmin,
  ensureUserAccount,
  fetchStorefrontCatalog,
  fetchUserWishlistIds,
  saveAbandonedCartConsent,
  subscribeNewsletterFirestore,
  syncCartItemsToFirestore,
  toggleWishlistFirestore,
} from './lib/firestoreService';
import {
  AppView,
  CartItem,
  CmsPage,
  CmsPost,
  Coupon,
  FilterState,
  IntegrationHealth,
  Product,
  SiteConfig,
  UserAccount,
  UserPrivateProfile,
} from './types/ecommerce';
import { fetchPublicCmsData } from './lib/wpCmsApi';
import { INITIAL_COUPONS, INITIAL_PRODUCTS, INITIAL_SITE_CONFIG } from './data/seedCatalog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Homepage } from './components/Homepage';
import { CatalogPage } from './components/CatalogPage';
import { ProductDetailPage } from './components/ProductDetailPage';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutPage } from './components/CheckoutPage';
import { OrderTrackPage } from './components/OrderTrackPage';
import { AccountPage } from './components/AccountPage';
import { AdminDashboard } from './components/AdminDashboard';
import { Footer } from './components/Footer';
import { QuickViewModal } from './components/QuickViewModal';
import { CompareModal } from './components/CompareModal';
import { SizeGuideModal } from './components/SizeGuideModal';
import { CustomPageView, PostsListView } from './components/BlogAndPagesView';

const STORAGE_CART_KEY = 'dsh_cart_v1';
const STORAGE_WISHLIST_KEY = 'dsh_wishlist_v1';
const STORAGE_RECENT_KEY = 'dsh_recent_v1';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [sizeGuideGender, setSizeGuideGender] = useState<'men' | 'women' | 'unisex' | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string>('');

  // Auth & Profile State
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [privateProfile, setPrivateProfile] = useState<UserPrivateProfile | null>(null);

  // WP Admin session token (strictly in React memory, never localStorage)
  const [wpToken, setWpToken] = useState<string | null>(null);
  const [wpUsername, setWpUsername] = useState<string | null>(null);

  // CMS Content State (products added/edited/deleted via WP Admin, posts, pages)
  const [baseProducts, setBaseProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [cmsProducts, setCmsProducts] = useState<Product[]>([]);
  const [deletedProductIds, setDeletedProductIds] = useState<string[]>([]);
  const [cmsPosts, setCmsPosts] = useState<CmsPost[]>([]);
  const [cmsPages, setCmsPages] = useState<CmsPage[]>([]);
  const [selectedPostSlug, setSelectedPostSlug] = useState<string | null>(null);
  const [selectedPageSlug, setSelectedPageSlug] = useState<string | null>(null);

  // Merged live storefront products (CMS overrides base, deleted IDs hidden immediately)
  const products = React.useMemo(() => {
    const deletedSet = new Set(deletedProductIds);
    const map = new Map<string, Product>();
    baseProducts.forEach((p) => {
      if (!deletedSet.has(p.id)) map.set(p.id, p);
    });
    cmsProducts.forEach((p) => {
      if (!deletedSet.has(p.id)) map.set(p.id, p);
    });
    return Array.from(map.values());
  }, [baseProducts, cmsProducts, deletedProductIds]);

  const [coupons, setCoupons] = useState<Coupon[]>(INITIAL_COUPONS);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(INITIAL_SITE_CONFIG);
  const [integrationHealth, setIntegrationHealth] = useState<IntegrationHealth>({
    razorpay: false,
    razorpayWebhook: false,
    transactionalEmail: false,
    analytics: false,
    whatsappSupport: false,
  });

  // Cart, Wishlist, Recently Viewed
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CART_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_WISHLIST_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_RECENT_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [abandonedConsent, setAbandonedConsent] = useState(false);

  // Catalog Filters
  const [filters, setFilters] = useState<FilterState>({
    gender: 'all',
    category: '',
    size: '',
    color: '',
    collection: '',
    minPrice: 0,
    maxPrice: 5000,
    onlyNewArrivals: false,
    onlyBestSellers: false,
    inStockOnly: false,
    minDiscount: 0,
    minRating: 0,
    searchQuery: '',
    sortBy: 'newest',
  });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 2400);
  }, []);

  const loadCatalog = useCallback(async () => {
    const data = await fetchStorefrontCatalog();
    setBaseProducts(data.products);
    setCoupons(data.coupons);
    setSiteConfig(data.siteConfig);
  }, []);

  const loadCmsPublic = useCallback(async () => {
    try {
      const cms = await fetchPublicCmsData();
      setCmsProducts(cms.products || []);
      setDeletedProductIds(cms.deletedProductIds || []);
      setCmsPosts(cms.posts || []);
      setCmsPages(cms.pages || []);
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
    void loadCmsPublic();
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => {
        if (d?.integrations) setIntegrationHealth(d.integrations);
      })
      .catch(() => {});

    // Optional Google Analytics 4 initialization when configured
    const gaId = import.meta.env.VITE_GA_MEASUREMENT_ID;
    if (gaId && typeof document !== 'undefined') {
      const s = document.createElement('script');
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
      document.head.appendChild(s);
    }
  }, [loadCatalog, loadCmsPublic]);

  // URL Sync on initial load (supports /wp-admin, ?view=admin, ?view=posts, ?view=page&slug=...)
  useEffect(() => {
    if (window.location.pathname.replace(/\/+$/, '') === '/wp-admin') {
      setActiveView('admin');
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const v = params.get('view') as AppView | null;
    const g = params.get('gender');
    const slug = params.get('slug');
    if (v && ['home', 'catalog', 'product', 'checkout', 'account', 'track', 'admin', 'posts', 'page'].includes(v)) {
      setActiveView(v);
    }
    if (v === 'posts' && slug) setSelectedPostSlug(slug);
    if (v === 'page' && slug) setSelectedPageSlug(slug);
    if (g === 'men' || g === 'women') {
      setFilters((prev) => ({ ...prev, gender: g }));
    }
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthReady(true);
      if (user) {
        try {
          const [adminStatus, accountRes, wishIds] = await Promise.all([
            checkIsUserAdmin(user),
            ensureUserAccount(user),
            fetchUserWishlistIds(user.uid).catch(() => []),
          ]);
          setIsAdmin(adminStatus);
          setUserAccount(accountRes.account);
          setPrivateProfile(accountRes.privateProfile);
          if (wishIds.length > 0) {
            setWishlistIds((prev) => Array.from(new Set([...prev, ...wishIds])));
          }
        } catch {
          setIsAdmin(false);
        }
      } else {
        setIsAdmin(false);
        setUserAccount(null);
        setPrivateProfile(null);
      }
    });
    return unsub;
  }, []);

  // Persist localStorage cart, wishlist, recently viewed
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cartItems));
    } catch {
      // ignore storage quota
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WISHLIST_KEY, JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(recentlyViewedIds));
    } catch {
      // ignore
    }
  }, [recentlyViewedIds]);

  // Consent-gated abandoned cart sync for signed-in users
  useEffect(() => {
    if (!authReady || !currentUser || !abandonedConsent) return;
    const subtotal = cartItems.reduce((s, i) => s + i.price * i.quantity, 0);
    const timer = setTimeout(() => {
      void saveAbandonedCartConsent(
        currentUser.uid,
        currentUser.email || '',
        cartItems.reduce((s, i) => s + i.quantity, 0),
        subtotal,
      ).catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [authReady, currentUser, abandonedConsent, cartItems]);

  const navigateTo = (view: AppView, gender?: 'all' | 'men' | 'women', category?: string) => {
    setActiveView(view);
    if (view === 'posts') setSelectedPostSlug(null);
    if (gender !== undefined || category !== undefined) {
      setFilters((prev) => ({
        ...prev,
        gender: gender ?? prev.gender,
        category: category ?? '',
      }));
    }
    const url = new URL(window.location.href);
    if (view === 'admin') {
      url.pathname = '/wp-admin';
      url.searchParams.delete('view');
      url.searchParams.delete('gender');
      url.searchParams.delete('slug');
    } else {
      url.pathname = '/';
      url.searchParams.set('view', view);
      if (gender && gender !== 'all') url.searchParams.set('gender', gender);
      else url.searchParams.delete('gender');
      if (view !== 'page' && view !== 'posts') url.searchParams.delete('slug');
    }
    window.history.replaceState({}, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPost = (slug: string) => {
    setSelectedPostSlug(slug);
    setActiveView('posts');
    const url = new URL(window.location.href);
    url.pathname = '/';
    url.searchParams.set('view', 'posts');
    url.searchParams.set('slug', slug);
    window.history.replaceState({}, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPage = (slug: string) => {
    setSelectedPageSlug(slug);
    setActiveView('page');
    const url = new URL(window.location.href);
    url.pathname = '/';
    url.searchParams.set('view', 'page');
    url.searchParams.set('slug', slug);
    window.history.replaceState({}, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectProduct = (product: Product) => {
    setSelectedProduct(product);
    setActiveView('product');
    setRecentlyViewedIds((prev) => [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 6));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = (
    product: Product,
    size: string,
    color: string,
    quantity = 1,
    colorHex?: string,
  ) => {
    const key = `${product.id}_${size}_${color}`;
    setCartItems((prev) => {
      const existing = prev.find((i) => i.id === key);
      const next = existing
        ? prev.map((i) =>
            i.id === key ? { ...i, quantity: Math.min(20, i.quantity + quantity) } : i,
          )
        : [
            ...prev,
            {
              id: key,
              productId: product.id,
              productName: product.name,
              size,
              color,
              quantity,
              price: product.discountPrice,
              originalPrice: product.price,
              image: product.images[0],
              visualKey: product.visualKey,
              colorHex,
            },
          ];
      if (currentUser) {
        void syncCartItemsToFirestore(currentUser.uid, next).catch(() => {});
      }
      return next;
    });
    showToast(`Added ${product.name} (${size}) to Bag`);
    setCartOpen(true);
  };

  const handleBuyNow = (
    product: Product,
    size: string,
    color: string,
    quantity = 1,
    colorHex?: string,
  ) => {
    const key = `${product.id}_${size}_${color}`;
    setCartItems((prev) => {
      const existing = prev.find((i) => i.id === key);
      const next = existing
        ? prev.map((i) =>
            i.id === key ? { ...i, quantity: Math.min(20, i.quantity + quantity) } : i,
          )
        : [
            ...prev,
            {
              id: key,
              productId: product.id,
              productName: product.name,
              size,
              color,
              quantity,
              price: product.discountPrice,
              originalPrice: product.price,
              image: product.images[0],
              visualKey: product.visualKey,
              colorHex,
            },
          ];
      return next;
    });
    setCartOpen(false);
    navigateTo('checkout');
  };

  const handleUpdateCartQuantity = (itemId: string, delta: number) => {
    setCartItems((prev) => {
      const next = prev
        .map((it) => (it.id === itemId ? { ...it, quantity: it.quantity + delta } : it))
        .filter((it) => it.quantity > 0);
      if (currentUser) {
        void syncCartItemsToFirestore(currentUser.uid, next).catch(() => {});
      }
      return next;
    });
  };

  const handleUpdateCartVariant = (
    itemId: string,
    newSize: string,
    newColor: string,
    colorHex?: string,
  ) => {
    setCartItems((prev) => {
      const next = prev.map((it) =>
        it.id === itemId
          ? {
              ...it,
              id: `${it.productId}_${newSize}_${newColor}`,
              size: newSize,
              color: newColor,
              colorHex: colorHex || it.colorHex,
            }
          : it,
      );
      if (currentUser) {
        void syncCartItemsToFirestore(currentUser.uid, next).catch(() => {});
      }
      return next;
    });
  };

  const handleRemoveCartItem = (itemId: string) => {
    setCartItems((prev) => {
      const next = prev.filter((it) => it.id !== itemId);
      if (currentUser) {
        void syncCartItemsToFirestore(currentUser.uid, next).catch(() => {});
      }
      return next;
    });
  };

  const handleToggleWishlist = (productId: string) => {
    const exists = wishlistIds.includes(productId);
    setWishlistIds((prev) =>
      exists ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
    if (currentUser) {
      void toggleWishlistFirestore(currentUser.uid, productId, !exists).catch(() => {});
    }
    showToast(exists ? 'Removed from Wishlist' : 'Saved to Wishlist');
  };

  const handleSaveForLater = (item: CartItem) => {
    handleRemoveCartItem(item.id);
    if (!wishlistIds.includes(item.productId)) {
      setWishlistIds((prev) => [...prev, item.productId]);
      if (currentUser) {
        void toggleWishlistFirestore(currentUser.uid, item.productId, true).catch(() => {});
      }
    }
    showToast(`Saved ${item.productName} for later`);
  };

  const handleMoveSavedToBag = (product: Product) => {
    const defaultSize = product.sizes[1] || product.sizes[0] || 'M';
    const defaultColor = product.colors[0];
    handleAddToCart(
      product,
      defaultSize,
      defaultColor?.name || 'Standard',
      1,
      defaultColor?.hex,
    );
  };

  const handleQuickView = (product: Product) => {
    setQuickViewProduct(product);
    setRecentlyViewedIds((prev) => [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 6));
  };

  const handleToggleCompare = (product: Product) => {
    setCompareIds((prev) => {
      if (prev.includes(product.id)) {
        const next = prev.filter((id) => id !== product.id);
        showToast('Removed from Compare');
        return next;
      }
      if (prev.length >= 4) {
        showToast('You can compare up to 4 styles at once');
        return prev;
      }
      const next = [...prev, product.id];
      showToast(`Added to Compare (${next.length}/4)`);
      return next;
    });
  };

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in to DEVRAJ STYLE HUB');
    } catch {
      showToast('Sign-in was cancelled or blocked by popup settings.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Signed out safely');
    navigateTo('home');
  };

  const handleSubscribeNewsletter = async (email: string) => {
    await subscribeNewsletterFirestore(email, 'homepage');
    try {
      await fetch('/api/notifications/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          eventType: 'newsletter',
          summary: 'Welcome to DEVRAJ STYLE HUB! Use code WELCOME10 for 10% off your first order.',
        }),
      });
    } catch {
      // non-blocking
    }
  };

  const recentlyViewedProducts = recentlyViewedIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  const cartCount = cartItems.reduce((sum, it) => sum + it.quantity, 0);

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#111111]">
        {activeView !== 'admin' && (
          <Navbar
            activeView={activeView}
            activeGender={filters.gender}
            cartCount={cartCount}
            siteConfig={siteConfig}
            isAdmin={Boolean(isAdmin || wpToken)}
            onNavigate={navigateTo}
            onOpenCart={() => setCartOpen(true)}
          />
        )}

        <div className="flex-1">
          {activeView === 'home' && (
            <Homepage
              products={products}
              recentlyViewed={recentlyViewedProducts}
              wishlistIds={wishlistIds}
              compareIds={compareIds}
              siteConfig={siteConfig}
              onNavigate={navigateTo}
              onSearchSubmit={(query) => {
                setFilters((prev) => ({ ...prev, searchQuery: query }));
                navigateTo('catalog', 'all');
              }}
              onSelectProduct={handleSelectProduct}
              onQuickAdd={(p, s, c, hex) => handleAddToCart(p, s, c, 1, hex)}
              onBuyNow={(p, s, c, hex) => handleBuyNow(p, s, c, 1, hex)}
              onQuickView={handleQuickView}
              onToggleWishlist={handleToggleWishlist}
              onToggleCompare={handleToggleCompare}
              onSubscribeNewsletter={handleSubscribeNewsletter}
            />
          )}

          {activeView === 'catalog' && (
            <CatalogPage
              products={products}
              recentlyViewed={recentlyViewedProducts}
              wishlistIds={wishlistIds}
              compareIds={compareIds}
              filters={filters}
              onChangeFilters={setFilters}
              onSelectProduct={handleSelectProduct}
              onQuickAdd={(p, s, c, hex) => handleAddToCart(p, s, c, 1, hex)}
              onBuyNow={(p, s, c, hex) => handleBuyNow(p, s, c, 1, hex)}
              onQuickView={handleQuickView}
              onToggleWishlist={handleToggleWishlist}
              onToggleCompare={handleToggleCompare}
              onOpenSizeGuide={(g) => setSizeGuideGender(g)}
            />
          )}

          {activeView === 'product' && selectedProduct && (
            <ProductDetailPage
              product={selectedProduct}
              allProducts={products}
              recentlyViewed={recentlyViewedProducts}
              wishlistIds={wishlistIds}
              compareIds={compareIds}
              currentUser={currentUser}
              onBack={() => navigateTo('catalog')}
              onSelectProduct={handleSelectProduct}
              onAddToCart={handleAddToCart}
              onBuyNow={handleBuyNow}
              onQuickView={handleQuickView}
              onToggleWishlist={handleToggleWishlist}
              onToggleCompare={handleToggleCompare}
              onOpenSizeGuide={(g) => setSizeGuideGender(g)}
              onSignInPrompt={handleSignIn}
            />
          )}

          {activeView === 'checkout' && (
            <CheckoutPage
              items={cartItems}
              coupons={coupons}
              siteConfig={siteConfig}
              appliedCouponCode={appliedCouponCode}
              currentUser={currentUser}
              integrationHealth={integrationHealth}
              onApplyCoupon={setAppliedCouponCode}
              onBackToStore={() => navigateTo('catalog')}
              onOrderCompleted={(_order, _isGuest) => {
                setCartItems([]);
                setAppliedCouponCode('');
                if (currentUser) {
                  void syncCartItemsToFirestore(currentUser.uid, []).catch(() => {});
                }
              }}
              onSignInPrompt={handleSignIn}
            />
          )}

          {activeView === 'track' && <OrderTrackPage />}

          {activeView === 'account' && (
            <AccountPage
              currentUser={currentUser}
              userAccount={userAccount}
              privateProfile={privateProfile}
              products={products}
              wishlistIds={wishlistIds}
              compareIds={compareIds}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onSelectProduct={handleSelectProduct}
              onQuickAdd={(p, s, c, hex) => handleAddToCart(p, s, c, 1, hex)}
              onBuyNow={(p, s, c, hex) => handleBuyNow(p, s, c, 1, hex)}
              onQuickView={handleQuickView}
              onToggleWishlist={handleToggleWishlist}
              onToggleCompare={handleToggleCompare}
              onProfileUpdated={async () => {
                if (currentUser) {
                  const res = await ensureUserAccount(currentUser);
                  setUserAccount(res.account);
                  setPrivateProfile(res.privateProfile);
                }
              }}
            />
          )}

          {activeView === 'posts' && (
            <PostsListView
              posts={cmsPosts}
              initialSlug={selectedPostSlug}
              onBackToHome={() => navigateTo('home')}
              onShopNow={() => navigateTo('catalog', 'all')}
            />
          )}

          {activeView === 'page' && (
            <CustomPageView
              page={cmsPages.find((pg) => pg.slug === selectedPageSlug) || null}
              onBackToHome={() => navigateTo('home')}
              onShopNow={() => navigateTo('catalog', 'all')}
            />
          )}

          {activeView === 'admin' && (
            <AdminDashboard
              currentUser={currentUser}
              isAdmin={isAdmin}
              wpToken={wpToken}
              wpUsername={wpUsername}
              onWpAuthChange={(token, username) => {
                setWpToken(token);
                setWpUsername(username);
              }}
              products={products}
              coupons={coupons}
              siteConfig={siteConfig}
              cmsPosts={cmsPosts}
              cmsPages={cmsPages}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onRefreshCatalog={loadCatalog}
              onRefreshCms={loadCmsPublic}
              onVisitSite={() => navigateTo('home')}
              onOpenPost={handleOpenPost}
              onOpenPage={handleOpenPage}
            />
          )}
        </div>

        {activeView !== 'admin' && (
          <Footer
            cmsPages={cmsPages}
            onNavigate={navigateTo}
            onOpenPage={handleOpenPage}
            onOpenPolicyModal={() => setPolicyModalOpen(true)}
          />
        )}

        <CartDrawer
          open={cartOpen}
          items={cartItems}
          products={products}
          wishlistIds={wishlistIds}
          coupons={coupons}
          siteConfig={siteConfig}
          appliedCouponCode={appliedCouponCode}
          abandonedConsent={abandonedConsent}
          isSignedIn={Boolean(currentUser)}
          onClose={() => setCartOpen(false)}
          onUpdateQuantity={handleUpdateCartQuantity}
          onUpdateVariant={handleUpdateCartVariant}
          onRemoveItem={handleRemoveCartItem}
          onSaveForLater={handleSaveForLater}
          onMoveSavedToBag={handleMoveSavedToBag}
          onRemoveSaved={handleToggleWishlist}
          onApplyCoupon={setAppliedCouponCode}
          onToggleAbandonedConsent={setAbandonedConsent}
          onProceedToCheckout={() => {
            setCartOpen(false);
            navigateTo('checkout');
          }}
        />

        <QuickViewModal
          product={quickViewProduct}
          isWishlisted={quickViewProduct ? wishlistIds.includes(quickViewProduct.id) : false}
          isCompared={quickViewProduct ? compareIds.includes(quickViewProduct.id) : false}
          onClose={() => setQuickViewProduct(null)}
          onAddToCart={handleAddToCart}
          onBuyNow={handleBuyNow}
          onToggleWishlist={handleToggleWishlist}
          onToggleCompare={handleToggleCompare}
          onOpenSizeGuide={(g) => setSizeGuideGender(g)}
          onViewFullDetails={handleSelectProduct}
        />

        <CompareModal
          open={compareOpen}
          products={compareIds
            .map((id) => products.find((p) => p.id === id))
            .filter((p): p is Product => Boolean(p))}
          onClose={() => setCompareOpen(false)}
          onRemoveProduct={(pid) => setCompareIds((prev) => prev.filter((id) => id !== pid))}
          onSelectProduct={handleSelectProduct}
          onAddToCart={(p, s, c, hex) => handleAddToCart(p, s, c, 1, hex)}
          onBuyNow={(p, s, c, hex) => handleBuyNow(p, s, c, 1, hex)}
        />

        <SizeGuideModal
          open={Boolean(sizeGuideGender)}
          initialGender={sizeGuideGender || 'men'}
          onClose={() => setSizeGuideGender(null)}
        />

        {/* Floating Compare Tray */}
        {compareIds.length > 0 && !compareOpen && (
          <div
            className={`fixed left-4 z-30 bg-white border border-[#111111] rounded-xl px-4 py-2.5 shadow-lg flex items-center gap-3 ${
              activeView === 'product' ? 'bottom-16 lg:bottom-5' : 'bottom-5'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-[#111111]">
              <GitCompareArrows className="w-4 h-4" />
              <span className="tabular-nums whitespace-nowrap">Compare ({compareIds.length}/4)</span>
            </div>
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="px-3 py-1.5 bg-[#111111] text-white text-xs font-medium rounded-lg hover:bg-[#27272A] whitespace-nowrap"
            >
              View Table
            </button>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              aria-label="Clear compare list"
              className="text-xs text-[#6B6760] hover:text-[#111111]"
            >
              Clear
            </button>
          </div>
        )}

        {/* Return & Exchange Policy Modal */}
        {policyModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white border border-[#E4E1DA] rounded-2xl max-w-lg w-full p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3">
                <h2 className="font-display text-lg font-bold">7-Day Return &amp; Exchange Policy</h2>
                <button
                  type="button"
                  onClick={() => setPolicyModalOpen(false)}
                  className="p-1.5 rounded-lg border border-[#E4E1DA]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2.5 text-xs text-[#57534E] leading-relaxed">
                <p>
                  <strong className="text-[#111111]">Easy 7-Day Window:</strong> Request a size exchange or full refund within 7 days of delivery directly from your Customer Account.
                </p>
                <p>
                  <strong className="text-[#111111]">Condition:</strong> Items must be unworn, unwashed, with original price tags and barcode packaging intact.
                </p>
                <p>
                  <strong className="text-[#111111]">Refund Speed:</strong> Prepaid Razorpay orders refund to your original UPI/card within 3–5 business days after pickup verification. COD orders refund via instant bank/UPI link.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#111111] text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg">
            {toastMessage}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
