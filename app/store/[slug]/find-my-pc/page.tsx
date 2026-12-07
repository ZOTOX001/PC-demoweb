import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AiRecommenderWorkspace } from '@/components/AiRecommenderWorkspace';
import { getStoreBySlug } from '@/lib/db';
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
  const title = `Find My PC – ${storeName}`;
  const description = `Share your games, creator tools, and INR budget to get a compatibility-verified gaming PC built from live stock at ${storeName}.`;
  const canonicalPath = `/store/${store?.slug || slug}/find-my-pc`;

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
      images: [{ url: buildAbsoluteUrl(DEFAULT_OG_IMAGE), alt: `${storeName} PC Finder` }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [buildAbsoluteUrl(DEFAULT_OG_IMAGE)],
    },
  };
}

export default async function FindMyPcPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = getStoreBySlug(slug);
  if (!store || store.status !== 'active') notFound();

  return <AiRecommenderWorkspace store={store} />;
}
