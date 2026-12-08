'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Scale, Shield, ShoppingBag, User as UserIcon } from 'lucide-react';
import { Button } from '@/components/ui/primitives';
import { useAuthStore, useCartStore, useCompareStore } from '@/lib/store';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/shop', label: 'Shop' },
  { href: '/prebuilts', label: 'Prebuilt PCs' },
  { href: '/builder', label: 'PC Builder' },
  { href: '/find-my-pc', label: 'Find My PC' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { user, openAuthModal } = useAuthStore();
  const { items, setCartOpen } = useCartStore();
  const { entries, setOpen: setCompareOpen } = useCompareStore();

  const totalCartItems = items.reduce((sum, i) => sum + i.quantity, 0);
  const isAdmin = user?.role === 'super_admin' || user?.role === 'seller';

  function isActive(href: string) {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname?.startsWith(`${href}/`);
  }

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#22252C] bg-[#0B0B0D]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element brand wordmark */}
        <Link
          href="/"
          className="font-display text-lg font-bold tracking-tight text-[#F1F3F5] whitespace-nowrap shrink-0"
        >
          GamingPcWala
        </Link>

        {/* Zone 2: Exact 5 single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9A9FA8]"
        >
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#F1F3F5] ${
                isActive(link.href)
                  ? 'text-[#F1F3F5] underline underline-offset-8 decoration-2 decoration-[#C81E2B]'
                  : ''
              }`}
            >
              {link.label}
            </Link>
          ))}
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
              href={isAdmin ? '/admin' : '/account'}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#2F333C] bg-[#1A1C21] px-3.5 text-xs font-medium text-[#F1F3F5] hover:bg-[#23262E] transition-colors whitespace-nowrap shrink-0"
            >
              {isAdmin ? (
                <Shield className="h-3.5 w-3.5 text-[#EF4444]" />
              ) : (
                <UserIcon className="h-3.5 w-3.5 text-[#D4D7DD]" />
              )}
              <span className="max-w-[110px] truncate">
                {isAdmin ? 'Store Admin' : user.name.split(' ')[0]}
              </span>
            </Link>
          ) : (
            <Button size="sm" variant="primary" onClick={() => openAuthModal('login')}>
              Sign In
            </Button>
          )}
        </div>
      </div>

      {/* Mobile horizontal navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-5 overflow-x-auto border-t border-[#1C1F26] px-4 py-2.5 text-xs font-medium text-[#9A9FA8]"
      >
        {NAV_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`whitespace-nowrap shrink-0 transition-colors ${
              isActive(link.href) ? 'text-[#F1F3F5] font-semibold' : 'hover:text-[#F1F3F5]'
            }`}
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
