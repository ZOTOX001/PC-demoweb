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
import { slugify } from '@/lib/format';
import { Store, User } from '@/lib/types';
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
    let createdStore: Store | undefined;

    if (input.role === 'seller') {
      const storeName = input.storeName || `${input.name}'s PC Studio`;
      const baseSlug = slugify(storeName) || `store-${userId.slice(-4)}`;
      const uniqueSlug = db.stores.some((s) => s.slug === baseSlug)
        ? `${baseSlug}-${crypto.randomUUID().slice(0, 4)}`
        : baseSlug;

      createdStore = {
        id: `store-${crypto.randomUUID().slice(0, 8)}`,
        name: storeName,
        slug: uniqueSlug,
        tagline: `Custom PC Builds & Hardware · ${input.storeCity || 'India'}`,
        logo: '/images/workstation-studio.jpg',
        bannerImage: '/images/hero-studio.jpg',
        address: `${input.storeCity || 'Bengaluru'}, India`,
        city: input.storeCity || 'Bengaluru',
        phone: input.phone,
        email: input.email,
        gstNumber: input.gstNumber || '29PENDING0000A1Z0',
        ownerId: userId,
        status: 'active',
        plan: 'free_trial',
        assemblyFee: 1299,
        assemblyTurnaroundDays: 2,
        workingHours: 'Mon–Sat · 10:30 AM – 8:00 PM IST',
        deliveryAreas: [input.storeCity || 'Local Metro'],
        paymentOptions: { razorpay: true, payAtStore: true },
        createdAt: now,
      };
    }

    const newUser: User = {
      id: userId,
      name: input.name,
      email: input.email,
      phone: input.phone,
      passwordHash: hashPassword(input.password),
      role: input.role,
      storeId: createdStore?.id,
      addresses: [],
      wishlist: [],
      createdAt: now,
    };

    mutateDb((draft) => {
      draft.users.push(newUser);
      if (createdStore) {
        draft.stores.push(createdStore);
      }
    });

    const token = signSessionToken({
      userId: newUser.id,
      role: newUser.role,
      storeId: newUser.storeId,
      email: newUser.email,
    });

    return NextResponse.json(
      {
        token,
        user: toPublicUser(newUser),
        store: createdStore || null,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'Unable to complete registration' }, { status: 500 });
  }
}
