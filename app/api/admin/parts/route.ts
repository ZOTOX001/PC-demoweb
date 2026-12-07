import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionFromRequest } from '@/lib/auth';
import { mutateDb } from '@/lib/db';

const mergePartsSchema = z.object({
  action: z.literal('merge'),
  sourcePartId: z.string().min(1),
  targetPartId: z.string().min(1),
});

const editPartSchema = z.object({
  action: z.literal('edit'),
  partId: z.string().min(1),
  name: z.string().trim().min(3).max(140),
  brand: z.string().trim().min(2).max(60),
  model: z.string().trim().min(2).max(100),
  description: z.string().trim().min(5).max(600),
});

export async function PATCH(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== 'super_admin') {
    return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
  }

  try {
    const body = await req.json();

    if (body?.action === 'merge') {
      const parsed = mergePartsSchema.safeParse(body);
      if (!parsed.success || parsed.data.sourcePartId === parsed.data.targetPartId) {
        return NextResponse.json({ error: 'Select two distinct parts to merge' }, { status: 400 });
      }

      const result = mutateDb((db) => {
        const srcIdx = db.parts.findIndex((p) => p.id === parsed.data.sourcePartId);
        const tgt = db.parts.find((p) => p.id === parsed.data.targetPartId);
        if (srcIdx === -1 || !tgt) return null;

        // Re-point store inventory & prebuilts to target part
        for (const inv of db.inventory) {
          if (inv.partId === parsed.data.sourcePartId) {
            inv.partId = parsed.data.targetPartId;
          }
        }
        for (const pb of db.prebuilts) {
          pb.partIds = pb.partIds.map((pid) =>
            pid === parsed.data.sourcePartId ? parsed.data.targetPartId : pid
          );
        }
        db.parts.splice(srcIdx, 1);
        return { mergedInto: tgt.id };
      });

      if (!result) return NextResponse.json({ error: 'Part not found' }, { status: 404 });
      return NextResponse.json(result);
    }

    const parsedEdit = editPartSchema.safeParse(body);
    if (!parsedEdit.success) {
      return NextResponse.json({ error: 'Invalid part edit fields' }, { status: 400 });
    }

    const updated = mutateDb((db) => {
      const part = db.parts.find((p) => p.id === parsedEdit.data.partId);
      if (!part) return null;
      part.name = parsedEdit.data.name;
      part.brand = parsedEdit.data.brand;
      part.model = parsedEdit.data.model;
      part.description = parsedEdit.data.description;
      return part;
    });

    if (!updated) return NextResponse.json({ error: 'Part not found' }, { status: 404 });
    return NextResponse.json({ part: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update global catalog' }, { status: 500 });
  }
}
