import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Gauge,
  Image as ImageIcon,
  Layers,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Pencil,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  CmsPage,
  CmsPost,
  Coupon,
  MediaItem,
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
  upsertCouponAdmin,
  upsertProductAdmin,
} from '../lib/firestoreService';
import {
  changeWpAdminPassword,
  deleteWpMedia,
  deleteWpPage,
  deleteWpPost,
  deleteWpProduct,
  fetchWpAdminState,
  fetchWpAuthStatus,
  isSafeMediaUrl,
  loginWpAdmin,
  logoutWpAdmin,
  saveWpPage,
  saveWpPost,
  saveWpProduct,
  setupWpAdminPassword,
  uploadWpMediaFile,
  WpAuthStatus,
} from '../lib/wpCmsApi';
import { formatINR } from '../lib/validation';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../lib/firebase';

type WpSection =
  | 'dashboard'
  | 'posts'
  | 'media'
  | 'pages'
  | 'products'
  | 'orders'
  | 'customers'
  | 'marketing'
  | 'reports'
  | 'settings';

interface AdminDashboardProps {
  currentUser: User | null;
  isAdmin: boolean;
  wpToken: string | null;
  wpUsername: string | null;
  onWpAuthChange: (token: string | null, username: string | null) => void;
  products: Product[];
  coupons: Coupon[];
  siteConfig: SiteConfig;
  cmsPosts: CmsPost[];
  cmsPages: CmsPage[];
  onSignIn: () => void;
  onSignOut: () => void;
  onRefreshCatalog: () => Promise<void>;
  onRefreshCms: () => Promise<void>;
  onVisitSite: () => void;
  onOpenPost: (slug: string) => void;
  onOpenPage: (slug: string) => void;
}

