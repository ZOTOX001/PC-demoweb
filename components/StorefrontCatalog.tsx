'use client';

import { ContactLink } from './ContactLink';
import { HardwareImage } from './HardwareImage';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Heart, MessageCircle, Phone, Scale, Search, Star, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { SiteFooter } from '@/components/SiteFooter';
import { Button, Input, Select, Textarea } from '@/components/ui/primitives';
import { CATEGORY_SHORT_LABELS, formatDateIN, formatINR } from '@/lib/format';
import {
  authHeaders,
  partItemToCompareEntry,
  useAuthStore,
  useCartStore,
  useCompareStore,
} from '@/lib/store';
import { Review, Store, StorePartItem } from '@/lib/types';
import { buildProductQuoteMessage, buildWhatsAppUrl, getPhoneHref } from '@/lib/whatsapp';

export function StorefrontCatalog({
  store,
  initialItems,
  initialReviews,
  initialCategory = 'all',
  initialQuery = '',
}: {
  store: Store;
  initialItems: StorePartItem[];
  initialReviews: Review[];
  initialCategory?: string;
  initialQuery?: string;
}) {
  const [category, setCategory] = useState<string>(initialCategory || 'all');
  const [brand, setBrand] = useState<string>('all');
  const [searchInput, setSearchInput] = useState(initialQuery || '');
  const [debouncedQuery, setDebouncedQuery] = useState((initialQuery || '').trim().toLowerCase());
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [sort, setSort] = useState<string>('featured');
  const [onlyInStock, setOnlyInStock] = useState(true);

  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const { user, openAuthModal, updateUser } = useAuthStore();
  const { addItem, setCartOpen } = useCartStore();
  const { entries: compareEntries, toggleEntry } = useCompareStore();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchInput.trim().toLowerCase()), 200);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const brands = useMemo(() => {
    const set = new Set(initialItems.map((i) => i.part.brand));
    return Array.from(set).sort();
  }, [initialItems]);

  const filteredItems = useMemo(() => {
    let list = [...initialItems];
    if (onlyInStock) list = list.filter((i) => i.inventory.stockQty > 0);
    if (category !== 'all') list = list.filter((i) => i.part.category === category);
    if (brand !== 'all') list = list.filter((i) => i.part.brand === brand);
    if (debouncedQuery) {
      list = list.filter(
        (i) =>
          i.part.name.toLowerCase().includes(debouncedQuery) ||
          i.part.brand.toLowerCase().includes(debouncedQuery) ||
          i.part.model.toLowerCase().includes(debouncedQuery) ||
          i.part.description.toLowerCase().includes(debouncedQuery) ||
          JSON.stringify(i.part.specs).toLowerCase().includes(debouncedQuery)
      );
    }
    const maxP = Number(maxPrice);
    if (maxP > 0) list = list.filter((i) => i.inventory.price <= maxP);

    if (sort === 'price_asc') list.sort((a, b) => a.inventory.price - b.inventory.price);
    else if (sort === 'price_desc') list.sort((a, b) => b.inventory.price - a.inventory.price);
    else if (sort === 'name_asc') list.sort((a, b) => a.part.name.localeCompare(b.part.name));

    return list;
  }, [initialItems, onlyInStock, category, brand, debouncedQuery, maxPrice, sort]);

  const storeReviews = reviews.filter((r) => r.targetType === 'store');
  const avgRating =
    storeReviews.length > 0
      ? (storeReviews.reduce((s, r) => s + r.rating, 0) / storeReviews.length).toFixed(1)
      : '5.0';

  async function handleToggleWishlist(key: string) {
    if (!user) {
      openAuthModal('login');
      toast.info('Sign in to save items to your wishlist');
      return;
    }
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ action: 'toggle_wishlist', wishlistKey: key }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        updateUser(data.user);
        toast.success(
          data.user.wishlist.includes(key) ? 'Saved to wishlist' : 'Removed from wishlist'
        );
      }
    } catch {
      toast.error('Could not update wishlist');
    }
  }

  async function handleSubmitStoreReview(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          storeId: store.id,
          targetType: 'store',
          targetId: store.id,
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to submit review');
        return;
      }
      setReviews((prev) => [data.review, ...prev]);
      setReviewComment('');
      toast.success('Thank you for reviewing Brand Name');
    } catch {
      toast.error('Network error submitting review');
    } finally {
      setSubmittingReview(false);
    }
  }

  const categories = [
    'all',
    'cpu',
    'gpu',
    'motherboard',
    'ram',
    'storage',
    'psu',
    'case',
    'cooler',
    'peripheral',
  ];

  const generalWaUrl = buildWhatsAppUrl(
    'Hello, I am browsing PC components on your website and need a bulk/part quote for home delivery.',
    store
  );

  return (
    <>
      <main className="retail-catalog mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
        {/* Compact Single-Brand Catalog Header */}
        <div className="workspace-heading flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-[var(--muted)]">Parts store · {store.name}</p>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[var(--text)] sm:text-3xl">
              PC components
            </h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Browse {initialItems.length} components for delivery or showroom pickup.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ContactLink
              href={generalWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#262930] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--text)] hover:border-[#C81E2B] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[var(--accent)]" />
              Ask for a quote
            </ContactLink>
            <ContactLink
              href={getPhoneHref(store.phone)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#262930] bg-[var(--surface)] px-3.5 font-mono text-xs tabular-nums text-[var(--text)] hover:border-[#3A3E48] hover:text-[var(--text)] transition-colors whitespace-nowrap"
            >
              <Phone className="h-3.5 w-3.5 text-[var(--muted)]" />
              {store.phone}
            </ContactLink>
            <Link href="/builder">
              <Button size="sm" variant="primary">
                <Wrench className="h-3.5 w-3.5" />
                Open PC Builder
              </Button>
            </Link>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                aria-pressed={category === cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  category === cat
                    ? 'border-red-700 bg-red-50 text-red-800'
                    : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:border-[#343844] hover:text-[var(--text)]'
                }`}
              >
                {cat === 'all' ? 'All Parts' : CATEGORY_SHORT_LABELS[cat]}
              </button>
            ))}
          </div>

          <div className="catalog-controls flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                aria-label="Search components"
                placeholder="Search parts or brands"
                className="h-9 pl-8 text-xs"
              />
            </div>
            <Select
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="h-9 w-36 text-xs"
              aria-label="Filter by brand"
            >
              <option value="all">All Brands</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
            <Input
              type="number"
              aria-label="Maximum price in rupees"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max ₹"
              className="h-9 w-28 font-mono text-xs"
            />
            <Select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-9 w-40 text-xs"
              aria-label="Sort products"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
            </Select>
            <label className="flex items-center gap-1.5 text-xs text-[var(--muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyInStock}
                onChange={(e) => setOnlyInStock(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#262930] accent-[#C81E2B]"
              />
              In stock
            </label>
          </div>
        </div>

        {/* Product Grid */}
        {filteredItems.length === 0 ? (
          <div className="mt-8 rounded-xl border border-[var(--line)] bg-[var(--surface)] py-16 text-center">
            <p className="text-sm font-medium text-[var(--text)]">
              No components match your current filters.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => {
                setCategory('all');
                setBrand('all');
                setSearchInput('');
                setMaxPrice('');
                setOnlyInStock(false);
              }}
            >
              Reset Filters
            </Button>
          </div>
        ) : (
          <div className="catalog-product-grid mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredItems.map((item) => {
              const wishKey = `${store.id}:part:${item.part.id}`;
              const isWishlisted = user?.wishlist.includes(wishKey);
              const compareId = `${store.slug}:part:${item.part.id}`;
              const isCompared = compareEntries.some((e) => e.id === compareId);
              const waUrl = buildWhatsAppUrl(
                buildProductQuoteMessage({
                  title: item.part.name,
                  price: item.inventory.price,
                  sku: item.inventory.sku,
                }),
                store
              );

              return (
                <div
                  key={item.inventory.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)] transition-colors hover:border-[#343844]"
                >
                  <Link
                    href={`/product/${item.part.id}`}
                    aria-label={item.part.name}
                    className="catalog-photo relative w-full overflow-hidden bg-white"
                  >
                    <HardwareImage
                      src={item.part.image}
                      category={item.part.category}
                      alt={item.part.name}
                    />
                  </Link>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
                        <span>
                          {item.part.brand} · {CATEGORY_SHORT_LABELS[item.part.category]}
                        </span>
                        <span
                          className={`font-mono tabular-nums ${
                            item.inventory.stockQty > 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {item.inventory.stockQty > 0
                            ? `${item.inventory.stockQty} in stock`
                            : 'Out of stock'}
                        </span>
                      </div>

                      <Link
                        href={`/product/${item.part.id}`}
                        className="mt-1.5 block font-display text-base font-semibold text-[var(--text)] transition-colors hover:text-[var(--accent)]"
                      >
                        {item.part.name}
                      </Link>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
                        {item.part.description}
                      </p>
                    </div>

                    <div className="mt-5 border-t border-[var(--line)] pt-4">
                      <div className="flex items-baseline justify-between">
                        <span className="font-mono text-lg font-semibold tabular-nums text-[var(--text)]">
                          {formatINR(item.inventory.price)}
                        </span>
                        <span className="font-mono text-xs text-[var(--muted)]">
                          {item.inventory.sku}
                        </span>
                      </div>

                      <div className="catalog-card-actions mt-3 flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="dark"
                          className="flex-1"
                          disabled={item.inventory.stockQty <= 0}
                          onClick={() => {
                            addItem({
                              storeId: store.id,
                              storeSlug: store.slug,
                              storeName: store.name,
                              itemType: 'part',
                              refId: item.part.id,
                              name: item.part.name,
                              image: item.part.image,
                              unitPrice: item.inventory.price,
                              quantity: 1,
                              sku: item.inventory.sku,
                            });
                            setCartOpen(true);
                            toast.success(`Added ${item.part.model} to cart`);
                          }}
                        >
                          Add to cart
                        </Button>
                        <ContactLink
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`WhatsApp quote for ${item.part.model}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#262930] bg-[var(--surface)] text-[var(--text)] hover:border-[#C81E2B] hover:text-[var(--accent)] transition-colors"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </ContactLink>
                        <Button
                          size="icon"
                          variant="outline"
                          className={`h-9 w-9 ${isCompared ? 'border-[#C81E2B] text-[var(--accent)]' : ''}`}
                          aria-label="Compare product"
                          onClick={() => {
                            const res = toggleEntry(partItemToCompareEntry(store.slug, item));
                            if (res.limitReached) {
                              toast.error('You can compare up to 3 items at once');
                            } else {
                              toast.success(
                                res.added ? 'Added to comparison' : 'Removed from comparison'
                              );
                            }
                          }}
                        >
                          <Scale className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          className={`h-9 w-9 ${isWishlisted ? 'border-[#C81E2B] text-[var(--accent)]' : ''}`}
                          aria-label="Toggle wishlist"
                          onClick={() => handleToggleWishlist(wishKey)}
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${isWishlisted ? 'fill-[#EF4444]' : ''}`}
                          />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Customer Reviews */}
        <section id="write-review" className="mt-16 grid grid-cols-1 gap-8 border-t border-[var(--line)] pt-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-[var(--text)]">
                Store reviews
              </h2>
              <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-[var(--text)]">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {avgRating} ({storeReviews.length})
              </span>
            </div>
            <div className="mt-5 divide-y divide-[#22252C] rounded-xl border border-[var(--line)] bg-[var(--surface)]">
              {storeReviews.length === 0 ? (
                <p className="p-6 text-sm text-[var(--muted)]">No reviews yet. Be the first.</p>
              ) : (
                storeReviews.map((rev) => (
                  <div key={rev.id} className="p-5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text)]">{rev.userName}</span>
                      <span className="font-mono tabular-nums text-[var(--muted)]">
                        {rev.rating}/5 · {formatDateIN(rev.createdAt)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                      {rev.comment}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6">
              <h3 className="font-display text-base font-semibold text-[var(--text)]">
                Write a Review
              </h3>
              <form onSubmit={handleSubmitStoreReview} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text)]">Rating</label>
                  <Select
                    value={String(reviewRating)}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                  >
                    <option value="5">5 — Exceptional build quality &amp; delivery</option>
                    <option value="4">4 — Great experience</option>
                    <option value="3">3 — Satisfactory</option>
                    <option value="2">2 — Needs improvement</option>
                    <option value="1">1 — Poor experience</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text)]">
                    Your Experience
                  </label>
                  <Textarea
                    required
                    minLength={4}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share build quality, cable routing, delivery packaging, or support..."
                  />
                </div>
                <Button type="submit" disabled={submittingReview} className="w-full">
                  {submittingReview ? 'Submitting...' : 'Post Review'}
                </Button>
              </form>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter store={store} />
    </>
  );
}
