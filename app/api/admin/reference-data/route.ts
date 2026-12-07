import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionFromRequest } from '@/lib/auth';
import { mutateDb } from '@/lib/db';

const refSchema = z.object({
  chipsetGenerations: z.record(z.string(), z.array(z.string())).optional(),
  gpuFpsTiers: z
    .array(
      z.object({
        id: z.string(),
        tierName: z.string().min(2),
        minBenchmark: z.number().int().min(0).max(100),
        maxBenchmark: z.number().int().min(0).max(100),
        games: z.array(
          z.object({
            game: z.string().min(1),
            fps1080p: z.string().min(1),
            fps1440p: z.string().min(1),
            fps4k: z.string().min(1),
          })
        ),
      })
    )
    .optional(),
});

export async function PATCH(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== 'super_admin') {
    return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = refSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid compatibility reference data' }, { status: 400 });
    }

    const updated = mutateDb((db) => {
      if (parsed.data.chipsetGenerations) {
        db.referenceData.chipsetGenerations = parsed.data.chipsetGenerations;
      }
      if (parsed.data.gpuFpsTiers) {
        db.referenceData.gpuFpsTiers = parsed.data.gpuFpsTiers;
      }
      return db.referenceData;
    });

    return NextResponse.json({ referenceData: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to save reference data' }, { status: 500 });
  }
}
