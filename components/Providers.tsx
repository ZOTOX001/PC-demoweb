'use client';

import { DepartmentRail } from './DepartmentRail';
import { StoreTools } from './StoreTools';
import { Toaster } from 'sonner';
import { AuthModal } from '@/components/AuthModal';
import { CartDrawer } from '@/components/CartDrawer';
import { CompareDrawer } from '@/components/CompareDrawer';
import { TooltipProvider } from '@/components/ui/primitives';
import type { Store } from '@/lib/types';
import { usePathname } from 'next/navigation';

export function Providers({ children, stores }: { children: React.ReactNode; stores: Store[] }) {
  const pathname = usePathname();
  return (
    <TooltipProvider>
      {children}
      <DepartmentRail key={pathname} docked={pathname === '/'} />
      <StoreTools store={stores.find(store => store.slug === "demo-store") ?? stores[0]} />
      <AuthModal />
      <CartDrawer stores={stores} />
      <CompareDrawer />
      <Toaster theme="dark" position="bottom-right" richColors closeButton />
    </TooltipProvider>
  );
}
