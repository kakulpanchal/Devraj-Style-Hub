import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Instagram, Search, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { AppView, Product, SiteConfig } from '../types/ecommerce';
import {
  HERO_CAMPAIGN_IMAGE,
  LOOKBOOK_KIT_IMAGE,
  STOREFRONT_TESTIMONIALS,
} from '../data/seedCatalog';
import { ProductCard } from './ProductCard';
import { formatINR, isValidEmail } from '../lib/validation';

interface HomepageProps {
  products: Product[];
  recentlyViewed?: Product[];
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
  onToggleCompare?: (product: Product) => void;
  onSubscribeNewsletter: (email: string) => Promise<void>;
}

export const Homepage: React.FC<HomepageProps> = ({
  products,
  recentlyViewed = [],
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
  onToggleCompare,
  onSubscribeNewsletter,
}) => {
  const [activeTab, setActiveTab] = useState<'new' | 'trending' | 'bestsellers' | 'seasonal'>('new');
  const [homeSearch, setHomeSearch] = useState('');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [newsletterMsg, setNewsletterMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submittingNews, setSubmittingNews] = useState(false);

  const displayedProducts = products
    .filter((p) => {
      if (activeTab === 'new') return p.isNewArrival;
      if (activeTab === 'trending') return p.isTrending;
      if (activeTab === 'bestsellers') return p.isBestSeller;
      return p.collection === 'Drop 04 Utility' || p.collection === 'Monsoon Street' || p.collection === 'Studio Edit';
    })
    .slice(0, 6);

  const recommendedProducts = useMemo(() => {
    const preferredCategories = new Set(
      [...recentlyViewed, ...products.filter((p) => wishlistIds.includes(p.id))].map(
        (p) => p.category,
      ),
    );
    const recentIds = new Set(recentlyViewed.map((p) => p.id));
    const scored = [...products]
      .filter((p) => !recentIds.has(p.id))
      .sort((a, b) => {
        const aAffinity = preferredCategories.has(a.category) ? 2 : 0;
        const bAffinity = preferredCategories.has(b.category) ? 2 : 0;
        if (bAffinity !== aAffinity) return bAffinity - aAffinity;
        return b.ratingAvg - a.ratingAvg;
      });
    return (scored.length >= 3 ? scored : products).slice(0, 3);
  }, [products, recentlyViewed, wishlistIds]);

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
      setNewsletterMsg({ type: 'err', text: 'Please check the consent box to receive updates and offers.' });
      return;
    }
    setSubmittingNews(true);
    try {
      await onSubscribeNewsletter(newsletterEmail);
      setNewsletterMsg({
        type: 'ok',
        text: 'Subscribed! Use code WELCOME10 at checkout for 10% off your order.',
      });
      setNewsletterEmail('');
    } catch {
      setNewsletterMsg({ type: 'err', text: 'Unable to subscribe right now. Please try again.' });
    } finally {
      setSubmittingNews(false);
    }
  };

  return (
    <main>
      {/* 1. Storefront Hero + Value Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12">
        <div className="bg-white border border-[#E4E1DA] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 p-8 sm:p-12 flex flex-col justify-between gap-8">
            <div className="space-y-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[#6B6760] font-medium">
                Autumn / Winter 2026 <span aria-hidden="true">·</span> Pan-India Drop
              </p>
              <h1
                className="font-display font-bold text-[#111111] leading-[1.08] tracking-tight"
                style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.4rem)', textWrap: 'balance' }}
              >
                {siteConfig.heroHeadline || 'Wear Your Vibe. Own Your Style.'}
              </h1>
              <p className="text-[15px] text-[#57534E] leading-relaxed max-w-md">
                Heavyweight 420 GSM streetwear hoodies, architectural linen co-ord sets, and raw boxy denim designed for young India. Priced honestly from ₹899.
              </p>
            </div>

            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('catalog', 'men')}
                  className="px-6 py-3 bg-[#111111] text-white text-sm font-medium rounded-lg hover:bg-[#27272A] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  Shop Men <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('catalog', 'women')}
                  className="px-6 py-3 bg-[#F2EFE9] text-[#111111] text-sm font-medium rounded-lg hover:bg-[#E7E2D8] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  Shop Women <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="pt-4 border-t border-[#EFECE6] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B6760]">
                <span>Free delivery above ₹{siteConfig.freeShippingThreshold}</span>
                <span aria-hidden="true">·</span>
                <span>Code VIBE15 for 15% off</span>
                <span aria-hidden="true">·</span>
                <span>7-day easy returns</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 relative min-h-[360px] lg:min-h-[520px] bg-[#EFECE6]">
            <img
              src={HERO_CAMPAIGN_IMAGE}
              alt="Devraj Style Hub editorial models wearing charcoal twill bomber, wide-leg denim, oatmeal blazer, and cargo trousers"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          </div>
        </div>

        {/* Full-width 4-column trust strip */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Truck, title: 'Express Pan-India Dispatch', sub: `Free shipping on orders ₹${siteConfig.freeShippingThreshold}+` },
            { icon: ShieldCheck, title: 'Razorpay UPI & Card Trust', sub: siteConfig.codEnabled ? 'UPI, Cards, Net Banking & COD' : '256-bit verified online checkout' },
            { icon: Sparkles, title: 'Heavyweight Fabric Spec', sub: '260–420 GSM combed cotton & linen' },
            { icon: CheckCircle2, title: '7-Day Hassle-Free Exchange', sub: 'Instant size swap or refund request' },
          ].map((item) => (
            <div
              key={item.title}
              className="bg-white border border-[#E4E1DA] rounded-xl px-5 py-4 flex items-start gap-3"
            >
              <item.icon className="w-5 h-5 text-[#111111] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#111111]">{item.title}</p>
                <p className="text-xs text-[#6B6760] mt-0.5">{item.sub}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Curated Collections, Quick Search & Tabbed Product Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#6B6760] font-medium">
              {siteConfig.featuredCollectionTitle || 'Drop 04 — Everyday Western Utility'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111] mt-1">
              Curated Western Essentials
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-72">
              <form onSubmit={handleHomeSearch} className="relative">
                <Search className="w-4 h-4 text-[#6B6760] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={homeSearch}
                  onChange={(e) => setHomeSearch(e.target.value)}
                  placeholder="Search hoodies, co-ords, denim..."
                  aria-label="Search store products"
                  className="w-full pl-9 pr-16 py-2 text-xs bg-white border border-[#E4E1DA] rounded-lg focus:outline-none focus:border-[#111111]"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-[#111111] text-white text-[11px] font-medium rounded"
                >
                  Search
                </button>
              </form>

              {homeSearch.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-[#E4E1DA] rounded-xl shadow-lg z-30 overflow-hidden">
                  {searchMatches.length === 0 ? (
                    <p className="px-3.5 py-3 text-xs text-[#6B6760]">
                      No styles matching &ldquo;{homeSearch.trim()}&rdquo;
                    </p>
                  ) : (
                    <>
                      <div className="divide-y divide-[#F0EDE6]">
                        {searchMatches.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => onSelectProduct(m)}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF9F6] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#111111] truncate">{m.name}</p>
                              <p className="text-[11px] text-[#6B6760] capitalize">
                                {m.gender} · {m.category}
                              </p>
                            </div>
                            <span className="text-xs font-semibold text-[#111111] tabular-nums shrink-0">
                              {formatINR(m.discountPrice)}
                            </span>
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSearchSubmit?.(homeSearch.trim())}
                        className="w-full px-3.5 py-2 bg-[#FAF9F6] border-t border-[#E4E1DA] text-[11px] font-semibold text-[#111111] text-center hover:bg-[#EFECE6]"
                      >
                        View all results in Catalog →
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE6] rounded-lg w-fit">
              {[
                { id: 'new', label: 'New Arrivals' },
                { id: 'trending', label: 'Trending' },
                { id: 'bestsellers', label: 'Best Sellers' },
                { id: 'seasonal', label: 'Seasonal Edit' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === tab.id
                      ? 'bg-white text-[#111111] shadow-sm'
                      : 'text-[#57534E] hover:text-[#111111]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Category Quick-Jump Row */}
        <div className="flex flex-wrap items-center gap-2 pb-6 mb-6 border-b border-[#E4E1DA] text-xs font-medium text-[#57534E]">
          <span className="text-[#111111] font-semibold mr-2">Shop by Category:</span>
          {[
            { label: 'Men Hoodies', gender: 'men' as const, cat: 'Hoodies' },
            { label: 'Men T-Shirts', gender: 'men' as const, cat: 'T-Shirts' },
            { label: 'Men Jeans', gender: 'men' as const, cat: 'Jeans' },
            { label: 'Men Jackets', gender: 'men' as const, cat: 'Jackets' },
            { label: 'Women Co-ord Sets', gender: 'women' as const, cat: 'Co-ord Sets' },
            { label: 'Women Dresses', gender: 'women' as const, cat: 'Dresses' },
            { label: 'Women Tops', gender: 'women' as const, cat: 'Tops' },
            { label: 'Women Jeans', gender: 'women' as const, cat: 'Jeans' },
          ].map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => onNavigate('catalog', c.gender, c.cat)}
              className="px-3 py-1.5 bg-white border border-[#E4E1DA] rounded-md hover:border-[#111111] hover:text-[#111111] transition-colors whitespace-nowrap"
            >
              {c.label}
            </button>
          ))}
        </div>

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

        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => onNavigate('catalog', 'all')}
            className="px-7 py-3 bg-[#111111] text-white text-sm font-medium rounded-lg hover:bg-[#27272A] transition-colors inline-flex items-center gap-2"
          >
            Explore Complete Catalog ({products.length} Styles) <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Recommended For You Shelf */}
        {recommendedProducts.length > 0 && (
          <div className="mt-14 pt-10 border-t border-[#E4E1DA]">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[#6B6760] font-medium">
                  Personalized Picks
                </p>
                <h2 className="font-display text-2xl font-bold text-[#111111] mt-1">
                  Recommended For You
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('catalog', 'all')}
                className="text-xs font-medium text-[#111111] hover:underline whitespace-nowrap"
              >
                View All Styles
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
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

      {/* 3. Editorial Lookbook, Testimonials & Newsletter */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {/* Split Lookbook Feature */}
        <div className="bg-white border border-[#E4E1DA] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 relative min-h-[320px] bg-[#EFECE6]">
            <img
              src={LOOKBOOK_KIT_IMAGE}
              alt="Flat-lay styling of Devraj Style Hub boxy graphic tee, olive cargo trousers, and brushed flannel overshirt"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          </div>
          <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <p className="text-xs uppercase tracking-[0.16em] text-[#6B6760] font-medium">
                @devrajstylehub <span aria-hidden="true">·</span> Community Lookbook
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111]" style={{ textWrap: 'balance' }}>
                Built for Indian Streets, Campuses &amp; Studios
              </h2>
              <p className="text-[15px] text-[#57534E] leading-relaxed">
                Every piece is patterned for effortless movement and breathable all-season wear. Combine our 260 GSM boxy tees with wide-leg denim or layer an oversized flannel for crisp evenings.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2">
              {[
                '/src/assets/images/mens_oversized_hoodie_1797231166034.jpg',
                '/src/assets/images/womens_coord_set_1797231167634.jpg',
                '/src/assets/images/womens_linen_dress_1797231167462.jpg',
              ].map((imgSrc, i) => (
                <button
                  key={imgSrc}
                  type="button"
                  onClick={() => onNavigate('catalog', i === 0 ? 'men' : 'women')}
                  className="aspect-[4/3] rounded-lg overflow-hidden bg-[#EFECE6] border border-[#E4E1DA] group"
                >
                  <img
                    src={imgSrc}
                    alt={`Devraj Style Hub community look ${i + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#EFECE6]">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#111111] hover:underline"
              >
                <Instagram className="w-4 h-4" /> Follow @devrajstylehub
              </a>
              <span className="text-xs text-[#6B6760]">
                Tag #OwnYourStyle to get featured
              </span>
            </div>
          </div>
        </div>

        {/* Customer Reviews */}
        <div>
          <div className="mb-6">
            <p className="text-xs uppercase tracking-[0.16em] text-[#6B6760] font-medium">
              Verified Community Reviews
            </p>
            <h2 className="font-display text-2xl font-bold text-[#111111] mt-1">
              Worn Across 140+ Cities in India
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STOREFRONT_TESTIMONIALS.map((t) => (
              <div
                key={t.name}
                className="bg-white border border-[#E4E1DA] rounded-xl p-6 flex flex-col justify-between gap-4"
              >
                <p className="text-sm text-[#3F3D3A] leading-relaxed">"{t.quote}"</p>
                <div className="pt-3 border-t border-[#F0EDE6]">
                  <p className="text-sm font-semibold text-[#111111]">{t.name}</p>
                  <p className="text-xs text-[#6B6760]">{t.city}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Newsletter Subscription with Explicit Consent */}
        <div className="bg-[#111111] text-[#FAF9F6] rounded-2xl p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-2">
            <p className="text-xs uppercase tracking-[0.16em] text-[#A8A29E] font-medium">
              Early Drop Access <span aria-hidden="true">·</span> 10% Welcome Code
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">
              Join the DEVRAJ STYLE HUB Drop List
            </h2>
            <p className="text-sm text-[#D6D2C9]">
              Get notified on restocks, new seasonal edits, and subscriber-only coupons. Unsubscribe anytime.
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
                className="flex-1 px-4 py-3 bg-[#1E1E21] border border-[#323236] rounded-lg text-sm text-white placeholder:text-[#8A857E] focus:outline-none focus:border-white"
              />
              <button
                type="submit"
                disabled={submittingNews}
                className="px-6 py-3 bg-[#FAF9F6] text-[#111111] text-sm font-semibold rounded-lg hover:bg-[#E7E2D8] transition-colors whitespace-nowrap"
              >
                {submittingNews ? 'Subscribing...' : 'Subscribe'}
              </button>
            </div>
            <label className="flex items-start gap-2.5 text-xs text-[#D6D2C9] cursor-pointer">
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(e) => setMarketingConsent(e.target.checked)}
                className="mt-0.5 rounded border-[#57534E]"
              />
              <span>
                I consent to receive new collection announcements and promotional offers from DEVRAJ STYLE HUB.
              </span>
            </label>
            {newsletterMsg && (
              <p
                className={`text-xs font-medium ${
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
