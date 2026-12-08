import type { Metadata } from 'next';
import { PrebuiltsShowcase } from '@/components/PrebuiltsShowcase';
import { getPrimaryStore, getStorePrebuilts, readDb } from '@/lib/db';
import { buildAbsoluteUrl, DEFAULT_OG_IMAGE } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Signature Prebuilt Gaming PCs & Workstations | GamingPcWala',
  description:
    'Ready-to-ship custom gaming PCs, 4K editing rigs, and AI workstations assembled & stress-tested for 72 hours at GamingPcWala Nehru Place with insured pan-India home delivery.',
  alternates: {
    canonical: buildAbsoluteUrl('/prebuilts'),
  },
  openGraph: {
    title: 'Signature Prebuilt Gaming PCs & Workstations | GamingPcWala',
    description:
      '72-hour burn-in tested gaming PCs & creator workstations delivered safely anywhere in India from Nehru Place, New Delhi.',
    url: buildAbsoluteUrl('/prebuilts'),
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630 }],
  },
};

export default function PrebuiltsPage() {
  const db = readDb();
  const store = getPrimaryStore() || db.stores[0];
  const partById = new Map(db.parts.map((p) => [p.id, p]));

  const prebuilts = getStorePrebuilts(store.id, true).map((pb) => ({
    ...pb,
    partsDetail: pb.partIds
      .map((id) => partById.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p)),
  }));

  return <PrebuiltsShowcase store={store} prebuilts={prebuilts} />;
}
