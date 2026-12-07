import type { MetadataRoute } from 'next';
import { getStoreInventoryJoined, getStorePrebuilts, readDb } from '@/lib/db';
import { buildAbsoluteUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const db = readDb();
  const activeStores = db.stores.filter((s) => s.status === 'active');
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    {
      url: buildAbsoluteUrl('/'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
  ];

  for (const store of activeStores) {
    entries.push(
      {
        url: buildAbsoluteUrl(`/store/${store.slug}`),
        lastModified: now,
        changeFrequency: 'daily',
        priority: 0.9,
      },
      {
        url: buildAbsoluteUrl(`/store/${store.slug}/builder`),
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.85,
      },
      {
        url: buildAbsoluteUrl(`/store/${store.slug}/find-my-pc`),
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.8,
      }
    );

    const prebuilts = getStorePrebuilts(store.id, true);
    for (const pb of prebuilts) {
      entries.push({
        url: buildAbsoluteUrl(`/store/${store.slug}/product/${pb.id}`),
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.75,
      });
    }

    const parts = getStoreInventoryJoined(store.id, { onlyActive: true, onlyInStock: true });
    for (const item of parts) {
      entries.push({
        url: buildAbsoluteUrl(`/store/${store.slug}/product/${item.part.id}`),
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.65,
      });
    }
  }

  return entries;
}
