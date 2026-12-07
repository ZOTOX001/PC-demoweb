import { NextRequest, NextResponse } from 'next/server';
import { getStoreBySlug, getStoreInventoryJoined, getStorePrebuilts, readDb } from '@/lib/db';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const store = getStoreBySlug(slug);
  if (!store || store.status !== 'active') {
    return NextResponse.json({ error: 'Store not found or currently unavailable' }, { status: 404 });
  }

  const db = readDb();
  const url = req.nextUrl;
  const category = url.searchParams.get('category');
  const brand = url.searchParams.get('brand');
  const q = url.searchParams.get('q')?.trim().toLowerCase();
  const minPrice = Number(url.searchParams.get('minPrice') || '0');
  const maxPrice = Number(url.searchParams.get('maxPrice') || '0');
  const sort = url.searchParams.get('sort') || 'featured';
  const onlyInStock = url.searchParams.get('inStock') === 'true';

  let items = getStoreInventoryJoined(store.id, {
    onlyActive: true,
    onlyInStock,
  });

  if (category && category !== 'all') {
    items = items.filter((item) => item.part.category === category);
  }
  if (brand && brand !== 'all') {
    items = items.filter((item) => item.part.brand.toLowerCase() === brand.toLowerCase());
  }
  if (q) {
    items = items.filter(
      (item) =>
        item.part.name.toLowerCase().includes(q) ||
        item.part.brand.toLowerCase().includes(q) ||
        item.part.model.toLowerCase().includes(q) ||
        item.part.description.toLowerCase().includes(q) ||
        JSON.stringify(item.part.specs).toLowerCase().includes(q)
    );
  }
  if (minPrice > 0) {
    items = items.filter((item) => item.inventory.price >= minPrice);
  }
  if (maxPrice > 0) {
    items = items.filter((item) => item.inventory.price <= maxPrice);
  }

  if (sort === 'price_asc') {
    items.sort((a, b) => a.inventory.price - b.inventory.price);
  } else if (sort === 'price_desc') {
    items.sort((a, b) => b.inventory.price - a.inventory.price);
  } else if (sort === 'name_asc') {
    items.sort((a, b) => a.part.name.localeCompare(b.part.name));
  }

  const partsById = new Map(db.parts.map((p) => [p.id, p]));
  const prebuilts = getStorePrebuilts(store.id, true).map((pb) => ({
    ...pb,
    partsDetail: pb.partIds
      .map((id) => partsById.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p)),
  }));

  const reviews = db.reviews
    .filter((r) => r.storeId === store.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json({
    store,
    items,
    prebuilts,
    reviews,
    referenceData: db.referenceData,
  });
}
