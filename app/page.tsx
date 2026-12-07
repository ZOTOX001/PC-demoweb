import { HomeHub, StoreWithStats } from '@/components/HomeHub';
import { getStorePrebuilts, readDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const db = readDb();
  const stores: StoreWithStats[] = db.stores
    .filter((s) => s.status === 'active')
    .map((store) => {
      const invCount = db.inventory.filter(
        (i) => i.storeId === store.id && i.isActive && i.stockQty > 0
      ).length;
      const prebuiltCount = db.prebuilts.filter(
        (p) => p.storeId === store.id && p.isActive && p.stock > 0
      ).length;
      const storeReviews = db.reviews.filter(
        (r) => r.storeId === store.id && r.targetType === 'store'
      );
      const avgRating =
        storeReviews.length > 0
          ? Number(
              (
                storeReviews.reduce((acc, r) => acc + r.rating, 0) / storeReviews.length
              ).toFixed(1)
            )
          : 4.9;

      return {
        ...store,
        stats: {
          partsInStock: invCount,
          prebuiltsAvailable: prebuiltCount,
          avgRating,
          reviewCount: storeReviews.length,
        },
      };
    });

  const partById = new Map(db.parts.map((p) => [p.id, p]));
  const flagshipStore = stores.find((s) => s.slug === 'gamingpcwala') || stores[0];
  const flagshipPrebuilts = flagshipStore
    ? getStorePrebuilts(flagshipStore.id, true)
        .filter((p) => p.stock > 0)
        .slice(0, 3)
        .map((pb) => ({
          ...pb,
          partsDetail: pb.partIds
            .map((id) => partById.get(id))
            .filter((part): part is NonNullable<typeof part> => Boolean(part)),
        }))
    : [];

  return <HomeHub stores={stores} flagshipPrebuilts={flagshipPrebuilts} />;
}
