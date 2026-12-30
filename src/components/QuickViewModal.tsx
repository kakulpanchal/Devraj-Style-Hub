import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  GitCompareArrows,
  Heart,
  Ruler,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import { Product } from '../types/ecommerce';
import { formatINR } from '../lib/validation';
import { ProductVisual } from './ProductVisual';

interface QuickViewModalProps {
  product: Product | null;
  isWishlisted: boolean;
  isCompared: boolean;
  onClose: () => void;
  onAddToCart: (product: Product, size: string, color: string, quantity: number, colorHex?: string) => void;
  onBuyNow: (product: Product, size: string, color: string, quantity: number, colorHex?: string) => void;
  onToggleWishlist: (productId: string) => void;
  onToggleCompare: (product: Product) => void;
  onOpenSizeGuide: (gender: 'men' | 'women' | 'unisex') => void;
  onViewFullDetails: (product: Product) => void;
}

export const QuickViewModal: React.FC<QuickViewModalProps> = ({
  product,
  isWishlisted,
  isCompared,
  onClose,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onToggleCompare,
  onOpenSizeGuide,
  onViewFullDetails,
}) => {
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');

  useEffect(() => {
    if (product) {
      setSelectedColorIdx(0);
      setSelectedSize(product.sizes[1] || product.sizes[0] || 'M');
    }
  }, [product]);

  if (!product) return null;

  const activeColor = product.colors[selectedColorIdx] || product.colors[0];

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
      <div className="bg-white border border-[#E4E1DA] rounded-2xl max-w-3xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-12 relative max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/95 border border-[#E4E1DA] flex items-center justify-center hover:bg-[#111111] hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="md:col-span-6 bg-[#EFECE6] aspect-[4/3] md:aspect-auto min-h-[280px]">
          <ProductVisual
            image={product.images[0]}
            visualKey={product.visualKey}
            colorHex={activeColor?.hex}
            alt={product.name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="md:col-span-6 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-[#6B6760] pr-8">
              <span className="uppercase tracking-wider font-medium">
                {product.gender} <span aria-hidden="true">·</span> {product.category}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums font-medium text-[#111111]">
                <Star className="w-3.5 h-3.5 fill-[#111111]" /> {product.ratingAvg.toFixed(1)}
              </span>
            </div>

            <h2 className="font-display text-xl font-bold text-[#111111]">{product.name}</h2>

            <div className="flex items-baseline gap-2.5 tabular-nums">
              <span className="text-xl font-bold text-[#111111]">
                {formatINR(product.discountPrice)}
              </span>
              <span className="text-xs text-[#8A857E] line-through">{formatINR(product.price)}</span>
              <span className="text-xs font-semibold text-[#8C5E3C]">{product.discountPercent}% off</span>
            </div>

            <p className="text-xs text-[#57534E] leading-relaxed line-clamp-3">
              {product.description}
            </p>

            {/* Color selector */}
            <div className="space-y-1.5 pt-1">
              <p className="text-xs font-semibold text-[#111111]">
                Color: <span className="font-normal text-[#57534E]">{activeColor?.name}</span>
              </p>
              <div className="flex items-center gap-2">
                {product.colors.map((c, idx) => (
                  <button
                    key={c.name}
                    type="button"
                    title={c.name}
                    onClick={() => setSelectedColorIdx(idx)}
                    className={`w-6 h-6 rounded-full border ${
                      selectedColorIdx === idx
                        ? 'border-[#111111] ring-2 ring-[#111111] ring-offset-1'
                        : 'border-[#D6D2C9]'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>

            {/* Size selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#111111]">Size</span>
                <button
                  type="button"
                  onClick={() => onOpenSizeGuide(product.gender)}
                  className="inline-flex items-center gap-1 font-medium text-[#111111] underline"
                >
                  <Ruler className="w-3.5 h-3.5" /> Size Guide
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {product.sizes.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(sz)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                      selectedSize === sz
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-[#FAF9F6] text-[#111111] border-[#E4E1DA]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#EFEAE0]">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={product.totalStock === 0}
                onClick={() => {
                  onAddToCart(product, selectedSize, activeColor?.name || 'Standard', 1, activeColor?.hex);
                  onClose();
                }}
                className="py-2.5 px-3 bg-[#111113] text-[#FAF8F4] text-xs font-semibold rounded-full hover:bg-[#8E6D43] disabled:bg-[#D6D0C6] inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <ShoppingBag className="w-3.5 h-3.5" /> {isWishlisted ? 'Move to Bag' : 'Add to Cart'}
              </button>
              <button
                type="button"
                disabled={product.totalStock === 0}
                onClick={() => {
                  onBuyNow(product, selectedSize, activeColor?.name || 'Standard', 1, activeColor?.hex);
                  onClose();
                }}
                className="py-2.5 px-3 bg-[#FAF8F4] text-[#111113] border border-[#111113] text-xs font-semibold rounded-full hover:bg-[#111113] hover:text-white disabled:opacity-50 transition-colors"
              >
                Buy Now
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                className={`flex-1 py-2 px-2.5 border rounded-full inline-flex items-center justify-center gap-1 transition-colors ${
                  isWishlisted
                    ? 'border-[#8E6D43] bg-[#F6F1E9] text-[#8E6D43]'
                    : 'border-[#E5DFD3] hover:border-[#111113]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current text-[#8E6D43]' : ''}`} />
                {isWishlisted ? 'Saved for Later' : 'Save for Later'}
              </button>
              <button
                type="button"
                onClick={() => onToggleCompare(product)}
                className={`flex-1 py-2 px-2.5 border rounded-full inline-flex items-center justify-center gap-1 transition-colors ${
                  isCompared ? 'border-[#111113] bg-[#111113] text-white' : 'border-[#E5DFD3] hover:border-[#111113]'
                }`}
              >
                <GitCompareArrows className="w-3.5 h-3.5" />
                {isCompared ? 'Comparing' : 'Compare'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewFullDetails(product);
                }}
                className="py-2 px-2.5 font-semibold text-[#111113] hover:text-[#8E6D43] inline-flex items-center gap-1 whitespace-nowrap"
              >
                Details <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
