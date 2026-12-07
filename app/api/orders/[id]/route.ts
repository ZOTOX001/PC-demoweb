import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionFromRequest } from '@/lib/auth';
import { mutateDb } from '@/lib/db';

const updateOrderSchema = z.object({
  status: z.enum(['placed', 'confirmed', 'assembling', 'ready', 'delivered', 'cancelled']),
  paymentStatus: z.enum(['pending', 'paid', 'failed', 'refunded']).optional(),
  note: z.string().trim().max(240).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = getSessionFromRequest(req);
  if (!session || (session.role !== 'seller' && session.role !== 'super_admin')) {
    return NextResponse.json({ error: 'Seller or Admin access required' }, { status: 403 });
  }

  const { id } = await context.params;
  try {
    const body = await req.json();
    const parsed = updateOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid status update' }, { status: 400 });
    }

    const updated = mutateDb((db) => {
      const order = db.orders.find((o) => o.id === id);
      if (!order) return 'not_found' as const;
      // Strict multi-tenant isolation: Seller can ONLY update their own store's orders
      if (session.role === 'seller' && order.storeId !== session.storeId) {
        return 'forbidden' as const;
      }
      const now = new Date().toISOString();
      order.status = parsed.data.status;
      if (parsed.data.paymentStatus) {
        order.paymentStatus = parsed.data.paymentStatus;
      }
      order.updatedAt = now;
      order.statusHistory.push({
        status: parsed.data.status,
        note: parsed.data.note || `Status updated to ${parsed.data.status}`,
        timestamp: now,
      });
      return order;
    });

    if (updated === 'not_found') {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    if (updated === 'forbidden') {
      return NextResponse.json({ error: 'Access denied to another store order' }, { status: 403 });
    }

    return NextResponse.json({ order: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update order' }, { status: 500 });
  }
}
