import React, { useState } from 'react';
import { Bookmark, Eye, GitCompareArrows, Heart, ShoppingBag, Star } from 'lucide-react';
import { Product } from '../types/ecommerce';
import { formatINR } from '../lib/validation';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  isCompared?: boolean;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product, size: string, color: string, colorHex?: string) => void;
  onBuyNow?: (product: Product, size: string, color: string, colorHex?: string) => void;
  onQuickView?: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onToggleCompare?: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isWishlisted,
  isCompared = false,
  onSelectProduct,
  onQuickAdd,
  onBuyNow,
  onQuickView,
  onToggleWishlist,
  onToggleCompare,
}) => {
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes[1] || product.sizes[0] || 'M');
  const [justAdded, setJustAdded] = useState(false);

  const activeColor = product.colors[selectedColorIdx] || product.colors[0];

  const handleQuickAddClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onQuickAdd(product, selectedSize, activeColor?.name || 'Standard', activeColor?.hex);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  const handleBuyNowClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onBuyNow?.(product, selectedSize, activeColor?.name || 'Standard', activeColor?.hex);
  };

  const handleWishlistClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleWishlist(product.id);
  };

  return (
    <article className="group bg-white border border-[#E5DFD3] rounded-2xl overflow-hidden flex flex-col transition-all duration-300 editorial-ease hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(17,17,19,0.08)]">
      {/* Tall Editorial Portrait Frame */}
      <div
        onClick={() => onSelectProduct(product)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onSelectProduct(product);
        }}
        className="relative aspect-[4/5] bg-[#EFEBE3] overflow-hidden cursor-pointer"
      >
        <ProductVisual
          image={product.images[0]}
          visualKey={product.visualKey}
          colorHex={activeColor?.hex}
          alt={`${product.name} — ${product.gender} ${product.category}`}
          className="w-full h-full object-cover object-top transition-transform duration-500 editorial-ease group-hover:scale-[1.05]"
        />

        {/* Subtle bottom scrim on hover for effortless readability */}
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/35 via-black/10 to-transparent pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity" />

        {/* Corner Actions */}
        <div className="absolute top-3.5 right-3.5 flex flex-col gap-2">
          <button
            type="button"
            onClick={handleWishlistClick}
            title={isWishlisted ? 'Remove from Saved' : 'Save for Later'}
            aria-label={isWishlisted ? `Remove ${product.name} from saved` : `Save ${product.name} for later`}
            className="w-9 h-9 rounded-full bg-white/95 backdrop-blur-sm border border-[#E5DFD3] flex items-center justify-center text-[#111113] hover:bg-[#111113] hover:text-white transition-colors shadow-sm"
          >
            <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current text-[#9F1239]' : ''}`} />
          </button>

          {onToggleCompare && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCompare(product);
              }}
              title={isCompared ? 'Remove from compare' : 'Compare style'}
              aria-label={isCompared ? `Remove ${product.name} from compare` : `Compare ${product.name}`}
              className={`w-9 h-9 rounded-full backdrop-blur-sm border flex items-center justify-center transition-colors shadow-sm ${
                isCompared
                  ? 'bg-[#111113] text-white border-[#111113]'
                  : 'bg-white/95 text-[#111113] border-[#E5DFD3] hover:bg-[#111113] hover:text-white'
              }`}
            >
              <GitCompareArrows className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Low Stock Text Label (no pill clutter) */}
        {product.totalStock > 0 && product.totalStock <= 10 && (
          <span className="absolute top-3.5 left-3.5 bg-[#111113]/85 backdrop-blur-sm text-[#FAF8F4] px-2.5 py-1 text-[11px] font-medium tracking-wide rounded-full">
            Only {product.totalStock} left
          </span>
        )}

        {onQuickView && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickView(product);
            }}
            aria-label={`Quick view ${product.name}`}
            className="absolute bottom-3.5 left-3.5 right-3.5 py-2 px-3 rounded-full bg-white/95 backdrop-blur-sm text-[11px] font-semibold tracking-[0.04em] text-[#111113] hover:bg-[#111113] hover:text-white transition-all inline-flex items-center justify-center gap-1.5 shadow-sm opacity-95 md:opacity-0 md:translate-y-1 md:group-hover:opacity-100 md:group-hover:translate-y-0"
          >
            <Eye className="w-3.5 h-3.5" /> Quick View
          </button>
        )}
      </div>

      {/* Product Details & Controls */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5">
        <div className="space-y-1.5">
          {/* Unboxed clean metadata */}
          <div className="flex items-center justify-between text-[11px] text-[#6B645A]">
            <span className="uppercase tracking-[0.12em] font-medium">
              {product.gender} <span aria-hidden="true">·</span> {product.category}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums font-semibold text-[#111113]">
              <Star className="w-3 h-3 fill-[#8E6D43] text-[#8E6D43]" />
              {product.ratingAvg.toFixed(1)}
            </span>
          </div>

          <h3
            onClick={() => onSelectProduct(product)}
            className="font-display text-xl font-semibold text-[#111113] leading-snug cursor-pointer hover:text-[#8E6D43] transition-colors line-clamp-1"
          >
            {product.name}
          </h3>

          <div className="flex items-baseline gap-2.5 tabular-nums pt-0.5">
            <span className="text-[15px] font-bold text-[#111113]">
              {formatINR(product.discountPrice)}
            </span>
            {product.discountPercent > 0 && (
              <>
                <span className="text-xs text-[#8E877D] line-through">
                  {formatINR(product.price)}
                </span>
                <span className="text-[11px] font-semibold text-[#8E6D43]">
                  {product.discountPercent}% off
                </span>
              </>
            )}
          </div>
        </div>

        {/* Swatches & Quick Size Selector */}
        <div className="pt-2.5 border-t border-[#F0EAE0] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" aria-label="Available colors">
            {product.colors.slice(0, 4).map((color, idx) => (
              <button
                key={color.name}
                type="button"
                title={color.name}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedColorIdx(idx);
                }}
                className={`w-4 h-4 rounded-full border transition-transform ${
                  selectedColorIdx === idx
                    ? 'border-[#111113] scale-110 ring-1 ring-[#8E6D43] ring-offset-1'
                    : 'border-[#D4CCC0]'
                }`}
                style={{ backgroundColor: color.hex }}
              />
            ))}
          </div>

          <div className="flex items-center gap-1" aria-label="Quick sizes">
            {product.sizes.slice(0, 4).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedSize(sz);
                }}
                className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors ${
                  selectedSize === sz
                    ? 'bg-[#111113] text-[#FAF8F4]'
                    : 'text-[#5A554E] hover:bg-[#EFEBE3]'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        {/* Primary Purchase Actions: Add to Cart + Buy Now */}
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={product.totalStock === 0}
              onClick={handleQuickAddClick}
              className="py-2.5 px-3 bg-[#111113] text-[#FAF8F4] text-xs font-semibold tracking-[0.02em] rounded-full hover:bg-[#8E6D43] disabled:bg-[#D6D0C6] disabled:text-[#6B645A] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              {product.totalStock === 0
                ? 'Sold Out'
                : justAdded
                ? `Added (${selectedSize})`
                : isWishlisted
                ? 'Move to Bag'
                : 'Add to Cart'}
            </button>

            {onBuyNow && product.totalStock > 0 ? (
              <button
                type="button"
                onClick={handleBuyNowClick}
                className="py-2.5 px-3 bg-[#FAF8F4] text-[#111113] border border-[#111113] text-xs font-semibold tracking-[0.02em] rounded-full hover:bg-[#111113] hover:text-white transition-colors whitespace-nowrap"
              >
                Buy Now
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectProduct(product)}
                className="py-2.5 px-3 bg-[#FAF8F4] text-[#111113] border border-[#E5DFD3] text-xs font-semibold rounded-full hover:border-[#111113] transition-colors whitespace-nowrap"
              >
                View Style
              </button>
            )}
          </div>

          {/* Explicit Save for Later Toggle */}
          <button
            type="button"
            onClick={handleWishlistClick}
            className={`w-full py-1.5 text-[11px] font-medium inline-flex items-center justify-center gap-1.5 rounded-full transition-colors ${
              isWishlisted
                ? 'text-[#8E6D43] bg-[#F6F1E9] hover:bg-[#EFE7DA]'
                : 'text-[#6B645A] hover:text-[#111113] hover:bg-[#F5F1EA]'
            }`}
          >
            <Bookmark className={`w-3 h-3 ${isWishlisted ? 'fill-[#8E6D43] text-[#8E6D43]' : ''}`} />
            {isWishlisted ? 'Saved for Later — Click to Remove' : 'Save for Later'}
          </button>
        </div>
      </div>
    </article>
  );
};
