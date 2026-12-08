import type { Metadata } from 'next';
import { CheckoutView } from '@/components/CheckoutView';
import { getPrimaryStore, readDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Checkout | GamingPcWala',
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  const db = readDb();
  const store = getPrimaryStore() || db.stores[0];
  return <CheckoutView store={store} />;
}
