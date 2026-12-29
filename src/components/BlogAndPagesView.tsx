import React, { useMemo, useState } from 'react';
import { ArrowLeft, Calendar, Tag, User } from 'lucide-react';
import { CmsPage, CmsPost } from '../types/ecommerce';
import { isSafeMediaUrl } from '../lib/wpCmsApi';
import { RichContentView } from './RichContentView';

interface PostsListViewProps {
  posts: CmsPost[];
  initialSlug?: string | null;
  onBackToHome: () => void;
  onShopNow: () => void;
}

export const PostsListView: React.FC<PostsListViewProps> = ({
  posts,
  initialSlug,
  onBackToHome,
  onShopNow,
}) => {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(initialSlug || null);
  const [activeCategory, setActiveCategory] = useState<string>('All');

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    posts.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [posts]);

  const filteredPosts = useMemo(() => {
    if (activeCategory === 'All') return posts;
    return posts.filter((p) => p.category === activeCategory);
  }, [posts, activeCategory]);

  const selectedPost = useMemo(
    () => (selectedSlug ? posts.find((p) => p.slug === selectedSlug) || null : null),
    [posts, selectedSlug],
  );

  if (selectedPost) {
    return (
      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <button
          type="button"
          onClick={() => setSelectedSlug(null)}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#57534E] hover:text-[#111111]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Style Journal
        </button>

        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#6B6760]">
            <span className="inline-flex items-center gap-1.5 text-[#111111] uppercase tracking-wider">
              <Tag className="w-3.5 h-3.5" /> {selectedPost.category || 'Style Guide'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" /> {selectedPost.author || 'Devraj Editorial'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              {new Date(selectedPost.updatedAt || selectedPost.createdAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111111] leading-tight">
            {selectedPost.title}
          </h1>
          {selectedPost.excerpt && (
            <p className="text-base sm:text-lg text-[#57534E] leading-relaxed">
              {selectedPost.excerpt}
            </p>
          )}
        </header>

        {selectedPost.featuredImage && isSafeMediaUrl(selectedPost.featuredImage) && (
          <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden bg-[#EFECE6] border border-[#E4E1DA]">
            <img
              src={selectedPost.featuredImage}
              alt={selectedPost.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="bg-white border border-[#E4E1DA] rounded-2xl p-6 sm:p-10">
          <RichContentView content={selectedPost.content} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E4E1DA] pt-6">
          <button
            type="button"
            onClick={() => setSelectedSlug(null)}
            className="px-5 py-2.5 border border-[#111111] text-[#111111] text-sm font-medium rounded-lg hover:bg-[#EFECE6]"
          >
            More Posts
          </button>
          <button
            type="button"
            onClick={onShopNow}
            className="px-6 py-2.5 bg-[#111111] text-white text-sm font-medium rounded-lg hover:bg-[#27272A]"
          >
            Shop This Drop
          </button>
        </div>
      </article>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4E1DA] pb-6">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B6760] hover:text-[#111111]"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Home
          </button>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111111]">
            Style Blog &amp; Lookbook
          </h1>
          <p className="text-sm text-[#57534E]">
            Fresh styling guides, outfit breakdowns, and drop notes from DEVRAJ STYLE HUB.
          </p>
        </div>

        {categories.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  activeCategory === cat
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#57534E] border-[#E4E1DA] hover:border-[#111111]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {filteredPosts.length === 0 ? (
        <div className="bg-white border border-[#E4E1DA] rounded-2xl p-12 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-[#111111]">No published posts yet</p>
          <p className="text-sm text-[#6B6760]">
            Add and publish posts anytime from the WP Admin Dashboard.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPosts.map((post) => (
            <button
              key={post.id}
              type="button"
              onClick={() => {
                setSelectedSlug(post.slug);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="group text-left bg-white border border-[#E4E1DA] rounded-2xl overflow-hidden hover:border-[#111111] transition-colors flex flex-col"
            >
              <div className="aspect-[16/10] w-full bg-[#EFECE6] overflow-hidden">
                {post.featuredImage && isSafeMediaUrl(post.featuredImage) ? (
                  <img
                    src={post.featuredImage}
                    alt={post.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#6B6760]">
                    DEVRAJ STYLE HUB
                  </div>
                )}
              </div>
              <div className="p-5 flex flex-col flex-1 gap-2.5">
                <div className="flex items-center justify-between text-xs text-[#6B6760]">
                  <span className="font-semibold uppercase tracking-wider text-[#111111]">
                    {post.category || 'Style Guide'}
                  </span>
                  <span>
                    {new Date(post.updatedAt || post.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <h2 className="font-display text-lg font-bold text-[#111111] leading-snug group-hover:underline">
                  {post.title}
                </h2>
                {post.excerpt && (
                  <p className="text-xs sm:text-sm text-[#57534E] line-clamp-2">{post.excerpt}</p>
                )}
                <span className="mt-auto pt-2 text-xs font-semibold text-[#111111]">
                  Read Article →
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};

interface CustomPageViewProps {
  page: CmsPage | null;
  onBackToHome: () => void;
  onShopNow: () => void;
}

export const CustomPageView: React.FC<CustomPageViewProps> = ({ page, onBackToHome, onShopNow }) => {
  if (!page) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#111111]">Page not found</h1>
        <p className="text-sm text-[#6B6760]">
          This page may be saved as a draft or has been removed from WP Admin.
        </p>
        <button
          type="button"
          onClick={onBackToHome}
          className="px-5 py-2.5 bg-[#111111] text-white text-sm font-medium rounded-lg"
        >
          Back to Homepage
        </button>
      </section>
    );
  }

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <button
        type="button"
        onClick={onBackToHome}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#57534E] hover:text-[#111111]"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Storefront
      </button>

      <header className="space-y-3 border-b border-[#E4E1DA] pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111111]">{page.title}</h1>
        <p className="text-xs text-[#6B6760]">
          Last updated{' '}
          {new Date(page.updatedAt || page.createdAt).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </p>
      </header>

      {page.featuredImage && isSafeMediaUrl(page.featuredImage) && (
        <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden bg-[#EFECE6] border border-[#E4E1DA]">
          <img src={page.featuredImage} alt={page.title} className="w-full h-full object-cover" />
        </div>
      )}

      <div className="bg-white border border-[#E4E1DA] rounded-2xl p-6 sm:p-10">
        <RichContentView content={page.content} />
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onShopNow}
          className="px-6 py-2.5 bg-[#111111] text-white text-sm font-medium rounded-lg hover:bg-[#27272A]"
        >
          Explore Collection
        </button>
      </div>
    </article>
  );
};
