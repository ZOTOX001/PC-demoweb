'use client';

import { DepartmentRail } from './DepartmentRail';
import { StoreTools } from './StoreTools';
import { Toaster } from 'sonner';
import { AuthModal } from '@/components/AuthModal';
import { CartDrawer } from '@/components/CartDrawer';
import { CompareDrawer } from '@/components/CompareDrawer';
import { TooltipProvider } from '@/components/ui/primitives';
import { usePathname } from 'next/navigation';

export function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <TooltipProvider>
      {children}
      {pathname === '/' && <DepartmentRail />}
      <StoreTools />
      <AuthModal />
      <CartDrawer />
      <CompareDrawer />
      <Toaster theme="dark" position="bottom-right" richColors closeButton />
    </TooltipProvider>
  );
}
