import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionFromRequest } from '@/lib/auth';
import { getPrimaryStore, getStoreBookings, getStoreById, mutateDb, readDb } from '@/lib/db';
import { Booking } from '@/lib/types';
import { createBookingSchema } from '@/lib/validation';

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  }

  const scope = req.nextUrl.searchParams.get('scope');
  const db = readDb();

  if (scope === 'seller' || scope === 'admin') {
    if (session.role !== 'seller' && session.role !== 'super_admin') {
      return NextResponse.json({ error: 'Store Admin access required' }, { status: 403 });
    }
    const targetStoreId = session.storeId || getPrimaryStore()?.id || 'store-gamingpcwala';
    return NextResponse.json({ bookings: getStoreBookings(targetStoreId) });
  }

  const mine = db.bookings
    .filter((b) => b.userId === session.userId || b.customerEmail.toLowerCase() === session.email.toLowerCase())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json({ bookings: mine });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);

  try {
    const body = await req.json();
    const parsed = createBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid booking details' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (input.fulfilmentType === 'delivery' && (!input.deliveryAddress || input.deliveryAddress.trim().length < 8)) {
      return NextResponse.json(
        { error: 'Please enter your complete home delivery address (with city & pincode)' },
        { status: 400 }
      );
    }

    const store = getStoreById(input.storeId) || getPrimaryStore();
    if (!store || store.status !== 'active') {
      return NextResponse.json({ error: 'Store not found' }, { status: 404 });
    }

    const booking: Booking = {
      id: `bk-${crypto.randomUUID().slice(0, 8)}`,
      bookingNumber: `BKG-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
      userId: session?.userId || 'guest',
      storeId: store.id,
      buildId: input.buildId,
      prebuiltId: input.prebuiltId,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: input.customerEmail,
      buildSummary: input.buildSummary,
      partIds: input.partIds,
      estimatedTotal: input.estimatedTotal,
      fulfilmentType: input.fulfilmentType,
      deliveryAddress: input.fulfilmentType === 'delivery' ? input.deliveryAddress : undefined,
      preferredDate: input.preferredDate,
      notes: input.notes,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    mutateDb((db) => {
      db.bookings.push(booking);
    });

    return NextResponse.json({ booking }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Could not create booking' }, { status: 500 });
  }
}

const patchBookingSchema = z.object({
  id: z.string().min(1),
  status: z.enum(['pending', 'confirmed', 'completed', 'cancelled']),
});

export async function PATCH(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || (session.role !== 'seller' && session.role !== 'super_admin')) {
    return NextResponse.json({ error: 'Store Admin access required' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = patchBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid booking update' }, { status: 400 });
    }

    const result = mutateDb((db) => {
      const booking = db.bookings.find((b) => b.id === parsed.data.id);
      if (!booking) return 'not_found' as const;
      if (session.role === 'seller' && session.storeId && booking.storeId !== session.storeId) {
        return 'forbidden' as const;
      }
      booking.status = parsed.data.status;
      return booking;
    });

    if (result === 'not_found') {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }
    if (result === 'forbidden') {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    return NextResponse.json({ booking: result });
  } catch {
    return NextResponse.json({ error: 'Failed to update booking' }, { status: 500 });
  }
}
