import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductDetailView } from '@/components/ProductDetailView';
import { getStoreBySlug, getStoreInventoryJoined, getStorePrebuilts, readDb } from '@/lib/db';
import { formatINR } from '@/lib/format';
import { buildAbsoluteUrl, buildProductJsonLd, DEFAULT_OG_IMAGE, SITE_NAME } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}): Promise<Metadata> {
  const { slug, id } = await params;
  const store = getStoreBySlug(slug);
  const db = readDb();
  const part = db.parts.find((p) => p.id === id);
  const pb = db.prebuilts.find((p) => p.id === id);
  const inv = store
    ? db.inventory.find((i) => i.storeId === store.id && i.partId === id)
    : undefined;

  const name = part?.name || pb?.name || 'Hardware Component';
  const price = inv?.price ?? pb?.price;
  const priceTag = price ? ` at ${formatINR(price)}` : '';
  const title = `${name} – ${store?.name || SITE_NAME}`;
  const description = `${part?.description || pb?.description || 'Verified PC hardware in INR.'} Order from ${store?.name || SITE_NAME} (${store?.city || 'New Delhi'})${priceTag} with pan-India insured delivery.`;
  const canonicalPath = `/store/${store?.slug || slug}/product/${id}`;
  const ogImage = buildAbsoluteUrl(part?.image || pb?.images[0] || DEFAULT_OG_IMAGE);

  return {
    title,
    description: description.slice(0, 160),
    alternates: { canonical: canonicalPath },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      url: buildAbsoluteUrl(canonicalPath),
      title,
      description: description.slice(0, 160),
      images: [{ url: ogImage, alt: name }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: description.slice(0, 160),
      images: [ogImage],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const store = getStoreBySlug(slug);
  if (!store || store.status !== 'active') notFound();

  const db = readDb();
  const items = getStoreInventoryJoined(store.id, { onlyActive: true });
  const partItem = items.find((i) => i.part.id === id);

  const prebuilts = getStorePrebuilts(store.id, true);
  const prebuiltRaw = prebuilts.find((p) => p.id === id);

  if (!partItem && !prebuiltRaw) notFound();

  const partsById = new Map(db.parts.map((p) => [p.id, p]));
  const prebuilt = prebuiltRaw
    ? {
        ...prebuiltRaw,
        partsDetail: prebuiltRaw.partIds
          .map((pid) => partsById.get(pid))
          .filter((p): p is NonNullable<typeof p> => Boolean(p)),
      }
    : undefined;

  const reviews = db.reviews
    .filter((r) => r.storeId === store.id && r.targetId === id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const jsonLd = buildProductJsonLd({
    store,
    part: partItem
      ? {
          part: partItem.part,
          price: partItem.inventory.price,
          stockQty: partItem.inventory.stockQty,
          sku: partItem.inventory.sku,
        }
      : undefined,
    prebuilt,
    reviews,
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductDetailView
        store={store}
        partItem={partItem}
        prebuilt={prebuilt}
        initialReviews={reviews}
      />
    </>
  );
}
