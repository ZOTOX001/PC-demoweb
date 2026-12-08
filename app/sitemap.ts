import type { MetadataRoute } from 'next';
import { getPrimaryStore, getStoreInventoryJoined, getStorePrebuilts } from '@/lib/db';
import { buildAbsoluteUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const store = getPrimaryStore();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    {
      url: buildAbsoluteUrl('/'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: buildAbsoluteUrl('/shop'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: buildAbsoluteUrl('/prebuilts'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: buildAbsoluteUrl('/builder'),
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    {
      url: buildAbsoluteUrl('/find-my-pc'),
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
  ];

  if (store) {
    const prebuilts = getStorePrebuilts(store.id, true);
    for (const pb of prebuilts) {
      entries.push({
        url: buildAbsoluteUrl(`/product/${pb.id}?type=prebuilt`),
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }

    const parts = getStoreInventoryJoined(store.id, { onlyActive: true, onlyInStock: true });
    for (const item of parts) {
      entries.push({
        url: buildAbsoluteUrl(`/product/${item.part.id}`),
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.7,
      });
    }
  }

  return entries;
}
