import type { Metadata } from 'next';
import { StoreAdminPortal } from '@/components/StoreAdminPortal';

export const metadata: Metadata = {
  title: 'Store Admin | GamingPcWala',
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <StoreAdminPortal />;
}
