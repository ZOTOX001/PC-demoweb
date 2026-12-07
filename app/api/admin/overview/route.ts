import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { readDb } from '@/lib/db';

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== 'super_admin') {
    return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
  }

  const db = readDb();
  const nonCancelled = db.orders.filter((o) => o.status !== 'cancelled');
  const platformGmv = nonCancelled.reduce((s, o) => s + o.totalAmount, 0);

  const storesWithStats = db.stores.map((store) => {
    const storeOrders = db.orders.filter((o) => o.storeId === store.id && o.status !== 'cancelled');
    const revenue = storeOrders.reduce((s, o) => s + o.totalAmount, 0);
    const skus = db.inventory.filter((i) => i.storeId === store.id && i.isActive).length;
    return {
      ...store,
      revenue,
      orderCount: storeOrders.length,
      activeSkus: skus,
    };
  });

  return NextResponse.json({
    stores: storesWithStats,
    parts: db.parts,
    referenceData: db.referenceData,
    analytics: {
      platformGmv,
      totalOrders: db.orders.length,
      totalBookings: db.bookings.length,
      totalSavedBuilds: db.builds.length,
      totalStores: db.stores.length,
      activeStores: db.stores.filter((s) => s.status === 'active').length,
      totalGlobalParts: db.parts.length,
      usersByRole: {
        super_admin: db.users.filter((u) => u.role === 'super_admin').length,
        seller: db.users.filter((u) => u.role === 'seller').length,
        customer: db.users.filter((u) => u.role === 'customer').length,
      },
    },
  });
}
