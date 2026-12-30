import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Instagram,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import { AppView, Product, SiteConfig } from '../types/ecommerce';
import {
  HERO_CAMPAIGN_IMAGE,
  LOOKBOOK_KIT_IMAGE,
  STOREFRONT_TESTIMONIALS,
} from '../data/seedCatalog';
import { ProductCard } from './ProductCard';
import { ProductVisual } from './ProductVisual';
import { formatINR, isValidEmail } from '../lib/validation';

interface HomepageProps {
  products: Product[];
  recentlyViewed?: Product[];
  savedProducts?: Product[];
  wishlistIds: string[];
  compareIds?: string[];
  siteConfig: SiteConfig;
  onNavigate: (view: AppView, gender?: 'all' | 'men' | 'women', category?: string) => void;
  onSearchSubmit?: (query: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product, size: string, color: string, colorHex?: string) => void;
  onBuyNow?: (product: Product, size: string, color: string, colorHex?: string) => void;
  onQuickView?: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onMoveSavedToBag?: (product: Product) => void;
  onToggleCompare?: (product: Product) => void;
  onSubscribeNewsletter: (email: string) => Promise<void>;
}

export const Homepage: React.FC<HomepageProps> = ({
  products,
  recentlyViewed = [],
  savedProducts = [],
  wishlistIds,
  compareIds = [],
  siteConfig,
  onNavigate,
  onSearchSubmit,
  onSelectProduct,
  onQuickAdd,
  onBuyNow,
  onQuickView,
  onToggleWishlist,
  onMoveSavedToBag,
  onToggleCompare,
  onSubscribeNewsletter,
}) => {
  const [activeTab, setActiveTab] = useState<'women' | 'all' | 'men' | 'bestsellers'>('women');
  const [homeSearch, setHomeSearch] = useState('');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [newsletterMsg, setNewsletterMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submittingNews, setSubmittingNews] = useState(false);

  const womensHighlights = useMemo(
    () =>
      products
        .filter((p) => p.gender === 'women' && p.images.length > 0)
        .slice(0, 4),
    [products],
  );

  const displayedProducts = products
    .filter((p) => {
      if (activeTab === 'women') return p.gender === 'women';
      if (activeTab === 'men') return p.gender === 'men';
      if (activeTab === 'bestsellers') return p.isBestSeller;
      return true;
    })
    .slice(0, 6);

  const recommendedProducts = useMemo(() => {
    const preferred = [...products].sort((a, b) => {
      if (a.gender === 'women' && b.gender !== 'women') return -1;
      if (b.gender === 'women' && a.gender !== 'women') return 1;
      return b.ratingAvg - a.ratingAvg;
    });
    return preferred.slice(0, 3);
  }, [products]);

  const searchMatches = useMemo(() => {
    const q = homeSearch.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) =>
        `${p.name} ${p.category} ${p.collection} ${p.gender}`.toLowerCase().includes(q),
      )
      .slice(0, 4);
  }, [homeSearch, products]);

  const handleHomeSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearchSubmit) {
      onSearchSubmit(homeSearch.trim());
    } else {
      onNavigate('catalog', 'all');
    }
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(newsletterEmail)) {
      setNewsletterMsg({ type: 'err', text: 'Please enter a valid email address.' });
      return;
    }
    if (!marketingConsent) {
      setNewsletterMsg({ type: 'err', text: 'Please tick the box to get updates and offers.' });
      return;
    }
    setSubmittingNews(true);
    try {
      await onSubscribeNewsletter(newsletterEmail);
      setNewsletterMsg({
        type: 'ok',
        text: 'Subscribed! Use code WELCOME10 for 10% off your order.',
      });
      setNewsletterEmail('');
    } catch {
      setNewsletterMsg({ type: 'err', text: 'Something went wrong. Please try again.' });
    } finally {
      setSubmittingNews(false);
    }
  };

  return (
    <main>
      {/* 1. Simple, Pretty Hero Banner (Women-focused!) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12">
        <div className="bg-white border border-[#E5DFD3] rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-[0_20px_50px_rgba(17,17,19,0.05)]">
          <div className="lg:col-span-5 p-8 sm:p-12 lg:p-14 flex flex-col justify-between gap-10">
            <div className="space-y-5">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#8E6D43] font-semibold">
                New Fashion Collection <span aria-hidden="true">·</span> Women &amp; Men
              </p>
              <h1
                className="font-display font-semibold text-[#111113] leading-[1.05] tracking-tight"
                style={{ fontSize: 'clamp(2.65rem, 4.3vw, 3.9rem)', textWrap: 'balance' }}
              >
                Trendy Styles for{' '}
                <span className="italic font-medium text-[#8E6D43]">Women &amp; Men</span>
              </h1>
              <p className="text-[15px] text-[#5A554E] leading-relaxed max-w-md">
                Pretty party dresses, stylish co-ord sets, comfy jeans, tops, shirts &amp; hoodies. Soft fabrics, fresh trends, and easy prices.
              </p>
            </div>

            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('catalog', 'women')}
                  className="px-7 py-3.5 bg-[#111113] text-[#FAF8F4] text-xs font-semibold tracking-[0.05em] uppercase rounded-full hover:bg-[#8E6D43] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  Shop Women <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('catalog', 'men')}
                  className="px-7 py-3.5 bg-[#FAF8F4] text-[#111113] border border-[#111113] text-xs font-semibold tracking-[0.05em] uppercase rounded-full hover:bg-[#111113] hover:text-white transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  Shop Men <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="pt-5 border-t border-[#EFEAE0] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#6B645A]">
                <span>Free delivery above ₹{siteConfig.freeShippingThreshold}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#111113] font-medium">Use code VIBE15 for 15% off</span>
                <span aria-hidden="true">·</span>
                <span>Easy 7-day returns</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 relative min-h-[380px] lg:min-h-[560px] bg-[#EFEBE3] overflow-hidden group">
            <img
              src={HERO_CAMPAIGN_IMAGE}
              alt="Stylish young women wearing cream blazer co-ord and rose satin midi dress with a young man in dark casual shirt"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top lg:absolute lg:inset-0 transition-transform duration-700 editorial-ease group-hover:scale-[1.02]"
            />
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/55 via-black/15 to-transparent pointer-events-none" />
            <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between gap-4 text-[#FAF8F4]">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#E6D5BC]">Trending Now</p>
                <p className="font-display text-2xl font-medium">Women&apos;s New Arrivals</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('catalog', 'women')}
                className="px-4 py-2 bg-white/95 text-[#111113] text-xs font-semibold rounded-full hover:bg-[#8E6D43] hover:text-white transition-colors whitespace-nowrap"
              >
                View Dresses &amp; Sets
              </button>
            </div>
          </div>
        </div>

        {/* Simple 4-Column Store Highlights */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Truck, title: 'Fast All-India Delivery', sub: `Free shipping on ₹${siteConfig.freeShippingThreshold}+ orders` },
            { icon: ShieldCheck, title: 'Safe & Easy Payment', sub: siteConfig.codEnabled ? 'UPI, Cards & Cash on Delivery' : 'Safe UPI & Card checkout' },
            { icon: Sparkles, title: 'Soft & Comfy Fabrics', sub: 'Cotton, satin & breezy linen styles' },
            { icon: CheckCircle2, title: 'Easy 7-Day Returns', sub: 'Simple size exchange or refund' },
          ].map((item) => (
            <div
              key={item.title}
              className="bg-white border border-[#E5DFD3] rounded-2xl px-5 py-4 flex items-start gap-3.5"
            >
              <item.icon className="w-5 h-5 text-[#8E6D43] shrink-0 mt-0.5 stroke-[1.75]" />
              <div>
                <p className="text-[13px] font-semibold text-[#111113]">{item.title}</p>
                <p className="text-xs text-[#6B645A] mt-0.5">{item.sub}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Saved for Later Showcase (appears immediately when user saves items) */}
      {savedProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
          <div className="bg-[#F5F0E7] border border-[#E5DFD3] rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5DFD3] pb-4">
              <div className="flex items-center gap-3">
                <Bookmark className="w-5 h-5 text-[#8E6D43] fill-[#8E6D43]" />
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#111113]">
                    Saved for Later
                  </h2>
                  <p className="text-xs text-[#6B645A]">
                    {savedProducts.length} saved {savedProducts.length === 1 ? 'item' : 'items'} — tap Move to Bag anytime.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="text-xs font-semibold text-[#111113] underline underline-offset-4 hover:text-[#8E6D43]"
              >
                View All Saved
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedProducts.slice(0, 3).map((prod) => (
                <div
                  key={`home_saved_${prod.id}`}
                  className="bg-white border border-[#E5DFD3] rounded-2xl p-3.5 flex items-center gap-3.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(prod)}
                    className="w-16 h-20 rounded-xl overflow-hidden bg-[#EFEBE3] shrink-0"
                  >
                    <ProductVisual
                      image={prod.images[0]}
                      visualKey={prod.visualKey}
                      colorHex={prod.colors[0]?.hex}
                      alt={prod.name}
                    />
                  </button>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(prod)}
                      className="font-display text-base font-semibold text-[#111113] truncate block text-left w-full hover:text-[#8E6D43]"
                    >
                      {prod.name}
                    </button>
                    <p className="text-xs font-bold tabular-nums text-[#111113]">
                      {formatINR(prod.discountPrice)}
                    </p>
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onMoveSavedToBag
                            ? onMoveSavedToBag(prod)
                            : onQuickAdd(prod, prod.sizes[1] || prod.sizes[0] || 'M', prod.colors[0]?.name || 'Standard', prod.colors[0]?.hex)
                        }
                        className="px-3 py-1.5 bg-[#111113] text-[#FAF8F4] text-[11px] font-semibold rounded-full hover:bg-[#8E6D43] transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <ShoppingBag className="w-3 h-3" /> Move to Bag
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(prod.id)}
                        aria-label={`Remove ${prod.name} from saved`}
                        className="p-1.5 text-[#8E877D] hover:text-[#9F1239] rounded-full"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. Special Women's Fashion Lookbook Strip */}
      {womensHighlights.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#8E6D43] font-semibold">
                Special Focus · Women
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#111113] mt-1">
                Trending Women&apos;s Outfits
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('catalog', 'women')}
              className="text-xs font-semibold text-[#111113] underline underline-offset-4 hover:text-[#8E6D43] whitespace-nowrap"
            >
              Shop All Women&apos;s Styles →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {womensHighlights.map((prod) => (
              <ProductCard
                key={`w_spot_${prod.id}`}
                product={prod}
                isWishlisted={wishlistIds.includes(prod.id)}
                isCompared={compareIds.includes(prod.id)}
                onSelectProduct={onSelectProduct}
                onQuickAdd={onQuickAdd}
                onBuyNow={onBuyNow}
                onQuickView={onQuickView}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
              />
            ))}
          </div>
        </section>
      )}

      {/* 4. Full Store Collection + Search + Simple Filter Tabs */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-7">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#8E6D43] font-semibold">
              Women &amp; Men Fashion
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#111113] mt-1">
              Shop Latest Styles
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-72">
              <form onSubmit={handleHomeSearch} className="relative">
                <Search className="w-4 h-4 text-[#6B645A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={homeSearch}
                  onChange={(e) => setHomeSearch(e.target.value)}
                  placeholder="Search dress, co-ord, shirt..."
                  aria-label="Search store products"
                  className="w-full pl-10 pr-20 py-2.5 text-xs bg-white border border-[#E5DFD3] rounded-full focus:outline-none focus:border-[#111113]"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3.5 py-1.5 bg-[#111113] text-white text-[11px] font-semibold rounded-full hover:bg-[#8E6D43] transition-colors"
                >
                  Search
                </button>
              </form>

              {homeSearch.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-[#E5DFD3] rounded-2xl shadow-xl z-30 overflow-hidden">
                  {searchMatches.length === 0 ? (
                    <p className="px-4 py-3.5 text-xs text-[#6B645A]">
                      No clothes found for &ldquo;{homeSearch.trim()}&rdquo;
                    </p>
                  ) : (
                    <>
                      <div className="divide-y divide-[#F0EAE0]">
                        {searchMatches.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => onSelectProduct(m)}
                            className="w-full px-4 py-3 text-left hover:bg-[#FAF8F4] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#111113] truncate">{m.name}</p>
                              <p className="text-[11px] text-[#6B645A] capitalize">
                                {m.gender} · {m.category}
                              </p>
                            </div>
                            <span className="text-xs font-bold text-[#111113] tabular-nums shrink-0">
                              {formatINR(m.discountPrice)}
                            </span>
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSearchSubmit?.(homeSearch.trim())}
                        className="w-full px-4 py-2.5 bg-[#FAF8F4] border-t border-[#E5DFD3] text-[11px] font-semibold text-[#111113] text-center hover:bg-[#EFEBE3]"
                      >
                        See all results →
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFEBE3] rounded-full w-fit">
              {[
                { id: 'women', label: 'Women' },
                { id: 'men', label: 'Men' },
                { id: 'bestsellers', label: 'Best Sellers' },
                { id: 'all', label: 'All Styles' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`px-4 py-2 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === tab.id
                      ? 'bg-[#111113] text-[#FAF8F4] shadow-sm'
                      : 'text-[#5A554E] hover:text-[#111113]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Simple Category Buttons */}
        <div className="flex flex-wrap items-center gap-2 pb-7 mb-8 border-b border-[#E5DFD3] text-xs font-medium text-[#5A554E]">
          {[
            { label: 'Women Dresses', gender: 'women' as const, cat: 'Dresses' },
            { label: 'Women Co-ord Sets', gender: 'women' as const, cat: 'Co-ord Sets' },
            { label: 'Women Tops', gender: 'women' as const, cat: 'Tops' },
            { label: 'Women Western Wear', gender: 'women' as const, cat: 'Western Wear' },
            { label: 'Women Jeans', gender: 'women' as const, cat: 'Jeans' },
            { label: 'Men Shirts', gender: 'men' as const, cat: 'Shirts' },
            { label: 'Men Hoodies', gender: 'men' as const, cat: 'Hoodies' },
            { label: 'Men Jackets', gender: 'men' as const, cat: 'Jackets' },
          ].map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => onNavigate('catalog', c.gender, c.cat)}
              className="px-4 py-1.5 bg-white border border-[#E5DFD3] rounded-full hover:border-[#111113] hover:text-[#111113] transition-colors whitespace-nowrap"
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* 3-Column Fashion Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {displayedProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              isCompared={compareIds.includes(product.id)}
              onSelectProduct={onSelectProduct}
              onQuickAdd={onQuickAdd}
              onBuyNow={onBuyNow}
              onQuickView={onQuickView}
              onToggleWishlist={onToggleWishlist}
              onToggleCompare={onToggleCompare}
            />
          ))}
        </div>

        <div className="mt-12 flex justify-center">
          <button
            type="button"
            onClick={() => onNavigate('catalog', 'all')}
            className="px-8 py-3.5 bg-[#111113] text-[#FAF8F4] text-xs font-semibold tracking-[0.06em] uppercase rounded-full hover:bg-[#8E6D43] transition-colors inline-flex items-center gap-2"
          >
            See All Clothes ({products.length} Styles) <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Customer Favorites */}
        {recommendedProducts.length > 0 && (
          <div className="mt-16 pt-12 border-t border-[#E5DFD3]">
            <div className="flex items-end justify-between gap-4 mb-7">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#8E6D43] font-semibold">
                  Top Rated
                </p>
                <h2 className="font-display text-3xl font-semibold text-[#111113] mt-1">
                  Most Loved Styles
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('catalog', 'women')}
                className="text-xs font-semibold text-[#111113] underline underline-offset-4 hover:text-[#8E6D43] whitespace-nowrap"
              >
                Explore Women&apos;s Edit
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8">
              {recommendedProducts.map((product) => (
                <ProductCard
                  key={`rec_${product.id}`}
                  product={product}
                  isWishlisted={wishlistIds.includes(product.id)}
                  isCompared={compareIds.includes(product.id)}
                  onSelectProduct={onSelectProduct}
                  onQuickAdd={onQuickAdd}
                  onBuyNow={onBuyNow}
                  onQuickView={onQuickView}
                  onToggleWishlist={onToggleWishlist}
                  onToggleCompare={onToggleCompare}
                />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 5. Simple Lookbook Photos, Reviews & Email Updates */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
        <div className="bg-white border border-[#E5DFD3] rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-[0_16px_40px_rgba(17,17,19,0.04)]">
          <div className="lg:col-span-6 relative min-h-[340px] bg-[#EFEBE3] overflow-hidden group">
            <img
              src={LOOKBOOK_KIT_IMAGE}
              alt="Stylish casual clothes flat-lay collection for women and men"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:absolute lg:inset-0 transition-transform duration-700 editorial-ease group-hover:scale-[1.03]"
            />
          </div>
          <div className="lg:col-span-6 p-8 sm:p-12 lg:p-14 flex flex-col justify-between gap-7">
            <div className="space-y-4">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#8E6D43] font-semibold">
                @devrajstylehub <span aria-hidden="true">·</span> Everyday Fashion
              </p>
              <h2
                className="font-display text-3xl sm:text-4xl font-semibold text-[#111113] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Easy Outfits for{' '}
                <span className="italic font-medium text-[#8E6D43]">College, Parties &amp; Travel</span>
              </h2>
              <p className="text-[15px] text-[#5A554E] leading-relaxed">
                Look stylish every day without spending too much. Mix and match our trendy women&apos;s dresses, co-ord sets, tops, and men&apos;s relaxed shirts &amp; hoodies.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3.5">
              {[
                '/src/assets/images/womens_satin_dress_1798649613112.jpg',
                '/src/assets/images/womens_party_coord_1798649612930.jpg',
                '/src/assets/images/womens_floral_maxi_1798649612452.jpg',
              ].map((imgSrc, i) => (
                <button
                  key={imgSrc}
                  type="button"
                  onClick={() => onNavigate('catalog', 'women')}
                  className="aspect-[4/5] rounded-2xl overflow-hidden bg-[#EFEBE3] border border-[#E5DFD3] group"
                >
                  <img
                    src={imgSrc}
                    alt={`Trendy women's fashion look ${i + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                  />
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#EFEAE0]">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.04em] uppercase text-[#111113] hover:text-[#8E6D43] transition-colors"
              >
                <Instagram className="w-4 h-4" /> Follow @devrajstylehub
              </a>
              <span className="text-xs text-[#6B645A]">
                Tag #OwnYourStyle
              </span>
            </div>
          </div>
        </div>

        {/* Customer Reviews */}
        <div>
          <div className="text-center max-w-xl mx-auto mb-10 space-y-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#8E6D43] font-semibold">
              Happy Customers
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#111113]">
              What People Say About Us
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STOREFRONT_TESTIMONIALS.map((t) => (
              <div
                key={t.name}
                className="bg-white border border-[#E5DFD3] rounded-2xl p-7 flex flex-col justify-between gap-6"
              >
                <p className="font-display italic text-xl text-[#272420] leading-relaxed">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <div className="pt-4 border-t border-[#F0EAE0] flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-[#111113]">{t.name}</p>
                    <p className="text-xs text-[#6B645A]">{t.city}</p>
                  </div>
                  <span className="text-[11px] uppercase tracking-wider text-[#8E6D43] font-medium">
                    Verified Buyer
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Simple Newsletter Banner */}
        <div className="bg-[#111113] text-[#FAF8F4] rounded-3xl p-8 sm:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-3">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#D6C5AA] font-semibold">
              10% Off First Order
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight">
              Get Updates on <span className="italic text-[#D6C5AA]">New Arrivals</span>
            </h2>
            <p className="text-sm text-[#CFC9BE]">
              Enter your email for new women&apos;s &amp; men&apos;s clothes alerts and discount codes.
            </p>
          </div>

          <form onSubmit={handleNewsletterSubmit} className="lg:col-span-6 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="you@example.com"
                aria-label="Email address for newsletter"
                className="flex-1 px-5 py-3.5 bg-[#1C1C20] border border-white/15 rounded-full text-sm text-white placeholder:text-[#8A857E] focus:outline-none focus:border-[#D6C5AA]"
              />
              <button
                type="submit"
                disabled={submittingNews}
                className="px-7 py-3.5 bg-[#D6C5AA] text-[#111113] text-xs font-bold tracking-[0.06em] uppercase rounded-full hover:bg-white transition-colors whitespace-nowrap"
              >
                {submittingNews ? 'Joining...' : 'Subscribe'}
              </button>
            </div>
            <label className="flex items-start gap-2.5 text-xs text-[#CFC9BE] cursor-pointer px-2">
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(e) => setMarketingConsent(e.target.checked)}
                className="mt-0.5 rounded border-white/30"
              />
              <span>
                Yes, send me new arrivals and discount offers from DEVRAJ STYLE HUB.
              </span>
            </label>
            {newsletterMsg && (
              <p
                className={`text-xs font-medium px-2 ${
                  newsletterMsg.type === 'ok' ? 'text-[#A7F3D0]' : 'text-[#FCA5A5]'
                }`}
              >
                {newsletterMsg.text}
              </p>
            )}
          </form>
        </div>
      </section>
    </main>
  );
};
