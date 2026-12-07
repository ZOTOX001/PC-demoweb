import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest, toPublicUser } from '@/lib/auth';
import { mutateDb, readDb } from '@/lib/db';
import { addressSchema } from '@/lib/validation';

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = readDb();
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }

  const store = user.storeId ? db.stores.find((s) => s.id === user.storeId) || null : null;
  return NextResponse.json({ user: toPublicUser(user), store });
}

export async function PATCH(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const action = body?.action as string | undefined;

    if (action === 'toggle_wishlist' && typeof body.wishlistKey === 'string') {
      const updated = mutateDb((db) => {
        const user = db.users.find((u) => u.id === session.userId);
        if (!user) return null;
        const idx = user.wishlist.indexOf(body.wishlistKey);
        if (idx >= 0) user.wishlist.splice(idx, 1);
        else user.wishlist.push(body.wishlistKey);
        return toPublicUser(user);
      });
      if (!updated) return NextResponse.json({ error: 'User not found' }, { status: 404 });
      return NextResponse.json({ user: updated });
    }

    if (action === 'add_address') {
      const parsed = addressSchema.safeParse(body.address);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || 'Invalid address' },
          { status: 400 }
        );
      }
      const updated = mutateDb((db) => {
        const user = db.users.find((u) => u.id === session.userId);
        if (!user) return null;
        user.addresses.push({
          ...parsed.data,
          id: `addr-${crypto.randomUUID().slice(0, 6)}`,
        });
        return toPublicUser(user);
      });
      if (!updated) return NextResponse.json({ error: 'User not found' }, { status: 404 });
      return NextResponse.json({ user: updated });
    }

    if (action === 'delete_address' && typeof body.addressId === 'string') {
      const updated = mutateDb((db) => {
        const user = db.users.find((u) => u.id === session.userId);
        if (!user) return null;
        user.addresses = user.addresses.filter((a) => a.id !== body.addressId);
        return toPublicUser(user);
      });
      if (!updated) return NextResponse.json({ error: 'User not found' }, { status: 404 });
      return NextResponse.json({ user: updated });
    }

    return NextResponse.json({ error: 'Unsupported account action' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Failed to update account' }, { status: 500 });
  }
}
