import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductDetailView } from '@/components/ProductDetailView';
import { getPrimaryStore, getStoreInventoryJoined, getStorePrebuilts, readDb } from '@/lib/db';
import { formatINR } from '@/lib/format';
import { buildAbsoluteUrl, buildProductJsonLd, DEFAULT_OG_IMAGE } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { type } = await searchParams;
  const db = readDb();
  const store = getPrimaryStore() || db.stores[0];

  if (type === 'prebuilt') {
    const pb = getStorePrebuilts(store.id, true).find((p) => p.id === id);
    if (!pb) return { title: 'System Not Found | GamingPcWala' };
    const canonical = buildAbsoluteUrl(`/product/${id}?type=prebuilt`);
    return {
      title: `${pb.name} (${formatINR(pb.price)}) | GamingPcWala`,
      description: `${pb.description} Assembled & stress-tested at GamingPcWala Nehru Place with insured pan-India home delivery.`,
      alternates: { canonical },
      openGraph: {
        title: `${pb.name} | GamingPcWala`,
        description: pb.description,
        url: canonical,
        images: [{ url: pb.images[0] || DEFAULT_OG_IMAGE }],
      },
    };
  }

  const item = getStoreInventoryJoined(store.id).find((i) => i.part.id === id);
  if (!item) return { title: 'Component Not Found | GamingPcWala' };
  const canonical = buildAbsoluteUrl(`/product/${id}`);
  return {
    title: `${item.part.name} (${formatINR(item.inventory.price)}) | GamingPcWala`,
    description: `${item.part.description} Genuine brand warranty & GST invoice from GamingPcWala Nehru Place with pan-India delivery.`,
    alternates: { canonical },
    openGraph: {
      title: `${item.part.name} | GamingPcWala`,
      description: item.part.description,
      url: canonical,
      images: [{ url: item.part.image || DEFAULT_OG_IMAGE }],
    },
  };
}

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const { id } = await params;
  const { type } = await searchParams;
  const db = readDb();
  const store = getPrimaryStore() || db.stores[0];
  const partById = new Map(db.parts.map((p) => [p.id, p]));

  if (type === 'prebuilt') {
    const pb = getStorePrebuilts(store.id, true).find((p) => p.id === id);
    if (!pb) notFound();
    const partsDetail = pb.partIds
      .map((pid) => partById.get(pid))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    const reviews = db.reviews
      .filter((r) => r.storeId === store.id && r.targetId === pb.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const jsonLd = buildProductJsonLd({ store, prebuilt: pb, reviews });

    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <ProductDetailView
          store={store}
          prebuilt={{ ...pb, partsDetail }}
          initialReviews={reviews}
        />
      </>
    );
  }

  const item = getStoreInventoryJoined(store.id).find((i) => i.part.id === id);
  if (!item) notFound();

  const reviews = db.reviews
    .filter((r) => r.storeId === store.id && r.targetId === item.part.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const jsonLd = buildProductJsonLd({
    store,
    part: {
      part: item.part,
      price: item.inventory.price,
      stockQty: item.inventory.stockQty,
      sku: item.inventory.sku,
    },
    reviews,
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductDetailView store={store} partItem={item} initialReviews={reviews} />
    </>
  );
}
