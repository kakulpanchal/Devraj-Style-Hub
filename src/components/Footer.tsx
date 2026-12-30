import React from 'react';
import { Instagram, MessageCircle } from 'lucide-react';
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
    <footer className="bg-[#111113] text-[#FAF8F4] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-4">
          <p className="font-display text-2xl font-bold tracking-[0.05em] text-white">
            DEVRAJ STYLE HUB
          </p>
          <p className="font-display italic text-base text-[#D6C5AA]">
            Wear Your Vibe. Own Your Style.
          </p>
          <p className="text-xs text-[#B8B2A8] leading-relaxed max-w-xs">
            Trendy, comfy &amp; affordable Western clothes for women and men across India.
          </p>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#D6C5AA]">
            Shop Men
          </p>
          <div className="flex flex-col items-start gap-2 text-xs text-[#D6D2C9]">
            {['T-Shirts', 'Shirts', 'Jeans', 'Trousers', 'Hoodies', 'Jackets', 'Casual Wear'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onNavigate('catalog', 'men', cat)}
                className="hover:text-white transition-colors"
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#D6C5AA]">
            Shop Women
          </p>
          <div className="flex flex-col items-start gap-2 text-xs text-[#D6D2C9]">
            {['Tops', 'Dresses', 'Jeans', 'Co-ord Sets', 'Shirts', 'Western Wear', 'Casual Wear'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onNavigate('catalog', 'women', cat)}
                className="hover:text-white transition-colors"
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#D6C5AA]">
            Client Care
          </p>
          <div className="flex flex-col items-start gap-2.5 text-xs text-[#D6D2C9]">
            <button type="button" onClick={() => onNavigate('track')} className="hover:text-white transition-colors">
              Track Your Order
            </button>
            <button type="button" onClick={() => onNavigate('account')} className="hover:text-white transition-colors">
              Returns &amp; Account
            </button>
            <button type="button" onClick={() => onNavigate('posts')} className="hover:text-white transition-colors">
              Style Journal &amp; Lookbook
            </button>
            {footerPages.map((pg) => (
              <button
                key={pg.id}
                type="button"
                onClick={() => onOpenPage?.(pg.slug)}
                className="hover:text-white transition-colors"
              >
                {pg.title}
              </button>
            ))}
            <button type="button" onClick={onOpenPolicyModal} className="hover:text-white transition-colors">
              7-Day Return &amp; Exchange Policy
            </button>
            <a
              href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent('Hi DEVRAJ STYLE HUB team, I need styling/order support.')}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-white font-medium hover:text-[#D6C5AA] transition-colors pt-1"
            >
              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Concierge
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-white font-medium hover:text-[#D6C5AA] transition-colors"
            >
              <Instagram className="w-3.5 h-3.5" /> @devrajstylehub
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#A8A29E]">
        <p>© {new Date().getFullYear()} DEVRAJ STYLE HUB. All rights reserved.</p>
        <p>Prices inclusive of GST · Complimentary Pan-India Shipping on eligible orders</p>
      </div>
    </footer>
  );
};
