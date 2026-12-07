import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PcBuilderWorkspace } from '@/components/PcBuilderWorkspace';
import { getStoreBySlug, getStoreInventoryJoined, readDb } from '@/lib/db';
import { buildAbsoluteUrl, DEFAULT_OG_IMAGE, SITE_NAME } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const store = getStoreBySlug(slug);
  const storeName = store?.name || SITE_NAME;
  const title = `Custom PC Builder – ${storeName}`;
  const description = `Configure a compatibility-verified custom gaming PC using live in-stock parts at ${storeName} with real-time wattage, FPS estimates, and pan-India insured delivery.`;
  const canonicalPath = `/store/${store?.slug || slug}/builder`;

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
      images: [{ url: buildAbsoluteUrl(DEFAULT_OG_IMAGE), alt: `${storeName} Custom PC Builder` }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [buildAbsoluteUrl(DEFAULT_OG_IMAGE)],
    },
  };
}

export default async function StoreBuilderPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ share?: string }>;
}) {
  const { slug } = await params;
  const { share } = await searchParams;
  const store = getStoreBySlug(slug);
  if (!store || store.status !== 'active') notFound();

  const db = readDb();
  const storeItems = getStoreInventoryJoined(store.id, { onlyActive: true });
  const sharedBuild = share
    ? db.builds.find((b) => b.shareToken === share && b.storeId === store.id) || null
    : null;

  return (
    <PcBuilderWorkspace
      store={store}
      storeItems={storeItems}
      referenceData={db.referenceData}
      sharedBuild={sharedBuild}
    />
  );
}
