import type { Metadata } from 'next';
import { StorefrontCatalog } from '@/components/StorefrontCatalog';
import { getPrimaryStore, getStoreInventoryJoined, readDb } from '@/lib/db';
import { buildAbsoluteUrl, buildStoreJsonLd, DEFAULT_OG_IMAGE } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Shop Genuine PC Components | GamingPcWala Nehru Place',
  description:
    'Browse live in-stock GPUs, CPUs, motherboards, DDR5 RAM, NVMe SSDs, PSUs, and cooling at GamingPcWala Nehru Place, New Delhi. GST invoice & insured pan-India home delivery.',
  alternates: {
    canonical: buildAbsoluteUrl('/shop'),
  },
  openGraph: {
    title: 'Shop Genuine PC Components | GamingPcWala',
    description:
      'Live Nehru Place pricing on RTX GPUs, Ryzen & Intel CPUs, motherboards, RAM, and SSDs with insured pan-India home delivery.',
    url: buildAbsoluteUrl('/shop'),
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630 }],
  },
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const { category, q } = await searchParams;
  const db = readDb();
  const store = getPrimaryStore() || db.stores[0];
  const items = getStoreInventoryJoined(store.id, { onlyActive: true });
  const reviews = db.reviews
    .filter((r) => r.storeId === store.id && r.targetType === 'store')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const jsonLd = buildStoreJsonLd(store, reviews);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <StorefrontCatalog
        store={store}
        initialItems={items}
        initialReviews={reviews}
        initialCategory={category || 'all'}
        initialQuery={q || ''}
      />
    </>
  );
}
