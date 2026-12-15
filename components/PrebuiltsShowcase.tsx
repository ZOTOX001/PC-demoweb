'use client';

import { ContactLink } from './ContactLink';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Calendar, MessageCircle, Phone, Scale, ShoppingBag, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { DirectBookingDialog } from '@/components/DirectBookingDialog';
import { SiteFooter } from '@/components/SiteFooter';
import { Button } from '@/components/ui/primitives';
import { BuildSheet } from './BuildSheet';
import { formatINR } from '@/lib/format';
import {
  prebuiltToCompareEntry,
  useBuilderStore,
  useCartStore,
  useCompareStore,
} from '@/lib/store';
import { Part, PrebuiltPC, Store } from '@/lib/types';
import { buildProductQuoteMessage, buildWhatsAppUrl, getPhoneHref } from '@/lib/whatsapp';

export interface PrebuiltWithParts extends PrebuiltPC {
  partsDetail: Part[];
}

export function PrebuiltsShowcase({
  store,
  prebuilts,
}: {
  store: Store;
  prebuilts: PrebuiltWithParts[];
}) {
  const router = useRouter();
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [bookingPrebuilt, setBookingPrebuilt] = useState<PrebuiltWithParts | null>(null);

  const { addItem, setCartOpen } = useCartStore();
  const { loadBuildPreset } = useBuilderStore();
  const { entries: compareEntries, toggleEntry } = useCompareStore();

  const filtered = useMemo(() => {
    if (selectedTag === 'all') return prebuilts;
    return prebuilts.filter((pb) =>
      pb.useCaseTags.includes(selectedTag as PrebuiltPC['useCaseTags'][number])
    );
  }, [prebuilts, selectedTag]);

  function handleCustomizeInBuilder(pb: PrebuiltWithParts) {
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
    for (const p of pb.partsDetail) {
      if (p.category === 'storage') sel.storage.push(p.id);
      else if (p.category !== 'peripheral') sel[p.category] = p.id;
    }
    loadBuildPreset(store.slug, sel, true);
    toast.success(`Loaded "${pb.name}" into PC Builder`);
    router.push('/builder');
  }

  return (
    <>
      <main className="retail-catalog mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="workspace-heading flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-[var(--accent)]">Assembled in-store</p>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[var(--text)] sm:text-3xl">
              Prebuilt PCs
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">
              Compare complete systems by budget and use. Choose insured delivery or showroom
              pickup.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ContactLink
              href={buildWhatsAppUrl(
                'Hello, I want help choosing a prebuilt gaming PC for home delivery.',
                store
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#262930] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--text)] hover:border-[#C81E2B] transition-colors"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[var(--accent)]" />
              WhatsApp Quote
            </ContactLink>
            <ContactLink
              href={getPhoneHref(store.phone)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#262930] bg-[var(--surface)] px-3.5 font-mono text-xs tabular-nums text-[var(--text)] hover:border-[#3A3E48]"
            >
              <Phone className="h-3.5 w-3.5 text-[var(--muted)]" />
              {store.phone}
            </ContactLink>
          </div>
        </div>

        {/* Workload Filter Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-1">
            {['all', 'gaming', 'editing', 'coding', 'student', 'office', 'ai_ml'].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(tag)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium capitalize whitespace-nowrap cursor-pointer transition-colors ${
                  selectedTag === tag
                    ? 'bg-red-50 text-red-800'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                {tag === 'all' ? 'All Systems' : tag === 'ai_ml' ? 'AI / ML' : tag}
              </button>
            ))}
          </div>
          <span className="font-mono text-xs tabular-nums text-[var(--muted)]">
            {filtered.length} ready-to-ship rig{filtered.length === 1 ? '' : 's'}
          </span>
        </div>

        {/* Prebuilt Cards */}
        <div className="example-grid prebuilt-list mt-6">
          {filtered.map((pb) => {
            const compareId = `${store.slug}:prebuilt:${pb.id}`;
            const isCompared = compareEntries.some((e) => e.id === compareId);
            const waUrl = buildWhatsAppUrl(
              buildProductQuoteMessage({
                title: pb.name,
                price: pb.price,
                isPrebuilt: true,
              }),
              store
            );

            return (
              <div
                key={pb.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)] transition-colors hover:border-[#343844]"
              >
                <Link
                  href={`/product/${pb.id}?type=prebuilt`}
                  className="relative prebuilt-cover w-full overflow-hidden bg-white"
                >
                  <Image
                    src={pb.images[0] || '/images/gaming-rig-studio.jpg'}
                    alt={pb.name}
                    fill
                    referrerPolicy="no-referrer"
                    className="object-cover  "
                  />
                </Link>

                <div className="flex flex-1 flex-col justify-between p-3">
                  <div>
                    <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                      <span className="font-mono text-xs ">
                        {pb.useCaseTags.map((t) => (t === 'ai_ml' ? 'AI/ML' : t)).join(' · ')}
                      </span>
                      <span className="font-mono tabular-nums text-emerald-700">
                        {pb.stock > 0 ? `${pb.stock} ready` : 'Out of stock'}
                      </span>
                    </div>

                    <Link
                      href={`/product/${pb.id}?type=prebuilt`}
                      className="mt-2 block font-display text-lg font-semibold text-[var(--text)] transition-colors hover:text-[var(--accent)]"
                    >
                      {pb.name}
                    </Link>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
                      {pb.description}
                    </p>

                    <details className="prebuilt-specs"><summary>Specifications</summary><BuildSheet lines={pb.partsDetail.map((part) => ({ part }))} /></details>
                  </div>

                  <div className="mt-6 border-t border-[var(--line)] pt-4 space-y-3">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="font-mono text-xl font-semibold tabular-nums text-[var(--text)]">
                          {formatINR(pb.price)}
                        </span>
                        <p className="text-xs text-[var(--muted)]">
                          Incl. 18% GST · Insured Home Delivery
                        </p>
                      </div>
                      <Button
                        size="icon"
                        variant="outline"
                        className={`h-8 w-8 ${isCompared ? 'border-[#C81E2B] text-[var(--accent)]' : ''}`}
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

                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        size="sm"
                        variant="primary"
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
                        <ShoppingBag className="h-3.5 w-3.5" />
                        Add to cart
                      </Button>
                      <Button size="sm" variant="dark" onClick={() => setBookingPrebuilt(pb)}>
                        <Calendar className="h-3.5 w-3.5" />
                        Book Delivery
                      </Button>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-xs">
                      <button
                        type="button"
                        onClick={() => handleCustomizeInBuilder(pb)}
                        className="inline-flex items-center gap-1 font-medium text-[var(--text)] hover:text-[var(--accent)] cursor-pointer transition-colors"
                      >
                        <Wrench className="h-3 w-3" />
                        Customize in Builder
                      </button>
                      <ContactLink
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[var(--muted)] hover:text-[var(--text)] transition-colors"
                      >
                        <MessageCircle className="h-3 w-3 text-[var(--accent)]" />
                        WhatsApp Quote
                      </ContactLink>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <DirectBookingDialog
          open={bookingPrebuilt !== null}
          onOpenChange={(o) => !o && setBookingPrebuilt(null)}
          store={store}
          itemTitle={bookingPrebuilt?.name || 'Prebuilt PC'}
          buildSummary={
            bookingPrebuilt
              ? `${bookingPrebuilt.name} (${bookingPrebuilt.partIds.length} verified parts)`
              : ''
          }
          partIds={bookingPrebuilt?.partIds || []}
          estimatedTotal={bookingPrebuilt?.price || 0}
          prebuiltId={bookingPrebuilt?.id}
        />
      </main>

      <SiteFooter store={store} />
    </>
  );
}
