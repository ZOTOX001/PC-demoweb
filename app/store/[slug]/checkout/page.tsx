import { notFound } from 'next/navigation';
import { CheckoutView } from '@/components/CheckoutView';
import { getStoreBySlug } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function StoreCheckoutPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = getStoreBySlug(slug);
  if (!store || store.status !== 'active') notFound();
  return <CheckoutView store={store} />;
}
