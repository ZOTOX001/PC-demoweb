'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  MapPin,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Truck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/primitives';
import { CATEGORY_SHORT_LABELS, formatINR } from '@/lib/format';
import { useAuthStore } from '@/lib/store';
import { Part, PrebuiltPC, Store } from '@/lib/types';

export interface StoreWithStats extends Store {
  stats: {
    partsInStock: number;
    prebuiltsAvailable: number;
    avgRating: number;
    reviewCount: number;
  };
}

export interface FlagshipPrebuiltItem extends PrebuiltPC {
  partsDetail: Part[];
}

export function HomeHub({
  stores,
  flagshipPrebuilts = [],
}: {
  stores: StoreWithStats[];
  flagshipPrebuilts?: FlagshipPrebuiltItem[];
}) {
  const { openAuthModal } = useAuthStore();
  const flagship = stores.find((s) => s.slug === 'gamingpcwala') || stores[0];
  const primarySlug = flagship?.slug || 'gamingpcwala';

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10">
      {/* Section 1: Asymmetric Editorial Hero */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col justify-between rounded-xl border border-[#22252C] bg-[#131417] p-7 sm:p-10 lg:col-span-5"
        >
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9A9FA8]">
              Nehru Place, New Delhi · Pan-India Insured Delivery
            </p>
            <h1 className="mt-5 text-balance font-display text-3xl font-bold tracking-tight text-[#F1F3F5] sm:text-4xl lg:text-[2.85rem] lg:leading-[1.08]">
              Precision custom gaming PCs, built to spec in Delhi.
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-[#9A9FA8] sm:text-[15px]">
              Configure your machine from real in-stock components with deterministic socket,
              clearance, and power validation—or describe your budget and games to get a verified
              build matched to live store inventory.
            </p>
          </div>

          <div className="mt-9">
            <div className="flex flex-wrap items-center gap-3">
              <Link href={`/store/${primarySlug}/builder`}>
                <Button size="lg" variant="primary">
                  Launch PC Builder
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link
                href={`/store/${primarySlug}/find-my-pc`}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#2A2D35] bg-[#1A1C21] px-5 text-sm font-medium text-[#F1F3F5] transition-colors hover:border-[#3A3E48] hover:bg-[#22252C] whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="h-4 w-4 text-[#EF4444]" />
                Find My PC
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-[#22252C] pt-5">
              <div>
                <p className="font-mono text-base font-semibold tabular-nums text-[#F1F3F5]">
                  72 hr
                </p>
                <p className="mt-0.5 text-[11px] text-[#8E94A0]">Thermal & stress QA</p>
              </div>
              <div>
                <p className="font-mono text-base font-semibold tabular-nums text-[#F1F3F5]">
                  10-rule
                </p>
                <p className="mt-0.5 text-[11px] text-[#8E94A0]">Live fit verification</p>
              </div>
              <div>
                <p className="font-mono text-base font-semibold tabular-nums text-[#F1F3F5]">
                  Pan-India
                </p>
                <p className="mt-0.5 text-[11px] text-[#8E94A0]">Foam-locked transit</p>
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
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B0B0D]/90 via-[#0B0B0D]/40 to-transparent p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#D4D7DD]">
                  GamingPcWala Flagship Workshop
                </p>
                <p className="mt-1 font-display text-lg font-semibold text-[#F1F3F5]">
                  Bench-tested in Nehru Place. Shipped insured across India.
                </p>
              </div>
              <Link
                href={`/store/${primarySlug}`}
                className="pointer-events-auto inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#F1F3F5] hover:text-[#EF4444] transition-colors"
              >
                Browse Flagship Catalog
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Section 2: Flagship Signature Prebuilt Systems */}
      {flagshipPrebuilts.length > 0 && (
        <section className="mt-16">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#22252C] pb-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#EF4444]">
                GamingPcWala Signature Series
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#F1F3F5]">
                Ready-to-ship flagship systems
              </h2>
            </div>
            <Link
              href={`/store/${primarySlug}`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4D7DD] hover:text-[#F1F3F5] transition-colors"
            >
              View full flagship inventory
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
            {flagshipPrebuilts.map((pb) => (
              <div
                key={pb.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#22252C] bg-[#131417] transition-colors hover:border-[#343844]"
              >
                <Link
                  href={`/store/${primarySlug}/product/${pb.id}?type=prebuilt`}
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
                      href={`/store/${primarySlug}/product/${pb.id}?type=prebuilt`}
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

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#22252C] pt-4">
                    <div>
                      <p className="font-mono text-lg font-semibold tabular-nums text-[#F1F3F5]">
                        {formatINR(pb.price)}
                      </p>
                      <p className="text-[11px] text-[#8E94A0]">Incl. 18% GST</p>
                    </div>
                    <Link href={`/store/${primarySlug}/product/${pb.id}?type=prebuilt`}>
                      <Button size="sm" variant="outline">
                        Inspect Build
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Section 3: Flagship & Partner Hardware Storefronts */}
      <section className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#22252C] pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9A9FA8]">
              Verified Network
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#F1F3F5]">
              GamingPcWala Flagship & Partner Storefronts
            </h2>
            <p className="mt-1 text-sm text-[#9A9FA8]">
              Every storefront runs on live INR stock counts, GST-invoiced billing, and in-house
              bench assembly.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className="text-sm font-medium text-[#EF4444] hover:text-[#F87171] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Own a PC shop? Join the partner network
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          {stores.map((store) => {
            const isFlagship = store.slug === 'gamingpcwala';
            return (
              <div
                key={store.id}
                className={`group flex flex-col overflow-hidden rounded-xl border bg-[#131417] transition-colors ${
                  isFlagship
                    ? 'border-[#C81E2B]/60 hover:border-[#C81E2B]'
                    : 'border-[#22252C] hover:border-[#343844]'
                }`}
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0F1013]">
                  <Image
                    src={store.logo}
                    alt={store.name}
                    fill
                    referrerPolicy="no-referrer"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p
                          className={`font-mono text-[10px] uppercase tracking-[0.14em] ${
                            isFlagship ? 'text-[#EF4444]' : 'text-[#8E94A0]'
                          }`}
                        >
                          {isFlagship ? 'Flagship Workshop · Pan-India Shipping' : 'Verified Partner Store'}
                        </p>
                        <h3 className="mt-1 font-display text-xl font-semibold text-[#F1F3F5]">
                          {store.name}
                        </h3>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-medium tabular-nums text-[#D4D7DD]">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {store.stats.avgRating} ({store.stats.reviewCount})
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-[#9A9FA8]">{store.tagline}</p>

                    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8E94A0]">
                      <span className="inline-flex items-center gap-1 text-[#D4D7DD]">
                        <MapPin className="h-3.5 w-3.5 text-[#8E94A0]" />
                        {store.city}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {store.stats.partsInStock} parts in stock
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {store.stats.prebuiltsAvailable} readymade PCs
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Assembly {formatINR(store.assemblyFee)} ({store.assemblyTurnaroundDays}d)
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#22252C] pt-5">
                    <Link href={`/store/${store.slug}`} className="flex-1">
                      <Button variant={isFlagship ? 'primary' : 'dark'} className="w-full">
                        Visit Storefront
                      </Button>
                    </Link>
                    <Link href={`/store/${store.slug}/builder`}>
                      <Button variant="outline">PC Builder</Button>
                    </Link>
                    <Link href={`/store/${store.slug}/find-my-pc`}>
                      <Button variant="outline">Find My PC</Button>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 4: Engineering & Workshop Standards */}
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
              Start from any slot—CPU, motherboard, GPU, or chassis. Socket, chipset generation, DDR
              standard, GPU length, radiator clearance, M.2 lanes, and 30% PSU headroom are checked
              on every selection.
            </p>
          </div>

          <div className="space-y-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#262930] bg-[#131417] text-[#EF4444]">
              <Cpu className="h-5 w-5" />
            </div>
            <h3 className="font-display text-base font-semibold text-[#F1F3F5]">
              Live-Inventory Guided Finder
            </h3>
            <p className="text-sm leading-relaxed text-[#9A9FA8]">
              Specify your games, workstation software, and INR target. Our recommender selects a
              verified configuration strictly from live in-stock SKUs with transparent price
              breakdown.
            </p>
          </div>

          <div className="space-y-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#262930] bg-[#131417] text-[#EF4444]">
              <Truck className="h-5 w-5" />
            </div>
            <h3 className="font-display text-base font-semibold text-[#F1F3F5]">
              Nehru Place Bench · Pan-India Transit
            </h3>
            <p className="text-sm leading-relaxed text-[#9A9FA8]">
              Every GamingPcWala build includes clean cable management, BIOS & XMP/EXPO tuning, GST
              tax invoicing, and internal expanding-foam protection for insured courier dispatch
              across India.
            </p>
          </div>
        </div>
      </section>

      <footer className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-[#22252C] py-8 text-xs text-[#8E94A0]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-display font-semibold text-[#F1F3F5]">GamingPcWala</span>
          <span aria-hidden="true">·</span>
          <span>Nehru Place, New Delhi · Insured Pan-India Delivery · Prices in INR</span>
          <span className="inline-flex items-center gap-1 text-[#9A9FA8]">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            GST Invoiced
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <Link href="/store/gamingpcwala" className="hover:text-[#F1F3F5] transition-colors">
            Flagship Store
          </Link>
          <Link href="/store/voltcraft-systems" className="hover:text-[#F1F3F5] transition-colors">
            VoltCraft Systems
          </Link>
          <Link href="/seller" className="hover:text-[#F1F3F5] transition-colors">
            Seller Studio
          </Link>
          <Link href="/admin" className="hover:text-[#F1F3F5] transition-colors">
            Super Admin
          </Link>
        </div>
      </footer>
    </main>
  );
}
