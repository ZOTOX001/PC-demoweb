'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Calendar, MessageCircle, Phone, Scale, ShoppingBag, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { DirectBookingDialog } from '@/components/DirectBookingDialog';
import { SiteFooter } from '@/components/SiteFooter';
import { Button } from '@/components/ui/primitives';
import { CATEGORY_SHORT_LABELS, formatINR } from '@/lib/format';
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
      <main className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#22252C] pb-5">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#EF4444]">
              Bench-Tested &amp; Ready to Dispatch
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F1F3F5] sm:text-3xl">
              Signature Prebuilt PCs
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#9A9FA8]">
              Every GamingPcWala prebuilt undergoes 72-hour thermal burn-in in Nehru Place and
              ships foam-locked with insured pan-India doorstep delivery.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={buildWhatsAppUrl(
                'Hi GamingPcWala, I want help choosing a prebuilt gaming PC for home delivery.',
                store
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#262930] bg-[#131417] px-3.5 text-xs font-medium text-[#F1F3F5] hover:border-[#C81E2B] transition-colors"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[#EF4444]" />
              WhatsApp Quote
            </a>
            <a
              href={getPhoneHref(store.phone)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#262930] bg-[#131417] px-3.5 font-mono text-xs tabular-nums text-[#D4D7DD] hover:border-[#3A3E48]"
            >
              <Phone className="h-3.5 w-3.5 text-[#8E94A0]" />
              {store.phone}
            </a>
          </div>
        </div>

        {/* Workload Filter Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#22252C] bg-[#131417] p-1">
            {['all', 'gaming', 'editing', 'coding', 'student', 'office', 'ai_ml'].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(tag)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium capitalize whitespace-nowrap cursor-pointer transition-colors ${
                  selectedTag === tag
                    ? 'bg-[#F1F3F5] text-[#0B0B0D]'
                    : 'text-[#9A9FA8] hover:text-[#F1F3F5]'
                }`}
              >
                {tag === 'all' ? 'All Systems' : tag === 'ai_ml' ? 'AI / ML' : tag}
              </button>
            ))}
          </div>
          <span className="font-mono text-xs tabular-nums text-[#8E94A0]">
            {filtered.length} ready-to-ship rig{filtered.length === 1 ? '' : 's'}
          </span>
        </div>

        {/* Prebuilt Cards */}
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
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
                className="group flex flex-col overflow-hidden rounded-xl border border-[#22252C] bg-[#131417] transition-colors hover:border-[#343844]"
              >
                <Link
                  href={`/product/${pb.id}?type=prebuilt`}
                  className="relative aspect-[16/10] w-full overflow-hidden bg-[#0F1013]"
                >
                  <Image
                    src={pb.images[0] || '/images/gaming-rig-studio.jpg'}
                    alt={pb.name}
                    fill
                    referrerPolicy="no-referrer"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </Link>

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#8E94A0]">
                      <span className="font-mono text-[11px] uppercase tracking-wider">
                        {pb.useCaseTags.map((t) => (t === 'ai_ml' ? 'AI/ML' : t)).join(' · ')}
                      </span>
                      <span className="font-mono tabular-nums text-emerald-400">
                        {pb.stock > 0 ? `${pb.stock} ready` : 'Out of stock'}
                      </span>
                    </div>

                    <Link
                      href={`/product/${pb.id}?type=prebuilt`}
                      className="mt-2 block font-display text-lg font-semibold text-[#F1F3F5] transition-colors hover:text-[#EF4444]"
                    >
                      {pb.name}
                    </Link>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#9A9FA8]">{pb.description}</p>

                    <ul className="mt-4 space-y-1.5 border-t border-[#22252C] pt-3 text-xs text-[#D4D7DD]">
                      {pb.partsDetail.slice(0, 5).map((p) => (
                        <li key={p.id} className="truncate">
                          <span className="font-mono text-[11px] text-[#8E94A0]">
                            {CATEGORY_SHORT_LABELS[p.category]}:
                          </span>{' '}
                          {p.model}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 border-t border-[#22252C] pt-4 space-y-3">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="font-mono text-xl font-semibold tabular-nums text-[#F1F3F5]">
                          {formatINR(pb.price)}
                        </span>
                        <p className="text-[11px] text-[#8E94A0]">
                          Incl. 18% GST · Insured Home Delivery
                        </p>
                      </div>
                      <Button
                        size="icon"
                        variant="outline"
                        className={`h-8 w-8 ${isCompared ? 'border-[#C81E2B] text-[#EF4444]' : ''}`}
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
                          toast.success(`Added ${pb.name} to bag`);
                        }}
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        Add to Bag
                      </Button>
                      <Button
                        size="sm"
                        variant="dark"
                        onClick={() => setBookingPrebuilt(pb)}
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        Book Delivery
                      </Button>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-xs">
                      <button
                        type="button"
                        onClick={() => handleCustomizeInBuilder(pb)}
                        className="inline-flex items-center gap-1 font-medium text-[#D4D7DD] hover:text-[#EF4444] cursor-pointer transition-colors"
                      >
                        <Wrench className="h-3 w-3" />
                        Customize in Builder
                      </button>
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#9A9FA8] hover:text-[#F1F3F5] transition-colors"
                      >
                        <MessageCircle className="h-3 w-3 text-[#EF4444]" />
                        WhatsApp Quote
                      </a>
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
