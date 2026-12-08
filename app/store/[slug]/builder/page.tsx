import { redirect } from 'next/navigation';

export default async function LegacyStoreBuilderPage({
  searchParams,
}: {
  searchParams: Promise<{ share?: string }>;
}) {
  const { share } = await searchParams;
  redirect(share ? `/builder?share=${encodeURIComponent(share)}` : '/builder');
}
