import React, { useMemo, useState } from 'react';
import { RotateCcw, Ruler, Search, SlidersHorizontal, X } from 'lucide-react';
import { FilterState, Product, SortOption } from '../types/ecommerce';
import { formatINR } from '../lib/validation';
import { ProductCard } from './ProductCard';

interface CatalogPageProps {
  products: Product[];
  recentlyViewed: Product[];
  wishlistIds: string[];
  compareIds?: string[];
  filters: FilterState;
  onChangeFilters: (next: FilterState) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product, size: string, color: string, colorHex?: string) => void;
  onBuyNow?: (product: Product, size: string, color: string, colorHex?: string) => void;
  onQuickView?: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onToggleCompare?: (product: Product) => void;
  onOpenSizeGuide?: (gender: 'men' | 'women' | 'unisex') => void;
}

const MEN_CATEGORIES = ['T-Shirts', 'Shirts', 'Jeans', 'Trousers', 'Hoodies', 'Jackets', 'Casual Wear'];
const WOMEN_CATEGORIES = ['Tops', 'Dresses', 'Jeans', 'Co-ord Sets', 'Shirts', 'Western Wear', 'Casual Wear'];
const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL', '26', '28', '30', '32', '34'];

export const CatalogPage: React.FC<CatalogPageProps> = ({
  products,
  recentlyViewed,
  wishlistIds,
  compareIds = [],
  filters,
  onChangeFilters,
  onSelectProduct,
  onQuickAdd,
  onBuyNow,
  onQuickView,
  onToggleWishlist,
  onToggleCompare,
  onOpenSizeGuide,
}) => {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const availableCategories = useMemo(() => {
    if (filters.gender === 'men') return MEN_CATEGORIES;
    if (filters.gender === 'women') return WOMEN_CATEGORIES;
    return Array.from(new Set([...MEN_CATEGORIES, ...WOMEN_CATEGORIES]));
  }, [filters.gender]);

  const availableCollections = useMemo(
    () => Array.from(new Set(products.map((p) => p.collection))),
    [products],
  );

  const availableColors = useMemo(() => {
    const colorMap = new Map<string, string>();
    products.forEach((p) =>
      p.colors.forEach((c) => {
        if (!colorMap.has(c.name)) colorMap.set(c.name, c.hex);
      }),
    );
    return Array.from(colorMap.entries())
      .map(([name, hex]) => ({ name, hex }))
      .slice(0, 14);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = filters.searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (filters.gender !== 'all' && p.gender !== filters.gender && p.gender !== 'unisex') {
        return false;
      }
      if (filters.category && p.category !== filters.category) return false;
      if (filters.size && !p.sizes.includes(filters.size)) return false;
      if (filters.color && !p.colors.some((c) => c.name === filters.color)) return false;
      if (filters.collection && p.collection !== filters.collection) return false;
      if (p.discountPrice < filters.minPrice || p.discountPrice > filters.maxPrice) return false;
      if (filters.onlyNewArrivals && !p.isNewArrival) return false;
      if (filters.onlyBestSellers && !p.isBestSeller) return false;
      if (filters.inStockOnly && p.totalStock <= 0) return false;
      if (filters.minDiscount > 0 && p.discountPercent < filters.minDiscount) return false;
      if (filters.minRating > 0 && p.ratingAvg < filters.minRating) return false;
      if (q) {
        const haystack = `${p.name} ${p.brand} ${p.category} ${p.collection} ${p.description} ${p.fabric}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    switch (filters.sortBy) {
      case 'price_asc':
        sorted.sort((a, b) => a.discountPrice - b.discountPrice);
        break;
      case 'price_desc':
        sorted.sort((a, b) => b.discountPrice - a.discountPrice);
        break;
      case 'rating':
        sorted.sort((a, b) => b.ratingAvg - a.ratingAvg);
        break;
      case 'popular':
        sorted.sort((a, b) => b.ratingCount - a.ratingCount);
        break;
      case 'newest':
      default:
        sorted.sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival));
        break;
    }
    return sorted;
  }, [products, filters]);

  const resetFilters = () => {
    onChangeFilters({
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
  };

  const hasActiveFilters = Boolean(
    filters.category ||
      filters.size ||
      filters.color ||
      filters.collection ||
      filters.searchQuery ||
      filters.onlyNewArrivals ||
      filters.onlyBestSellers ||
      filters.inStockOnly ||
      filters.minDiscount > 0 ||
      filters.minRating > 0 ||
      filters.minPrice > 0 ||
      filters.maxPrice < 5000,
  );

  const FilterControls = () => (
    <div className="space-y-6">
      {/* Gender */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#111111] mb-2.5">
          Department
        </p>
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#EFECE6] rounded-lg">
          {(['all', 'men', 'women'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => onChangeFilters({ ...filters, gender: g, category: '' })}
              className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                filters.gender === g ? 'bg-white text-[#111111] shadow-sm' : 'text-[#57534E]'
              }`}
            >
              {g === 'all' ? 'All' : g}
            </button>
          ))}
        </div>
      </div>

      {/* Category */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#111111] mb-2.5">
          Category
        </p>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => onChangeFilters({ ...filters, category: '' })}
            className={`text-left px-2.5 py-1.5 text-xs rounded-md transition-colors ${
              filters.category === '' ? 'bg-[#111111] text-white font-medium' : 'text-[#57534E] hover:bg-[#EFECE6]'
            }`}
          >
            All Categories
          </button>
          {availableCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onChangeFilters({ ...filters, category: cat })}
              className={`text-left px-2.5 py-1.5 text-xs rounded-md transition-colors ${
                filters.category === cat ? 'bg-[#111111] text-white font-medium' : 'text-[#57534E] hover:bg-[#EFECE6]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold uppercase tracking-wider text-[#111111]">Price Range</span>
          <span className="font-mono tabular-nums font-medium text-[#111111]">
            {formatINR(filters.minPrice)} – {formatINR(filters.maxPrice)}
          </span>
        </div>
        <input
          type="range"
          min={800}
          max={5000}
          step={100}
          value={filters.maxPrice}
          onChange={(e) => onChangeFilters({ ...filters, maxPrice: Number(e.target.value) })}
          className="w-full accent-[#111111]"
        />
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: 'All', min: 0, max: 5000 },
            { label: 'Under ₹1,500', min: 0, max: 1500 },
            { label: '₹1,500–₹2,500', min: 1500, max: 2500 },
            { label: '₹2,500+', min: 2500, max: 5000 },
          ].map((preset) => {
            const active = filters.minPrice === preset.min && filters.maxPrice === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChangeFilters({ ...filters, minPrice: preset.min, maxPrice: preset.max })}
                className={`px-2 py-1 text-[11px] rounded border transition-colors ${
                  active
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#57534E] border-[#E4E1DA] hover:border-[#111111]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Size */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#111111]">Size</p>
          {onOpenSizeGuide && (
            <button
              type="button"
              onClick={() => onOpenSizeGuide(filters.gender === 'all' ? 'unisex' : filters.gender)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#111111] underline"
            >
              <Ruler className="w-3 h-3" /> Size Guide
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ALL_SIZES.map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() =>
                onChangeFilters({ ...filters, size: filters.size === sz ? '' : sz })
              }
              className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors ${
                filters.size === sz
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#57534E] border-[#E4E1DA] hover:border-[#111111]'
              }`}
            >
              {sz}
            </button>
          ))}
        </div>
      </div>

      {/* Color Swatch Filter */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#111111]">Colour</p>
          {filters.color && (
            <button
              type="button"
              onClick={() => onChangeFilters({ ...filters, color: '' })}
              className="text-[11px] text-[#6B6760] hover:text-[#111111] underline"
            >
              Any
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {availableColors.map((col) => {
            const active = filters.color === col.name;
            return (
              <button
                key={col.name}
                type="button"
                onClick={() =>
                  onChangeFilters({ ...filters, color: active ? '' : col.name })
                }
                className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] rounded-md border transition-colors ${
                  active
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#57534E] border-[#E4E1DA] hover:border-[#111111]'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full border border-[#D6D2C9] shrink-0"
                  style={{ backgroundColor: col.hex }}
                />
                <span>{col.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Collection */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#111111] mb-2.5">
          Collection
        </p>
        <select
          value={filters.collection}
          onChange={(e) => onChangeFilters({ ...filters, collection: e.target.value })}
          className="w-full px-3 py-2 text-xs bg-white border border-[#E4E1DA] rounded-lg focus:outline-none focus:border-[#111111]"
        >
          <option value="">All Collections</option>
          {availableCollections.map((col) => (
            <option key={col} value={col}>
              {col}
            </option>
          ))}
        </select>
      </div>

      {/* Discount & Customer Rating */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#111111] mb-1.5">
            Min Discount
          </p>
          <select
            value={filters.minDiscount}
            onChange={(e) => onChangeFilters({ ...filters, minDiscount: Number(e.target.value) })}
            className="w-full px-2.5 py-2 text-xs bg-white border border-[#E4E1DA] rounded-lg"
          >
            <option value={0}>Any</option>
            <option value={15}>15% or more</option>
            <option value={25}>25% or more</option>
            <option value={30}>30% or more</option>
          </select>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#111111] mb-1.5">
            Min Rating
          </p>
          <select
            value={filters.minRating}
            onChange={(e) => onChangeFilters({ ...filters, minRating: Number(e.target.value) })}
            className="w-full px-2.5 py-2 text-xs bg-white border border-[#E4E1DA] rounded-lg"
          >
            <option value={0}>All Ratings</option>
            <option value={4.5}>4.5 ★ &amp; up</option>
            <option value={4.8}>4.8 ★ &amp; up</option>
          </select>
        </div>
      </div>

      {/* Flags */}
      <div className="space-y-2 pt-2 border-t border-[#E4E1DA]">
        <label className="flex items-center gap-2 text-xs text-[#111111] cursor-pointer">
          <input
            type="checkbox"
            checked={filters.inStockOnly}
            onChange={(e) => onChangeFilters({ ...filters, inStockOnly: e.target.checked })}
            className="rounded border-[#D6D2C9]"
          />
          In Stock Only
        </label>
        <label className="flex items-center gap-2 text-xs text-[#111111] cursor-pointer">
          <input
            type="checkbox"
            checked={filters.onlyNewArrivals}
            onChange={(e) => onChangeFilters({ ...filters, onlyNewArrivals: e.target.checked })}
            className="rounded border-[#D6D2C9]"
          />
          New Arrivals Only
        </label>
        <label className="flex items-center gap-2 text-xs text-[#111111] cursor-pointer">
          <input
            type="checkbox"
            checked={filters.onlyBestSellers}
            onChange={(e) => onChangeFilters({ ...filters, onlyBestSellers: e.target.checked })}
            className="rounded border-[#D6D2C9]"
          />
          Best Sellers Only
        </label>
      </div>

      <button
        type="button"
        onClick={resetFilters}
        className="w-full py-2 px-3 border border-[#E4E1DA] bg-white text-xs font-medium text-[#111111] rounded-lg hover:bg-[#EFECE6] inline-flex items-center justify-center gap-1.5"
      >
        <RotateCcw className="w-3.5 h-3.5" /> Reset All Filters
      </button>
    </div>
  );

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Page Title & Toolbar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4E1DA]">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-[#6B6760] font-medium">
            DEVRAJ STYLE HUB <span aria-hidden="true">·</span> {filters.gender === 'all' ? 'All Collections' : `${filters.gender} Edit`}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111111] mt-1">
            {filters.category
              ? `${filters.gender === 'all' ? '' : `${filters.gender.toUpperCase()} · `}${filters.category}`
              : filters.gender === 'men'
              ? "Men's Western & Streetwear"
              : filters.gender === 'women'
              ? "Women's Western & Co-ord Edit"
              : 'Complete Apparel Catalog'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#6B6760] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={filters.searchQuery}
              onChange={(e) => onChangeFilters({ ...filters, searchQuery: e.target.value })}
              placeholder="Search hoodies, jeans, co-ords..."
              aria-label="Search catalog products"
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-[#E4E1DA] rounded-lg focus:outline-none focus:border-[#111111]"
            />
          </div>

          <select
            value={filters.sortBy}
            onChange={(e) => onChangeFilters({ ...filters, sortBy: e.target.value as SortOption })}
            aria-label="Sort products"
            className="px-3 py-2 text-xs sm:text-sm bg-white border border-[#E4E1DA] rounded-lg focus:outline-none focus:border-[#111111]"
          >
            <option value="newest">Sort: Newest</option>
            <option value="popular">Sort: Popularity</option>
            <option value="rating">Sort: Customer Rating</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden px-3 py-2 bg-white border border-[#E4E1DA] rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
          </button>
        </div>
      </div>

      {/* Main Grid: Sidebar Filters + Product Cards */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="hidden lg:block lg:col-span-3 bg-white border border-[#E4E1DA] rounded-xl p-5 sticky top-28">
          <FilterControls />
        </aside>

        <div className="lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B6760] mb-4">
            <span className="tabular-nums font-medium">
              Showing {filteredProducts.length} of {products.length} pieces
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-[#111111] font-medium hover:underline"
              >
                Clear all filters
              </button>
            )}
          </div>

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-1.5 mb-5">
              {filters.category && (
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, category: '' })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#E4E1DA] rounded-md text-[11px] text-[#111111] hover:border-[#111111]"
                >
                  Category: {filters.category} <X className="w-3 h-3" />
                </button>
              )}
              {filters.size && (
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, size: '' })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#E4E1DA] rounded-md text-[11px] text-[#111111] hover:border-[#111111]"
                >
                  Size: {filters.size} <X className="w-3 h-3" />
                </button>
              )}
              {filters.color && (
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, color: '' })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#E4E1DA] rounded-md text-[11px] text-[#111111] hover:border-[#111111]"
                >
                  Colour: {filters.color} <X className="w-3 h-3" />
                </button>
              )}
              {(filters.minPrice > 0 || filters.maxPrice < 5000) && (
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, minPrice: 0, maxPrice: 5000 })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#E4E1DA] rounded-md text-[11px] text-[#111111] hover:border-[#111111]"
                >
                  Price: {formatINR(filters.minPrice)}–{formatINR(filters.maxPrice)} <X className="w-3 h-3" />
                </button>
              )}
              {filters.minDiscount > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, minDiscount: 0 })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#E4E1DA] rounded-md text-[11px] text-[#111111] hover:border-[#111111]"
                >
                  {filters.minDiscount}%+ off <X className="w-3 h-3" />
                </button>
              )}
              {filters.minRating > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, minRating: 0 })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#E4E1DA] rounded-md text-[11px] text-[#111111] hover:border-[#111111]"
                >
                  {filters.minRating}★+ <X className="w-3 h-3" />
                </button>
              )}
              {filters.inStockOnly && (
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, inStockOnly: false })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#E4E1DA] rounded-md text-[11px] text-[#111111] hover:border-[#111111]"
                >
                  In Stock <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-[#E4E1DA] rounded-xl p-12 text-center space-y-3">
              <p className="font-display text-lg font-semibold text-[#111111]">
                No styles match those filters
              </p>
              <p className="text-sm text-[#6B6760]">
                Try widening your price range or resetting category filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium rounded-lg"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredProducts.map((product) => (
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
          )}

          {/* Recently Viewed Strip */}
          {recentlyViewed.length > 0 && (
            <section className="mt-12 pt-8 border-t border-[#E4E1DA]">
              <h2 className="font-display text-xl font-bold text-[#111111] mb-4">
                Recently Viewed
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                {recentlyViewed.slice(0, 3).map((item) => (
                  <ProductCard
                    key={`rv_${item.id}`}
                    product={item}
                    isWishlisted={wishlistIds.includes(item.id)}
                    isCompared={compareIds.includes(item.id)}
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
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end lg:hidden">
          <div className="w-80 max-w-full bg-[#FAF9F6] h-full overflow-y-auto p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-[#E4E1DA] pb-3">
              <p className="font-display font-semibold text-base">Filter Catalog</p>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 rounded-lg border border-[#E4E1DA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <FilterControls />
          </div>
        </div>
      )}
    </main>
  );
};
