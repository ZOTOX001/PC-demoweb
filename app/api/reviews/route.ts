import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { mutateDb, readDb } from '@/lib/db';
import { reviewSchema } from '@/lib/validation';

export async function GET(req: NextRequest) {
  const db = readDb();
  const storeId = req.nextUrl.searchParams.get('storeId');
  const targetId = req.nextUrl.searchParams.get('targetId');

  const reviews = db.reviews
    .filter((r) => (!storeId || r.storeId === storeId) && (!targetId || r.targetId === targetId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json({ reviews });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: 'Please sign in to post a review' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid review' },
        { status: 400 }
      );
    }

    const db = readDb();
    const user = db.users.find((u) => u.id === session.userId);
    const review = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      userId: session.userId,
      userName: user?.name || 'Verified Customer',
      createdAt: new Date().toISOString(),
    };

    mutateDb((draft) => {
      draft.reviews.push(review);
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to submit review' }, { status: 500 });
  }
}
