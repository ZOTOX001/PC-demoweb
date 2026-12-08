import { CategorySummaryCard, HomeHub } from '@/components/HomeHub';
import { getPrimaryStore, getStoreInventoryJoined, getStorePrebuilts, readDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

const CATEGORY_CARDS_META: {
  category: string;
  label: string;
  subtitle: string;
  image: string;
}[] = [
  {
    category: 'gpu',
    label: 'Graphics Cards (GPU)',
    subtitle: 'RTX 4090, 4080 Super, 4070 Super & Radeon RX series with GST warranty',
    image: '/images/gpu-studio.jpg',
  },
  {
    category: 'cpu',
    label: 'Processors (CPU)',
    subtitle: 'AMD Ryzen 7000/9000 X3D & Intel Core 14th Gen sealed retail chips',
    image: '/images/cpu-mobo-studio.jpg',
  },
  {
    category: 'motherboard',
    label: 'Motherboards',
    subtitle: 'AM5 X670E/B650 & LGA1700 Z790/B760 Wi-Fi boards ready for DDR5',
    image: '/images/cpu-mobo-studio.jpg',
  },
  {
    category: 'ram',
    label: 'DDR5 & DDR4 Memory',
    subtitle: 'High-speed EXPO & XMP kits up to 64GB 6000MHz CL30',
    image: '/images/workstation-studio.jpg',
  },
  {
    category: 'storage',
    label: 'NVMe Gen4 SSDs',
    subtitle: 'Ultra-fast M.2 NVMe drives from Samsung, WD Black & Crucial',
    image: '/images/workstation-studio.jpg',
  },
  {
    category: 'case',
    label: 'Cabinets, PSUs & Cooling',
    subtitle: 'High-airflow chassis, ATX 3.0 Gold PSUs & 360mm AIO liquid coolers',
    image: '/images/gaming-rig-studio.jpg',
  },
];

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

  const categoryCards: CategorySummaryCard[] = CATEGORY_CARDS_META.map((meta) => {
    const matching = storeInventory.filter((item) =>
      meta.category === 'case'
        ? ['case', 'psu', 'cooler'].includes(item.part.category)
        : item.part.category === meta.category
    );
    const startingPrice =
      matching.length > 0 ? Math.min(...matching.map((m) => m.inventory.price)) : 0;
    return {
      ...meta,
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
      totalPartsInStock={storeInventory.length}
    />
  );
}
