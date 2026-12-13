import { isAdvisorConfigured } from '@/lib/gemini';
import type { Metadata } from 'next';
import { AiRecommenderWorkspace } from '@/components/AiRecommenderWorkspace';
import { getPrimaryStore, readDb } from '@/lib/db';
import { buildAbsoluteUrl, DEFAULT_OG_IMAGE } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Find My PC — Hardware Advisor | GamingPcWala',
  description:
    'Tell GamingPcWala your budget and games or software. Get a compatibility-verified in-stock PC recommendation with real Nehru Place pricing and insured pan-India delivery.',
  alternates: {
    canonical: buildAbsoluteUrl('/find-my-pc'),
  },
  openGraph: {
    title: 'Find My PC — Hardware Advisor | GamingPcWala',
    description:
      'Get an instant compatibility-checked PC recommendation from GamingPcWala live Nehru Place stock.',
    url: buildAbsoluteUrl('/find-my-pc'),
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630 }],
  },
};

export default function FindMyPcPage() {
  const db = readDb();
  const store = getPrimaryStore() || db.stores[0];
  return <AiRecommenderWorkspace store={store} configured={isAdvisorConfigured()} />;
}
