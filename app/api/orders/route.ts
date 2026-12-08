import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { evaluateCompatibility, SelectedPartsMap } from '@/lib/compatibility-engine';
import { getStoreById, getStoreInventoryJoined, getStoreOrders, mutateDb, readDb } from '@/lib/db';
import { Order } from '@/lib/types';
import { createOrderSchema } from '@/lib/validation';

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
    return NextResponse.json({ orders: getStoreOrders(session.storeId || 'store-gamingpcwala') });
  }

  const customerOrders = db.orders
    .filter((o) => o.userId === session.userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json({ orders: customerOrders });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: 'Please sign in to place an order' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid order details' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const store = getStoreById(input.storeId);
    if (!store || store.status !== 'active') {
      return NextResponse.json({ error: 'Store unavailable' }, { status: 404 });
    }

    if (input.fulfilmentType === 'delivery' && !input.address) {
      return NextResponse.json(
        { error: 'Delivery address is required for home delivery' },
        { status: 400 }
      );
    }

    const db = readDb();
    const storeItems = getStoreInventoryJoined(store.id, { onlyActive: true });
    const invByPartId = new Map(storeItems.map((i) => [i.part.id, i]));
    const prebuiltById = new Map(
      db.prebuilts.filter((p) => p.storeId === store.id && p.isActive).map((p) => [p.id, p])
    );

    // Server-side price verification + compatibility check for custom builds
    let verifiedSubtotal = 0;
    const verifiedItems: Order['items'] = [];

    for (const item of input.items) {
      if (item.itemType === 'part') {
        const inv = invByPartId.get(item.refId);
        if (!inv || inv.inventory.stockQty < item.quantity) {
          return NextResponse.json(
            { error: `${item.name} is out of stock or insufficient quantity at ${store.name}` },
            { status: 400 }
          );
        }
        verifiedSubtotal += inv.inventory.price * item.quantity;
        verifiedItems.push({
          itemType: 'part',
          refId: inv.part.id,
          name: inv.part.name,
          quantity: item.quantity,
          unitPrice: inv.inventory.price,
          sku: inv.inventory.sku,
        });
      } else if (item.itemType === 'prebuilt') {
        const pb = prebuiltById.get(item.refId);
        if (!pb || pb.stock < item.quantity) {
          return NextResponse.json(
            { error: `${item.name} is currently out of stock` },
            { status: 400 }
          );
        }
        verifiedSubtotal += pb.price * item.quantity;
        verifiedItems.push({
          itemType: 'prebuilt',
          refId: pb.id,
          name: pb.name,
          quantity: item.quantity,
          unitPrice: pb.price,
        });
      } else if (item.itemType === 'custom-build') {
        const partIds = item.buildPartIds || [];
        if (partIds.length === 0) {
          return NextResponse.json({ error: 'Custom build contains no parts' }, { status: 400 });
        }

        const selectedMap: SelectedPartsMap = { storage: [] };
        let buildUnitSum = 0;
        const partNames: string[] = [];

        for (const pid of partIds) {
          const inv = invByPartId.get(pid);
          if (!inv || inv.inventory.stockQty < item.quantity) {
            return NextResponse.json(
              { error: `Part ${pid} in custom build is out of stock at ${store.name}` },
              { status: 400 }
            );
          }
          buildUnitSum += inv.inventory.price;
          partNames.push(inv.part.name);
          const cat = inv.part.category;
          if (cat === 'storage') selectedMap.storage.push(inv.part);
          else if (cat !== 'peripheral') selectedMap[cat] = inv.part;
        }

        // Enforce compatibility errors block checkout
        const compat = evaluateCompatibility(selectedMap, db.referenceData);
        if (!compat.canCheckout) {
          return NextResponse.json(
            {
              error: `Compatibility error blocks checkout: ${compat.errors[0]?.message}`,
              errors: compat.errors,
            },
            { status: 400 }
          );
        }

        verifiedSubtotal += buildUnitSum * item.quantity;
        verifiedItems.push({
          itemType: 'custom-build',
          refId: item.refId,
          name: item.name,
          quantity: item.quantity,
          unitPrice: buildUnitSum,
          buildPartNames: partNames,
        });
      }
    }

    const assemblyFee = input.assemblyRequested ? store.assemblyFee : 0;
    const totalAmount = verifiedSubtotal + assemblyFee;
    // Inclusive 18% GST breakdown for Indian hardware invoices
    const gstAmount = Math.round(totalAmount - totalAmount / 1.18);

    const isRazorpay = input.paymentMethod === 'razorpay';
    const now = new Date().toISOString();
    const orderNumber = `GPW-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newOrder: Order = {
      id: `ord-${crypto.randomUUID().slice(0, 8)}`,
      orderNumber,
      userId: session.userId,
      storeId: store.id,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      items: verifiedItems,
      type: input.type,
      assemblyRequested: input.assemblyRequested,
      assemblyFee,
      subtotal: verifiedSubtotal,
      gstAmount,
      totalAmount,
      paymentMethod: input.paymentMethod,
      paymentStatus: isRazorpay ? 'paid' : 'pending',
      razorpayOrderId: isRazorpay
        ? input.razorpayOrderId || `order_rzp_${crypto.randomBytes(5).toString('hex')}`
        : undefined,
      razorpayPaymentId: isRazorpay
        ? input.razorpayPaymentId || `pay_rzp_${crypto.randomBytes(5).toString('hex')}`
        : undefined,
      fulfilmentType: input.fulfilmentType,
      status: 'placed',
      address: input.address ? { ...input.address, id: input.address.id || 'ord-addr' } : undefined,
      statusHistory: [
        {
          status: 'placed',
          note: isRazorpay
            ? 'Order placed and paid via Razorpay (INR)'
            : 'Order placed — Pay at Store / Cash on Pickup',
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    mutateDb((draft) => {
      draft.orders.push(newOrder);
      // Decrement inventory/prebuilt stocks atomically
      for (const item of input.items) {
        if (item.itemType === 'part') {
          const inv = draft.inventory.find(
            (i) => i.storeId === store.id && i.partId === item.refId
          );
          if (inv) inv.stockQty = Math.max(0, inv.stockQty - item.quantity);
        } else if (item.itemType === 'prebuilt') {
          const pb = draft.prebuilts.find((p) => p.storeId === store.id && p.id === item.refId);
          if (pb) pb.stock = Math.max(0, pb.stock - item.quantity);
        } else if (item.itemType === 'custom-build' && item.buildPartIds) {
          for (const pid of item.buildPartIds) {
            const inv = draft.inventory.find((i) => i.storeId === store.id && i.partId === pid);
            if (inv) inv.stockQty = Math.max(0, inv.stockQty - item.quantity);
          }
        }
      }
    });

    return NextResponse.json({ order: newOrder }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to create order' }, { status: 500 });
  }
}
