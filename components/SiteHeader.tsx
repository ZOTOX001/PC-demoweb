'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Scale, ShoppingBag, User as UserIcon } from 'lucide-react';
import { Button } from '@/components/ui/primitives';
import { useAuthStore, useCartStore, useCompareStore } from '@/lib/store';

export function SiteHeader() {
  const pathname = usePathname();
  const { user, openAuthModal } = useAuthStore();
  const { items, setCartOpen } = useCartStore();
  const { entries, setOpen: setCompareOpen } = useCompareStore();

  const totalCartItems = items.reduce((sum, i) => sum + i.quantity, 0);

  const storeMatch = pathname?.match(/^\/store\/([^/]+)/);
  const activeSlug = storeMatch ? storeMatch[1] : 'gamingpcwala';

  return (
    <header className="no-print sticky top-0 z-40 h-16 border-b border-[#22252C] bg-[#0B0B0D]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element brand wordmark */}
        <Link
          href="/"
          className="font-display text-lg font-bold tracking-tight text-[#F1F3F5] whitespace-nowrap shrink-0"
        >
          GamingPcWala
        </Link>

        {/* Zone 2: 4–5 clean single-line text links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9A9FA8]">
          <Link
            href="/store/gamingpcwala"
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#F1F3F5] ${
              pathname === '/store/gamingpcwala'
                ? 'text-[#F1F3F5] underline underline-offset-8 decoration-2 decoration-[#C81E2B]'
                : ''
            }`}
          >
            Flagship
          </Link>
          <Link
            href="/"
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#F1F3F5] ${
              pathname === '/'
                ? 'text-[#F1F3F5] underline underline-offset-8 decoration-2 decoration-[#C81E2B]'
                : ''
            }`}
          >
            Stores
          </Link>
          <Link
            href={`/store/${activeSlug}/builder`}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#F1F3F5] ${
              pathname?.includes('/builder')
                ? 'text-[#F1F3F5] underline underline-offset-8 decoration-2 decoration-[#C81E2B]'
                : ''
            }`}
          >
            PC Builder
          </Link>
          <Link
            href={`/store/${activeSlug}/find-my-pc`}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#F1F3F5] ${
              pathname?.includes('/find-my-pc')
                ? 'text-[#F1F3F5] underline underline-offset-8 decoration-2 decoration-[#C81E2B]'
                : ''
            }`}
          >
            Find My PC
          </Link>
          {user?.role === 'seller' && (
            <Link
              href="/seller"
              className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#F1F3F5] ${
                pathname?.startsWith('/seller')
                  ? 'text-[#F1F3F5] underline underline-offset-8 decoration-2 decoration-[#C81E2B]'
                  : ''
              }`}
            >
              Seller Desk
            </Link>
          )}
          {user?.role === 'super_admin' && (
            <Link
              href="/admin"
              className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#F1F3F5] ${
                pathname?.startsWith('/admin')
                  ? 'text-[#F1F3F5] underline underline-offset-8 decoration-2 decoration-[#C81E2B]'
                  : ''
              }`}
            >
              Admin
            </Link>
          )}
          {user && (
            <Link
              href="/account"
              className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#F1F3F5] ${
                pathname?.startsWith('/account')
                  ? 'text-[#F1F3F5] underline underline-offset-8 decoration-2 decoration-[#C81E2B]'
                  : ''
              }`}
            >
              Account
            </Link>
          )}
        </nav>

        {/* Zone 3: Compact utility triggers + 1 primary CTA */}
        <div className="flex items-center gap-2 shrink-0">
          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              aria-label="Open product comparison"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#262930] bg-[#131417] px-3 text-xs font-medium text-[#D4D7DD] hover:border-[#3A3E49] hover:text-[#F1F3F5] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Scale className="h-3.5 w-3.5 text-[#9A9FA8]" />
              <span className="font-mono tabular-nums">{entries.length}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label="Open shopping cart"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#262930] bg-[#131417] px-3 text-xs font-medium text-[#F1F3F5] hover:border-[#3A3E49] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-[#D4D7DD]" />
            <span className="font-mono tabular-nums">{totalCartItems}</span>
          </button>

          {user ? (
            <Link
              href={
                user.role === 'super_admin'
                  ? '/admin'
                  : user.role === 'seller'
                    ? '/seller'
                    : '/account'
              }
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#2F333C] bg-[#1A1C21] px-3.5 text-xs font-medium text-[#F1F3F5] hover:bg-[#23262E] transition-colors whitespace-nowrap shrink-0"
            >
              <UserIcon className="h-3.5 w-3.5 text-[#D4D7DD]" />
              <span className="max-w-[110px] truncate">{user.name.split(' ')[0]}</span>
            </Link>
          ) : (
            <Button size="sm" variant="primary" onClick={() => openAuthModal('login')}>
              Sign In
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
