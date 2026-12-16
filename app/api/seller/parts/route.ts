import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { getPrimaryStore, mutateDb } from '@/lib/db';
import { isSafeImageUrl } from '@/lib/format';
import { Part, PartSpecs } from '@/lib/types';
import { createPartSchema, validateSpecsForCategory } from '@/lib/validation';

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || (session.role !== 'seller' && session.role !== 'super_admin')) {
    return NextResponse.json({ error: 'Seller or Admin access required' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createPartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid part fields' },
        { status: 400 }
      );
    }

    const specCheck = validateSpecsForCategory(parsed.data.category, parsed.data.specs);
    if (!specCheck.success) {
      const issues =
        'issues' in specCheck.error && Array.isArray(specCheck.error.issues)
          ? (specCheck.error.issues as Array<{ path: Array<string | number>; message: string }>)
          : null;
      const msg = issues
        ? issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
        : 'Invalid category specs';
      return NextResponse.json({ error: `Mandatory compatibility specs invalid: ${msg}` }, { status: 400 });
    }

    const safeImage = isSafeImageUrl(parsed.data.image)
      ? parsed.data.image
      : '/images/cpu-mobo-studio.jpg';

    const now = new Date().toISOString();
    const newPart: Part = {
      id: `${parsed.data.category}-${crypto.randomUUID().slice(0, 8)}`,
      category: parsed.data.category,
      brand: parsed.data.brand,
      model: parsed.data.model,
      name: parsed.data.name,
      image: safeImage,
      description: parsed.data.description,
      specs: specCheck.data as PartSpecs,
      createdAt: now,
    };

    // A zero indicative price makes the listing quote only.
    const initialPrice = Number(body.initialPrice || 0);
    const initialStock = Number(body.initialStock || 0);

    const targetStoreId = session.storeId || getPrimaryStore()?.id;
    if (!targetStoreId) return NextResponse.json({ error: 'Store not found' }, { status: 404 });
    if (!Number.isFinite(initialPrice) || initialPrice < 0 || initialPrice > 2000000 || !Number.isFinite(initialStock)) {
      return NextResponse.json({ error: 'Invalid indicative price or quantity' }, { status: 400 });
    }
    mutateDb((draft) => {
      draft.parts.push(newPart);
      draft.inventory.push({
        id: `inv-${crypto.randomUUID().slice(0, 8)}`,
        storeId: targetStoreId,
        partId: newPart.id,
        price: Math.round(initialPrice),
        stockQty: Math.max(0, Math.round(initialStock)),
        sku: body.initialSku || `PC-${newPart.id.slice(-6).toUpperCase()}`,
        warranty: body.initialWarranty || '3 Years Brand Warranty',
        isActive: true,
        updatedAt: now,
      });
    });

    return NextResponse.json({ part: newPart }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Could not create catalog part' }, { status: 500 });
  }
}