const MEN_CATEGORIES = ['T-Shirts', 'Shirts', 'Jeans', 'Trousers', 'Hoodies', 'Jackets', 'Casual Wear'];
const WOMEN_CATEGORIES = ['Tops', 'Dresses', 'Jeans', 'Co-ord Sets', 'Shirts', 'Western Wear', 'Casual Wear'];
const DEFAULT_HERO_IMG = '/src/assets/images/mens_oversized_hoodie_1797231166034.jpg';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentUser,
  isAdmin,
  wpToken,
  wpUsername,
  onWpAuthChange,
  products,
  coupons,
  siteConfig,
  cmsPosts,
  cmsPages,
  onSignIn,
  onSignOut,
  onRefreshCatalog,
  onRefreshCms,
  onVisitSite,
  onOpenPost,
  onOpenPage,
}) => {
  const [section, setSection] = useState<WpSection>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [newMenuOpen, setNewMenuOpen] = useState(false);

  // WP Auth status & Login form
  const [authStatus, setAuthStatus] = useState<WpAuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [loginUsername, setLoginUsername] = useState('admin');
  const [loginPassword, setLoginPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // CMS Data (from /api/wp/state)
  const [adminPosts, setAdminPosts] = useState<CmsPost[]>(cmsPosts);
  const [adminPages, setAdminPages] = useState<CmsPage[]>(cmsPages);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [cmsLoading, setCmsLoading] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Media Picker Modal
  const [mediaPickerTarget, setMediaPickerTarget] = useState<'product' | 'post' | 'page' | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [copiedMediaId, setCopiedMediaId] = useState<string | null>(null);

  // Firestore Admin Data
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<UserAccount[]>([]);
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [subscribers, setSubscribers] = useState<Array<{ id: string; email: string; source: string; subscribedAt: string }>>([]);
  const [loadingFirestore, setLoadingFirestore] = useState(false);
  const [selectedCustomerUid, setSelectedCustomerUid] = useState<string | null>(null);

  // Dashboard Quick Draft
  const [quickDraftTitle, setQuickDraftTitle] = useState('');
  const [quickDraftContent, setQuickDraftContent] = useState('');

  // Products Form & Filter
  const [prodSearch, setProdSearch] = useState('');
  const [showProdForm, setShowProdForm] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodBrand, setProdBrand] = useState('Devraj Core');
  const [prodGender, setProdGender] = useState<'men' | 'women' | 'unisex'>('men');
  const [prodCategory, setProdCategory] = useState('Hoodies');
  const [prodCollection, setProdCollection] = useState('Drop 04 Utility');
  const [prodPrice, setProdPrice] = useState(2499);
  const [prodDiscountPrice, setProdDiscountPrice] = useState(1999);
  const [prodStock, setProdStock] = useState(25);
  const [prodImage, setProdImage] = useState(DEFAULT_HERO_IMG);
  const [prodExtraImages, setProdExtraImages] = useState('');
  const [prodSizes, setProdSizes] = useState('S, M, L, XL');
  const [prodColors, setProdColors] = useState('Obsidian:#18181B, Warm Sand:#D6C7B2');
  const [prodDesc, setProdDesc] = useState('');
  const [prodIsNew, setProdIsNew] = useState(true);
  const [prodIsBestSeller, setProdIsBestSeller] = useState(false);
  const [prodIsTrending, setProdIsTrending] = useState(true);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);

  // Posts Form & Filter
  const [postSearch, setPostSearch] = useState('');
  const [showPostForm, setShowPostForm] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postTitle, setPostTitle] = useState('');
  const [postSlug, setPostSlug] = useState('');
  const [postCategory, setPostCategory] = useState('Style Guide');
  const [postAuthor, setPostAuthor] = useState('Devraj Editorial');
  const [postExcerpt, setPostExcerpt] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postImage, setPostImage] = useState('');
  const [postStatus, setPostStatus] = useState<'published' | 'draft'>('published');
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const postContentRef = useRef<HTMLTextAreaElement | null>(null);

  // Pages Form
  const [showPageForm, setShowPageForm] = useState(false);
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [pageTitle, setPageTitle] = useState('');
  const [pageSlug, setPageSlug] = useState('');
  const [pageContent, setPageContent] = useState('');
  const [pageImage, setPageImage] = useState('');
  const [pageStatus, setPageStatus] = useState<'published' | 'draft'>('published');
  const [pageShowInFooter, setPageShowInFooter] = useState(true);
  const [confirmDeletePageId, setConfirmDeletePageId] = useState<string | null>(null);

  // Coupons Form
  const [coupCode, setCoupCode] = useState('');
  const [coupPercent, setCoupPercent] = useState(15);
  const [coupMin, setCoupMin] = useState(1499);
  const [coupMax, setCoupMax] = useState(600);
  const [coupExpiry, setCoupExpiry] = useState('2027-12-31');

  // Site Config Form
  const [bannerText, setBannerText] = useState(siteConfig.promoBannerText);
  const [bannerActive, setBannerActive] = useState(siteConfig.promoBannerActive);
  const [freeShip, setFreeShip] = useState(siteConfig.freeShippingThreshold);
  const [codEnabled, setCodEnabled] = useState(siteConfig.codEnabled);
  const [heroHeadline, setHeroHeadline] = useState(siteConfig.heroHeadline || 'Wear Your Vibe. Own Your Style.');

  // Password Change Form
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newPassConfirm, setNewPassConfirm] = useState('');

  const isWpAuthenticated = Boolean(wpToken || isAdmin);

  const showNotice = useCallback((type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4500);
  }, []);

  const getActiveBearerToken = useCallback(async (): Promise<string | null> => {
    if (wpToken) return wpToken;
    if (currentUser && isAdmin) {
      return currentUser.getIdToken();
    }
    return null;
  }, [wpToken, currentUser, isAdmin]);

  const checkAuthStatus = useCallback(async () => {
    setAuthLoading(true);
    try {
      const token = await getActiveBearerToken();
      const status = await fetchWpAuthStatus(token);
      setAuthStatus(status);
    } catch {
      setAuthStatus({
        envConfigured: false,
        passwordClaimed: false,
        authenticated: false,
        username: null,
        method: null,
      });
    } finally {
      setAuthLoading(false);
    }
  }, [getActiveBearerToken]);

  useEffect(() => {
    void checkAuthStatus();
  }, [checkAuthStatus]);

  const loadWpCmsState = useCallback(async () => {
    const token = await getActiveBearerToken();
    if (!token) return;
    setCmsLoading(true);
    try {
      const state = await fetchWpAdminState(token);
      setAdminPosts(state.posts);
      setAdminPages(state.pages);
      setMediaItems(state.media);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not load WP Admin content.');
    } finally {
      setCmsLoading(false);
    }
  }, [getActiveBearerToken, showNotice]);

  const loadFirestoreData = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingFirestore(true);
    try {
      const data = await fetchAdminDashboardData();
      setOrders(data.orders);
      setCustomers(data.customers);
      setReturns(data.returns);
      setSubscribers(data.subscribers);
    } catch {
      // ignore if Firebase admin not signed in
    } finally {
      setLoadingFirestore(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isWpAuthenticated) {
      void loadWpCmsState();
    }
  }, [isWpAuthenticated, loadWpCmsState]);

  useEffect(() => {
    if (isAdmin) {
      void loadFirestoreData();
    }
  }, [isAdmin, loadFirestoreData]);

  useEffect(() => {
    setBannerText(siteConfig.promoBannerText);
    setBannerActive(siteConfig.promoBannerActive);
    setFreeShip(siteConfig.freeShippingThreshold);
    setCodEnabled(siteConfig.codEnabled);
    setHeroHeadline(siteConfig.heroHeadline || 'Wear Your Vibe. Own Your Style.');
  }, [siteConfig]);

  // Derived Metrics
  const lowStockProducts = useMemo(() => products.filter((p) => p.totalStock <= 8), [products]);
  const totalSales = useMemo(
    () => orders.filter((o) => o.orderStatus !== 'cancelled').reduce((s, o) => s + o.totalAmount, 0),
    [orders],
  );
  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => ['placed', 'confirmed', 'packed', 'shipped'].includes(o.orderStatus)).length,
    [orders],
  );
  const deliveredOrdersCount = useMemo(
    () => orders.filter((o) => o.orderStatus === 'delivered').length,
    [orders],
  );
  const revenueByDate = useMemo(() => {
    const map = new Map<string, number>();
    orders
      .filter((o) => o.orderStatus !== 'cancelled')
      .forEach((o) => {
        const d = o.createdAt.slice(0, 10);
        map.set(d, (map.get(d) || 0) + o.totalAmount);
      });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0])).slice(-7);
  }, [orders]);
  const maxDailyRev = Math.max(1, ...revenueByDate.map(([, v]) => v));

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.gender.toLowerCase().includes(q),
    );
  }, [products, prodSearch]);

  const filteredPosts = useMemo(() => {
    const q = postSearch.trim().toLowerCase();
    if (!q) return adminPosts;
    return adminPosts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.status.toLowerCase().includes(q),
    );
  }, [adminPosts, postSearch]);

  // Auth Handlers
  const handlePasswordSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (loginPassword.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }
    if (loginPassword !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await setupWpAdminPassword(loginUsername.trim() || 'admin', loginPassword);
      onWpAuthChange(res.token, res.username);
      setLoginPassword('');
      setConfirmPassword('');
      showNotice('ok', 'WP Admin password created. Welcome to your dashboard!');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await loginWpAdmin(loginUsername.trim() || 'admin', loginPassword);
      onWpAuthChange(res.token, res.username);
      setLoginPassword('');
      showNotice('ok', `Logged in as ${res.username}.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Incorrect username or password.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (wpToken) {
      await logoutWpAdmin(wpToken);
      onWpAuthChange(null, null);
    }
    if (currentUser && isAdmin) {
      onSignOut();
    }
    setNotice(null);
    await checkAuthStatus();
  };

  // Media Upload Handler
  const handleUploadImage = async (
    file: File,
    target?: 'product' | 'post' | 'page',
  ) => {
    const token = await getActiveBearerToken();
    if (!token) {
      showNotice('err', 'Please log in to WP Admin first.');
      return;
    }
    setUploadingMedia(true);
    try {
      const uploaded = await uploadWpMediaFile(token, file);
      setMediaItems((prev) => [uploaded, ...prev]);
      if (target === 'product') setProdImage(uploaded.url);
      if (target === 'post') setPostImage(uploaded.url);
      if (target === 'page') setPageImage(uploaded.url);
      showNotice('ok', `Photo uploaded: ${uploaded.name}`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleDeleteMediaItem = async (id: string) => {
    const token = await getActiveBearerToken();
    if (!token) return;
    try {
      await deleteWpMedia(token, id);
      setMediaItems((prev) => prev.filter((m) => m.id !== id));
      showNotice('ok', 'Media file deleted.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not delete photo.');
    }
  };

  const handleCopyMediaUrl = (item: MediaItem) => {
    const abs = item.url.startsWith('/') ? `${window.location.origin}${item.url}` : item.url;
    navigator.clipboard?.writeText(abs).catch(() => {});
    setCopiedMediaId(item.id);
    setTimeout(() => setCopiedMediaId(null), 1600);
  };

  // Product Form Helpers
  const resetProductForm = () => {
    setEditingProductId(null);
    setProdName('');
    setProdBrand('Devraj Core');
    setProdGender('men');
    setProdCategory('Hoodies');
    setProdCollection('Drop 04 Utility');
    setProdPrice(2499);
    setProdDiscountPrice(1999);
    setProdStock(25);
    setProdImage(DEFAULT_HERO_IMG);
    setProdExtraImages('');
    setProdSizes('S, M, L, XL');
    setProdColors('Obsidian:#18181B, Warm Sand:#D6C7B2');
    setProdDesc('');
    setProdIsNew(true);
    setProdIsBestSeller(false);
    setProdIsTrending(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setProdName(p.name);
    setProdBrand(p.brand || 'Devraj Core');
    setProdGender(p.gender);
    setProdCategory(p.category);
    setProdCollection(p.collection);
    setProdPrice(p.price);
    setProdDiscountPrice(p.discountPrice);
    setProdStock(p.totalStock);
    setProdImage(p.images[0] || DEFAULT_HERO_IMG);
    setProdExtraImages(p.images.slice(1).join(', '));
    setProdSizes(p.sizes.join(', '));
    setProdColors(p.colors.map((c) => `${c.name}:${c.hex}`).join(', '));
    setProdDesc(p.description);
    setProdIsNew(p.isNewArrival);
    setProdIsBestSeller(p.isBestSeller);
    setProdIsTrending(p.isTrending);
    setShowProdForm(true);
    setSection('products');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getActiveBearerToken();
    if (!token) return;
    if (!prodName.trim() || prodPrice <= 0 || prodDiscountPrice <= 0) {
      showNotice('err', 'Please enter valid product name, MRP, and sale price.');
      return;
    }

    const sizes = prodSizes.split(',').map((s) => s.trim()).filter(Boolean);
    const colors = prodColors
      .split(',')
      .map((pair) => {
        const [name, hex] = pair.split(':').map((x) => x.trim());
        if (!name) return null;
        return { name, hex: hex && /^#[0-9a-fA-F]{3,8}$/.test(hex) ? hex : '#18181B' };
      })
      .filter((c): c is { name: string; hex: string } => Boolean(c));

    const extraImgs = prodExtraImages
      .split(',')
      .map((s) => s.trim())
      .filter((s) => isSafeMediaUrl(s));
    const allImgs = [prodImage.trim(), ...extraImgs].filter((s) => isSafeMediaUrl(s));

    try {
      const saved = await saveWpProduct(token, {
        id: editingProductId || `prod_${Date.now()}`,
        name: prodName.trim(),
        brand: prodBrand.trim() || 'Devraj Core',
        gender: prodGender,
        category: prodCategory,
        collection: prodCollection.trim() || 'Drop 04 Utility',
        description: prodDesc.trim() || 'Contemporary Western fashion essential tailored for daily comfort.',
        price: Number(prodPrice),
        discountPrice: Math.min(Number(prodPrice), Number(prodDiscountPrice)),
        images: allImgs.length > 0 ? allImgs : [DEFAULT_HERO_IMG],
        colors: colors.length > 0 ? colors : [{ name: 'Obsidian', hex: '#18181B' }],
        sizes: sizes.length > 0 ? sizes : ['S', 'M', 'L', 'XL'],
        totalStock: Math.max(0, Number(prodStock)),
        isNewArrival: prodIsNew,
        isBestSeller: prodIsBestSeller,
        isTrending: prodIsTrending,
      });

      if (isAdmin) {
        await upsertProductAdmin(saved, !editingProductId).catch(() => {});
      }

      await Promise.all([onRefreshCms(), onRefreshCatalog()]);
      setShowProdForm(false);
      resetProductForm();
      showNotice('ok', editingProductId ? 'Product updated and live on store!' : 'New product published to store!');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to save product.');
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    const token = await getActiveBearerToken();
    if (!token) return;
    try {
      await deleteWpProduct(token, productId);
      if (isAdmin) {
        await deleteProductAdmin(productId).catch(() => {});
      }
      setConfirmDeleteProdId(null);
      await Promise.all([onRefreshCms(), onRefreshCatalog()]);
      showNotice('ok', 'Product permanently deleted from store.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to delete product.');
    }
  };

  // Post Form Helpers
  const resetPostForm = () => {
    setEditingPostId(null);
    setPostTitle('');
    setPostSlug('');
    setPostCategory('Style Guide');
    setPostAuthor(wpUsername || 'Devraj Editorial');
    setPostExcerpt('');
    setPostContent('');
    setPostImage('');
    setPostStatus('published');
  };

  const openEditPost = (post: CmsPost) => {
    setEditingPostId(post.id);
    setPostTitle(post.title);
    setPostSlug(post.slug);
    setPostCategory(post.category);
    setPostAuthor(post.author);
    setPostExcerpt(post.excerpt);
    setPostContent(post.content);
    setPostImage(post.featuredImage);
    setPostStatus(post.status);
    setShowPostForm(true);
    setSection('posts');
  };

  const insertFormatting = (prefix: string, suffix = '') => {
    const ta = postContentRef.current;
    if (!ta) {
      setPostContent((prev) => `${prev}\n${prefix}Text${suffix}`);
      return;
    }
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = postContent.slice(start, end) || 'Text';
    const next = postContent.slice(0, start) + prefix + selected + suffix + postContent.slice(end);
    setPostContent(next);
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    }, 0);
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getActiveBearerToken();
    if (!token) return;
    try {
      const saved = await saveWpPost(token, {
        id: editingPostId || undefined,
        title: postTitle.trim(),
        slug: postSlug.trim() || undefined,
        category: postCategory.trim() || 'Style Guide',
        author: postAuthor.trim() || 'Devraj Editorial',
        excerpt: postExcerpt.trim(),
        content: postContent.trim(),
        featuredImage: postImage.trim(),
        status: postStatus,
      });
      setAdminPosts((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
      });
      await onRefreshCms();
      setShowPostForm(false);
      resetPostForm();
      showNotice('ok', saved.status === 'published' ? 'Post published live!' : 'Post saved as draft.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to save post.');
    }
  };

  const handleDeletePost = async (id: string) => {
    const token = await getActiveBearerToken();
    if (!token) return;
    try {
      await deleteWpPost(token, id);
      setAdminPosts((prev) => prev.filter((p) => p.id !== id));
      setConfirmDeletePostId(null);
      await onRefreshCms();
      showNotice('ok', 'Post deleted.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to delete post.');
    }
  };

  const handleQuickDraftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickDraftTitle.trim() || !quickDraftContent.trim()) return;
    const token = await getActiveBearerToken();
    if (!token) return;
    try {
      const saved = await saveWpPost(token, {
        title: quickDraftTitle.trim(),
        content: quickDraftContent.trim(),
        excerpt: quickDraftContent.trim().slice(0, 120),
        status: 'draft',
        category: 'Style Guide',
        author: wpUsername || 'Admin',
      });
      setAdminPosts((prev) => [saved, ...prev]);
      setQuickDraftTitle('');
      setQuickDraftContent('');
      showNotice('ok', 'Quick draft saved to Posts.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not save draft.');
    }
  };

  // Page Form Helpers
  const resetPageForm = () => {
    setEditingPageId(null);
    setPageTitle('');
    setPageSlug('');
    setPageContent('');
    setPageImage('');
    setPageStatus('published');
    setPageShowInFooter(true);
  };

  const openEditPage = (page: CmsPage) => {
    setEditingPageId(page.id);
    setPageTitle(page.title);
    setPageSlug(page.slug);
    setPageContent(page.content);
    setPageImage(page.featuredImage);
    setPageStatus(page.status);
    setPageShowInFooter(page.showInFooter);
    setShowPageForm(true);
    setSection('pages');
  };

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getActiveBearerToken();
    if (!token) return;
    try {
      const saved = await saveWpPage(token, {
        id: editingPageId || undefined,
        title: pageTitle.trim(),
        slug: pageSlug.trim() || undefined,
        content: pageContent.trim(),
        featuredImage: pageImage.trim(),
        status: pageStatus,
        showInFooter: pageShowInFooter,
      });
      setAdminPages((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
      });
      await onRefreshCms();
      setShowPageForm(false);
      resetPageForm();
      showNotice('ok', saved.status === 'published' ? 'Page published!' : 'Page saved as draft.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to save page.');
    }
  };

  const handleDeletePage = async (id: string) => {
    const token = await getActiveBearerToken();
    if (!token) return;
    try {
      await deleteWpPage(token, id);
      setAdminPages((prev) => prev.filter((p) => p.id !== id));
      setConfirmDeletePageId(null);
      await onRefreshCms();
      showNotice('ok', 'Page deleted.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to delete page.');
    }
  };

  // Password Change
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.length < 6) {
      showNotice('err', 'New password must be at least 6 characters.');
      return;
    }
    if (newPass !== newPassConfirm) {
      showNotice('err', 'New passwords do not match.');
      return;
    }
    try {
      const token = await getActiveBearerToken();
      const res = await changeWpAdminPassword(token, currPass, newPass);
      setCurrPass('');
      setNewPass('');
      setNewPassConfirm('');
      showNotice('ok', res.message || 'Password updated.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not change password.');
    }
  };

  // Export CSV
  const handleExportOrdersCsv = () => {
    const header = 'OrderNumber,Date,Customer,Email,Phone,Total,PaymentMethod,PaymentStatus,OrderStatus,Tracking\n';
    const rows = orders
      .map((o) =>
        [
          o.orderNumber,
          o.createdAt,
          `"${o.customerName.replace(/"/g, '""')}"`,
          o.customerEmail,
          o.customerPhone,
          o.totalAmount,
          o.paymentMethod,
          o.paymentStatus,
          o.orderStatus,
          o.trackingNumber || '',
        ].join(','),
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devraj-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // =========================================================================
  // 1) AUTHENTIC WORDPRESS-STYLE LOGIN SCREEN (wp-login.php)
  // =========================================================================
  if (!isWpAuthenticated) {
    const needsFirstRunSetup = Boolean(authStatus && !authStatus.envConfigured && !authStatus.passwordClaimed);

    return (
      <div className="min-h-[82vh] bg-[#F0F0F1] flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-[380px] space-y-5">
          {/* Brand Logo */}
          <div className="text-center space-y-2">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#1D2327] text-white flex items-center justify-center shadow-sm">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#1D2327] tracking-tight">
              DEVRAJ STYLE HUB
            </h1>
            <p className="text-xs font-medium text-[#50575E] uppercase tracking-widest">
              WP Admin Dashboard
            </p>
          </div>

          {/* Login / Setup Card */}
          <div className="bg-white border border-[#C3C4C7] shadow-sm p-6 sm:p-7 space-y-4">
            {authLoading ? (
              <p className="text-sm text-[#50575E] text-center py-6">Checking admin security status...</p>
            ) : needsFirstRunSetup ? (
              <form onSubmit={handlePasswordSetup} className="space-y-4">
                <div className="border-l-4 border-[#2271B1] bg-[#F0F6FC] px-3 py-2.5 text-xs text-[#1D2327]">
                  <p className="font-semibold">First-Time WP Admin Setup</p>
                  <p className="text-[#50575E] mt-0.5">
                    Create your admin username and password to unlock product, post, page, and photo management.
                  </p>
                </div>

                {authError && (
                  <div className="border-l-4 border-[#D63638] bg-[#FCF0F1] px-3 py-2 text-xs text-[#8A2424]">
                    {authError}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-sm text-[#1D2327]">Admin Username</label>
                  <input
                    type="text"
                    required
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="admin"
                    autoComplete="username"
                    className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm focus:border-[#2271B1] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm text-[#1D2327]">Create Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      autoComplete="new-password"
                      className="w-full px-3 py-2 pr-10 text-sm border border-[#8C8F94] rounded-sm focus:border-[#2271B1] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#50575E] hover:text-[#1D2327]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm text-[#1D2327]">Confirm Password</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm focus:border-[#2271B1] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full py-2.5 bg-[#2271B1] hover:bg-[#135E96] disabled:opacity-60 text-white text-sm font-medium rounded-sm transition-colors"
                >
                  {authSubmitting ? 'Setting up...' : 'Create Password & Log In'}
                </button>
              </form>
            ) : (
              <form onSubmit={handlePasswordLogin} className="space-y-4">
                {authError && (
                  <div className="border-l-4 border-[#D63638] bg-[#FCF0F1] px-3 py-2 text-xs text-[#8A2424]">
                    {authError}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-sm text-[#1D2327]">Username</label>
                  <input
                    type="text"
                    required
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    autoComplete="username"
                    className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm focus:border-[#2271B1] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm text-[#1D2327]">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      autoComplete="current-password"
                      className="w-full px-3 py-2 pr-10 text-sm border border-[#8C8F94] rounded-sm focus:border-[#2271B1] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#50575E] hover:text-[#1D2327]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full py-2.5 bg-[#2271B1] hover:bg-[#135E96] disabled:opacity-60 text-white text-sm font-medium rounded-sm transition-colors"
                >
                  {authSubmitting ? 'Logging in...' : 'Log In'}
                </button>
              </form>
            )}

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#DCDCDE]" />
              <span className="px-3 text-[11px] uppercase tracking-wider text-[#646970]">OR</span>
              <div className="flex-grow border-t border-[#DCDCDE]" />
            </div>

            <button
              type="button"
              onClick={onSignIn}
              className="w-full py-2 border border-[#2271B1] text-[#2271B1] hover:bg-[#F0F6FC] text-xs font-medium rounded-sm transition-colors"
            >
              Continue with Admin Google Account
            </button>

            {currentUser && !isAdmin && (
              <p className="text-[11px] text-[#8A2424] text-center">
                Signed in as {currentUser.email}. Only {BOOTSTRAPPED_ADMIN_EMAIL} or WP password can access.
              </p>
            )}
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={onVisitSite}
              className="text-xs text-[#50575E] hover:text-[#2271B1]"
            >
              ← Go to DEVRAJ STYLE HUB
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2) AUTHENTIC WORDPRESS ADMIN SHELL (#1D2327 bar + sidebar + #F0F0F1 body)
  // =========================================================================
  const navItems: Array<{ id: WpSection; label: string; icon: React.ReactNode; count?: number }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <Gauge className="w-4 h-4" /> },
    { id: 'posts', label: 'Posts', icon: <FileText className="w-4 h-4" />, count: adminPosts.length },
    { id: 'media', label: 'Media', icon: <ImageIcon className="w-4 h-4" />, count: mediaItems.length },
    { id: 'pages', label: 'Pages', icon: <Layers className="w-4 h-4" />, count: adminPages.length },
    { id: 'products', label: 'Products', icon: <Package className="w-4 h-4" />, count: products.length },
    { id: 'orders', label: 'Orders', icon: <ShoppingBag className="w-4 h-4" />, count: orders.length || undefined },
    { id: 'customers', label: 'Customers', icon: <Users className="w-4 h-4" /> },
    { id: 'marketing', label: 'Marketing', icon: <Megaphone className="w-4 h-4" /> },
    { id: 'reports', label: 'Reports', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const handleQuickCreate = (target: 'product' | 'post' | 'page') => {
    setNewMenuOpen(false);
    setSidebarOpen(false);
    if (target === 'product') {
      resetProductForm();
      setShowProdForm(true);
      setSection('products');
    } else if (target === 'post') {
      resetPostForm();
      setShowPostForm(true);
      setSection('posts');
    } else {
      resetPageForm();
      setShowPageForm(true);
      setSection('pages');
    }
  };

  return (
    <div className="min-h-screen bg-[#F0F0F1] text-[#1D2327] flex flex-col">
      {/* WordPress Top Admin Bar */}
      <div className="sticky top-0 z-30 h-11 bg-[#1D2327] text-[#F0F0F1] px-3 sm:px-4 flex items-center justify-between border-b border-[#0A0C0E]">
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((p) => !p)}
            aria-label="Toggle WP Admin menu"
            className="lg:hidden p-1.5 text-[#F0F0F1] hover:text-[#72AEE6]"
          >
            <Menu className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onVisitSite}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white hover:text-[#72AEE6] whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>DEVRAJ STYLE HUB</span>
          </button>

          {/* + New Quick Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNewMenuOpen((p) => !p)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#F0F0F1] hover:bg-[#2C3338] hover:text-[#72AEE6] rounded-sm whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> New
            </button>
            {newMenuOpen && (
              <div className="absolute left-0 top-9 w-40 bg-[#1D2327] border border-[#3C434A] shadow-lg py-1 z-40">
                <button
                  type="button"
                  onClick={() => handleQuickCreate('product')}
                  className="w-full text-left px-3 py-2 text-xs text-[#F0F0F1] hover:bg-[#2271B1]"
                >
                  Product
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickCreate('post')}
                  className="w-full text-left px-3 py-2 text-xs text-[#F0F0F1] hover:bg-[#2271B1]"
                >
                  Post
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickCreate('page')}
                  className="w-full text-left px-3 py-2 text-xs text-[#F0F0F1] hover:bg-[#2271B1]"
                >
                  Page
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs shrink-0">
          <span className="hidden sm:inline text-[#C3C4C7]">
            Howdy, <strong className="text-white">{wpUsername || currentUser?.displayName || 'Admin'}</strong>
          </span>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#2C3338] hover:bg-[#D63638] text-white rounded-sm transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log Out</span>
          </button>
        </div>
      </div>

      {/* Main Layout: Sidebar + Content */}
      <div className="flex flex-1 relative">
        {/* Sidebar */}
        <aside
          className={`${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } lg:translate-x-0 fixed lg:static top-11 bottom-0 left-0 z-20 w-52 bg-[#1D2327] text-[#F0F0F1] transition-transform duration-200 flex flex-col shrink-0`}
        >
          <nav className="py-3 flex-1 overflow-y-auto">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-[#2271B1] text-white'
                      : 'text-[#F0F0F1] hover:bg-[#2C3338] hover:text-[#72AEE6]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-[#3C434A] text-[#F0F0F1]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-3 border-t border-[#2C3338] text-[11px] text-[#A7AAAD] space-y-1">
            <p className="font-semibold text-[#F0F0F1]">WP Admin Studio</p>
            <p>
              Mode: {wpToken ? 'Password Login' : 'Google Admin'}
            </p>
          </div>
        </aside>

        {/* Mobile Sidebar Backdrop */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 top-11 bg-black/40 z-10 lg:hidden"
          />
        )}

        {/* Workspace Area */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-5 overflow-x-hidden">
          {/* Status Notice Banner */}
          {notice && (
            <div
              className={`border-l-4 bg-white px-4 py-3 text-sm shadow-sm flex items-center justify-between ${
                notice.type === 'ok'
                  ? 'border-[#00A32A] text-[#1D2327]'
                  : 'border-[#D63638] text-[#8A2424]'
              }`}
            >
              <span>{notice.text}</span>
              <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ===================== DASHBOARD ===================== */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-normal text-[#1D2327]">Dashboard</h1>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickCreate('product')}
                    className="px-3.5 py-2 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-medium rounded-sm inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Product
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickCreate('post')}
                    className="px-3.5 py-2 bg-white border border-[#2271B1] text-[#2271B1] hover:bg-[#F0F6FC] text-xs font-medium rounded-sm inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Write Post
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickCreate('page')}
                    className="px-3.5 py-2 bg-white border border-[#2271B1] text-[#2271B1] hover:bg-[#F0F6FC] text-xs font-medium rounded-sm inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> New Page
                  </button>
                </div>
              </div>

              {/* Welcome Box */}
              <div className="bg-white border border-[#C3C4C7] shadow-sm p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="space-y-1.5">
                  <h2 className="text-lg font-semibold text-[#1D2327]">
                    Welcome to DEVRAJ STYLE HUB WP Admin
                  </h2>
                  <p className="text-sm text-[#50575E]">
                    Add new products, upload photos, publish blog posts or pages, and remove old items — all updates go live instantly.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSection('media')}
                    className="px-4 py-2 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white text-xs font-medium rounded-sm inline-flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" /> Upload Photos
                  </button>
                  <button
                    type="button"
                    onClick={onVisitSite}
                    className="px-4 py-2 bg-[#1D2327] text-white text-xs font-medium rounded-sm inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> View Storefront
                  </button>
                </div>
              </div>

              {/* WP 2-Column Metabox Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* At a Glance */}
                <div className="bg-white border border-[#C3C4C7] shadow-sm">
                  <div className="px-4 py-3 border-b border-[#C3C4C7] font-semibold text-sm">
                    At a Glance
                  </div>
                  <div className="p-4 grid grid-cols-2 gap-3 text-sm">
                    <button
                      type="button"
                      onClick={() => setSection('products')}
                      className="text-left p-3 bg-[#F6F7F7] hover:bg-[#F0F6FC] border border-[#DCDCDE] rounded-sm flex items-center gap-2.5"
                    >
                      <Package className="w-4 h-4 text-[#2271B1]" />
                      <span className="tabular-nums">
                        <strong>{products.length}</strong> Products
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('posts')}
                      className="text-left p-3 bg-[#F6F7F7] hover:bg-[#F0F6FC] border border-[#DCDCDE] rounded-sm flex items-center gap-2.5"
                    >
                      <FileText className="w-4 h-4 text-[#2271B1]" />
                      <span className="tabular-nums">
                        <strong>{adminPosts.length}</strong> Posts
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('pages')}
                      className="text-left p-3 bg-[#F6F7F7] hover:bg-[#F0F6FC] border border-[#DCDCDE] rounded-sm flex items-center gap-2.5"
                    >
                      <Layers className="w-4 h-4 text-[#2271B1]" />
                      <span className="tabular-nums">
                        <strong>{adminPages.length}</strong> Pages
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('media')}
                      className="text-left p-3 bg-[#F6F7F7] hover:bg-[#F0F6FC] border border-[#DCDCDE] rounded-sm flex items-center gap-2.5"
                    >
                      <ImageIcon className="w-4 h-4 text-[#2271B1]" />
                      <span className="tabular-nums">
                        <strong>{mediaItems.length}</strong> Media Photos
                      </span>
                    </button>
                  </div>
                  <div className="px-4 py-3 border-t border-[#DCDCDE] text-xs text-[#646970] flex flex-wrap justify-between gap-2">
                    <span>Total Sales: {formatINR(totalSales)}</span>
                    <span>Pending Orders: {pendingOrdersCount}</span>
                    <span>Delivered: {deliveredOrdersCount}</span>
                  </div>
                </div>

                {/* Quick Draft */}
                <div className="bg-white border border-[#C3C4C7] shadow-sm">
                  <div className="px-4 py-3 border-b border-[#C3C4C7] font-semibold text-sm">
                    Quick Draft
                  </div>
                  <form onSubmit={handleQuickDraftSubmit} className="p-4 space-y-3">
                    <input
                      type="text"
                      placeholder="Post Title"
                      value={quickDraftTitle}
                      onChange={(e) => setQuickDraftTitle(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm focus:border-[#2271B1] focus:outline-none"
                    />
                    <textarea
                      rows={3}
                      placeholder="What's on your mind? Save a quick style blog idea..."
                      value={quickDraftContent}
                      onChange={(e) => setQuickDraftContent(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm focus:border-[#2271B1] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-medium rounded-sm"
                    >
                      Save Draft
                    </button>
                  </form>
                </div>

                {/* Low Stock Alerts */}
                <div className="bg-white border border-[#C3C4C7] shadow-sm">
                  <div className="px-4 py-3 border-b border-[#C3C4C7] font-semibold text-sm flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#DBA617]" /> Low-Stock Products ({lowStockProducts.length})
                  </div>
                  <div className="p-4 space-y-2 text-xs">
                    {lowStockProducts.length === 0 ? (
                      <p className="text-[#50575E]">All products are well stocked.</p>
                    ) : (
                      lowStockProducts.slice(0, 6).map((p) => (
                        <div key={p.id} className="flex items-center justify-between py-1.5 border-b border-[#F0F0F1] last:border-0">
                          <button
                            type="button"
                            onClick={() => openEditProduct(p)}
                            className="text-[#2271B1] hover:underline font-medium text-left"
                          >
                            {p.name}
                          </button>
                          <span className="text-[#D63638] font-semibold tabular-nums">{p.totalStock} left</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Recent Sales Chart */}
                <div className="bg-white border border-[#C3C4C7] shadow-sm">
                  <div className="px-4 py-3 border-b border-[#C3C4C7] font-semibold text-sm">
                    Revenue (Last 7 Active Days)
                  </div>
                  <div className="p-4">
                    {!isAdmin ? (
                      <div className="text-xs text-[#50575E] space-y-3 py-4">
                        <p>Live Firestore order charts require your Admin Google Account sign-in.</p>
                        <button
                          type="button"
                          onClick={onSignIn}
                          className="px-3.5 py-2 border border-[#2271B1] text-[#2271B1] hover:bg-[#F0F6FC] font-medium rounded-sm"
                        >
                          Connect Admin Google Account
                        </button>
                      </div>
                    ) : revenueByDate.length === 0 ? (
                      <p className="text-xs text-[#50575E] py-6">No completed order revenue yet.</p>
                    ) : (
                      <div className="flex items-end gap-3 h-36 pt-3">
                        {revenueByDate.map(([date, val]) => (
                          <div key={date} className="flex-1 flex flex-col items-center gap-1">
                            <span className="text-[10px] font-medium tabular-nums text-[#1D2327]">
                              {formatINR(val)}
                            </span>
                            <div
                              className="w-full bg-[#2271B1] rounded-t-sm"
                              style={{ height: `${Math.max(10, Math.round((val / maxDailyRev) * 100))}%` }}
                            />
                            <span className="text-[10px] text-[#646970]">{date.slice(5)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===================== PRODUCTS ===================== */}
          {section === 'products' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-normal text-[#1D2327]">Products</h1>
                  <button
                    type="button"
                    onClick={() => {
                      if (showProdForm && !editingProductId) {
                        setShowProdForm(false);
                      } else {
                        resetProductForm();
                        setShowProdForm(true);
                      }
                    }}
                    className="px-3 py-1.5 border border-[#2271B1] text-[#2271B1] hover:bg-[#2271B1] hover:text-white text-xs font-medium rounded-sm transition-colors"
                  >
                    {showProdForm ? 'Cancel' : 'Add New Product'}
                  </button>
                </div>

                {!showProdForm && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#646970]" />
                    <input
                      type="text"
                      value={prodSearch}
                      onChange={(e) => setProdSearch(e.target.value)}
                      placeholder="Search products..."
                      className="pl-8 pr-3 py-1.5 text-xs bg-white border border-[#8C8F94] rounded-sm focus:border-[#2271B1] focus:outline-none w-56"
                    />
                  </div>
                )}
              </div>

              {showProdForm ? (
                <form
                  onSubmit={handleSaveProduct}
                  className="grid grid-cols-1 lg:grid-cols-3 gap-6"
                >
                  {/* Main Product Fields */}
                  <div className="lg:col-span-2 bg-white border border-[#C3C4C7] shadow-sm p-5 space-y-4">
                    <h2 className="text-base font-semibold border-b border-[#DCDCDE] pb-2">
                      {editingProductId ? 'Edit Product' : 'Add New Product'}
                    </h2>

                    <div className="space-y-1">
                      <label className="text-xs font-medium text-[#1D2327]">Product Name *</label>
                      <input
                        type="text"
                        required
                        value={prodName}
                        onChange={(e) => setProdName(e.target.value)}
                        placeholder="e.g. Heavyweight Oversized Graphic Hoodie"
                        className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-medium">Gender</label>
                        <select
                          value={prodGender}
                          onChange={(e) => {
                            const g = e.target.value as 'men' | 'women' | 'unisex';
                            setProdGender(g);
                            setProdCategory(g === 'women' ? 'Tops' : 'Hoodies');
                          }}
                          className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm bg-white"
                        >
                          <option value="men">Men</option>
                          <option value="women">Women</option>
                          <option value="unisex">Unisex</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium">Category</label>
                        <select
                          value={prodCategory}
                          onChange={(e) => setProdCategory(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm bg-white"
                        >
                          {(prodGender === 'women' ? WOMEN_CATEGORIES : MEN_CATEGORIES).map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium">Collection</label>
                        <input
                          type="text"
                          value={prodCollection}
                          onChange={(e) => setProdCollection(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-medium">MRP (₹) *</label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={prodPrice}
                          onChange={(e) => setProdPrice(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm tabular-nums"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium">Sale Price (₹) *</label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={prodDiscountPrice}
                          onChange={(e) => setProdDiscountPrice(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm tabular-nums"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium">Stock Qty</label>
                        <input
                          type="number"
                          min={0}
                          value={prodStock}
                          onChange={(e) => setProdStock(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm tabular-nums"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium">Brand</label>
                        <input
                          type="text"
                          value={prodBrand}
                          onChange={(e) => setProdBrand(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-medium">Sizes (comma separated)</label>
                        <input
                          type="text"
                          value={prodSizes}
                          onChange={(e) => setProdSizes(e.target.value)}
                          placeholder="S, M, L, XL"
                          className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium">Colors (Name:#Hex)</label>
                        <input
                          type="text"
                          value={prodColors}
                          onChange={(e) => setProdColors(e.target.value)}
                          placeholder="Black:#18181B, Beige:#D6C7B2"
                          className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-medium">Description</label>
                      <textarea
                        rows={4}
                        value={prodDesc}
                        onChange={(e) => setProdDesc(e.target.value)}
                        placeholder="Fabric details, fit, wash care, styling notes..."
                        className="w-full px-3 py-2 text-sm border border-[#8C8F94] rounded-sm"
                      />
                    </div>
                  </div>

                  {/* Sidebar Metaboxes: Publish + Product Image */}
                  <div className="space-y-5">
                    <div className="bg-white border border-[#C3C4C7] shadow-sm p-4 space-y-3">
                      <h3 className="text-sm font-semibold border-b border-[#DCDCDE] pb-2">Publish</h3>
                      <div className="space-y-2 text-xs">
                        <label className="flex items-center gap-2">
                          <input type="checkbox" checked={prodIsNew} onChange={(e) => setProdIsNew(e.target.checked)} />
                          Mark as New Arrival
                        </label>
                        <label className="flex items-center gap-2">
                          <input type="checkbox" checked={prodIsBestSeller} onChange={(e) => setProdIsBestSeller(e.target.checked)} />
                          Mark as Best Seller
                        </label>
                        <label className="flex items-center gap-2">
                          <input type="checkbox" checked={prodIsTrending} onChange={(e) => setProdIsTrending(e.target.checked)} />
                          Show in Trending
                        </label>
                      </div>
                      <button
                        type="submit"
                        className="w-full py-2.5 bg-[#2271B1] hover:bg-[#135E96] text-white text-sm font-medium rounded-sm"
                      >
                        {editingProductId ? 'Update Product' : 'Publish Product'}
                      </button>
                    </div>

                    <div className="bg-white border border-[#C3C4C7] shadow-sm p-4 space-y-3">
                      <h3 className="text-sm font-semibold border-b border-[#DCDCDE] pb-2">Product Photo</h3>
                      {prodImage && isSafeMediaUrl(prodImage) && (
                        <div className="aspect-[4/5] w-full bg-[#F6F7F7] border border-[#DCDCDE] overflow-hidden">
                          <img src={prodImage} alt="Product preview" className="w-full h-full object-cover" />
                        </div>
                      )}
                      <label className="w-full py-2 px-3 border border-[#2271B1] text-[#2271B1] hover:bg-[#F0F6FC] text-xs font-medium rounded-sm flex items-center justify-center gap-2 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingMedia ? 'Uploading...' : 'Upload Photo from Device'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          disabled={uploadingMedia}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void handleUploadImage(file, 'product');
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setMediaPickerTarget('product')}
                        className="w-full py-2 px-3 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white text-xs font-medium rounded-sm"
                      >
                        Choose from Media Library
                      </button>
                      <input
                        type="text"
                        value={prodImage}
                        onChange={(e) => setProdImage(e.target.value)}
                        placeholder="Or paste image URL..."
                        className="w-full px-2.5 py-1.5 text-xs border border-[#8C8F94] rounded-sm"
                      />
                      <input
                        type="text"
                        value={prodExtraImages}
                        onChange={(e) => setProdExtraImages(e.target.value)}
                        placeholder="Extra gallery URLs (comma separated)"
                        className="w-full px-2.5 py-1.5 text-xs border border-[#8C8F94] rounded-sm"
                      />
                    </div>
                  </div>
                </form>
              ) : (
                <div className="bg-white border border-[#C3C4C7] shadow-sm overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F6F7F7] border-b border-[#C3C4C7] text-[#1D2327]">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Photo</th>
                        <th className="py-2.5 px-3 font-semibold">Product</th>
                        <th className="py-2.5 px-3 font-semibold">Category</th>
                        <th className="py-2.5 px-3 font-semibold">Price</th>
                        <th className="py-2.5 px-3 font-semibold">Stock</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F0F1]">
                      {filteredProducts.map((p) => (
                        <tr key={p.id} className="hover:bg-[#F6F7F7]">
                          <td className="py-2 px-3">
                            <img
                              src={p.images[0] || DEFAULT_HERO_IMG}
                              alt={p.name}
                              className="w-10 h-12 object-cover border border-[#DCDCDE] bg-[#F0F0F1]"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <button
                              type="button"
                              onClick={() => openEditProduct(p)}
                              className="text-sm font-semibold text-[#2271B1] hover:underline text-left"
                            >
                              {p.name}
                            </button>
                            <p className="text-[11px] text-[#646970] capitalize">{p.gender} · {p.collection}</p>
                          </td>
                          <td className="py-2 px-3 text-[#50575E]">{p.category}</td>
                          <td className="py-2 px-3 tabular-nums">
                            <span className="font-semibold">{formatINR(p.discountPrice)}</span>
                            {p.price > p.discountPrice && (
                              <span className="block text-[10px] line-through text-[#646970]">{formatINR(p.price)}</span>
                            )}
                          </td>
                          <td className="py-2 px-3 tabular-nums">
                            <span className={p.totalStock <= 8 ? 'text-[#D63638] font-semibold' : 'text-[#00A32A] font-medium'}>
                              {p.totalStock > 0 ? `${p.totalStock} in stock` : 'Out of stock'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            {confirmDeleteProdId === p.id ? (
                              <span className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteProduct(p.id)}
                                  className="px-2.5 py-1 bg-[#D63638] text-white font-medium rounded-sm"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProdId(null)}
                                  className="px-2 py-1 border border-[#8C8F94] rounded-sm"
                                >
                                  Cancel
                                </button>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditProduct(p)}
                                  className="inline-flex items-center gap-1 text-[#2271B1] hover:underline"
                                >
                                  <Pencil className="w-3.5 h-3.5" /> Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProdId(p.id)}
                                  className="inline-flex items-center gap-1 text-[#D63638] hover:underline"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Delete
                                </button>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {filteredProducts.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-[#646970]">
                            No products match your search.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ===================== POSTS ===================== */}
          {section === 'posts' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-normal text-[#1D2327]">Posts</h1>
                  <button
                    type="button"
                    onClick={() => {
                      if (showPostForm && !editingPostId) setShowPostForm(false);
                      else {
                        resetPostForm();
                        setShowPostForm(true);
                      }
                    }}
                    className="px-3 py-1.5 border border-[#2271B1] text-[#2271B1] hover:bg-[#2271B1] hover:text-white text-xs font-medium rounded-sm"
                  >
                    {showPostForm ? 'Cancel' : 'Add New Post'}
                  </button>
                </div>

                {!showPostForm && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#646970]" />
                    <input
                      type="text"
                      value={postSearch}
                      onChange={(e) => setPostSearch(e.target.value)}
                      placeholder="Search posts..."
                      className="pl-8 pr-3 py-1.5 text-xs bg-white border border-[#8C8F94] rounded-sm w-52"
                    />
                  </div>
                )}
              </div>

              {showPostForm ? (
                <form onSubmit={handleSavePost} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 bg-white border border-[#C3C4C7] shadow-sm p-5 space-y-4">
                    <input
                      type="text"
                      required
                      value={postTitle}
                      onChange={(e) => setPostTitle(e.target.value)}
                      placeholder="Add title"
                      className="w-full px-3 py-2.5 text-lg font-medium border border-[#8C8F94] rounded-sm"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={postSlug}
                        onChange={(e) => setPostSlug(e.target.value)}
                        placeholder="URL slug (auto if empty)"
                        className="px-3 py-1.5 text-xs border border-[#8C8F94] rounded-sm"
                      />
                      <input
                        type="text"
                        value={postCategory}
                        onChange={(e) => setPostCategory(e.target.value)}
                        placeholder="Category (e.g. Style Guide)"
                        className="px-3 py-1.5 text-xs border border-[#8C8F94] rounded-sm"
                      />
                      <input
                        type="text"
                        value={postAuthor}
                        onChange={(e) => setPostAuthor(e.target.value)}
                        placeholder="Author name"
                        className="px-3 py-1.5 text-xs border border-[#8C8F94] rounded-sm"
                      />
                    </div>
                    <input
                      type="text"
                      value={postExcerpt}
                      onChange={(e) => setPostExcerpt(e.target.value)}
                      placeholder="Short excerpt shown on blog cards..."
                      className="w-full px-3 py-2 text-xs border border-[#8C8F94] rounded-sm"
                    />

                    {/* Safe Markdown-lite toolbar */}
                    <div className="border border-[#8C8F94] rounded-sm overflow-hidden">
                      <div className="bg-[#F6F7F7] border-b border-[#DCDCDE] px-2 py-1.5 flex flex-wrap gap-1.5 text-xs">
                        <button type="button" onClick={() => insertFormatting('## ')} className="px-2 py-1 bg-white border border-[#C3C4C7] rounded-sm hover:bg-[#F0F0F1] font-semibold">
                          H2
                        </button>
                        <button type="button" onClick={() => insertFormatting('### ')} className="px-2 py-1 bg-white border border-[#C3C4C7] rounded-sm hover:bg-[#F0F0F1] font-semibold">
                          H3
                        </button>
                        <button type="button" onClick={() => insertFormatting('**', '**')} className="px-2 py-1 bg-white border border-[#C3C4C7] rounded-sm hover:bg-[#F0F0F1] font-bold">
                          Bold
                        </button>
                        <button type="button" onClick={() => insertFormatting('- ')} className="px-2 py-1 bg-white border border-[#C3C4C7] rounded-sm hover:bg-[#F0F0F1]">
                          • List Item
                        </button>
                      </div>
                      <textarea
                        ref={postContentRef}
                        rows={11}
                        required
                        value={postContent}
                        onChange={(e) => setPostContent(e.target.value)}
                        placeholder="Write your article here. Use ## for headings, **bold**, and - for bullet lists."
                        className="w-full p-3 text-sm focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-5">
                    <div className="bg-white border border-[#C3C4C7] shadow-sm p-4 space-y-3">
                      <h3 className="text-sm font-semibold border-b border-[#DCDCDE] pb-2">Publish</h3>
                      <div className="space-y-1">
                        <label className="text-xs font-medium">Status</label>
                        <select
                          value={postStatus}
                          onChange={(e) => setPostStatus(e.target.value as 'published' | 'draft')}
                          className="w-full px-3 py-2 text-xs border border-[#8C8F94] rounded-sm bg-white"
                        >
                          <option value="published">Published (Live)</option>
                          <option value="draft">Draft (Hidden)</option>
                        </select>
                      </div>
                      <button
                        type="submit"
                        className="w-full py-2.5 bg-[#2271B1] hover:bg-[#135E96] text-white text-sm font-medium rounded-sm"
                      >
                        {editingPostId ? 'Update Post' : postStatus === 'published' ? 'Publish Post' : 'Save Draft'}
                      </button>
                    </div>

                    <div className="bg-white border border-[#C3C4C7] shadow-sm p-4 space-y-3">
                      <h3 className="text-sm font-semibold border-b border-[#DCDCDE] pb-2">Featured Photo</h3>
                      {postImage && isSafeMediaUrl(postImage) && (
                        <div className="aspect-[16/10] w-full bg-[#F6F7F7] border border-[#DCDCDE] overflow-hidden">
                          <img src={postImage} alt="Post featured preview" className="w-full h-full object-cover" />
                        </div>
                      )}
                      <label className="w-full py-2 px-3 border border-[#2271B1] text-[#2271B1] hover:bg-[#F0F6FC] text-xs font-medium rounded-sm flex items-center justify-center gap-2 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingMedia ? 'Uploading...' : 'Upload Featured Photo'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          disabled={uploadingMedia}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void handleUploadImage(file, 'post');
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setMediaPickerTarget('post')}
                        className="w-full py-2 px-3 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white text-xs font-medium rounded-sm"
                      >
                        Select from Media Library
                      </button>
                      <input
                        type="text"
                        value={postImage}
                        onChange={(e) => setPostImage(e.target.value)}
                        placeholder="Or paste photo URL..."
                        className="w-full px-2.5 py-1.5 text-xs border border-[#8C8F94] rounded-sm"
                      />
                    </div>
                  </div>
                </form>
              ) : (
                <div className="bg-white border border-[#C3C4C7] shadow-sm overflow-x-auto">
                  {cmsLoading ? (
                    <p className="p-6 text-xs text-[#646970]">Loading posts...</p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F6F7F7] border-b border-[#C3C4C7]">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">Title</th>
                          <th className="py-2.5 px-3 font-semibold">Category</th>
                          <th className="py-2.5 px-3 font-semibold">Status</th>
                          <th className="py-2.5 px-3 font-semibold">Date</th>
                          <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0F0F1]">
                        {filteredPosts.map((post) => (
                          <tr key={post.id} className="hover:bg-[#F6F7F7]">
                            <td className="py-2.5 px-3">
                              <button
                                type="button"
                                onClick={() => openEditPost(post)}
                                className="text-sm font-semibold text-[#2271B1] hover:underline text-left"
                              >
                                {post.title}
                              </button>
                              <p className="text-[11px] text-[#646970]">By {post.author}</p>
                            </td>
                            <td className="py-2.5 px-3">{post.category}</td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-sm text-[11px] font-medium ${
                                  post.status === 'published'
                                    ? 'bg-[#E6F4EA] text-[#137333]'
                                    : 'bg-[#FEF7E0] text-[#B06000]'
                                }`}
                              >
                                {post.status === 'published' ? 'Published' : 'Draft'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-[#646970]">
                              {new Date(post.updatedAt || post.createdAt).toLocaleDateString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              {confirmDeletePostId === post.id ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeletePost(post.id)}
                                    className="px-2 py-1 bg-[#D63638] text-white rounded-sm"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePostId(null)}
                                    className="px-2 py-1 border border-[#8C8F94] rounded-sm"
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-2.5">
                                  {post.status === 'published' && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenPost(post.slug)}
                                      className="text-[#50575E] hover:text-[#1D2327]"
                                    >
                                      View
                                    </button>
                                  )}
                                  <button type="button" onClick={() => openEditPost(post)} className="text-[#2271B1] hover:underline">
                                    Edit
                                  </button>
                                  <button type="button" onClick={() => setConfirmDeletePostId(post.id)} className="text-[#D63638] hover:underline">
                                    Delete
                                  </button>
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {filteredPosts.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-[#646970]">
                              No posts yet. Click &ldquo;Add New Post&rdquo; to publish your first article.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ===================== PAGES ===================== */}
          {section === 'pages' && (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-normal text-[#1D2327]">Pages</h1>
                <button
                  type="button"
                  onClick={() => {
                    if (showPageForm && !editingPageId) setShowPageForm(false);
                    else {
                      resetPageForm();
                      setShowPageForm(true);
                    }
                  }}
                  className="px-3 py-1.5 border border-[#2271B1] text-[#2271B1] hover:bg-[#2271B1] hover:text-white text-xs font-medium rounded-sm"
                >
                  {showPageForm ? 'Cancel' : 'Add New Page'}
                </button>
              </div>

              {showPageForm ? (
                <form onSubmit={handleSavePage} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 bg-white border border-[#C3C4C7] shadow-sm p-5 space-y-4">
                    <input
                      type="text"
                      required
                      value={pageTitle}
                      onChange={(e) => setPageTitle(e.target.value)}
                      placeholder="Page title (e.g. About Us, Shipping Info)"
                      className="w-full px-3 py-2.5 text-lg font-medium border border-[#8C8F94] rounded-sm"
                    />
                    <input
                      type="text"
                      value={pageSlug}
                      onChange={(e) => setPageSlug(e.target.value)}
                      placeholder="URL slug (e.g. about-us)"
                      className="w-full px-3 py-2 text-xs border border-[#8C8F94] rounded-sm"
                    />
                    <textarea
                      rows={12}
                      required
                      value={pageContent}
                      onChange={(e) => setPageContent(e.target.value)}
                      placeholder="Write page content here. Use ## for headings, **bold**, and - for bullet lists."
                      className="w-full p-3 text-sm border border-[#8C8F94] rounded-sm"
                    />
                  </div>

                  <div className="space-y-5">
                    <div className="bg-white border border-[#C3C4C7] shadow-sm p-4 space-y-3">
                      <h3 className="text-sm font-semibold border-b border-[#DCDCDE] pb-2">Page Settings</h3>
                      <select
                        value={pageStatus}
                        onChange={(e) => setPageStatus(e.target.value as 'published' | 'draft')}
                        className="w-full px-3 py-2 text-xs border border-[#8C8F94] rounded-sm bg-white"
                      >
                        <option value="published">Published</option>
                        <option value="draft">Draft</option>
                      </select>
                      <label className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={pageShowInFooter}
                          onChange={(e) => setPageShowInFooter(e.target.checked)}
                        />
                        Show link in website footer
                      </label>
                      <button
                        type="submit"
                        className="w-full py-2.5 bg-[#2271B1] hover:bg-[#135E96] text-white text-sm font-medium rounded-sm"
                      >
                        {editingPageId ? 'Update Page' : 'Publish Page'}
                      </button>
                    </div>

                    <div className="bg-white border border-[#C3C4C7] shadow-sm p-4 space-y-3">
                      <h3 className="text-sm font-semibold border-b border-[#DCDCDE] pb-2">Banner Photo</h3>
                      {pageImage && isSafeMediaUrl(pageImage) && (
                        <div className="aspect-[16/9] w-full bg-[#F6F7F7] border border-[#DCDCDE] overflow-hidden">
                          <img src={pageImage} alt="Page banner preview" className="w-full h-full object-cover" />
                        </div>
                      )}
                      <label className="w-full py-2 px-3 border border-[#2271B1] text-[#2271B1] hover:bg-[#F0F6FC] text-xs font-medium rounded-sm flex items-center justify-center gap-2 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingMedia ? 'Uploading...' : 'Upload Photo'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          disabled={uploadingMedia}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void handleUploadImage(file, 'page');
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setMediaPickerTarget('page')}
                        className="w-full py-2 px-3 border border-[#8C8F94] bg-[#F6F7F7] text-xs font-medium rounded-sm"
                      >
                        Select from Media Library
                      </button>
                      <input
                        type="text"
                        value={pageImage}
                        onChange={(e) => setPageImage(e.target.value)}
                        placeholder="Or paste image URL..."
                        className="w-full px-2.5 py-1.5 text-xs border border-[#8C8F94] rounded-sm"
                      />
                    </div>
                  </div>
                </form>
              ) : (
                <div className="bg-white border border-[#C3C4C7] shadow-sm overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F6F7F7] border-b border-[#C3C4C7]">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Page Title</th>
                        <th className="py-2.5 px-3 font-semibold">Slug</th>
                        <th className="py-2.5 px-3 font-semibold">Footer Link</th>
                        <th className="py-2.5 px-3 font-semibold">Status</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F0F1]">
                      {adminPages.map((pg) => (
                        <tr key={pg.id} className="hover:bg-[#F6F7F7]">
                          <td className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => openEditPage(pg)}
                              className="text-sm font-semibold text-[#2271B1] hover:underline"
                            >
                              {pg.title}
                            </button>
                          </td>
                          <td className="py-2.5 px-3 text-[#646970]">/{pg.slug}</td>
                          <td className="py-2.5 px-3">{pg.showInFooter ? 'Shown' : 'Hidden'}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-sm text-[11px] font-medium ${
                                pg.status === 'published'
                                  ? 'bg-[#E6F4EA] text-[#137333]'
                                  : 'bg-[#FEF7E0] text-[#B06000]'
                              }`}
                            >
                              {pg.status === 'published' ? 'Published' : 'Draft'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            {confirmDeletePageId === pg.id ? (
                              <span className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleDeletePage(pg.id)}
                                  className="px-2 py-1 bg-[#D63638] text-white rounded-sm"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeletePageId(null)}
                                  className="px-2 py-1 border border-[#8C8F94] rounded-sm"
                                >
                                  Cancel
                                </button>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-2.5">
                                {pg.status === 'published' && (
                                  <button type="button" onClick={() => onOpenPage(pg.slug)} className="text-[#50575E] hover:text-[#1D2327]">
                                    View
                                  </button>
                                )}
                                <button type="button" onClick={() => openEditPage(pg)} className="text-[#2271B1] hover:underline">
                                  Edit
                                </button>
                                <button type="button" onClick={() => setConfirmDeletePageId(pg.id)} className="text-[#D63638] hover:underline">
                                  Delete
                                </button>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {adminPages.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-[#646970]">
                            No pages yet. Click &ldquo;Add New Page&rdquo; to create one.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ===================== MEDIA LIBRARY ===================== */}
          {section === 'media' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-normal text-[#1D2327]">Media Library</h1>
                <label className="px-4 py-2 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-medium rounded-sm inline-flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{uploadingMedia ? 'Uploading Photo...' : 'Upload New Photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={uploadingMedia}
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      files.forEach((f) => void handleUploadImage(f));
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <p className="text-xs text-[#646970]">
                Supports JPEG, PNG, and WebP photos up to 3 MB each. Uploaded photos can be reused across Products, Posts, and Pages.
              </p>

              {mediaItems.length === 0 ? (
                <div className="bg-white border border-dashed border-[#8C8F94] p-12 text-center space-y-2">
                  <ImageIcon className="w-8 h-8 mx-auto text-[#8C8F94]" />
                  <p className="text-sm font-medium text-[#1D2327]">Your Media Library is empty</p>
                  <p className="text-xs text-[#646970]">Click &ldquo;Upload New Photo&rdquo; above to add product or blog photos.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
                  {mediaItems.map((m) => (
                    <div key={m.id} className="bg-white border border-[#C3C4C7] shadow-sm overflow-hidden flex flex-col">
                      <div className="aspect-square bg-[#F0F0F1] overflow-hidden">
                        <img src={m.url} alt={m.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="p-2.5 space-y-2 text-[11px]">
                        <p className="font-medium truncate text-[#1D2327]" title={m.name}>{m.name}</p>
                        <p className="text-[#646970]">{formatBytes(m.sizeBytes)}</p>
                        <div className="flex items-center justify-between gap-1 pt-1 border-t border-[#F0F0F1]">
                          <button
                            type="button"
                            onClick={() => handleCopyMediaUrl(m)}
                            className="inline-flex items-center gap-1 text-[#2271B1] hover:underline"
                          >
                            {copiedMediaId === m.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            {copiedMediaId === m.id ? 'Copied' : 'Copy URL'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteMediaItem(m.id)}
                            className="text-[#D63638] hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ===================== ORDERS (FIRESTORE) ===================== */}
          {section === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-normal text-[#1D2327]">Orders</h1>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={handleExportOrdersCsv}
                    className="px-3 py-1.5 bg-white border border-[#8C8F94] text-xs font-medium rounded-sm inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                )}
              </div>

              {!isAdmin ? (
                <div className="bg-white border border-[#C3C4C7] p-6 space-y-3 text-sm">
                  <p className="font-semibold">Connect Admin Google Account for Live Orders</p>
                  <p className="text-xs text-[#50575E]">
                    Customer orders and return requests are secured in Firestore. Sign in with your Admin Google Account ({BOOTSTRAPPED_ADMIN_EMAIL}) to manage them here.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-4 py-2 bg-[#2271B1] text-white text-xs font-medium rounded-sm"
                  >
                    Sign In with Admin Google Account
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-[#C3C4C7] shadow-sm p-4 space-y-4">
                  {loadingFirestore ? (
                    <p className="text-xs text-[#646970]">Loading orders...</p>
                  ) : orders.length === 0 ? (
                    <p className="text-xs text-[#646970]">No authenticated orders placed yet.</p>
                  ) : (
                    orders.map((ord) => (
                      <div key={ord.id} className="border border-[#DCDCDE] p-4 space-y-3">
                        <div className="flex flex-wrap justify-between gap-2 text-xs">
                          <div>
                            <span className="font-mono font-bold text-[#1D2327]">{ord.orderNumber}</span>
                            <span className="ml-2 text-[#646970]">{ord.customerName} ({ord.customerPhone})</span>
                            <p className="text-[#646970]">{ord.shippingCity}, {ord.shippingState} — {ord.shippingPincode}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-sm tabular-nums">{formatINR(ord.totalAmount)}</p>
                            <p className="uppercase text-[11px] text-[#646970]">{ord.paymentMethod} · {ord.paymentStatus}</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-[#F0F0F1] text-xs">
                          <select
                            defaultValue={ord.orderStatus}
                            onChange={async (e) => {
                              await updateOrderAdmin(ord.id, {
                                orderStatus: e.target.value as OrderStatus,
                                paymentStatus: ord.paymentStatus,
                                trackingNumber: ord.trackingNumber,
                                courierName: ord.courierName,
                              });
                              showNotice('ok', `Order ${ord.orderNumber} status updated.`);
                              void loadFirestoreData();
                            }}
                            className="px-2 py-1.5 border border-[#8C8F94] rounded-sm bg-white"
                          >
                            {['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'].map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                          <select
                            defaultValue={ord.paymentStatus}
                            onChange={async (e) => {
                              await updateOrderAdmin(ord.id, {
                                orderStatus: ord.orderStatus,
                                paymentStatus: e.target.value as PaymentStatus,
                                trackingNumber: ord.trackingNumber,
                                courierName: ord.courierName,
                              });
                              showNotice('ok', 'Payment status updated.');
                              void loadFirestoreData();
                            }}
                            className="px-2 py-1.5 border border-[#8C8F94] rounded-sm bg-white"
                          >
                            {['pending', 'paid', 'failed', 'refunded'].map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                          <input
                            type="text"
                            placeholder="AWB Tracking #"
                            defaultValue={ord.trackingNumber || ''}
                            onBlur={async (e) => {
                              if (e.target.value.trim() && e.target.value !== ord.trackingNumber) {
                                await updateOrderAdmin(ord.id, {
                                  orderStatus: ord.orderStatus,
                                  paymentStatus: ord.paymentStatus,
                                  trackingNumber: e.target.value.trim(),
                                  courierName: ord.courierName,
                                });
                                showNotice('ok', 'Tracking number saved.');
                              }
                            }}
                            className="px-2 py-1.5 border border-[#8C8F94] rounded-sm"
                          />
                          <input
                            type="text"
                            placeholder="Courier name"
                            defaultValue={ord.courierName || 'Delhivery Express'}
                            onBlur={async (e) => {
                              if (e.target.value.trim() && e.target.value !== ord.courierName) {
                                await updateOrderAdmin(ord.id, {
                                  orderStatus: ord.orderStatus,
                                  paymentStatus: ord.paymentStatus,
                                  trackingNumber: ord.trackingNumber,
                                  courierName: e.target.value.trim(),
                                });
                                showNotice('ok', 'Courier updated.');
                              }
                            }}
                            className="px-2 py-1.5 border border-[#8C8F94] rounded-sm"
                          />
                        </div>
                      </div>
                    ))
                  )}

                  {returns.length > 0 && (
                    <div className="pt-4 border-t border-[#DCDCDE] space-y-2">
                      <h3 className="text-sm font-semibold">Return Requests</h3>
                      {returns.map((ret) => (
                        <div key={ret.id} className="flex flex-wrap items-center justify-between gap-2 text-xs p-3 bg-[#F6F7F7] border border-[#DCDCDE]">
                          <div>
                            <strong>{ret.orderNumber}</strong> · {ret.type} — {ret.reason}
                          </div>
                          <select
                            defaultValue={ret.status}
                            onChange={async (e) => {
                              await updateReturnAdmin(ret.id, e.target.value as ReturnRequest['status']);
                              showNotice('ok', 'Return request updated.');
                              void loadFirestoreData();
                            }}
                            className="px-2 py-1 border border-[#8C8F94] rounded-sm bg-white"
                          >
                            {['requested', 'approved', 'rejected', 'completed'].map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ===================== CUSTOMERS ===================== */}
          {section === 'customers' && (
            <div className="space-y-4">
              <h1 className="text-2xl font-normal text-[#1D2327]">Customers</h1>
              {!isAdmin ? (
                <div className="bg-white border border-[#C3C4C7] p-6 space-y-3 text-sm">
                  <p className="text-xs text-[#50575E]">Sign in with your Admin Google Account to view customer records.</p>
                  <button type="button" onClick={onSignIn} className="px-4 py-2 bg-[#2271B1] text-white text-xs font-medium rounded-sm">
                    Connect Admin Google Account
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-[#C3C4C7] shadow-sm overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F6F7F7] border-b border-[#C3C4C7]">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Name</th>
                        <th className="py-2.5 px-3 font-semibold">Role</th>
                        <th className="py-2.5 px-3 font-semibold">Joined</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Orders</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F0F1]">
                      {customers.map((c) => {
                        const custOrders = orders.filter((o) => o.userId === c.uid);
                        return (
                          <tr key={c.uid} className="hover:bg-[#F6F7F7]">
                            <td className="py-2.5 px-3 font-medium">
                              <button
                                type="button"
                                onClick={() => setSelectedCustomerUid(selectedCustomerUid === c.uid ? null : c.uid)}
                                className="text-[#2271B1] hover:underline"
                              >
                                {c.displayName || 'Shopper'}
                              </button>
                            </td>
                            <td className="py-2.5 px-3 uppercase">{c.role}</td>
                            <td className="py-2.5 px-3 text-[#646970]">{(c.createdAt || '').slice(0, 10) || '—'}</td>
                            <td className="py-2.5 px-3 text-right tabular-nums">{custOrders.length}</td>
                          </tr>
                        );
                      })}
                      {customers.length === 0 && (
                        <tr><td colSpan={4} className="py-6 text-center text-[#646970]">No customer accounts found.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ===================== MARKETING ===================== */}
          {section === 'marketing' && (
            <div className="space-y-5">
              <h1 className="text-2xl font-normal text-[#1D2327]">Marketing &amp; Coupons</h1>
              {!isAdmin ? (
                <div className="bg-white border border-[#C3C4C7] p-6 space-y-3">
                  <p className="text-xs text-[#50575E]">Connect your Admin Google Account to create/delete Firestore coupons and view newsletter subscribers.</p>
                  <button type="button" onClick={onSignIn} className="px-4 py-2 bg-[#2271B1] text-white text-xs font-medium rounded-sm">
                    Connect Admin Google Account
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-[#C3C4C7] shadow-sm p-5 space-y-4">
                    <h2 className="text-sm font-semibold border-b border-[#DCDCDE] pb-2">Create Coupon Code</h2>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const code = coupCode.trim().toUpperCase();
                        if (!code) return;
                        await upsertCouponAdmin({
                          id: code,
                          code,
                          discountPercent: Number(coupPercent),
                          minOrderAmount: Number(coupMin),
                          maxDiscountAmount: Number(coupMax),
                          expiryDate: `${coupExpiry}T23:59:59Z`,
                          active: true,
                        }, true);
                        setCoupCode('');
                        await onRefreshCatalog();
                        showNotice('ok', `Coupon ${code} created.`);
                      }}
                      className="space-y-3 text-xs"
                    >
                      <input type="text" required placeholder="CODE (e.g. FESTIVE15)" value={coupCode} onChange={(e) => setCoupCode(e.target.value)} className="w-full px-3 py-2 border border-[#8C8F94] rounded-sm uppercase" />
                      <div className="grid grid-cols-3 gap-2">
                        <input type="number" min={1} max={80} value={coupPercent} onChange={(e) => setCoupPercent(Number(e.target.value))} placeholder="% Off" className="px-2 py-2 border border-[#8C8F94] rounded-sm" />
                        <input type="number" min={0} value={coupMin} onChange={(e) => setCoupMin(Number(e.target.value))} placeholder="Min ₹" className="px-2 py-2 border border-[#8C8F94] rounded-sm" />
                        <input type="number" min={0} value={coupMax} onChange={(e) => setCoupMax(Number(e.target.value))} placeholder="Max ₹" className="px-2 py-2 border border-[#8C8F94] rounded-sm" />
                      </div>
                      <input type="date" value={coupExpiry} onChange={(e) => setCoupExpiry(e.target.value)} className="w-full px-3 py-2 border border-[#8C8F94] rounded-sm" />
                      <button type="submit" className="px-4 py-2 bg-[#2271B1] text-white font-medium rounded-sm">Add Coupon</button>
                    </form>

                    <div className="divide-y divide-[#F0F0F1] pt-2">
                      {coupons.map((c) => (
                        <div key={c.id} className="flex items-center justify-between py-2 text-xs">
                          <span><strong>{c.code}</strong> · {c.discountPercent}% off (min {formatINR(c.minOrderAmount)})</span>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteCouponAdmin(c.id);
                              await onRefreshCatalog();
                              showNotice('ok', `Coupon ${c.code} deleted.`);
                            }}
                            className="text-[#D63638] hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-[#C3C4C7] shadow-sm p-5 space-y-3">
                    <h2 className="text-sm font-semibold border-b border-[#DCDCDE] pb-2">
                      Newsletter Subscribers ({subscribers.length})
                    </h2>
                    <div className="max-h-72 overflow-y-auto divide-y divide-[#F0F0F1] text-xs">
                      {subscribers.map((s) => (
                        <div key={s.id} className="py-2 flex justify-between">
                          <span>{s.email}</span>
                          <span className="text-[#646970]">{s.source}</span>
                        </div>
                      ))}
                      {subscribers.length === 0 && <p className="text-[#646970] py-4">No subscribers yet.</p>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ===================== REPORTS ===================== */}
          {section === 'reports' && (
            <div className="space-y-4">
              <h1 className="text-2xl font-normal text-[#1D2327]">Reports</h1>
              <div className="bg-white border border-[#C3C4C7] shadow-sm p-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 bg-[#F6F7F7] border border-[#DCDCDE]">
                  <p className="text-xs text-[#646970]">Total Products</p>
                  <p className="text-2xl font-semibold tabular-nums mt-1">{products.length}</p>
                </div>
                <div className="p-4 bg-[#F6F7F7] border border-[#DCDCDE]">
                  <p className="text-xs text-[#646970]">Published Posts</p>
                  <p className="text-2xl font-semibold tabular-nums mt-1">{adminPosts.filter((p) => p.status === 'published').length}</p>
                </div>
                <div className="p-4 bg-[#F6F7F7] border border-[#DCDCDE]">
                  <p className="text-xs text-[#646970]">Published Pages</p>
                  <p className="text-2xl font-semibold tabular-nums mt-1">{adminPages.filter((p) => p.status === 'published').length}</p>
                </div>
                <div className="p-4 bg-[#F6F7F7] border border-[#DCDCDE]">
                  <p className="text-xs text-[#646970]">Gross Sales</p>
                  <p className="text-2xl font-semibold tabular-nums mt-1">{formatINR(totalSales)}</p>
                </div>
              </div>
            </div>
          )}

          {/* ===================== SETTINGS ===================== */}
          {section === 'settings' && (
            <div className="space-y-6">
              <h1 className="text-2xl font-normal text-[#1D2327]">Settings</h1>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Admin Password Settings */}
                <div className="bg-white border border-[#C3C4C7] shadow-sm p-5 space-y-4">
                  <h2 className="text-sm font-semibold border-b border-[#DCDCDE] pb-2">WP Admin Password</h2>
                  {authStatus?.envConfigured ? (
                    <div className="border-l-4 border-[#2271B1] bg-[#F0F6FC] p-3 text-xs text-[#1D2327] leading-relaxed">
                      <strong>Managed via Environment Secret:</strong> Your password is read securely from{' '}
                      <code className="bg-white px-1 py-0.5 rounded-sm border border-[#C3C4C7]">ADMIN_PANEL_PASSCODE</code>. To update it, edit that secret in Settings → Secrets.
                    </div>
                  ) : (
                    <form onSubmit={handleChangePassword} className="space-y-3 text-xs">
                      <p className="text-[#646970]">
                        Tip: Set <code className="bg-[#F0F0F1] px-1">ADMIN_PANEL_PASSCODE</code> in Secrets to keep your password permanent across restarts.
                      </p>
                      <input type="password" required placeholder="Current Password" value={currPass} onChange={(e) => setCurrPass(e.target.value)} className="w-full px-3 py-2 border border-[#8C8F94] rounded-sm" />
                      <input type="password" required minLength={6} placeholder="New Password (min 6 chars)" value={newPass} onChange={(e) => setNewPass(e.target.value)} className="w-full px-3 py-2 border border-[#8C8F94] rounded-sm" />
                      <input type="password" required minLength={6} placeholder="Confirm New Password" value={newPassConfirm} onChange={(e) => setNewPassConfirm(e.target.value)} className="w-full px-3 py-2 border border-[#8C8F94] rounded-sm" />
                      <button type="submit" className="px-4 py-2 bg-[#2271B1] text-white font-medium rounded-sm">
                        Update Password
                      </button>
                    </form>
                  )}
                </div>

                {/* Storefront Settings */}
                <div className="bg-white border border-[#C3C4C7] shadow-sm p-5 space-y-4">
                  <h2 className="text-sm font-semibold border-b border-[#DCDCDE] pb-2">Storefront Settings</h2>
                  {!isAdmin ? (
                    <div className="space-y-3 text-xs text-[#50575E]">
                      <p>Connect your Admin Google Account to update live promo banners, shipping thresholds, and sync the Firestore catalog.</p>
                      <button type="button" onClick={onSignIn} className="px-4 py-2 bg-[#2271B1] text-white font-medium rounded-sm">
                        Connect Admin Google Account
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await updateSiteConfigAdmin({
                          id: siteConfig.id || 'default',
                          promoBannerText: bannerText.trim(),
                          promoBannerActive: bannerActive,
                          freeShippingThreshold: Number(freeShip),
                          codEnabled,
                          heroHeadline: heroHeadline.trim(),
                        });
                        await onRefreshCatalog();
                        showNotice('ok', 'Storefront settings saved.');
                      }}
                      className="space-y-3 text-xs"
                    >
                      <div className="space-y-1">
                        <label className="font-medium">Hero Headline</label>
                        <input type="text" value={heroHeadline} onChange={(e) => setHeroHeadline(e.target.value)} className="w-full px-3 py-2 border border-[#8C8F94] rounded-sm" />
                      </div>
                      <div className="space-y-1">
                        <label className="font-medium">Top Promo Banner Text</label>
                        <input type="text" value={bannerText} onChange={(e) => setBannerText(e.target.value)} className="w-full px-3 py-2 border border-[#8C8F94] rounded-sm" />
                      </div>
                      <div className="flex flex-wrap gap-4 pt-1">
                        <label className="flex items-center gap-2">
                          <input type="checkbox" checked={bannerActive} onChange={(e) => setBannerActive(e.target.checked)} />
                          Show Promo Banner
                        </label>
                        <label className="flex items-center gap-2">
                          <input type="checkbox" checked={codEnabled} onChange={(e) => setCodEnabled(e.target.checked)} />
                          Enable Cash on Delivery
                        </label>
                      </div>
                      <div className="space-y-1">
                        <label className="font-medium">Free Shipping Threshold (₹)</label>
                        <input type="number" min={0} value={freeShip} onChange={(e) => setFreeShip(Number(e.target.value))} className="w-full px-3 py-2 border border-[#8C8F94] rounded-sm" />
                      </div>
                      <div className="flex flex-wrap gap-2 pt-2">
                        <button type="submit" className="px-4 py-2 bg-[#2271B1] text-white font-medium rounded-sm">Save Changes</button>
                        <button
                          type="button"
                          onClick={async () => {
                            const count = await seedInitialCatalogToFirestore();
                            await onRefreshCatalog();
                            showNotice('ok', `Synced ${count} catalog items to Firestore.`);
                          }}
                          className="px-3 py-2 border border-[#8C8F94] bg-[#F6F7F7] font-medium rounded-sm inline-flex items-center gap-1.5"
                        >
                          <Database className="w-3.5 h-3.5" /> Seed Catalog to Firestore
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Media Library Picker Modal */}
      {mediaPickerTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#C3C4C7] shadow-xl max-w-3xl w-full max-h-[82vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-[#DCDCDE] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1D2327]">Select Photo from Media Library</h2>
              <button type="button" onClick={() => setMediaPickerTarget(null)} aria-label="Close media picker">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#2271B1] text-white text-xs font-medium rounded-sm cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingMedia ? 'Uploading...' : 'Upload New Photo'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={uploadingMedia}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      void handleUploadImage(file, mediaPickerTarget).then(() => {
                        setMediaPickerTarget(null);
                      });
                    }
                    e.target.value = '';
                  }}
                />
              </label>

              {mediaItems.length === 0 ? (
                <p className="text-xs text-[#646970] py-8 text-center">No uploaded photos yet. Use the button above to upload your first photo.</p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                  {mediaItems.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        if (mediaPickerTarget === 'product') setProdImage(m.url);
                        if (mediaPickerTarget === 'post') setPostImage(m.url);
                        if (mediaPickerTarget === 'page') setPageImage(m.url);
                        setMediaPickerTarget(null);
                      }}
                      className="group border-2 border-transparent hover:border-[#2271B1] bg-[#F0F0F1] overflow-hidden aspect-square text-left relative"
                    >
                      <img src={m.url} alt={m.name} className="w-full h-full object-cover" />
                      <span className="absolute inset-x-0 bottom-0 bg-black/60 text-white text-[10px] px-1.5 py-1 truncate">
                        {m.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
