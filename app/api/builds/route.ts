import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { getStoreById, getStoreInventoryJoined, mutateDb, readDb } from '@/lib/db';
import { Build } from '@/lib/types';
import { saveBuildSchema } from '@/lib/validation';

export async function GET(req: NextRequest) {
  const db = readDb();
  const shareToken = req.nextUrl.searchParams.get('shareToken');

  if (shareToken) {
    const found = db.builds.find((b) => b.shareToken === shareToken);
    if (!found) {
      return NextResponse.json({ error: 'Shared build not found' }, { status: 404 });
    }
    const store = db.stores.find((s) => s.id === found.storeId) || null;
    return NextResponse.json({ build: found, store });
  }

  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: 'Sign in to view saved builds' }, { status: 401 });
  }

  const builds = db.builds
    .filter((b) => b.userId === session.userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return NextResponse.json({ builds });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  try {
    const body = await req.json();
    const parsed = saveBuildSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid build payload' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const store = getStoreById(input.storeId);
    if (!store) {
      return NextResponse.json({ error: 'Store not found' }, { status: 404 });
    }

    // Recompute live total price strictly from store inventory
    const storeItems = getStoreInventoryJoined(store.id, { onlyActive: true });
    const priceByPartId = new Map(storeItems.map((i) => [i.part.id, i.inventory.price]));

    const allPartIds = [
      input.parts.cpu,
      input.parts.motherboard,
      input.parts.ram,
      input.parts.gpu,
      ...input.parts.storage,
      input.parts.psu,
      input.parts.case,
      input.parts.cooler,
    ].filter((id): id is string => Boolean(id));

    const partsSubtotal = allPartIds.reduce((sum, id) => sum + (priceByPartId.get(id) ?? 0), 0);
    const totalPrice = partsSubtotal + (input.assemblyRequested ? store.assemblyFee : 0);

    const now = new Date().toISOString();
    const newBuild: Build = {
      id: `build-${crypto.randomUUID().slice(0, 8)}`,
      userId: session?.userId,
      storeId: store.id,
      name: input.name,
      parts: input.parts,
      totalPrice,
      assemblyRequested: input.assemblyRequested,
      status: input.status,
      shareToken: `${store.slug.slice(0, 4)}-${crypto.randomBytes(4).toString('hex')}`,
      createdAt: now,
      updatedAt: now,
    };

    mutateDb((db) => {
      db.builds.push(newBuild);
    });

    return NextResponse.json({ build: newBuild }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to save build' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Build ID required' }, { status: 400 });
  }

  const deleted = mutateDb((db) => {
    const idx = db.builds.findIndex((b) => b.id === id && b.userId === session.userId);
    if (idx === -1) return false;
    db.builds.splice(idx, 1);
    return true;
  });

  if (!deleted) {
    return NextResponse.json({ error: 'Build not found' }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
