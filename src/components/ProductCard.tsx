import React, { useState } from 'react';
import { Eye, GitCompareArrows, Heart, ShoppingBag, Star } from 'lucide-react';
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
    <article className="group bg-white border border-[#E4E1DA] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div
        onClick={() => onSelectProduct(product)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onSelectProduct(product);
        }}
        className="relative aspect-[4/3] bg-[#EFECE6] overflow-hidden cursor-pointer"
      >
        <ProductVisual
          image={product.images[0]}
          visualKey={product.visualKey}
          colorHex={activeColor?.hex}
          alt={`${product.name} — ${product.gender} ${product.category}`}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />

        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={handleWishlistClick}
            title={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            className="w-8 h-8 rounded-full bg-white/95 border border-[#E4E1DA] flex items-center justify-center text-[#111111] hover:bg-[#111111] hover:text-white transition-colors"
          >
            <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current text-[#B91C1C]' : ''}`} />
          </button>

          {onToggleCompare && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCompare(product);
              }}
              title={isCompared ? 'Remove from compare' : 'Compare product'}
              aria-label={isCompared ? `Remove ${product.name} from compare` : `Compare ${product.name}`}
              className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors ${
                isCompared
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white/95 text-[#111111] border-[#E4E1DA] hover:bg-[#111111] hover:text-white'
              }`}
            >
              <GitCompareArrows className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {onQuickView && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickView(product);
            }}
            aria-label={`Quick view ${product.name}`}
            className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-lg bg-white/95 border border-[#E4E1DA] text-[11px] font-medium text-[#111111] hover:bg-[#111111] hover:text-white transition-colors inline-flex items-center gap-1.5 shadow-sm"
          >
            <Eye className="w-3.5 h-3.5" /> Quick View
          </button>
        )}

        {product.totalStock > 0 && product.totalStock <= 10 && (
          <span className="absolute bottom-3 left-3 bg-white/95 px-2.5 py-1 text-[11px] font-medium text-[#111111] rounded">
            Only {product.totalStock} left
          </span>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          {/* Unboxed clean metadata with typographic separator */}
          <div className="flex items-center justify-between text-xs text-[#6B6760]">
            <span className="uppercase tracking-wider font-medium">
              {product.gender} <span aria-hidden="true">·</span> {product.category}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums font-medium text-[#111111]">
              <Star className="w-3.5 h-3.5 fill-[#111111] text-[#111111]" />
              {product.ratingAvg.toFixed(1)}
            </span>
          </div>

          <h3
            onClick={() => onSelectProduct(product)}
            className="text-base font-semibold text-[#111111] leading-snug cursor-pointer hover:underline line-clamp-1"
          >
            {product.name}
          </h3>

          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-[15px] font-semibold text-[#111111]">
              {formatINR(product.discountPrice)}
            </span>
            {product.discountPercent > 0 && (
              <>
                <span className="text-xs text-[#8A857E] line-through">
                  {formatINR(product.price)}
                </span>
                <span className="text-xs font-medium text-[#8C5E3C]">
                  {product.discountPercent}% off
                </span>
              </>
            )}
          </div>
        </div>

        {/* Interactive color swatches & quick size selector */}
        <div className="pt-2 border-t border-[#F0EDE6] flex items-center justify-between gap-2">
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
                    ? 'border-[#111111] scale-110 ring-1 ring-[#111111] ring-offset-1'
                    : 'border-[#D6D2C9]'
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
                className={`px-1.5 py-0.5 text-[11px] font-medium rounded transition-colors ${
                  selectedSize === sz
                    ? 'bg-[#111111] text-white'
                    : 'text-[#57534E] hover:bg-[#F2EFE9]'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={product.totalStock === 0}
            onClick={handleQuickAddClick}
            className="flex-1 py-2.5 px-2.5 bg-[#111111] text-white text-[11px] sm:text-xs font-medium rounded-lg hover:bg-[#27272A] disabled:bg-[#D6D2C9] disabled:text-[#6B6760] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            {product.totalStock === 0
              ? 'Out of Stock'
              : justAdded
              ? `Added (${selectedSize})`
              : 'Add to Cart'}
          </button>

          {onBuyNow && product.totalStock > 0 && (
            <button
              type="button"
              onClick={handleBuyNowClick}
              className="py-2.5 px-3 bg-[#F2EFE9] text-[#111111] text-[11px] sm:text-xs font-semibold rounded-lg hover:bg-[#E7E2D8] transition-colors whitespace-nowrap shrink-0"
            >
              Buy Now
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
