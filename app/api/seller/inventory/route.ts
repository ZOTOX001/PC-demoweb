import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { getPrimaryStore, mutateDb, readDb } from '@/lib/db';
import { inventoryUpsertSchema } from '@/lib/validation';

function resolveAdminStoreId(session: ReturnType<typeof getSessionFromRequest>): string | null {
  if (!session || (session.role !== 'seller' && session.role !== 'super_admin')) return null;
  return session.storeId || getPrimaryStore()?.id || null;
}

export async function POST(req: NextRequest) {
  const storeId = resolveAdminStoreId(getSessionFromRequest(req));
  if (!storeId) {
    return NextResponse.json({ error: 'Store Admin access required' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = inventoryUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid inventory data' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const db = readDb();
    const partExists = db.parts.some((p) => p.id === input.partId);
    if (!partExists) {
      return NextResponse.json({ error: 'Part not found in catalog' }, { status: 404 });
    }

    const now = new Date().toISOString();
    const record = mutateDb((draft) => {
      const existing = draft.inventory.find(
        (i) => i.storeId === storeId && i.partId === input.partId
      );
      if (existing) {
        existing.price = input.price;
        existing.stockQty = input.stockQty;
        existing.sku = input.sku;
        existing.warranty = input.warranty;
        existing.isActive = input.isActive;
        existing.updatedAt = now;
        return existing;
      }

      const created = {
        id: `inv-${crypto.randomUUID().slice(0, 8)}`,
        storeId,
        partId: input.partId,
        price: input.price,
        stockQty: input.stockQty,
        sku: input.sku,
        warranty: input.warranty,
        isActive: input.isActive,
        updatedAt: now,
      };
      draft.inventory.push(created);
      return created;
    });

    return NextResponse.json({ inventory: record }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to save inventory item' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const storeId = resolveAdminStoreId(getSessionFromRequest(req));
  if (!storeId) {
    return NextResponse.json({ error: 'Store Admin access required' }, { status: 403 });
  }

  const inventoryId = req.nextUrl.searchParams.get('id');
  if (!inventoryId) {
    return NextResponse.json({ error: 'Inventory ID required' }, { status: 400 });
  }

  const ok = mutateDb((draft) => {
    const idx = draft.inventory.findIndex(
      (i) => i.id === inventoryId && i.storeId === storeId
    );
    if (idx === -1) return false;
    draft.inventory.splice(idx, 1);
    return true;
  });

  if (!ok) {
    return NextResponse.json({ error: 'Inventory item not found' }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
