import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { getPrimaryStore, mutateDb } from '@/lib/db';
import { PrebuiltPC } from '@/lib/types';
import { prebuiltSchema } from '@/lib/validation';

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
    const parsed = prebuiltSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid prebuilt PC fields' },
        { status: 400 }
      );
    }

    const prebuilt: PrebuiltPC = {
      id: `pb-${crypto.randomUUID().slice(0, 8)}`,
      storeId,
      ...parsed.data,
      createdAt: new Date().toISOString(),
    };

    mutateDb((db) => {
      db.prebuilts.push(prebuilt);
    });

    return NextResponse.json({ prebuilt }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create prebuilt PC' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const storeId = resolveAdminStoreId(getSessionFromRequest(req));
  if (!storeId) {
    return NextResponse.json({ error: 'Store Admin access required' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const id = typeof body?.id === 'string' ? body.id : '';
    const parsed = prebuiltSchema.safeParse(body);
    if (!id || !parsed.success) {
      return NextResponse.json({ error: 'Invalid prebuilt update payload' }, { status: 400 });
    }

    const updated = mutateDb((db) => {
      const target = db.prebuilts.find((p) => p.id === id && p.storeId === storeId);
      if (!target) return null;
      Object.assign(target, parsed.data);
      return target;
    });

    if (!updated) {
      return NextResponse.json({ error: 'Prebuilt PC not found' }, { status: 404 });
    }
    return NextResponse.json({ prebuilt: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update prebuilt PC' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const storeId = resolveAdminStoreId(getSessionFromRequest(req));
  if (!storeId) {
    return NextResponse.json({ error: 'Store Admin access required' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Prebuilt ID required' }, { status: 400 });

  const removed = mutateDb((db) => {
    const idx = db.prebuilts.findIndex((p) => p.id === id && p.storeId === storeId);
    if (idx === -1) return false;
    db.prebuilts.splice(idx, 1);
    return true;
  });

  if (!removed) return NextResponse.json({ error: 'Prebuilt not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
