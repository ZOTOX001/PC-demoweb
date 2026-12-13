'use client';

import { HardwareImage } from './HardwareImage';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ShieldCheck, MapPin, MessageCircle, Phone, Star, Truck } from 'lucide-react';

import { toast } from 'sonner';
import { SiteFooter } from '@/components/SiteFooter';
import { Button } from '@/components/ui/primitives';
import { BuildSheet } from './BuildSheet';
import { formatINR } from '@/lib/format';
import { useCartStore } from '@/lib/store';
import { Part, PrebuiltPC, Review, Store } from '@/lib/types';
import { buildProductQuoteMessage, buildWhatsAppUrl, getPhoneHref } from '@/lib/whatsapp';

export interface FlagshipPrebuiltItem extends PrebuiltPC {
  partsDetail: Part[];
}

export interface CategorySummaryCard {
  category: string;
  label: string;
  count: number;
  startingPrice: number;
}

export function HomeHub({
  store,
  featuredPrebuilts,
  categoryCards,
  reviews,
}: {
  store: Store;
  featuredPrebuilts: FlagshipPrebuiltItem[];
  categoryCards: CategorySummaryCard[];
  reviews: Review[];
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
      <main className="home">
        <section className="showroom">
          <div className="tower">
            <Image
              src="/images/assembly-bench.png"
              alt="Open gaming PC on an assembly bench"
              fill
              sizes="(max-width: 760px) 200vw, 100vw"
              priority
              quality={90}
            />
          </div>
          <div className="shell">
            <div className="kicker">
              <MapPin />
              Nehru Place, New Delhi
            </div>
            <h1>
              Build a gaming PC
              <br />
              around any part
            </h1>
            <p>
              Start with a processor, graphics card or any part you like. We’ll show you what fits
              and what’s in stock.
            </p>
            <div className="hero-actions">
              <Link href="/builder">
                Build my PC <ArrowRight size={19} />
              </Link>
              <Link href="/find-my-pc">Find my PC</Link>
            </div>
          </div>
        </section>
        <div className="benefits">
          <div className="shell">
            <span>
              <ShieldCheck />
              Live compatibility checks
            </span>
            <span>
              <Truck />
              Insured delivery across India
            </span>
            <a href={heroWaHref} target="_blank" rel="noreferrer">
              <MessageCircle />
              Chat on WhatsApp
            </a>
            <a href={getPhoneHref(store.phone)}>
              <Phone />
              Call the store
            </a>
          </div>
        </div>
        <div className="shell">
          <section className="parts">
            <div className="section-title">
              <h2>Shop components</h2>
              <Link href="/shop">
                All parts <ArrowRight size={16} />
              </Link>
            </div>
            <div className="category-grid">
              {categoryCards
                .filter((cat) => cat.count)
                .map((cat) => {
                  return (
                    <Link key={cat.category} href={'/shop?category=' + cat.category}>
                      <HardwareImage category={cat.category} alt="" />
                      <span>
                        <strong>{cat.label}</strong>
                        <small>From {formatINR(cat.startingPrice)}</small>
                      </span>
                    </Link>
                  );
                })}
            </div>
          </section>
          {/* Section 2: Signature Prebuilt PCs */}
          {featuredPrebuilts.length > 0 && (
            <section className="mt-16">
              <div className="section-title">
                <h2>Ready-to-ship PCs</h2>
                <Link href="/prebuilts">
                  View all
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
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
                      className="group flex flex-col overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)] transition-colors hover:border-[#343844]"
                    >
                      <Link
                        href={`/product/${pb.id}?type=prebuilt`}
                        className="relative aspect-[16/10] w-full overflow-hidden bg-[#242424]"
                      >
                        <Image
                          src={pb.images[0] || '/images/gaming-rig-studio.jpg'}
                          alt={pb.name}
                          fill
                          sizes="(min-width:1024px) 33vw, 100vw"
                          referrerPolicy="no-referrer"
                          className="object-cover  "
                        />
                      </Link>

                      <div className="flex flex-1 flex-col justify-between p-6">
                        <div>
                          <div className="flex items-center justify-between gap-2 font-mono text-xs text-[var(--muted)]">
                            <span className="capitalize">
                              {pb.useCaseTags.map((t) => (t === 'ai_ml' ? 'AI/ML' : t)).join(' · ')}
                            </span>
                            <span className="tabular-nums text-emerald-400">{pb.stock} ready</span>
                          </div>

                          <Link
                            href={`/product/${pb.id}?type=prebuilt`}
                            className="mt-2 block font-display text-lg font-semibold text-[var(--text)] transition-colors hover:text-[var(--accent)]"
                          >
                            {pb.name}
                          </Link>
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
                            {pb.description}
                          </p>

                          <BuildSheet lines={pb.partsDetail.map((part) => ({ part }))} />
                        </div>

                        <div className="mt-5 border-t border-[var(--line)] pt-4">
                          <div className="flex items-baseline justify-between gap-3">
                            <div>
                              <p className="font-mono text-lg font-semibold tabular-nums text-[var(--text)]">
                                {formatINR(pb.price)}
                              </p>
                              <p className="text-xs text-[var(--muted)]">
                                Incl. 18% GST · Pan-India Delivery
                              </p>
                            </div>
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`WhatsApp quote for ${pb.name}`}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#262930] bg-[#101114] px-2.5 text-xs font-medium text-[#D4D7DD] hover:border-[#C81E2B] hover:text-[var(--text)] transition-colors"
                            >
                              <MessageCircle className="h-3 w-3 text-[var(--accent)]" />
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
                              Add to cart
                            </Button>
                            <Link href={`/product/${pb.id}?type=prebuilt`}>
                              <span className="px-2 text-sm">Details</span>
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

          {/* Section 4: Engineering Standards & Verified Pan-India Reviews */}
          <section className="mt-16 border-t border-[var(--line)] pt-12">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className="space-y-3">
                <h3 className="font-display text-base font-semibold text-[var(--text)]">
                  Parts that work together
                </h3>
                <p className="text-sm leading-relaxed text-[var(--muted)]">
                  Start from any part—GPU, CPU, motherboard, or case. Socket, DDR generation, GPU
                  length, cooler clearance, M.2 slots, and 30% PSU headroom are verified live.
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="font-display text-base font-semibold text-[var(--text)]">
                  Delivery across India
                </h3>
                <p className="text-sm leading-relaxed text-[var(--muted)]">
                  Order parts or complete assembled rigs from anywhere in India. Every PC ships in
                  expanding internal foam with full transit insurance, GST invoice, and original
                  boxes.
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="font-display text-base font-semibold text-[var(--text)]">
                  Help from the workshop
                </h3>
                <p className="text-sm leading-relaxed text-[var(--muted)]">
                  Ask the team at Kusal Bazar about BIOS updates, memory settings and cable routing.
                  Call or message us on WhatsApp.
                </p>
              </div>
            </div>

            {reviews.length > 0 && (
              <div className="mt-12">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
                  <h2 className="font-display text-xl font-semibold text-[var(--text)]">
                    Customer reviews
                  </h2>
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-[#D4D7DD]">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {avgRating} / 5 ({reviews.length} reviews)
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                  {reviews.slice(0, 3).map((rev) => (
                    <div
                      key={rev.id}
                      className="flex flex-col justify-between rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5"
                    >
                      <p className="text-sm leading-relaxed text-[#D4D7DD]">
                        &ldquo;{rev.comment}&rdquo;
                      </p>
                      <div className="mt-4 flex items-center justify-between border-t border-[var(--line)] pt-3 text-xs">
                        <span className="font-medium text-[var(--text)]">{rev.userName}</span>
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
        </div>
      </main>

      <SiteFooter store={store} />
    </>
  );
}
