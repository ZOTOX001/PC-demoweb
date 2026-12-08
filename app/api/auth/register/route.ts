import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  getClientIdentifier,
  hashPassword,
  signSessionToken,
  toPublicUser,
} from '@/lib/auth';
import { mutateDb, readDb } from '@/lib/db';
import { User } from '@/lib/types';
import { registerSchema } from '@/lib/validation';

export async function POST(req: NextRequest) {
  const ip = getClientIdentifier(req);
  const limit = checkRateLimit(`register:${ip}`, 10, 60_000 * 5);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many sign-up attempts. Please retry in ${limit.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid registration details' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const db = readDb();
    if (db.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    const userId = `user-${crypto.randomUUID().slice(0, 8)}`;

    // Single-brand GamingPcWala storefront: public sign-ups always create customer accounts
    const newUser: User = {
      id: userId,
      name: input.name,
      email: input.email,
      phone: input.phone,
      passwordHash: hashPassword(input.password),
      role: 'customer',
      addresses: [],
      wishlist: [],
      createdAt: now,
    };

    mutateDb((draft) => {
      draft.users.push(newUser);
    });

    const token = signSessionToken({
      userId: newUser.id,
      role: newUser.role,
      email: newUser.email,
    });

    return NextResponse.json(
      {
        token,
        user: toPublicUser(newUser),
        store: null,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'Unable to complete registration' }, { status: 500 });
  }
}
