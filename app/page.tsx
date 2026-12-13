import { CategorySummaryCard, HomeHub } from '@/components/HomeHub';
import { getPrimaryStore, getStoreInventoryJoined, getStorePrebuilts, readDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

const categories = [
  ['gpu', 'Graphics cards'],
  ['cpu', 'Processors'],
  ['motherboard', 'Motherboards'],
  ['ram', 'Memory'],
  ['storage', 'Storage'],
  ['case', 'Cases'],
  ['psu', 'Power supplies'],
  ['cooler', 'Cooling'],
] as const;

export default function HomePage() {
  const db = readDb();
  const store = getPrimaryStore() || db.stores[0];
  const partById = new Map(db.parts.map((p) => [p.id, p]));

  const storeInventory = getStoreInventoryJoined(store.id, {
    onlyActive: true,
    onlyInStock: true,
  });

  const featuredPrebuilts = getStorePrebuilts(store.id, true)
    .filter((p) => p.stock > 0)
    .slice(0, 3)
    .map((pb) => ({
      ...pb,
      partsDetail: pb.partIds
        .map((id) => partById.get(id))
        .filter((part): part is NonNullable<typeof part> => Boolean(part)),
    }));

  const categoryCards: CategorySummaryCard[] = categories.map(([category, label]) => {
    const matching = storeInventory.filter((item) => item.part.category === category);
    const startingPrice =
      matching.length > 0 ? Math.min(...matching.map((m) => m.inventory.price)) : 0;
    return {
      category,
      label,
      count: matching.length,
      startingPrice,
    };
  });

  const reviews = db.reviews
    .filter((r) => r.storeId === store.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <HomeHub
      store={store}
      featuredPrebuilts={featuredPrebuilts}
      categoryCards={categoryCards}
      reviews={reviews}
    />
  );
}
