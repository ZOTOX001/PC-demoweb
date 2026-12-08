import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { getPrimaryStore, mutateDb, readDb } from '@/lib/db';
import { inventoryUpsertSchema } from '@/lib/validation';

function parseCsvLines(csvText: string): string[][] {
  return csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const cols: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (ch === ',' && !inQuotes) {
          cols.push(current.trim());
          current = '';
        } else {
          current += ch;
        }
      }
      cols.push(current.trim());
      return cols;
    });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || (session.role !== 'seller' && session.role !== 'super_admin')) {
    return NextResponse.json({ error: 'Store Admin access required' }, { status: 403 });
  }
  const targetStoreId = session.storeId || getPrimaryStore()?.id;
  if (!targetStoreId) {
    return NextResponse.json({ error: 'Store not found' }, { status: 404 });
  }

  try {
    const body = await req.json();
    const csvText = typeof body?.csv === 'string' ? body.csv : '';
    if (!csvText.trim()) {
      return NextResponse.json({ error: 'CSV content is empty' }, { status: 400 });
    }

    const rows = parseCsvLines(csvText);
    if (rows.length < 2) {
      return NextResponse.json(
        { error: 'CSV must include a header row (partId,price,stockQty,sku,warranty) and at least one data row' },
        { status: 400 }
      );
    }

    const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const idxPart = headers.findIndex((h) => h === 'partid' || h === 'part');
    const idxPrice = headers.findIndex((h) => h === 'price' || h === 'priceinr');
    const idxStock = headers.findIndex((h) => h === 'stockqty' || h === 'stock' || h === 'qty');
    const idxSku = headers.findIndex((h) => h === 'sku');
    const idxWarranty = headers.findIndex((h) => h === 'warranty');

    if (idxPart === -1 || idxPrice === -1 || idxStock === -1) {
      return NextResponse.json(
        { error: 'Missing required CSV columns: partId, price, stockQty' },
        { status: 400 }
      );
    }

    const db = readDb();
    const partIds = new Set(db.parts.map((p) => p.id));

    const validRows: {
      partId: string;
      price: number;
      stockQty: number;
      sku: string;
      warranty: string;
    }[] = [];
    const errors: { row: number; raw: string; message: string }[] = [];

    for (let i = 1; i < rows.length; i++) {
      const cols = rows[i];
      const partId = cols[idxPart] || '';
      const rawPrice = cols[idxPrice] || '';
      const rawStock = cols[idxStock] || '';
      const sku = (idxSku >= 0 && cols[idxSku]) || `CSV-${partId.slice(0, 8).toUpperCase()}`;
      const warranty =
        (idxWarranty >= 0 && cols[idxWarranty]) || '3 Years Manufacturer Warranty';

      if (!partIds.has(partId)) {
        errors.push({
          row: i + 1,
          raw: cols.join(','),
          message: `Unknown partId "${partId}" — not found in global catalog`,
        });
        continue;
      }

      const parsed = inventoryUpsertSchema.safeParse({
        partId,
        price: rawPrice,
        stockQty: rawStock,
        sku,
        warranty,
        isActive: true,
      });

      if (!parsed.success) {
        errors.push({
          row: i + 1,
          raw: cols.join(','),
          message: parsed.error.issues.map((iss) => `${iss.path.join('.')}: ${iss.message}`).join('; '),
        });
        continue;
      }

      validRows.push(parsed.data);
    }

    let importedCount = 0;
    let updatedCount = 0;
    const now = new Date().toISOString();

    if (validRows.length > 0) {
      mutateDb((draft) => {
        for (const row of validRows) {
          const existing = draft.inventory.find(
            (inv) => inv.storeId === targetStoreId && inv.partId === row.partId
          );
          if (existing) {
            existing.price = row.price;
            existing.stockQty = row.stockQty;
            existing.sku = row.sku;
            existing.warranty = row.warranty;
            existing.isActive = true;
            existing.updatedAt = now;
            updatedCount++;
          } else {
            draft.inventory.push({
              id: `inv-${crypto.randomUUID().slice(0, 8)}`,
              storeId: targetStoreId,
              partId: row.partId,
              price: row.price,
              stockQty: row.stockQty,
              sku: row.sku,
              warranty: row.warranty,
              isActive: true,
              updatedAt: now,
            });
            importedCount++;
          }
        }
      });
    }

    return NextResponse.json({
      importedCount,
      updatedCount,
      errorCount: errors.length,
      errors,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to parse CSV upload' }, { status: 500 });
  }
}
