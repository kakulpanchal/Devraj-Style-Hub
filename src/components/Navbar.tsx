import React, { useState } from 'react';
import { Bookmark, Menu, ShoppingBag, X } from 'lucide-react';
import { AppView, SiteConfig } from '../types/ecommerce';

interface NavbarProps {
  activeView: AppView;
  activeGender: 'all' | 'men' | 'women';
  cartCount: number;
  savedCount?: number;
  siteConfig: SiteConfig;
  onNavigate: (view: AppView, gender?: 'all' | 'men' | 'women') => void;
  onOpenCart: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  activeGender,
  cartCount,
  savedCount = 0,
  siteConfig,
  onNavigate,
  onOpenCart,
}) => {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (view: AppView, gender?: 'all' | 'men' | 'women') => {
    setMobileMenuOpen(false);
    onNavigate(view, gender);
  };

  return (
    <div className="sticky top-0 z-40">
      {siteConfig.promoBannerActive && !bannerDismissed && (
        <div className="bg-[#111113] text-[#FAF8F4] text-[11px] px-4 h-9 flex items-center justify-center relative tracking-[0.08em]">
          <p className="truncate max-w-4xl text-center font-medium">
            {siteConfig.promoBannerText}
          </p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 text-[#A8A29E] hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-[#FAF8F4]/95 backdrop-blur-md border-b border-[#E5DFD3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Editorial Wordmark */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="font-display text-xl sm:text-2xl font-bold tracking-[0.06em] text-[#111113] whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-[#111113]"
          >
            DEVRAJ STYLE HUB
          </button>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-8 text-[13px] font-medium tracking-[0.03em] text-[#5A554E]">
            <button
              type="button"
              onClick={() => handleNavClick('catalog', 'men')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                activeView === 'catalog' && activeGender === 'men'
                  ? 'border-[#8E6D43] text-[#111113]'
                  : 'border-transparent hover:text-[#111113]'
              }`}
            >
              Men
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('catalog', 'women')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                activeView === 'catalog' && activeGender === 'women'
                  ? 'border-[#8E6D43] text-[#111113]'
                  : 'border-transparent hover:text-[#111113]'
              }`}
            >
              Women
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('catalog', 'all')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                activeView === 'catalog' && activeGender === 'all'
                  ? 'border-[#8E6D43] text-[#111113]'
                  : 'border-transparent hover:text-[#111113]'
              }`}
            >
              Collection
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('posts')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                activeView === 'posts'
                  ? 'border-[#8E6D43] text-[#111113]'
                  : 'border-transparent hover:text-[#111113]'
              }`}
            >
              Journal
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('account')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                activeView === 'account'
                  ? 'border-[#8E6D43] text-[#111113]'
                  : 'border-transparent hover:text-[#111113]'
              }`}
            >
              Account
            </button>
          </nav>

          {/* Zone 3: Primary Bag Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 bg-[#111113] text-[#FAF8F4] text-xs font-semibold tracking-[0.04em] rounded-full hover:bg-[#8E6D43] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="tabular-nums">Bag ({cartCount})</span>
              {savedCount > 0 && (
                <span className="hidden sm:inline-flex items-center gap-1 pl-2 ml-0.5 border-l border-white/25 tabular-nums text-[11px] font-medium text-[#E8DFD1]">
                  <Bookmark className="w-3 h-3" /> {savedCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2.5 text-[#111113] border border-[#E5DFD3] rounded-full hover:bg-[#EFEBE3]"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E5DFD3] bg-[#FAF8F4] px-4 py-3 flex flex-col gap-1">
            {[
              { label: 'Home', view: 'home' as AppView },
              { label: 'Shop Men', view: 'catalog' as AppView, gender: 'men' as const },
              { label: 'Shop Women', view: 'catalog' as AppView, gender: 'women' as const },
              { label: 'All Collection', view: 'catalog' as AppView, gender: 'all' as const },
              { label: 'Style Journal', view: 'posts' as AppView },
              { label: 'Track Order', view: 'track' as AppView },
              { label: 'My Account & Saved', view: 'account' as AppView },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item.view, item.gender)}
                className="w-full text-left px-3 py-3 text-sm font-medium text-[#111113] hover:bg-[#EFEBE3] rounded-lg"
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>
    </div>
  );
};
