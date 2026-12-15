'use client';

import { ContactLink } from './ContactLink';
import { HardwareImage } from './HardwareImage';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Heart,
  MessageCircle,
  Phone,
  Scale,
  ShieldCheck,
  Truck,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { DirectBookingDialog } from '@/components/DirectBookingDialog';
import { SiteFooter } from '@/components/SiteFooter';
import { Button, Select, Textarea } from '@/components/ui/primitives';
import { CATEGORY_LABELS, CATEGORY_SHORT_LABELS, formatDateIN, formatINR } from '@/lib/format';
import {
  authHeaders,
  partItemToCompareEntry,
  prebuiltToCompareEntry,
  useAuthStore,
  useBuilderStore,
  useCartStore,
  useCompareStore,
} from '@/lib/store';
import { BuilderSlotCategory, Part, PrebuiltPC, Review, Store, StorePartItem } from '@/lib/types';
import { buildProductQuoteMessage, buildWhatsAppUrl, getPhoneHref } from '@/lib/whatsapp';

export function ProductDetailView({
  store,
  partItem,
  prebuilt,
  initialReviews,
}: {
  store: Store;
  partItem?: StorePartItem;
  prebuilt?: PrebuiltPC & { partsDetail: Part[] };
  initialReviews: Review[];
}) {
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { user, openAuthModal, updateUser } = useAuthStore();
  const { addItem, setCartOpen } = useCartStore();
  const { setSlot, addStorage, loadBuildPreset } = useBuilderStore();
  const { toggleEntry } = useCompareStore();

  const isPrebuilt = Boolean(prebuilt);
  const targetId = prebuilt ? prebuilt.id : partItem!.part.id;
  const title = prebuilt ? prebuilt.name : partItem!.part.name;
  const price = prebuilt ? prebuilt.price : partItem!.inventory.price;
  const stock = prebuilt ? prebuilt.stock : partItem!.inventory.stockQty;
  const warranty = prebuilt ? prebuilt.warranty : partItem!.inventory.warranty;
  const image = prebuilt
    ? prebuilt.images[0] || '/images/gaming-rig-studio.jpg'
    : partItem!.part.image;
  const description = prebuilt ? prebuilt.description : partItem!.part.description;
  const wishKey = `${store.id}:${isPrebuilt ? 'prebuilt' : 'part'}:${targetId}`;
  const isWishlisted = user?.wishlist.includes(wishKey);

  const waQuoteHref = buildWhatsAppUrl(
    buildProductQuoteMessage({
      title,
      price,
      sku: partItem?.inventory.sku,
      isPrebuilt,
    }),
    store
  );

  function handleAddToCart() {
    addItem({
      storeId: store.id,
      storeSlug: store.slug,
      storeName: store.name,
      itemType: isPrebuilt ? 'prebuilt' : 'part',
      refId: targetId,
      name: title,
      image,
      unitPrice: price,
      quantity: qty,
      sku: partItem?.inventory.sku,
    });
    setCartOpen(true);
    toast.success(`Added ${title} to cart`);
  }

  function handleLoadInBuilder() {
    if (prebuilt) {
      const sel: {
        cpu?: string;
        motherboard?: string;
        ram?: string;
        gpu?: string;
        storage: string[];
        psu?: string;
        case?: string;
        cooler?: string;
      } = { storage: [] };
      for (const p of prebuilt.partsDetail) {
        if (p.category === 'storage') sel.storage.push(p.id);
        else if (p.category !== 'peripheral') sel[p.category] = p.id;
      }
      loadBuildPreset(store.slug, sel, true);
      router.push('/builder');
      return;
    }

    if (partItem && partItem.part.category !== 'peripheral') {
      const cat = partItem.part.category as BuilderSlotCategory;
      if (cat === 'storage') addStorage(store.slug, partItem.part.id);
      else setSlot(store.slug, cat, partItem.part.id);
      router.push('/builder');
    }
  }

  async function handleWishlist() {
    if (!user) {
      openAuthModal('login');
      return;
    }
    const res = await fetch('/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ action: 'toggle_wishlist', wishlistKey: wishKey }),
    });
    const data = await res.json();
    if (res.ok && data.user) {
      updateUser(data.user);
      toast.success(
        data.user.wishlist.includes(wishKey) ? 'Saved to wishlist' : 'Removed from wishlist'
      );
    }
  }

  async function handleReview(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          storeId: store.id,
          targetType: isPrebuilt ? 'prebuilt' : 'part',
          targetId,
          rating,
          comment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not post review');
        return;
      }
      setReviews((prev) => [data.review, ...prev]);
      setComment('');
      toast.success('Review posted');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <main className="retail-catalog mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href={isPrebuilt ? '/prebuilts' : '/shop'}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {isPrebuilt ? 'Prebuilt PCs' : 'Shop Components'}
        </Link>

        {/* Contiguous Purchase Module */}
        <section className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="lg:sticky lg:top-24 relative aspect-[4/3] overflow-hidden rounded-xl border border-[var(--line)] bg-white">
              <HardwareImage
                src={image}
                category={partItem?.part.category ?? 'prebuilt'}
                alt={title}
                priority
              />
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8">
              <p className="font-mono text-xs text-[var(--muted)]">
                {prebuilt
                  ? `Signature Prebuilt PC · ${prebuilt.useCaseTags.join(' / ')}`
                  : `${partItem!.part.brand} · ${CATEGORY_LABELS[partItem!.part.category]} · SKU ${partItem!.inventory.sku}`}
              </p>

              <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-[var(--text)] sm:text-3xl">
                {title}
              </h1>

              <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{description}</p>

              <div className="mt-6 flex flex-wrap gap-3 items-baseline justify-between border-y border-[var(--line)] py-4">
                <div>
                  <span className="font-mono text-3xl font-semibold tabular-nums text-[var(--text)]">
                    {formatINR(price)}
                  </span>
                  <span className="ml-2 text-xs text-[var(--muted)]">Inclusive of 18% GST</span>
                </div>
                <span
                  className={`font-mono text-xs font-medium tabular-nums ${
                    stock > 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {stock > 0 ? `${stock} units in stock` : 'Out of stock'}
                </span>
              </div>

              <div className="mt-5 space-y-2.5 text-xs text-[var(--muted)]">
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-[var(--accent)] shrink-0" />
                  <span className="text-[var(--text)]">
                    Insured Pan-India Home Delivery
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>{warranty} · Official GST Tax Invoice</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[var(--muted)] shrink-0" />
                  <span>Or collect at {store.address}</span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Select
                  value={String(qty)}
                  onChange={(e) => setQty(Number(e.target.value))}
                  className="w-20 font-mono"
                  aria-label="Quantity"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>

                <Button
                  size="lg"
                  variant="primary"
                  className="flex-1"
                  disabled={stock <= 0}
                  onClick={handleAddToCart}
                >
                  Add to cart
                </Button>

                <Button
                  size="lg"
                  variant="dark"
                  disabled={stock <= 0}
                  onClick={() => setBookingOpen(true)}
                >
                  <Calendar className="h-4 w-4" />
                  Book Delivery
                </Button>
              </div>

              {/* Direct Conversion Row: Builder + WhatsApp Quote + Call */}
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(!partItem || partItem.part.category !== 'peripheral') && (
                  <Button size="sm" variant="outline" onClick={handleLoadInBuilder}>
                    <Wrench className="h-3.5 w-3.5" />
                    {prebuilt ? 'Customize' : 'Build with This'}
                  </Button>
                )}
                <ContactLink
                  href={waQuoteHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#262930] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] hover:border-[#C81E2B] transition-colors"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[var(--accent)]" />
                  WhatsApp Quote
                </ContactLink>
                <ContactLink
                  href={getPhoneHref(store.phone)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#262930] bg-[var(--surface)] px-3 font-mono text-xs tabular-nums text-[var(--text)] hover:border-[#3A3E48] hover:text-[var(--text)] transition-colors"
                >
                  <Phone className="h-3.5 w-3.5 text-[var(--muted)]" />
                  Call Showroom
                </ContactLink>
              </div>

              <div className="mt-4 flex items-center gap-5 border-t border-[var(--line)] pt-4 text-xs font-medium text-[var(--muted)]">
                <button
                  type="button"
                  onClick={handleWishlist}
                  className="inline-flex items-center gap-1.5 hover:text-[var(--text)] cursor-pointer transition-colors"
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${isWishlisted ? 'fill-[#EF4444] text-[var(--accent)]' : ''}`}
                  />
                  {isWishlisted ? 'In Wishlist' : 'Add to Wishlist'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const entry = prebuilt
                      ? prebuiltToCompareEntry(store.slug, prebuilt)
                      : partItemToCompareEntry(store.slug, partItem!);
                    const res = toggleEntry(entry);
                    if (res.limitReached) toast.error('Max 3 items in comparison');
                    else
                      toast.success(res.added ? 'Added to comparison' : 'Removed from comparison');
                  }}
                  className="inline-flex items-center gap-1.5 hover:text-[var(--text)] cursor-pointer transition-colors"
                >
                  <Scale className="h-3.5 w-3.5" />
                  Compare
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Full Specifications / Included Parts */}
        <section className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="font-display text-lg font-semibold text-[var(--text)]">
              {prebuilt ? 'Included Hardware Components' : 'Technical Specifications'}
            </h2>
            <div className="mt-4 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)]">
              {prebuilt ? (
                <table className="w-full text-left text-sm">
                  <tbody className="divide-y divide-[#22252C]">
                    {prebuilt.partsDetail.map((p) => (
                      <tr key={p.id}>
                        <td className="w-36 bg-[var(--surface)] px-4 py-3 text-xs font-medium text-[var(--muted)]">
                          {CATEGORY_SHORT_LABELS[p.category]}
                        </td>
                        <td className="px-4 py-3 font-medium text-[var(--text)]">
                          <Link
                            href={`/product/${p.id}`}
                            className="hover:text-[var(--accent)] hover:underline"
                          >
                            {p.name}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left text-sm">
                  <tbody className="divide-y divide-[#22252C]">
                    {Object.entries(partItem!.part.specs as unknown as Record<string, unknown>).map(
                      ([k, v]) => (
                        <tr key={k}>
                          <td className="w-48 bg-[var(--surface)] px-4 py-3 text-xs font-medium capitalize text-[var(--muted)]">
                            {k.replace(/([A-Z])/g, ' $1')}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-[var(--text)]">
                            {Array.isArray(v)
                              ? v.join(', ')
                              : typeof v === 'boolean'
                                ? v
                                  ? 'Yes'
                                  : 'No'
                                : String(v)}
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <h2 className="font-display text-lg font-semibold text-[var(--text)]">
              Product Reviews ({reviews.length})
            </h2>
            <div className="mt-4 space-y-4">
              <form
                onSubmit={handleReview}
                className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-[var(--text)]">Rate this product</span>
                  <Select
                    value={String(rating)}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="h-8 w-28 text-xs"
                  >
                    <option value="5">5 / 5 Stars</option>
                    <option value="4">4 / 5 Stars</option>
                    <option value="3">3 / 5 Stars</option>
                    <option value="2">2 / 5 Stars</option>
                    <option value="1">1 / 5 Stars</option>
                  </Select>
                </div>
                <Textarea
                  required
                  minLength={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share thermals, real-world performance, or value feedback..."
                />
                <Button type="submit" size="sm" disabled={submitting} className="w-full">
                  {submitting ? 'Submitting...' : 'Submit Review'}
                </Button>
              </form>

              <div className="divide-y divide-[#22252C] rounded-xl border border-[var(--line)] bg-[var(--surface)]">
                {reviews.length === 0 ? (
                  <p className="p-5 text-xs text-[var(--muted)]">No reviews for this item yet.</p>
                ) : (
                  reviews.map((rev) => (
                    <div key={rev.id} className="p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--text)]">{rev.userName}</span>
                        <span className="font-mono tabular-nums text-[var(--muted)]">
                          {rev.rating}/5 · {formatDateIN(rev.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
                        {rev.comment}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>

        <DirectBookingDialog
          open={bookingOpen}
          onOpenChange={setBookingOpen}
          store={store}
          itemTitle={title}
          buildSummary={`${title}${qty > 1 ? ` × ${qty}` : ''}`}
          partIds={prebuilt ? prebuilt.partIds : [partItem!.part.id]}
          estimatedTotal={price * qty}
          prebuiltId={prebuilt?.id}
        />
      </main>

      <SiteFooter store={store} />
    </>
  );
}
