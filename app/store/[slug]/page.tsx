import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StorefrontCatalog } from '@/components/StorefrontCatalog';
import { getStoreBySlug, getStoreInventoryJoined, getStorePrebuilts, readDb } from '@/lib/db';
import { buildAbsoluteUrl, buildStoreJsonLd, DEFAULT_OG_IMAGE, SITE_NAME } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const store = getStoreBySlug(slug);
  if (!store) return { title: 'Store Not Found' };

  const title = `${store.name} (${store.city}) – Custom PCs & Parts`;
  const description = `${store.tagline}. Shop live in-stock components, prebuilt rigs, and compatibility-checked custom builds in INR.`;
  const canonicalPath = `/store/${store.slug}`;
  const ogImage = buildAbsoluteUrl(store.bannerImage || DEFAULT_OG_IMAGE);

  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      url: buildAbsoluteUrl(canonicalPath),
      title,
      description,
      images: [{ url: ogImage, alt: `${store.name} custom gaming PCs` }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function StorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = getStoreBySlug(slug);
  if (!store || store.status !== 'active') notFound();

  const db = readDb();
  const items = getStoreInventoryJoined(store.id, { onlyActive: true });
  const partsById = new Map(db.parts.map((p) => [p.id, p]));
  const prebuilts = getStorePrebuilts(store.id, true).map((pb) => ({
    ...pb,
    partsDetail: pb.partIds
      .map((id) => partsById.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p)),
  }));
  const reviews = db.reviews
    .filter((r) => r.storeId === store.id)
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
        prebuilts={prebuilts}
        initialReviews={reviews}
      />
    </>
  );
}
