'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Heart, MapPin, Phone, Scale, Search, SlidersHorizontal, Star, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { StoreSubnav } from '@/components/StoreSubnav';
import { Button, Input, Select, Textarea } from '@/components/ui/primitives';
import { CATEGORY_SHORT_LABELS, formatDateIN, formatINR } from '@/lib/format';
import {
  authHeaders,
  partItemToCompareEntry,
  prebuiltToCompareEntry,
  useAuthStore,
  useCartStore,
  useCompareStore,
} from '@/lib/store';
import { Part, PrebuiltPC, Review, Store, StorePartItem } from '@/lib/types';

interface PrebuiltWithParts extends PrebuiltPC {
  partsDetail: Part[];
}

export function StorefrontCatalog({
  store,
  initialItems,
  prebuilts,
  initialReviews,
}: {
  store: Store;
  initialItems: StorePartItem[];
  prebuilts: PrebuiltWithParts[];
  initialReviews: Review[];
}) {
  const [section, setSection] = useState<'parts' | 'prebuilts'>('parts');
  const [category, setCategory] = useState<string>('all');
  const [brand, setBrand] = useState<string>('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [sort, setSort] = useState<string>('featured');
  const [onlyInStock, setOnlyInStock] = useState(true);
  const [prebuiltTag, setPrebuiltTag] = useState<string>('all');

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

  const filteredPrebuilts = useMemo(() => {
    if (prebuiltTag === 'all') return prebuilts;
    return prebuilts.filter((pb) => pb.useCaseTags.includes(prebuiltTag as PrebuiltPC['useCaseTags'][number]));
  }, [prebuilts, prebuiltTag]);

  const storeReviews = reviews.filter((r) => r.targetType === 'store');
  const avgRating =
    storeReviews.length > 0
      ? (storeReviews.reduce((s, r) => s + r.rating, 0) / storeReviews.length).toFixed(1)
      : '4.9';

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
      toast.success('Thank you for reviewing this store');
    } catch {
      toast.error('Network error submitting review');
    } finally {
      setSubmittingReview(false);
    }
  }

  const categories = ['all', 'cpu', 'motherboard', 'ram', 'gpu', 'storage', 'psu', 'case', 'cooler', 'peripheral'];

  return (
    <div>
      <StoreSubnav store={store} />

      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10">
        {/* Store Hero Header */}
        <section className="grid grid-cols-1 items-stretch gap-6 rounded-xl border border-[#22252C] bg-[#131417] p-6 sm:p-8 lg:grid-cols-12">
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8E94A0]">
                <span className="inline-flex items-center gap-1 text-[#D4D7DD]">
                  <MapPin className="h-3.5 w-3.5 text-[#8E94A0]" />
                  {store.address}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#F1F3F5]">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {avgRating} ({storeReviews.length} reviews)
                </span>
              </div>

              <h1 className="mt-3 text-balance font-display text-3xl font-bold tracking-tight text-[#F1F3F5] sm:text-4xl">
                {store.name}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9A9FA8]">
                {store.tagline}. GSTIN <span className="font-mono text-[#D4D7DD]">{store.gstNumber}</span> · In-house
                assembly available for{' '}
                <span className="font-mono font-semibold tabular-nums text-[#F1F3F5]">
                  {formatINR(store.assemblyFee)}
                </span>{' '}
                ({store.assemblyTurnaroundDays}-day turnaround).
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#8E94A0]">
                <span className="inline-flex items-center gap-1 text-[#D4D7DD]">
                  <Phone className="h-3.5 w-3.5 text-[#8E94A0]" />
                  {store.phone}
                </span>
                <span aria-hidden="true">·</span>
                <span>Delivery: {store.deliveryAreas.join(', ')}</span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href={`/store/${store.slug}/builder`}>
                <Button variant="primary">
                  <Wrench className="h-4 w-4" />
                  Build Custom PC
                </Button>
              </Link>
              <Link href={`/store/${store.slug}/find-my-pc`}>
                <Button variant="outline">
                  <SlidersHorizontal className="h-4 w-4 text-[#EF4444]" />
                  Find My PC
                </Button>
              </Link>
            </div>
          </div>

          <div className="relative min-h-[220px] overflow-hidden rounded-lg border border-[#22252C] bg-[#0F1013] lg:col-span-5">
            <Image
              src={store.bannerImage}
              alt={`${store.name} hardware studio`}
              fill
              priority
              referrerPolicy="no-referrer"
              className="object-cover"
            />
          </div>
        </section>

        {/* Section Switcher: Individual Parts vs Readymade PCs */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-b border-[#22252C] pb-4">
          <div className="flex items-center gap-1 rounded-lg border border-[#22252C] bg-[#131417] p-1">
            <button
              type="button"
              onClick={() => setSection('parts')}
              className={`rounded-md px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                section === 'parts'
                  ? 'bg-[#F1F3F5] text-[#0B0B0D]'
                  : 'text-[#9A9FA8] hover:text-[#F1F3F5]'
              }`}
            >
              Individual Parts ({initialItems.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('prebuilts')}
              className={`rounded-md px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                section === 'prebuilts'
                  ? 'bg-[#F1F3F5] text-[#0B0B0D]'
                  : 'text-[#9A9FA8] hover:text-[#F1F3F5]'
              }`}
            >
              Readymade PCs ({prebuilts.length})
            </button>
          </div>

          {section === 'parts' ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-60">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E94A0]" />
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search parts, sockets, GPUs..."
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
              <label className="flex items-center gap-1.5 text-xs text-[#9A9FA8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#262930] accent-[#C81E2B]"
                />
                In stock only
              </label>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#22252C] bg-[#131417] p-1">
              {['all', 'gaming', 'editing', 'coding', 'student', 'office', 'ai_ml'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setPrebuiltTag(tag)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize whitespace-nowrap cursor-pointer transition-colors ${
                    prebuiltTag === tag
                      ? 'bg-[#F1F3F5] text-[#0B0B0D]'
                      : 'text-[#9A9FA8] hover:text-[#F1F3F5]'
                  }`}
                >
                  {tag === 'ai_ml' ? 'AI / ML' : tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Category Filter Bar for Parts */}
        {section === 'parts' && (
          <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  category === cat
                    ? 'border-[#C81E2B] bg-[#C81E2B]/15 text-[#F1F3F5]'
                    : 'border-[#22252C] bg-[#131417] text-[#9A9FA8] hover:border-[#343844] hover:text-[#F1F3F5]'
                }`}
              >
                {cat === 'all' ? 'All Categories' : CATEGORY_SHORT_LABELS[cat]}
              </button>
            ))}
          </div>
        )}

        {/* Product Grid */}
        {section === 'parts' ? (
          filteredItems.length === 0 ? (
            <div className="mt-8 rounded-xl border border-[#22252C] bg-[#131417] py-16 text-center">
              <p className="text-sm font-medium text-[#D4D7DD]">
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
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredItems.map((item) => {
                const wishKey = `${store.id}:part:${item.part.id}`;
                const isWishlisted = user?.wishlist.includes(wishKey);
                const compareId = `${store.slug}:part:${item.part.id}`;
                const isCompared = compareEntries.some((e) => e.id === compareId);

                return (
                  <div
                    key={item.inventory.id}
                    className="group flex flex-col overflow-hidden rounded-xl border border-[#22252C] bg-[#131417] transition-colors hover:border-[#343844]"
                  >
                    <Link
                      href={`/store/${store.slug}/product/${item.part.id}`}
                      className="relative aspect-[4/3] w-full overflow-hidden bg-[#0F1013]"
                    >
                      <Image
                        src={item.part.image}
                        alt={item.part.name}
                        fill
                        referrerPolicy="no-referrer"
                        className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    </Link>

                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-[#8E94A0]">
                          <span>
                            {item.part.brand} · {CATEGORY_SHORT_LABELS[item.part.category]}
                          </span>
                          <span
                            className={`font-mono tabular-nums ${
                              item.inventory.stockQty > 0 ? 'text-emerald-400' : 'text-[#F87171]'
                            }`}
                          >
                            {item.inventory.stockQty > 0
                              ? `${item.inventory.stockQty} in stock`
                              : 'Out of stock'}
                          </span>
                        </div>

                        <Link
                          href={`/store/${store.slug}/product/${item.part.id}`}
                          className="mt-1.5 block font-display text-base font-semibold text-[#F1F3F5] transition-colors hover:text-[#EF4444]"
                        >
                          {item.part.name}
                        </Link>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#9A9FA8]">
                          {item.part.description}
                        </p>
                      </div>

                      <div className="mt-5 border-t border-[#22252C] pt-4">
                        <div className="flex items-baseline justify-between">
                          <span className="font-mono text-lg font-semibold tabular-nums text-[#F1F3F5]">
                            {formatINR(item.inventory.price)}
                          </span>
                          <span className="font-mono text-[11px] text-[#8E94A0]">
                            {item.inventory.sku}
                          </span>
                        </div>

                        <div className="mt-3 flex items-center gap-2">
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
                            Add to Cart
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            className={`h-9 w-9 ${isCompared ? 'border-[#C81E2B] text-[#EF4444]' : ''}`}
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
                            className={`h-9 w-9 ${isWishlisted ? 'border-[#C81E2B] text-[#EF4444]' : ''}`}
                            aria-label="Toggle wishlist"
                            onClick={() => handleToggleWishlist(wishKey)}
                          >
                            <Heart className={`h-3.5 w-3.5 ${isWishlisted ? 'fill-[#EF4444]' : ''}`} />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredPrebuilts.map((pb) => {
              const compareId = `${store.slug}:prebuilt:${pb.id}`;
              const isCompared = compareEntries.some((e) => e.id === compareId);
              return (
                <div
                  key={pb.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-[#22252C] bg-[#131417] transition-colors hover:border-[#343844]"
                >
                  <Link
                    href={`/store/${store.slug}/product/${pb.id}?type=prebuilt`}
                    className="relative aspect-[4/3] w-full overflow-hidden bg-[#0F1013]"
                  >
                    <Image
                      src={pb.images[0] || '/images/gaming-rig-studio.jpg'}
                      alt={pb.name}
                      fill
                      referrerPolicy="no-referrer"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </Link>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between text-xs text-[#8E94A0]">
                        <span className="capitalize">
                          {pb.useCaseTags.map((t) => (t === 'ai_ml' ? 'AI/ML' : t)).join(' · ')}
                        </span>
                        <span className="font-mono tabular-nums text-emerald-400">
                          {pb.stock > 0 ? `${pb.stock} ready` : 'Out of stock'}
                        </span>
                      </div>
                      <Link
                        href={`/store/${store.slug}/product/${pb.id}?type=prebuilt`}
                        className="mt-1.5 block font-display text-lg font-semibold text-[#F1F3F5] transition-colors hover:text-[#EF4444]"
                      >
                        {pb.name}
                      </Link>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#9A9FA8]">
                        {pb.description}
                      </p>

                      <ul className="mt-3 space-y-1 border-t border-[#22252C] pt-3 text-xs text-[#D4D7DD]">
                        {pb.partsDetail.slice(0, 4).map((p) => (
                          <li key={p.id} className="truncate">
                            <span className="font-mono text-[11px] text-[#8E94A0]">
                              {CATEGORY_SHORT_LABELS[p.category]}:
                            </span>{' '}
                            {p.model}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-5 border-t border-[#22252C] pt-4">
                      <div className="flex items-baseline justify-between">
                        <span className="font-mono text-xl font-semibold tabular-nums text-[#F1F3F5]">
                          {formatINR(pb.price)}
                        </span>
                        <span className="text-[11px] text-[#8E94A0]">Ready to ship/pickup</span>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          className="flex-1"
                          disabled={pb.stock <= 0}
                          onClick={() => {
                            addItem({
                              storeId: store.id,
                              storeSlug: store.slug,
                              storeName: store.name,
                              itemType: 'prebuilt',
                              refId: pb.id,
                              name: pb.name,
                              image: pb.images[0] || '/images/gaming-rig-studio.jpg',
                              unitPrice: pb.price,
                              quantity: 1,
                            });
                            setCartOpen(true);
                            toast.success(`Added ${pb.name} to cart`);
                          }}
                        >
                          Add Prebuilt to Cart
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          className={`h-9 w-9 ${isCompared ? 'border-[#C81E2B] text-[#EF4444]' : ''}`}
                          aria-label="Compare prebuilt"
                          onClick={() => {
                            const res = toggleEntry(prebuiltToCompareEntry(store.slug, pb));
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
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Store Reviews & Customer Feedback */}
        <section className="mt-16 grid grid-cols-1 gap-8 border-t border-[#22252C] pt-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="font-display text-xl font-semibold text-[#F1F3F5]">
              Verified Customer Reviews for {store.name}
            </h2>
            <div className="mt-5 divide-y divide-[#22252C] rounded-xl border border-[#22252C] bg-[#131417]">
              {storeReviews.length === 0 ? (
                <p className="p-6 text-sm text-[#8E94A0]">No store reviews yet. Be the first.</p>
              ) : (
                storeReviews.map((rev) => (
                  <div key={rev.id} className="p-5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#F1F3F5]">{rev.userName}</span>
                      <span className="font-mono tabular-nums text-[#8E94A0]">
                        {rev.rating}/5 · {formatDateIN(rev.createdAt)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[#9A9FA8]">{rev.comment}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-[#22252C] bg-[#131417] p-6">
              <h3 className="font-display text-base font-semibold text-[#F1F3F5]">
                Write a Store Review
              </h3>
              <form onSubmit={handleSubmitStoreReview} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Rating</label>
                  <Select
                    value={String(reviewRating)}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                  >
                    <option value="5">5 — Exceptional build quality & service</option>
                    <option value="4">4 — Great experience</option>
                    <option value="3">3 — Satisfactory</option>
                    <option value="2">2 — Needs improvement</option>
                    <option value="1">1 — Poor experience</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                    Your Experience
                  </label>
                  <Textarea
                    required
                    minLength={4}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share build quality, cable routing, delivery speed, or advice..."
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
    </div>
  );
}
