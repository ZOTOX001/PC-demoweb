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
] as const;

const featuredCategories = ['gpu', 'cpu', 'case'] as const;

export default function HomePage() {
  const db = readDb();
  const store = getPrimaryStore() || db.stores[0];
  const partById = new Map(db.parts.map((p) => [p.id, p]));

  const storeInventory = getStoreInventoryJoined(store.id, {
    onlyActive: true,
  });

  const featuredPrebuilts = getStorePrebuilts(store.id, true)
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
      preview: matching.slice(0, 2).map(({ part, inventory }) => ({ id: part.id, model: part.model, price: inventory.price })),
    };
  });

  const reviews = db.reviews
    .filter((r) => r.storeId === store.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <HomeHub
      store={store}
      brands={[...new Set(storeInventory.map(item => item.part.brand))].sort()}
      featuredPrebuilts={featuredPrebuilts}
      categoryCards={categoryCards}
      memoryPreview={storeInventory.filter(item => item.part.category === 'ram').slice(0, 2)}
      counterItems={featuredCategories.flatMap(category =>
        storeInventory.filter(item => item.part.category === category)
          .sort((a, b) => a.inventory.price - b.inventory.price).slice(0, 6)
      )}
      reviews={reviews}
    />
  );
}
