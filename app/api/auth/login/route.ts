import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  getClientIdentifier,
  signSessionToken,
  toPublicUser,
  verifyPassword,
} from '@/lib/auth';
import { readDb } from '@/lib/db';
import { loginSchema } from '@/lib/validation';

export async function POST(req: NextRequest) {
  const ip = getClientIdentifier(req);
  const limit = checkRateLimit(`login:${ip}`, 20, 60_000 * 5);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many sign-in attempts. Please retry in ${limit.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid email and password are required' }, { status: 400 });
    }

    const db = readDb();
    const user = db.users.find((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase());
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const store = user.storeId ? db.stores.find((s) => s.id === user.storeId) || null : null;
    const token = signSessionToken({
      userId: user.id,
      role: user.role,
      storeId: user.storeId,
      email: user.email,
    });

    return NextResponse.json({
      token,
      user: toPublicUser(user),
      store,
    });
  } catch {
    return NextResponse.json({ error: 'Sign-in failed' }, { status: 500 });
  }
}
