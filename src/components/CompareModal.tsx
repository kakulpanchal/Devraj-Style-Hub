import React from 'react';
import { ShoppingBag, Star, Trash2, X } from 'lucide-react';
import { Product } from '../types/ecommerce';
import { formatINR } from '../lib/validation';
import { ProductVisual } from './ProductVisual';

interface CompareModalProps {
  open: boolean;
  products: Product[];
  onClose: () => void;
  onRemoveProduct: (productId: string) => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, size: string, color: string, colorHex?: string) => void;
  onBuyNow: (product: Product, size: string, color: string, colorHex?: string) => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  open,
  products,
  onClose,
  onRemoveProduct,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
      <div className="bg-white border border-[#E4E1DA] rounded-2xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E1DA] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111111]">
              Compare Products ({products.length})
            </h2>
            <p className="text-xs text-[#6B6760]">
              Side-by-side comparison of fabric, fit, pricing, sizes, and ratings
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="p-2 rounded-lg border border-[#E4E1DA] hover:bg-[#EFECE6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-x-auto overflow-y-auto">
          {products.length === 0 ? (
            <p className="text-sm text-[#6B6760] text-center py-10">
              Select up to 4 products from the catalog to compare side-by-side.
            </p>
          ) : (
            <table className="w-full text-xs text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-[#E4E1DA] align-top">
                  <th className="py-3 pr-4 w-36 text-[#6B6760] font-semibold uppercase tracking-wider">
                    Style
                  </th>
                  {products.map((p) => (
                    <th key={p.id} className="py-3 px-3 min-w-[190px] font-normal">
                      <div className="space-y-2">
                        <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-[#EFECE6] border border-[#E4E1DA]">
                          <ProductVisual
                            image={p.images[0]}
                            visualKey={p.visualKey}
                            colorHex={p.colors[0]?.hex}
                            alt={p.name}
                          />
                          <button
                            type="button"
                            onClick={() => onRemoveProduct(p.id)}
                            aria-label={`Remove ${p.name} from compare`}
                            className="absolute top-2 right-2 p-1.5 rounded-full bg-white/95 border border-[#E4E1DA] text-[#57534E] hover:text-[#B91C1C]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectProduct(p);
                          }}
                          className="text-sm font-semibold text-[#111111] hover:underline text-left block"
                        >
                          {p.name}
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE6]">
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#111111]">Price</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-3 tabular-nums">
                      <span className="font-bold text-sm text-[#111111]">{formatINR(p.discountPrice)}</span>{' '}
                      <span className="text-[#8A857E] line-through">{formatINR(p.price)}</span>{' '}
                      <span className="text-[#8C5E3C] font-medium">({p.discountPercent}% off)</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#111111]">Rating</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-3 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-medium text-[#111111]">
                        <Star className="w-3.5 h-3.5 fill-[#111111]" /> {p.ratingAvg.toFixed(1)} ({p.ratingCount})
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#111111]">Category</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-3 capitalize text-[#57534E]">
                      {p.gender} · {p.category} ({p.collection})
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#111111]">Fabric</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-3 text-[#57534E]">
                      {p.fabric || '100% Combed Cotton'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#111111]">Fit Profile</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-3 text-[#57534E]">
                      {p.fit || 'Contemporary Relaxed Fit'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#111111]">Sizes</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-3 text-[#111111] font-medium">
                      {p.sizes.join(', ')}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#111111]">Colors</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {p.colors.map((c) => (
                          <span key={c.name} className="inline-flex items-center gap-1 text-[#57534E]">
                            <span
                              className="w-3 h-3 rounded-full border border-[#D6D2C9]"
                              style={{ backgroundColor: c.hex }}
                            />
                            {c.name}
                          </span>
                        ))}
                      </div>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#111111]">Stock</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-3 tabular-nums">
                      {p.totalStock > 0 ? `${p.totalStock} available` : 'Out of Stock'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-4 pr-4 font-semibold text-[#111111]">Actions</td>
                  {products.map((p) => {
                    const defSize = p.sizes[1] || p.sizes[0] || 'M';
                    const defColor = p.colors[0];
                    return (
                      <td key={p.id} className="py-4 px-3 space-y-2">
                        <button
                          type="button"
                          disabled={p.totalStock === 0}
                          onClick={() => {
                            onAddToCart(p, defSize, defColor?.name || 'Standard', defColor?.hex);
                            onClose();
                          }}
                          className="w-full py-2 px-3 bg-[#111111] text-white font-medium rounded-lg inline-flex items-center justify-center gap-1.5 disabled:bg-[#D6D2C9]"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" /> Add ({defSize})
                        </button>
                        <button
                          type="button"
                          disabled={p.totalStock === 0}
                          onClick={() => {
                            onBuyNow(p, defSize, defColor?.name || 'Standard', defColor?.hex);
                            onClose();
                          }}
                          className="w-full py-2 px-3 bg-[#F2EFE9] text-[#111111] font-medium rounded-lg hover:bg-[#E7E2D8] disabled:opacity-50"
                        >
                          Buy Now
                        </button>
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
