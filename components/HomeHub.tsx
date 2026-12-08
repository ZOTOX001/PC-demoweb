'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  MessageCircle,
  Phone,
  Star,
  Truck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { SiteFooter } from '@/components/SiteFooter';
import { Button } from '@/components/ui/primitives';
import { CATEGORY_SHORT_LABELS, formatINR } from '@/lib/format';
import { useCartStore } from '@/lib/store';
import { Part, PrebuiltPC, Review, Store } from '@/lib/types';
import {
  buildProductQuoteMessage,
  buildWhatsAppUrl,
  getPhoneHref,
} from '@/lib/whatsapp';

export interface FlagshipPrebuiltItem extends PrebuiltPC {
  partsDetail: Part[];
}

export interface CategorySummaryCard {
  category: string;
  label: string;
  subtitle: string;
  count: number;
  startingPrice: number;
  image: string;
}

export function HomeHub({
  store,
  featuredPrebuilts,
  categoryCards,
  reviews,
  totalPartsInStock,
}: {
  store: Store;
  featuredPrebuilts: FlagshipPrebuiltItem[];
  categoryCards: CategorySummaryCard[];
  reviews: Review[];
  totalPartsInStock: number;
}) {
  const { addItem, setCartOpen } = useCartStore();

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : '5.0';

  const heroWaHref = buildWhatsAppUrl(
    'Hi GamingPcWala, I want a custom gaming PC quote and home delivery details.',
    store
  );

  return (
    <>
      <main className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
        {/* Section 1: Asymmetric Editorial Studio Hero */}
        <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-between rounded-xl border border-[#22252C] bg-[#131417] p-7 sm:p-10 lg:col-span-5"
          >
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9A9FA8]">
                Nehru Place, New Delhi · Pan-India Insured Home Delivery
              </p>
              <h1 className="mt-5 text-balance font-display text-3xl font-bold tracking-tight text-[#F1F3F5] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.08]">
                Custom gaming PCs, built to spec &amp; delivered to your door.
              </h1>
              <p className="mt-5 max-w-lg text-sm leading-relaxed text-[#9A9FA8] sm:text-[15px]">
                Configure a 100% compatibility-checked rig from {totalPartsInStock} genuine
                in-stock components, order ready-to-ship signature systems, or book directly for
                insured pan-India home delivery or Nehru Place pickup.
              </p>
            </div>

            <div className="mt-9">
              <div className="flex flex-wrap items-center gap-3">
                <Link href="/builder">
                  <Button size="lg" variant="primary">
                    Build Your PC
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link
                  href="/prebuilts"
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#2A2D35] bg-[#1A1C21] px-5 text-sm font-medium text-[#F1F3F5] transition-colors hover:border-[#3A3E48] hover:bg-[#22252C] whitespace-nowrap shrink-0"
                >
                  Explore Prebuilt PCs
                </Link>
              </div>

              {/* Direct Call & WhatsApp Conversion Strip */}
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#9A9FA8]">
                <a
                  href={heroWaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-[#F1F3F5] hover:text-[#EF4444] transition-colors"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[#EF4444]" />
                  WhatsApp for Instant Quote
                </a>
                <a
                  href={getPhoneHref(store.phone)}
                  className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[#D4D7DD] hover:text-[#F1F3F5] transition-colors"
                >
                  <Phone className="h-3.5 w-3.5 text-[#8E94A0]" />
                  {store.phone}
                </a>
              </div>

              <div className="mt-7 grid grid-cols-3 gap-4 border-t border-[#22252C] pt-5">
                <div>
                  <p className="font-mono text-base font-semibold tabular-nums text-[#F1F3F5]">
                    72 hr
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#8E94A0]">Thermal burn-in QA</p>
                </div>
                <div>
                  <p className="font-mono text-base font-semibold tabular-nums text-[#F1F3F5]">
                    10-rule
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#8E94A0]">Live fit validation</p>
                </div>
                <div>
                  <p className="font-mono text-base font-semibold tabular-nums text-[#F1F3F5]">
                    Pan-India
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#8E94A0]">Insured home delivery</p>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="relative min-h-[340px] overflow-hidden rounded-xl border border-[#22252C] bg-[#0F1013] lg:col-span-7 lg:min-h-[520px]"
          >
            <Image
              src="/images/hero-studio.jpg"
              alt="GamingPcWala custom matte-black obsidian gaming workstation studio photograph"
              fill
              priority
              referrerPolicy="no-referrer"
              className="object-cover"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B0B0D]/92 via-[#0B0B0D]/45 to-transparent p-6 sm:p-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#D4D7DD]">
                    G-8 Kusal Bazar, Nehru Place · New Delhi
                  </p>
                  <p className="mt-1 font-display text-lg font-semibold text-[#F1F3F5]">
                    Bench-built in Delhi. Foam-locked &amp; shipped insured across India.
                  </p>
                </div>
                <Link
                  href="/find-my-pc"
                  className="pointer-events-auto inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#F1F3F5] hover:text-[#EF4444] transition-colors"
                >
                  Not sure what to pick? Find My PC
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Section 2: Signature Prebuilt PCs */}
        {featuredPrebuilts.length > 0 && (
          <section className="mt-16">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#22252C] pb-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#EF4444]">
                  Signature Lineup
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#F1F3F5]">
                  Ready-to-ship GamingPcWala rigs
                </h2>
              </div>
              <Link
                href="/prebuilts"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4D7DD] hover:text-[#F1F3F5] transition-colors"
              >
                View all prebuilt PCs
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              {featuredPrebuilts.map((pb) => {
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
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#8E94A0]">
                          <span className="uppercase tracking-wider">
                            {pb.useCaseTags.map((t) => (t === 'ai_ml' ? 'AI/ML' : t)).join(' · ')}
                          </span>
                          <span className="tabular-nums text-emerald-400">
                            {pb.stock} ready
                          </span>
                        </div>

                        <Link
                          href={`/product/${pb.id}?type=prebuilt`}
                          className="mt-2 block font-display text-lg font-semibold text-[#F1F3F5] transition-colors hover:text-[#EF4444]"
                        >
                          {pb.name}
                        </Link>
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#9A9FA8]">
                          {pb.description}
                        </p>

                        <ul className="mt-4 space-y-1 border-t border-[#22252C] pt-3 text-xs text-[#D4D7DD]">
                          {pb.partsDetail.slice(0, 3).map((p) => (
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
                        <div className="flex items-baseline justify-between gap-3">
                          <div>
                            <p className="font-mono text-lg font-semibold tabular-nums text-[#F1F3F5]">
                              {formatINR(pb.price)}
                            </p>
                            <p className="text-[11px] text-[#8E94A0]">Incl. 18% GST · Pan-India Delivery</p>
                          </div>
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`WhatsApp quote for ${pb.name}`}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-[#262930] bg-[#101114] px-2.5 text-[11px] font-medium text-[#D4D7DD] hover:border-[#C81E2B] hover:text-[#F1F3F5] transition-colors"
                          >
                            <MessageCircle className="h-3 w-3 text-[#EF4444]" />
                            Quote
                          </a>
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
                              toast.success(`Added ${pb.name} to bag`);
                            }}
                          >
                            Order Now
                          </Button>
                          <Link href={`/product/${pb.id}?type=prebuilt`}>
                            <Button size="sm" variant="outline">
                              Inspect
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Section 3: Shop Genuine PC Components by Category */}
        <section className="mt-16">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#22252C] pb-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9A9FA8]">
                Direct Nehru Place Pricing
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#F1F3F5]">
                Shop individual PC components
              </h2>
            </div>
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4D7DD] hover:text-[#F1F3F5] transition-colors"
            >
              Browse all {totalPartsInStock} components
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categoryCards.map((cat) => (
              <Link
                key={cat.category}
                href={`/shop?category=${cat.category}`}
                className="group flex items-center gap-4 rounded-xl border border-[#22252C] bg-[#131417] p-4 transition-colors hover:border-[#3A3E48]"
              >
                <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg border border-[#22252C] bg-[#0F1013]">
                  <Image
                    src={cat.image}
                    alt={cat.label}
                    fill
                    referrerPolicy="no-referrer"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-semibold text-[#F1F3F5] group-hover:text-[#EF4444] transition-colors">
                    {cat.label}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[#9A9FA8]">{cat.subtitle}</p>
                  <div className="mt-2 flex items-center justify-between font-mono text-[11px] tabular-nums text-[#8E94A0]">
                    <span>{cat.count} in stock</span>
                    <span className="text-[#D4D7DD]">From {formatINR(cat.startingPrice)}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Section 4: Engineering Standards & Verified Pan-India Reviews */}
        <section className="mt-16 border-t border-[#22252C] pt-12">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="space-y-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#262930] bg-[#131417] text-[#EF4444]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h3 className="font-display text-base font-semibold text-[#F1F3F5]">
                Deterministic 10-Rule Compatibility
              </h3>
              <p className="text-sm leading-relaxed text-[#9A9FA8]">
                Start from any part—GPU, CPU, motherboard, or case. Socket, DDR generation, GPU
                length, cooler clearance, M.2 slots, and 30% PSU headroom are verified live.
              </p>
            </div>

            <div className="space-y-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#262930] bg-[#131417] text-[#EF4444]">
                <Truck className="h-5 w-5" />
              </div>
              <h3 className="font-display text-base font-semibold text-[#F1F3F5]">
                Insured Pan-India Doorstep Delivery
              </h3>
              <p className="text-sm leading-relaxed text-[#9A9FA8]">
                Order parts or complete assembled rigs from anywhere in India. Every PC ships in
                expanding internal foam with full transit insurance, GST invoice, and original boxes.
              </p>
            </div>

            <div className="space-y-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#262930] bg-[#131417] text-[#EF4444]">
                <Cpu className="h-5 w-5" />
              </div>
              <h3 className="font-display text-base font-semibold text-[#F1F3F5]">
                Nehru Place Bench &amp; Direct Support
              </h3>
              <p className="text-sm leading-relaxed text-[#9A9FA8]">
                BIOS update, XMP/EXPO tuning, clean cable routing, and 72-hour thermal burn-in
                before dispatch—backed by direct Call &amp; WhatsApp support from our Kusal Bazar
                showroom.
              </p>
            </div>
          </div>

          {reviews.length > 0 && (
            <div className="mt-12">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
                <h2 className="font-display text-xl font-semibold text-[#F1F3F5]">
                  Verified Customer Builds Across India
                </h2>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-[#D4D7DD]">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {avgRating} / 5 ({reviews.length} verified buyers)
                </span>
              </div>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {reviews.slice(0, 3).map((rev) => (
                  <div
                    key={rev.id}
                    className="flex flex-col justify-between rounded-xl border border-[#22252C] bg-[#131417] p-5"
                  >
                    <p className="text-sm leading-relaxed text-[#D4D7DD]">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-[#22252C] pt-3 text-xs">
                      <span className="font-medium text-[#F1F3F5]">{rev.userName}</span>
                      <span className="font-mono tabular-nums text-amber-400">
                        {rev.rating}.0 / 5
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>

      <SiteFooter store={store} />
    </>
  );
}
