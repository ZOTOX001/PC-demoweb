import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import {
  getPrimaryStore,
  getStoreBookings,
  getStoreById,
  getStoreInventoryJoined,
  getStoreOrders,
  getStorePrebuilts,
  readDb,
} from '@/lib/db';

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || (session.role !== 'seller' && session.role !== 'super_admin')) {
    return NextResponse.json({ error: 'Store Admin authentication required' }, { status: 403 });
  }

  const store = (session.storeId ? getStoreById(session.storeId) : null) || getPrimaryStore();
  if (!store) {
    return NextResponse.json({ error: 'Store not found' }, { status: 404 });
  }

  const db = readDb();
  const inventory = getStoreInventoryJoined(store.id);
  const prebuilts = getStorePrebuilts(store.id);
  const orders = getStoreOrders(store.id);
  const bookings = getStoreBookings(store.id);
  const storeBuilds = db.builds.filter((b) => b.storeId === store.id);

  // Analytics computed strictly for this storeId
  const nonCancelledOrders = orders.filter((o) => o.status !== 'cancelled');
  const totalRevenue = nonCancelledOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const lowStockItems = inventory.filter((i) => i.inventory.isActive && i.inventory.stockQty <= 4);

  const salesByItem = new Map<string, { name: string; count: number; revenue: number }>();
  for (const ord of nonCancelledOrders) {
    for (const item of ord.items) {
      const prev = salesByItem.get(item.refId) || { name: item.name, count: 0, revenue: 0 };
      prev.count += item.quantity;
      prev.revenue += item.unitPrice * item.quantity;
      salesByItem.set(item.refId, prev);
    }
  }
  const topSellers = Array.from(salesByItem.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  // Popular parts across saved customer builds at this store
  const buildPartHits = new Map<string, number>();
  for (const b of storeBuilds) {
    const ids = [
      b.parts.cpu,
      b.parts.motherboard,
      b.parts.ram,
      b.parts.gpu,
      ...b.parts.storage,
      b.parts.psu,
      b.parts.case,
      b.parts.cooler,
    ].filter((x): x is string => Boolean(x));
    for (const id of ids) {
      buildPartHits.set(id, (buildPartHits.get(id) || 0) + 1);
    }
  }
  const partsById = new Map(db.parts.map((p) => [p.id, p]));
  const popularBuildParts = Array.from(buildPartHits.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([partId, count]) => ({
      partId,
      name: partsById.get(partId)?.name || partId,
      count,
    }));

  return NextResponse.json({
    store,
    inventory,
    globalParts: db.parts,
    prebuilts,
    orders,
    bookings,
    referenceData: db.referenceData,
    analytics: {
      totalRevenue,
      totalOrders: orders.length,
      pendingBookings: bookings.filter((b) => b.status === 'pending').length,
      activeSkus: inventory.filter((i) => i.inventory.isActive).length,
      lowStockCount: lowStockItems.length,
      lowStockItems,
      topSellers,
      popularBuildParts,
      savedBuildsCount: storeBuilds.length,
    },
  });
}
