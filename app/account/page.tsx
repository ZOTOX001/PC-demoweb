import { AccountWorkspace } from '@/components/AccountWorkspace';
import { readDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default function AccountPage() {
  const db = readDb();
  return <AccountWorkspace stores={db.stores} />;
}
