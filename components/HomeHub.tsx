'use client';

import { useState } from 'react';
import { ShowroomDetails } from './ShowroomDetails';
import { ShopJournal } from './ShopJournal';
import { PartsCounter } from './PartsCounter';
import { StorePromotions } from './StorePromotions';
import { ContactLink } from './ContactLink';
import { CategoryShelf } from './CategoryShelf';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ShieldCheck, MapPin, Truck, Wrench, MessageCircle } from 'lucide-react';

import { toast } from 'sonner';
import { SiteFooter } from '@/components/SiteFooter';
import { Button } from '@/components/ui/primitives';
import { BuildSheet } from './BuildSheet';
import { formatINR } from '@/lib/format';
import { useCartStore } from '@/lib/store';
import { Part, PrebuiltPC, Review, Store, StorePartItem } from '@/lib/types';
import { buildProductQuoteMessage, buildWhatsAppUrl } from '@/lib/whatsapp';

export interface FlagshipPrebuiltItem extends PrebuiltPC {
  partsDetail: Part[];
}

export interface CategorySummaryCard {
  category: string;
  label: string;
  count: number;
  startingPrice: number;
  preview: { id: string; model: string; price: number }[];
}

export function HomeHub({
  store,
  featuredPrebuilts,
  categoryCards,
  counterItems,
  brands,
  reviews,
}: {
  store: Store;
  featuredPrebuilts: FlagshipPrebuiltItem[];
  categoryCards: CategorySummaryCard[];
  counterItems: StorePartItem[];
  brands: string[];
  reviews: Review[];
}) {
  const { addItem, setCartOpen } = useCartStore();

  const maximumBudget = Math.max(25000, ...featuredPrebuilts.map(pc => Math.ceil(pc.price / 5000) * 5000));
  const [budget, setBudget] = useState(maximumBudget);
  const [showAllBuilds, setShowAllBuilds] = useState(false);
  const matchingBuilds = featuredPrebuilts.filter(pc => pc.price <= budget).sort((a, b) => a.price - b.price);

  return (
    <>
      <main className="home">
        <StorePromotions />
        <div className="benefits home-benefit-marquee" aria-label="Store features">
          <div className="shell benefit-window"><div className="benefit-track">{[0,1].map(copy=><div className="benefit-set" key={copy} aria-hidden={copy===1}>
            <span><ShieldCheck /> Compatibility checked in the builder</span>
            <span><Truck /> Pan-India delivery options</span>
            <span><MapPin /> Showroom pickup available</span>
            <span><Wrench /> PC build guidance</span>
          </div>)}</div></div>
        </div>
        <div className="shell">
          <section className="parts" id="departments">
            <div className="section-title">
              <h2>Shop Computer Parts &amp; Gaming PC Components</h2>
              <Link href="/shop">
                All parts <ArrowRight size={16} />
              </Link>
            </div>
            <p className="components-intro">Most buyers don’t need every part; they need the right parts for their setup. Choose a category to compare compatible components, check current stock and find a sensible upgrade.</p>
            <CategoryShelf categories={categoryCards} />
          </section>
          <PartsCounter items={counterItems} store={store} reviews={reviews} />
          {featuredPrebuilts.length > 0 && (
            <details className="featured-pcs build-browser mt-8">
              <summary>Browse example PCs by budget</summary>
              <div className="section-title">
                <h2>Example configurations</h2>
                <Link href="/prebuilts">
                  View all
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="budget-bar">
                <label htmlFor="build-budget">Shop by budget <strong>{formatINR(budget)}</strong></label>
                <input id="build-budget" type="range" min={Math.min(25000, maximumBudget - 5000)} max={maximumBudget} step={5000}
                  value={budget} aria-valuetext={formatINR(budget)} onChange={event => setBudget(Number(event.target.value))} />
                <span aria-live="polite">{matchingBuilds.length} {matchingBuilds.length === 1 ? 'PC' : 'PCs'} in range</span>
              </div>
              {!matchingBuilds.length && <p className="budget-empty">Increase your budget to see an in-stock PC, or <Link href="/builder">price a custom build</Link>.</p>}
              <div className="example-grid mt-4">
                {matchingBuilds.slice(0, showAllBuilds ? undefined : 2).map((pb) => {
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
                        className="prebuilt-cover relative w-full overflow-hidden bg-[#242424]"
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

                          <details className="prebuilt-specs"><summary>View build specifications</summary><BuildSheet lines={pb.partsDetail.map((part) => ({ part }))} /></details>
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
                            <ContactLink
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`WhatsApp quote for ${pb.name}`}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#262930] bg-[#101114] px-2.5 text-xs font-medium text-[#D4D7DD] hover:border-[#C81E2B] hover:text-[var(--text)] transition-colors"
                            >
                              <MessageCircle className="h-3 w-3 text-[var(--accent)]" />
                              Quote
                            </ContactLink>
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
              {matchingBuilds.length > 2 && <button className="show-builds" onClick={() => setShowAllBuilds(!showAllBuilds)}>
                {showAllBuilds ? 'Show fewer PCs' : `Show all ${matchingBuilds.length} matching PCs`}
              </button>}
            </details>
          )}

          {/* Section 4: Engineering Standards & Verified Pan-India Reviews */}
          <section className="store-information mt-16 border-t border-[var(--line)] pt-12">
            <div className="build-guides">
              <Link href="/builder"><div><small>Custom PC builder</small><h2>Choose your own parts.</h2><span>Configure a build <ArrowRight size={15}/></span></div></Link>
              <Link href="/find-my-pc"><div><small>Guided PC finder</small><h2>Start with your games.</h2><span>Find my PC <ArrowRight size={15}/></span></div></Link>
            </div>

            <ShopJournal brands={brands} />
            <ShowroomDetails store={store} reviews={reviews.filter(review => review.targetType === 'store')} />
          </section>
        </div>
      </main>

      <SiteFooter store={store} />
    </>
  );
}
