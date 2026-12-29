import React from 'react';
import { Instagram, Lock, MessageCircle } from 'lucide-react';
import { AppView, CmsPage } from '../types/ecommerce';

interface FooterProps {
  cmsPages?: CmsPage[];
  onNavigate: (view: AppView, gender?: 'all' | 'men' | 'women', category?: string) => void;
  onOpenPage?: (slug: string) => void;
  onOpenPolicyModal: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  cmsPages = [],
  onNavigate,
  onOpenPage,
  onOpenPolicyModal,
}) => {
  const whatsappNumber = import.meta.env.VITE_WHATSAPP_NUMBER || '919800000000';
  const footerPages = cmsPages.filter((p) => p.status === 'published' && p.showInFooter);

  return (
    <footer className="bg-white border-t border-[#E4E1DA] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="space-y-3">
          <p className="font-display text-lg font-bold text-[#111111]">DEVRAJ STYLE HUB</p>
          <p className="text-xs font-medium text-[#57534E]">Wear Your Vibe. Own Your Style.</p>
          <p className="text-xs text-[#6B6760] leading-relaxed">
            Trendy, comfortable, and affordable Western fashion crafted for young men and women across India.
          </p>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#111111]">Shop Men</p>
          <div className="flex flex-col items-start gap-1.5 text-xs text-[#57534E]">
            {['T-Shirts', 'Shirts', 'Jeans', 'Trousers', 'Hoodies', 'Jackets', 'Casual Wear'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onNavigate('catalog', 'men', cat)}
                className="hover:text-[#111111] hover:underline"
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#111111]">Shop Women</p>
          <div className="flex flex-col items-start gap-1.5 text-xs text-[#57534E]">
            {['Tops', 'Dresses', 'Jeans', 'Co-ord Sets', 'Shirts', 'Western Wear', 'Casual Wear'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onNavigate('catalog', 'women', cat)}
                className="hover:text-[#111111] hover:underline"
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#111111]">Customer Care</p>
          <div className="flex flex-col items-start gap-2 text-xs text-[#57534E]">
            <button type="button" onClick={() => onNavigate('track')} className="hover:text-[#111111] hover:underline">
              Track Your Order
            </button>
            <button type="button" onClick={() => onNavigate('account')} className="hover:text-[#111111] hover:underline">
              Returns &amp; Account
            </button>
            <button type="button" onClick={() => onNavigate('posts')} className="hover:text-[#111111] hover:underline">
              Style Blog &amp; Lookbook
            </button>
            {footerPages.map((pg) => (
              <button
                key={pg.id}
                type="button"
                onClick={() => onOpenPage?.(pg.slug)}
                className="hover:text-[#111111] hover:underline"
              >
                {pg.title}
              </button>
            ))}
            <button type="button" onClick={onOpenPolicyModal} className="hover:text-[#111111] hover:underline">
              7-Day Return &amp; Exchange Policy
            </button>
            <a
              href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent('Hi DEVRAJ STYLE HUB team, I need styling/order support.')}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[#111111] font-medium hover:underline"
            >
              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Support
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[#111111] font-medium hover:underline"
            >
              <Instagram className="w-3.5 h-3.5" /> Instagram Community
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-[#EFECE6] py-5 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6B6760]">
        <p>© {new Date().getFullYear()} DEVRAJ STYLE HUB. All rights reserved.</p>
        <div className="flex items-center gap-4">
          <span>Prices inclusive of GST · Pan-India Shipping</span>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="inline-flex items-center gap-1 text-[#1D2327] font-medium hover:text-[#2271B1]"
          >
            <Lock className="w-3 h-3" /> WP Admin Login
          </button>
        </div>
      </div>
    </footer>
  );
};
