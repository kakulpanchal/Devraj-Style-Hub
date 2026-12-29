import React, { useState } from 'react';
import { Lock, Menu, ShoppingBag, X } from 'lucide-react';
import { AppView, SiteConfig } from '../types/ecommerce';

interface NavbarProps {
  activeView: AppView;
  activeGender: 'all' | 'men' | 'women';
  cartCount: number;
  siteConfig: SiteConfig;
  isAdmin: boolean;
  onNavigate: (view: AppView, gender?: 'all' | 'men' | 'women') => void;
  onOpenCart: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  activeGender,
  cartCount,
  siteConfig,
  isAdmin,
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
        <div className="bg-[#111111] text-[#FAF9F6] text-xs px-4 h-9 flex items-center justify-center relative">
          <p className="truncate max-w-4xl text-center font-medium tracking-wide">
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

      <header className="bg-[#FAF9F6]/95 backdrop-blur-md border-b border-[#E4E1DA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#111111] whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-[#111111]"
          >
            DEVRAJ STYLE HUB
          </button>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]">
            <button
              type="button"
              onClick={() => handleNavClick('catalog', 'men')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'catalog' && activeGender === 'men'
                  ? 'border-[#111111] text-[#111111]'
                  : 'border-transparent hover:text-[#111111]'
              }`}
            >
              Men
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('catalog', 'women')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'catalog' && activeGender === 'women'
                  ? 'border-[#111111] text-[#111111]'
                  : 'border-transparent hover:text-[#111111]'
              }`}
            >
              Women
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('catalog', 'all')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'catalog' && activeGender === 'all'
                  ? 'border-[#111111] text-[#111111]'
                  : 'border-transparent hover:text-[#111111]'
              }`}
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('posts')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'posts'
                  ? 'border-[#111111] text-[#111111]'
                  : 'border-transparent hover:text-[#111111]'
              }`}
            >
              Blog
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('account')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'account'
                  ? 'border-[#111111] text-[#111111]'
                  : 'border-transparent hover:text-[#111111]'
              }`}
            >
              Account
            </button>
          </nav>

          {/* Zone 3: WP Admin + Bag Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('admin')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1D2327] text-white text-xs font-medium rounded-lg hover:bg-[#2271B1] transition-colors whitespace-nowrap shrink-0"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{isAdmin ? 'WP Admin (Live)' : 'WP Admin'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#111111] text-white text-xs sm:text-sm font-medium rounded-lg hover:bg-[#27272A] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">Bag ({cartCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2.5 text-[#111111] border border-[#E4E1DA] rounded-lg"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E4E1DA] bg-[#FAF9F6] px-4 py-3 flex flex-col gap-1">
            {[
              { label: 'Home', view: 'home' as AppView },
              { label: 'Shop Men', view: 'catalog' as AppView, gender: 'men' as const },
              { label: 'Shop Women', view: 'catalog' as AppView, gender: 'women' as const },
              { label: 'All Catalog & Search', view: 'catalog' as AppView, gender: 'all' as const },
              { label: 'Style Blog', view: 'posts' as AppView },
              { label: 'Track Order', view: 'track' as AppView },
              { label: 'Customer Account', view: 'account' as AppView },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item.view, item.gender)}
                className="w-full text-left px-3 py-3 text-sm font-medium text-[#111111] hover:bg-[#EFECE6] rounded-lg"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNavClick('admin')}
              className="mt-1 w-full text-left px-3 py-3 text-sm font-semibold bg-[#1D2327] text-white rounded-lg inline-flex items-center gap-2"
            >
              <Lock className="w-4 h-4" /> WP Admin Login
            </button>
          </div>
        )}
      </header>
    </div>
  );
};
