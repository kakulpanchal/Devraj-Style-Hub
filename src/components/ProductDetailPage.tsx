import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  GitCompareArrows,
  Heart,
  HelpCircle,
  MapPin,
  Minus,
  Plus,
  Ruler,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { Product, ProductQuestion, ProductReview } from '../types/ecommerce';
import { formatINR, isValidPincode } from '../lib/validation';
import { ProductVisual } from './ProductVisual';
import { ProductCard } from './ProductCard';
import {
  answerProductQuestion,
  fetchProductQuestions,
  fetchProductReviews,
  submitProductQuestion,
  submitProductReview,
} from '../lib/firestoreService';
import { INITIAL_QUESTIONS_MAP, INITIAL_REVIEWS_MAP } from '../data/seedCatalog';

interface ProductDetailPageProps {
  product: Product;
  allProducts: Product[];
  recentlyViewed: Product[];
  wishlistIds: string[];
  compareIds?: string[];
  currentUser: User | null;
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, size: string, color: string, quantity: number, colorHex?: string) => void;
  onBuyNow: (product: Product, size: string, color: string, quantity: number, colorHex?: string) => void;
  onQuickView?: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onToggleCompare?: (product: Product) => void;
  onOpenSizeGuide?: (gender: 'men' | 'women' | 'unisex') => void;
  onSignInPrompt: () => void;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  product,
  allProducts,
  recentlyViewed,
  wishlistIds,
  compareIds = [],
  currentUser,
  onBack,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onQuickView,
  onToggleWishlist,
  onToggleCompare,
  onOpenSizeGuide,
  onSignInPrompt,
}) => {
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes[1] || product.sizes[0] || 'M');
  const [quantity, setQuantity] = useState(1);
  const [pincode, setPincode] = useState('');
  const [pincodeResult, setPincodeResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const [questions, setQuestions] = useState<ProductQuestion[]>([]);
  const [questionText, setQuestionText] = useState('');
  const [submittingQuestion, setSubmittingQuestion] = useState(false);
  const [questionError, setQuestionError] = useState('');
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [submittingAnswer, setSubmittingAnswer] = useState(false);

  useEffect(() => {
    setSelectedColorIdx(0);
    setSelectedSize(product.sizes[1] || product.sizes[0] || 'M');
    setQuantity(1);
    setPincodeResult(null);
    setAnsweringId(null);
    setAnswerText('');
    setQuestionError('');
    let mounted = true;
    Promise.all([
      fetchProductReviews(product.id),
      fetchProductQuestions(product.id),
    ]).then(([liveReviews, liveQuestions]) => {
      if (!mounted) return;
      const seededReviews = INITIAL_REVIEWS_MAP[product.id] || [];
      setReviews(liveReviews.length ? liveReviews : seededReviews);
      const seededQuestions = INITIAL_QUESTIONS_MAP[product.id] || [];
      setQuestions(liveQuestions.length ? liveQuestions : seededQuestions);
    });
    return () => {
      mounted = false;
    };
  }, [product]);

  // Dynamic Product JSON-LD SEO injection
  useEffect(() => {
    document.title = `${product.name} — DEVRAJ STYLE HUB`;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'product-jsonld';
    script.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description,
      brand: { '@type': 'Brand', name: product.brand },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: product.discountPrice,
        availability: product.totalStock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: product.ratingAvg,
        reviewCount: product.ratingCount,
      },
    });
    const existingScript = document.getElementById('product-jsonld');
    if (existingScript) existingScript.remove();
    document.head.appendChild(script);
    return () => {
      script.remove();
      document.title = 'DEVRAJ STYLE HUB — Trendy Western Wear & Gen Z Fashion India';
    };
  }, [product]);

  const activeColor = product.colors[selectedColorIdx] || product.colors[0];
  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);

  const companionProduct = useMemo(() => {
    return (
      allProducts.find(
        (p) => p.id !== product.id && p.gender === product.gender && p.category !== product.category,
      ) || allProducts.find((p) => p.id !== product.id)
    );
  }, [allProducts, product]);

  const relatedProducts = useMemo(() => {
    return allProducts
      .filter((p) => p.id !== product.id && (p.gender === product.gender || p.category === product.category))
      .slice(0, 3);
  }, [allProducts, product]);

  const recommendedProducts = useMemo(() => {
    const relatedIds = new Set(relatedProducts.map((r) => r.id));
    return [...allProducts]
      .filter((p) => p.id !== product.id && !relatedIds.has(p.id))
      .sort((a, b) => b.ratingAvg - a.ratingAvg)
      .slice(0, 3);
  }, [allProducts, product, relatedProducts]);

  const handlePincodeCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidPincode(pincode)) {
      setPincodeResult({ ok: false, message: 'Enter a valid 6-digit Indian PIN code (e.g. 560001).' });
      return;
    }
    setCheckingPin(true);
    try {
      const resp = await fetch('/api/delivery/check-pincode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pincode: pincode.trim() }),
      });
      const data = await resp.json();
      if (resp.ok && data.serviceable) {
        setPincodeResult({
          ok: true,
          message: `Deliverable to ${data.pincode} (${data.zone}) in ${data.estimatedDays}. ${
            data.codAvailable ? 'COD available.' : 'Prepaid only.'
          }`,
        });
      } else {
        setPincodeResult({ ok: false, message: data.error || 'Currently unserviceable.' });
      }
    } catch {
      setPincodeResult({ ok: false, message: 'Could not verify PIN code right now.' });
    } finally {
      setCheckingPin(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onSignInPrompt();
      return;
    }
    if (reviewTitle.trim().length < 2 || reviewComment.trim().length < 4) {
      setReviewError('Please enter a short headline and review comment.');
      return;
    }
    setReviewError('');
    setSubmittingReview(true);
    try {
      const created = await submitProductReview(
        product.id,
        currentUser,
        reviewRating,
        reviewTitle,
        reviewComment,
      );
      setReviews((prev) => [created, ...prev]);
      setReviewTitle('');
      setReviewComment('');
    } catch {
      setReviewError('Unable to publish review right now. Make sure the product is synced to Firestore.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleQuestionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onSignInPrompt();
      return;
    }
    if (questionText.trim().length < 6) {
      setQuestionError('Please write a question of at least 6 characters.');
      return;
    }
    setQuestionError('');
    setSubmittingQuestion(true);
    try {
      const created = await submitProductQuestion(product.id, currentUser, questionText);
      setQuestions((prev) => [created, ...prev]);
      setQuestionText('');
    } catch {
      setQuestionError('Unable to submit question right now. Please try again.');
    } finally {
      setSubmittingQuestion(false);
    }
  };

  const handleAnswerSubmit = async (questionId: string) => {
    if (!currentUser) {
      onSignInPrompt();
      return;
    }
    if (answerText.trim().length < 3) return;
    setSubmittingAnswer(true);
    try {
      const updated = await answerProductQuestion(product.id, questionId, currentUser, answerText);
      setQuestions((prev) =>
        prev.map((q) => (q.id === questionId ? { ...q, ...updated } : q)),
      );
      setAnsweringId(null);
      setAnswerText('');
    } catch {
      setQuestionError('Unable to post answer right now.');
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 1800);
    } catch {
      setShareCopied(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#57534E] hover:text-[#111111] mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Catalog
      </button>

      {/* Contiguous Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Sticky Visual Gallery Left */}
        <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-4">
          <div className="aspect-[4/3] bg-[#EFECE6] border border-[#E4E1DA] rounded-2xl overflow-hidden">
            <ProductVisual
              image={product.images[0]}
              visualKey={product.visualKey}
              colorHex={activeColor?.hex}
              alt={`${product.name} in ${activeColor?.name || 'standard'} colorway`}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            {product.colors.map((c, idx) => (
              <button
                key={c.name}
                type="button"
                onClick={() => setSelectedColorIdx(idx)}
                className={`p-3 rounded-xl border text-left transition-colors flex items-center gap-2.5 ${
                  selectedColorIdx === idx
                    ? 'bg-white border-[#111111]'
                    : 'bg-[#FAF9F6] border-[#E4E1DA] hover:bg-white'
                }`}
              >
                <span
                  className="w-5 h-5 rounded-full border border-[#D6D2C9] shrink-0"
                  style={{ backgroundColor: c.hex }}
                />
                <span className="text-xs font-medium text-[#111111] truncate">{c.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Sticky Purchase Panel Right */}
        <div className="lg:col-span-5 bg-white border border-[#E4E1DA] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#6B6760]">
              <span className="uppercase tracking-wider font-medium">
                {product.brand} <span aria-hidden="true">·</span> {product.collection}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums font-medium text-[#111111]">
                <Star className="w-3.5 h-3.5 fill-[#111111]" />
                {product.ratingAvg.toFixed(1)} ({product.ratingCount} reviews)
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111111]">
              {product.name}
            </h1>

            <div className="flex items-baseline gap-3 pt-1 tabular-nums">
              <span className="text-2xl font-bold text-[#111111]">
                {formatINR(product.discountPrice)}
              </span>
              <span className="text-sm text-[#8A857E] line-through">
                {formatINR(product.price)}
              </span>
              <span className="text-xs font-semibold text-[#8C5E3C]">
                Save {product.discountPercent}% · Incl. of all taxes
              </span>
            </div>
          </div>

          <p className="text-sm text-[#57534E] leading-relaxed">{product.description}</p>

          {/* Color & Size Selector */}
          <div className="space-y-4 pt-2 border-t border-[#F0EDE6]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#111111]">
                Colorway: <span className="font-normal text-[#57534E]">{activeColor?.name}</span>
              </span>
              <span className="text-[#57534E] tabular-nums">
                {product.totalStock > 10
                  ? `In Stock (${product.totalStock} units)`
                  : product.totalStock > 0
                  ? `Low Stock (${product.totalStock} remaining)`
                  : 'Currently Out of Stock'}
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#111111]">Select Size</span>
                <button
                  type="button"
                  onClick={() => onOpenSizeGuide?.(product.gender)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#111111] underline"
                >
                  <Ruler className="w-3.5 h-3.5" /> Size Guide
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {product.sizes.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(sz)}
                    className={`py-2.5 text-xs font-semibold rounded-lg border transition-colors ${
                      selectedSize === sz
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-[#FAF9F6] text-[#111111] border-[#E4E1DA] hover:border-[#111111]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#111111]">Quantity</span>
              <div className="inline-flex items-center border border-[#E4E1DA] rounded-lg bg-[#FAF9F6]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-2.5 text-[#111111] hover:bg-[#EFECE6]"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-4 text-sm font-medium tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                  aria-label="Increase quantity"
                  className="p-2.5 text-[#111111] hover:bg-[#EFECE6]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Primary CTAs */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={product.totalStock === 0}
                onClick={() =>
                  onAddToCart(product, selectedSize, activeColor?.name || 'Standard', quantity, activeColor?.hex)
                }
                className="py-3.5 px-5 bg-[#111113] text-[#FAF8F4] text-xs font-semibold tracking-[0.04em] uppercase rounded-full hover:bg-[#8E6D43] disabled:bg-[#D6D0C6] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <ShoppingBag className="w-4 h-4" /> {isWishlisted ? 'Move to Bag' : 'Add to Cart'}
              </button>
              <button
                type="button"
                disabled={product.totalStock === 0}
                onClick={() =>
                  onBuyNow(product, selectedSize, activeColor?.name || 'Standard', quantity, activeColor?.hex)
                }
                className="py-3.5 px-5 bg-[#FAF8F4] text-[#111113] border border-[#111113] text-xs font-semibold tracking-[0.04em] uppercase rounded-full hover:bg-[#111113] hover:text-white disabled:opacity-50 transition-colors"
              >
                Buy Now
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                className={`flex-1 py-2.5 px-4 border rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                  isWishlisted
                    ? 'border-[#8E6D43] bg-[#F6F1E9] text-[#8E6D43]'
                    : 'border-[#E5DFD3] hover:border-[#111113]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current text-[#8E6D43]' : ''}`} />
                {isWishlisted ? 'Saved for Later' : 'Save for Later'}
              </button>
              {onToggleCompare && (
                <button
                  type="button"
                  onClick={() => onToggleCompare(product)}
                  className={`py-2.5 px-3.5 border rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    isCompared
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'border-[#E4E1DA] hover:border-[#111111]'
                  }`}
                >
                  <GitCompareArrows className="w-3.5 h-3.5" />
                  {isCompared ? 'Comparing' : 'Compare'}
                </button>
              )}
              <button
                type="button"
                onClick={handleShare}
                className="py-2.5 px-3.5 border border-[#E4E1DA] rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:border-[#111111] whitespace-nowrap"
              >
                {shareCopied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                {shareCopied ? 'Copied' : 'Share'}
              </button>
            </div>
          </div>

          {/* Delivery PIN Code Checker */}
          <form onSubmit={handlePincodeCheck} className="pt-4 border-t border-[#F0EDE6] space-y-2.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#111111]">
              <MapPin className="w-3.5 h-3.5" /> Check Delivery Availability
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit PIN (e.g. 560001)"
                className="flex-1 px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg focus:outline-none focus:border-[#111111] tabular-nums"
              />
              <button
                type="submit"
                disabled={checkingPin}
                className="px-4 py-2 bg-[#111111] text-white text-xs font-medium rounded-lg hover:bg-[#27272A]"
              >
                {checkingPin ? 'Checking...' : 'Check'}
              </button>
            </div>
            {pincodeResult && (
              <p className={`text-xs ${pincodeResult.ok ? 'text-[#166534]' : 'text-[#B91C1C]'}`}>
                {pincodeResult.message}
              </p>
            )}
          </form>

          {/* Specifications & Return Policy */}
          <div className="pt-4 border-t border-[#F0EDE6] space-y-3 text-xs text-[#57534E]">
            <div className="grid grid-cols-2 gap-y-2">
              <span className="font-semibold text-[#111111]">Fabric</span>
              <span>{product.fabric || '100% Combed Cotton'}</span>
              <span className="font-semibold text-[#111111]">Fit Profile</span>
              <span>{product.fit || 'Contemporary Relaxed Fit'}</span>
              <span className="font-semibold text-[#111111]">Care</span>
              <span>{product.care || 'Cold machine wash inside out'}</span>
            </div>
            <div className="p-3 bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg flex items-start gap-2.5">
              <Truck className="w-4 h-4 text-[#111111] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                7-day hassle-free exchange or refund on unworn items with tags intact. Free reverse pickup across serviceable PIN codes.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Frequently Bought Together */}
      {companionProduct && (
        <section className="mt-14 bg-white border border-[#E4E1DA] rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#6B6760] font-medium">
                Complete the Outfit
              </p>
              <h2 className="font-display text-xl font-bold text-[#111111]">
                Frequently Bought Together
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                onAddToCart(product, selectedSize, activeColor?.name || 'Standard', 1, activeColor?.hex);
                onAddToCart(
                  companionProduct,
                  companionProduct.sizes[1] || companionProduct.sizes[0] || 'M',
                  companionProduct.colors[0]?.name || 'Standard',
                  1,
                  companionProduct.colors[0]?.hex,
                );
              }}
              className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium rounded-lg hover:bg-[#27272A] whitespace-nowrap"
            >
              Add Both to Bag ({formatINR(product.discountPrice + companionProduct.discountPrice)})
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="flex items-center gap-4 p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA]">
              <div className="w-20 h-20 rounded-lg overflow-hidden shrink-0">
                <ProductVisual
                  image={product.images[0]}
                  visualKey={product.visualKey}
                  colorHex={activeColor?.hex}
                  alt={product.name}
                />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#111111]">{product.name}</p>
                <p className="text-xs text-[#6B6760] tabular-nums">{formatINR(product.discountPrice)}</p>
              </div>
            </div>

            <div
              onClick={() => onSelectProduct(companionProduct)}
              className="flex items-center gap-4 p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E1DA] cursor-pointer hover:border-[#111111]"
            >
              <div className="w-20 h-20 rounded-lg overflow-hidden shrink-0">
                <ProductVisual
                  image={companionProduct.images[0]}
                  visualKey={companionProduct.visualKey}
                  colorHex={companionProduct.colors[0]?.hex}
                  alt={companionProduct.name}
                />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#111111]">{companionProduct.name}</p>
                <p className="text-xs text-[#6B6760] tabular-nums">
                  {formatINR(companionProduct.discountPrice)}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Customer Reviews */}
      <section className="mt-14 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-white border border-[#E4E1DA] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#111111]">Write a Review</h2>
          <form onSubmit={handleReviewSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">Rating</label>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReviewRating(r)}
                    className="p-1"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        r <= reviewRating ? 'fill-[#111111] text-[#111111]' : 'text-[#D6D2C9]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              placeholder="Headline (e.g. Great heavyweight drape)"
              maxLength={120}
              className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
            />
            <textarea
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share fit, fabric feel, and sizing feedback..."
              maxLength={1000}
              className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
            />
            {reviewError && <p className="text-xs text-[#B91C1C]">{reviewError}</p>}
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2.5 bg-[#111111] text-white text-xs font-medium rounded-lg hover:bg-[#27272A]"
            >
              {currentUser ? (submittingReview ? 'Submitting...' : 'Post Review') : 'Sign in to Review'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#111111]">
            Customer Reviews ({reviews.length})
          </h2>
          {reviews.length === 0 ? (
            <div className="bg-white border border-[#E4E1DA] rounded-xl p-6 text-sm text-[#6B6760]">
              Be the first customer to review this style.
            </div>
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="bg-white border border-[#E4E1DA] rounded-xl p-5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#111111]">{rev.userName}</span>
                  <span className="text-[#6B6760] tabular-nums">{rev.createdAt}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-0.5 text-xs font-semibold">
                    <Star className="w-3.5 h-3.5 fill-[#111111]" /> {rev.rating}.0
                  </span>
                  {rev.verifiedPurchase && (
                    <span className="text-[11px] text-[#166534] inline-flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" /> Verified Buyer
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-[#111111]">{rev.title}</p>
                <p className="text-xs text-[#57534E] leading-relaxed">{rev.comment}</p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Customer Questions & Answers */}
      <section className="mt-14 pt-10 border-t border-[#E4E1DA] grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-white border border-[#E4E1DA] rounded-2xl p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#111111]" />
            <h2 className="font-display text-xl font-bold text-[#111111]">Ask a Question</h2>
          </div>
          <p className="text-xs text-[#6B6760] leading-relaxed">
            Have a question about sizing, fabric weight, shrinkage, or styling? Ask our advisors or fellow customers.
          </p>
          <form onSubmit={handleQuestionSubmit} className="space-y-3">
            <textarea
              rows={3}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="e.g. Does this fit oversized if I pick my usual M size?"
              maxLength={400}
              className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
            />
            {questionError && <p className="text-xs text-[#B91C1C]">{questionError}</p>}
            <button
              type="submit"
              disabled={submittingQuestion}
              className="w-full py-2.5 bg-[#111111] text-white text-xs font-medium rounded-lg hover:bg-[#27272A]"
            >
              {currentUser
                ? submittingQuestion
                  ? 'Posting...'
                  : 'Submit Question'
                : 'Sign in to Ask a Question'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#111111]">
            Customer Questions &amp; Answers ({questions.length})
          </h2>
          {questions.length === 0 ? (
            <div className="bg-white border border-[#E4E1DA] rounded-xl p-6 text-sm text-[#6B6760]">
              No questions yet for this piece. Ask the first question on the left.
            </div>
          ) : (
            questions.map((q) => (
              <div key={q.id} className="bg-white border border-[#E4E1DA] rounded-xl p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-[#111111]">Q: {q.question}</p>
                  <span className="text-[11px] text-[#6B6760] tabular-nums shrink-0">{q.createdAt}</span>
                </div>
                <p className="text-[11px] text-[#6B6760]">Asked by {q.userName}</p>

                {q.answer ? (
                  <div className="p-3 bg-[#FAF9F6] border border-[#EFECE6] rounded-lg space-y-1">
                    <p className="text-xs text-[#111111] leading-relaxed">
                      <span className="font-semibold">A: </span>
                      {q.answer}
                    </p>
                    <p className="text-[11px] text-[#6B6760]">
                      Answered by {q.answeredBy || 'DEVRAJ Style Advisor'}
                      {q.answeredAt ? ` · ${q.answeredAt}` : ''}
                    </p>
                  </div>
                ) : answeringId === q.id ? (
                  <div className="space-y-2 pt-1">
                    <textarea
                      rows={2}
                      value={answerText}
                      onChange={(e) => setAnswerText(e.target.value)}
                      placeholder="Write a helpful answer..."
                      maxLength={600}
                      className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E4E1DA] rounded-lg"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={submittingAnswer}
                        onClick={() => handleAnswerSubmit(q.id)}
                        className="px-3.5 py-1.5 bg-[#111111] text-white text-xs font-medium rounded-lg"
                      >
                        {submittingAnswer ? 'Saving...' : 'Post Answer'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnsweringId(null);
                          setAnswerText('');
                        }}
                        className="px-3 py-1.5 border border-[#E4E1DA] text-xs rounded-lg"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) {
                        onSignInPrompt();
                        return;
                      }
                      setAnsweringId(q.id);
                    }}
                    className="text-xs font-medium text-[#111111] underline"
                  >
                    Answer this question
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {/* Related, Recommended & Recently Viewed */}
      {relatedProducts.length > 0 && (
        <section className="mt-14">
          <h2 className="font-display text-xl font-bold text-[#111111] mb-5">
            Related Styles
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {relatedProducts.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                isWishlisted={wishlistIds.includes(item.id)}
                isCompared={compareIds.includes(item.id)}
                onSelectProduct={onSelectProduct}
                onQuickAdd={(p, s, c, hex) => onAddToCart(p, s, c, 1, hex)}
                onBuyNow={(p, s, c, hex) => onBuyNow(p, s, c, 1, hex)}
                onQuickView={onQuickView}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
              />
            ))}
          </div>
        </section>
      )}

      {recommendedProducts.length > 0 && (
        <section className="mt-12 pt-8 border-t border-[#E4E1DA]">
          <h2 className="font-display text-xl font-bold text-[#111111] mb-5">
            Recommended For You
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {recommendedProducts.map((item) => (
              <ProductCard
                key={`pdp_rec_${item.id}`}
                product={item}
                isWishlisted={wishlistIds.includes(item.id)}
                isCompared={compareIds.includes(item.id)}
                onSelectProduct={onSelectProduct}
                onQuickAdd={(p, s, c, hex) => onAddToCart(p, s, c, 1, hex)}
                onBuyNow={(p, s, c, hex) => onBuyNow(p, s, c, 1, hex)}
                onQuickView={onQuickView}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
              />
            ))}
          </div>
        </section>
      )}

      {recentlyViewed.filter((r) => r.id !== product.id).length > 0 && (
        <section className="mt-12 pt-8 border-t border-[#E4E1DA]">
          <h2 className="font-display text-lg font-bold text-[#111111] mb-4">
            Recently Viewed
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {recentlyViewed
              .filter((r) => r.id !== product.id)
              .slice(0, 3)
              .map((item) => (
                <ProductCard
                  key={`pdp_rv_${item.id}`}
                  product={item}
                  isWishlisted={wishlistIds.includes(item.id)}
                  isCompared={compareIds.includes(item.id)}
                  onSelectProduct={onSelectProduct}
                  onQuickAdd={(p, s, c, hex) => onAddToCart(p, s, c, 1, hex)}
                  onBuyNow={(p, s, c, hex) => onBuyNow(p, s, c, 1, hex)}
                  onQuickView={onQuickView}
                  onToggleWishlist={onToggleWishlist}
                  onToggleCompare={onToggleCompare}
                />
              ))}
          </div>
        </section>
      )}

      {/* Sticky Mobile Bottom Buy Bar (<= 15% viewport height) */}
      <div className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white border-t border-[#E4E1DA] px-4 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#111111] truncate">{product.name}</p>
          <p className="text-xs text-[#57534E] tabular-nums">
            {formatINR(product.discountPrice)} · Size {selectedSize}
          </p>
        </div>
        <button
          type="button"
          disabled={product.totalStock === 0}
          onClick={() =>
            onAddToCart(product, selectedSize, activeColor?.name || 'Standard', quantity, activeColor?.hex)
          }
          className="px-3.5 py-2 bg-[#111111] text-white text-xs font-semibold rounded-lg shrink-0 whitespace-nowrap"
        >
          Add to Cart
        </button>
        <button
          type="button"
          disabled={product.totalStock === 0}
          onClick={() =>
            onBuyNow(product, selectedSize, activeColor?.name || 'Standard', quantity, activeColor?.hex)
          }
          className="px-3.5 py-2 bg-[#F2EFE9] text-[#111111] text-xs font-semibold rounded-lg shrink-0 whitespace-nowrap"
        >
          Buy Now
        </button>
      </div>
    </main>
  );
};
