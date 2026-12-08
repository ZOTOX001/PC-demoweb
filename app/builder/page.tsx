import type { Metadata } from 'next';
import { PcBuilderWorkspace } from '@/components/PcBuilderWorkspace';
import { getPrimaryStore, getStoreInventoryJoined, readDb } from '@/lib/db';
import { buildAbsoluteUrl, DEFAULT_OG_IMAGE } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Custom PC Builder (Live Compatibility) | GamingPcWala',
  description:
    'Build your custom gaming PC or workstation with live 10-rule hardware compatibility checks, estimated FPS, Nehru Place pricing, and pan-India insured delivery.',
  alternates: {
    canonical: buildAbsoluteUrl('/builder'),
  },
  openGraph: {
    title: 'Custom PC Builder | GamingPcWala Nehru Place',
    description:
      'Pick compatible in-stock PC parts, check wattage & FPS, and book insured pan-India home delivery or Nehru Place pickup.',
    url: buildAbsoluteUrl('/builder'),
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630 }],
  },
};

export default async function BuilderPage({
  searchParams,
}: {
  searchParams: Promise<{ share?: string }>;
}) {
  const { share } = await searchParams;
  const db = readDb();
  const store = getPrimaryStore() || db.stores[0];
  const storeItems = getStoreInventoryJoined(store.id, { onlyActive: true });
  const sharedBuild = share
    ? db.builds.find((b) => b.shareToken === share) || null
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
