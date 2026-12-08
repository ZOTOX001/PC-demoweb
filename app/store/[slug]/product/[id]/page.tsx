import { redirect } from 'next/navigation';

export default async function LegacyStoreProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const { id } = await params;
  const { type } = await searchParams;
  redirect(type ? `/product/${encodeURIComponent(id)}?type=${encodeURIComponent(type)}` : `/product/${encodeURIComponent(id)}`);
}
