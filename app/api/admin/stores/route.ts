import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionFromRequest } from '@/lib/auth';
import { mutateDb } from '@/lib/db';

const patchStoreSchema = z.object({
  storeId: z.string().min(1),
  status: z.enum(['pending', 'active', 'suspended']).optional(),
  plan: z.enum(['free_trial', 'monthly']).optional(),
});

export async function PATCH(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== 'super_admin') {
    return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = patchStoreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid store governance update' }, { status: 400 });
    }

    const updated = mutateDb((db) => {
      const store = db.stores.find((s) => s.id === parsed.data.storeId);
      if (!store) return null;
      if (parsed.data.status) store.status = parsed.data.status;
      if (parsed.data.plan) store.plan = parsed.data.plan;
      return store;
    });

    if (!updated) return NextResponse.json({ error: 'Store not found' }, { status: 404 });
    return NextResponse.json({ store: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update store' }, { status: 500 });
  }
}
