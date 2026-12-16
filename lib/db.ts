import fs from 'fs';
import path from 'path';
import { createSeedDatabase } from './seed-data';
import { DatabaseSchema, Store, StorePartItem } from './types';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'gamingpcwala-db.json');

const globalForDb = globalThis as unknown as {
  __gpwDbCache?: DatabaseSchema;
};

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function writeAtomic(data: DatabaseSchema) {
  ensureDataDir();
  const tempFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempFile, DB_FILE);
}

export function readDb(): DatabaseSchema {
  if (globalForDb.__gpwDbCache) {
    return globalForDb.__gpwDbCache;
  }

  ensureDataDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (parsed && Array.isArray(parsed.stores) && Array.isArray(parsed.parts)) {
        globalForDb.__gpwDbCache = parsed;
        return parsed;
      }
    } catch {
      // Fall through and re-seed if file is corrupt
    }
  }

  const seeded = createSeedDatabase();
  writeAtomic(seeded);
  globalForDb.__gpwDbCache = seeded;
  return seeded;
}

export function mutateDb<T>(mutator: (db: DatabaseSchema) => T): T {
  const db = readDb();
  const result = mutator(db);
  writeAtomic(db);
  globalForDb.__gpwDbCache = db;
  return result;
}

export function resetSeedDb(): DatabaseSchema {
  const seeded = createSeedDatabase();
  writeAtomic(seeded);
  globalForDb.__gpwDbCache = seeded;
  return seeded;
}

export function withBusinessWhatsApp(store: Store): Store {
  const fallback = store.slug === 'demo-store' ? process.env.BUSINESS_WHATSAPP_NUMBER : undefined;
  return { ...store, whatsappNumber: store.whatsappNumber || fallback || '' };
}

// Single-brand store repository helpers
export function getPrimaryStore() {
  const db = readDb();
  const store = db.stores.find((s) => s.slug === 'demo-store') || db.stores[0];
  return store && withBusinessWhatsApp(store);
}

export function getStoreBySlug(slug: string) {
  const db = readDb();
  const normalized = slug === 'apex-silicon' ? 'demo-store' : slug;
  return db.stores.find((s) => s.slug === normalized) || db.stores[0] || null;
}

export function getStoreById(storeId: string) {
  const db = readDb();
  return db.stores.find((s) => s.id === storeId) || db.stores[0] || null;
}

export function getStoreInventoryJoined(
  storeId: string,
  options?: { onlyActive?: boolean; onlyInStock?: boolean }
): StorePartItem[] {
  const db = readDb();
  const partsById = new Map(db.parts.map((p) => [p.id, p]));
  const items: StorePartItem[] = [];

  for (const inv of db.inventory) {
    if (inv.storeId !== storeId) continue;
    if (options?.onlyActive && !inv.isActive) continue;
    if (options?.onlyInStock && inv.stockQty <= 0) continue;
    const part = partsById.get(inv.partId);
    if (!part) continue;
    items.push({ inventory: inv, part });
  }
  return items;
}

export function getStorePrebuilts(storeId: string, onlyActive = false) {
  const db = readDb();
  return db.prebuilts.filter(
    (pb) => pb.storeId === storeId && (!onlyActive || pb.isActive)
  );
}

export function getStoreOrders(storeId: string) {
  const db = readDb();
  return db.orders
    .filter((o) => o.storeId === storeId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getStoreBookings(storeId: string) {
  const db = readDb();
  return db.bookings
    .filter((b) => b.storeId === storeId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
