'use client';

import { Toaster } from 'sonner';
import { AuthModal } from '@/components/AuthModal';
import { CartDrawer } from '@/components/CartDrawer';
import { CompareDrawer } from '@/components/CompareDrawer';
import { TooltipProvider } from '@/components/ui/primitives';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider>
      {children}
      <AuthModal />
      <CartDrawer />
      <CompareDrawer />
      <Toaster theme="dark" position="bottom-right" richColors closeButton />
    </TooltipProvider>
  );
}
