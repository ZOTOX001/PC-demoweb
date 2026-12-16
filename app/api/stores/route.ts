import { NextResponse } from 'next/server';
import { readDb, withBusinessWhatsApp } from '@/lib/db';

export async function GET() {
  const db = readDb();
  const activeStores = db.stores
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
          : 4.8;

      return {
        ...withBusinessWhatsApp(store),
        stats: {
          partsInStock: invCount,
          prebuiltsAvailable: prebuiltCount,
          avgRating,
          reviewCount: storeReviews.length,
        },
      };
    });

  return NextResponse.json({ stores: activeStores });
}
