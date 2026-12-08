import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { getPrimaryStore, mutateDb } from '@/lib/db';
import { storeSettingsSchema } from '@/lib/validation';

export async function PATCH(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || (session.role !== 'seller' && session.role !== 'super_admin')) {
    return NextResponse.json({ error: 'Store Admin access required' }, { status: 403 });
  }
  const targetStoreId = session.storeId || getPrimaryStore()?.id;
  if (!targetStoreId) {
    return NextResponse.json({ error: 'Store not found' }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = storeSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid store settings' },
        { status: 400 }
      );
    }

    const updated = mutateDb((db) => {
      const store = db.stores.find((s) => s.id === targetStoreId);
      if (!store) return null;
      Object.assign(store, parsed.data);
      return store;
    });

    if (!updated) {
      return NextResponse.json({ error: 'Store not found' }, { status: 404 });
    }
    return NextResponse.json({ store: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update store settings' }, { status: 500 });
  }
}
