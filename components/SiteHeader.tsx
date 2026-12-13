'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Scale, ShoppingBag, User, Search, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuthStore, useCartStore, useCompareStore } from '@/lib/store';

const links = [
  ['/', 'Home'],
  ['/shop', 'Components'],
  ['/prebuilts', 'Prebuilt PCs'],
  ['/builder', 'PC Builder'],
  ['/find-my-pc', 'Find My PC'],
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const { user, openAuthModal } = useAuthStore();
  const { items, setCartOpen } = useCartStore();
  const { entries, setOpen } = useCompareStore();
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const admin = user && ['seller', 'super_admin'].includes(user.role);
  return (
    <header
      className="site-bar no-print sticky top-0 z-40"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setSearching(false);
          setMenuOpen(false);
        }
      }}
    >
      <div className="site-row">
        <Link
          onClick={() => {
            setMenuOpen(false);
            setSearching(false);
          }}
          href="/"
          className="wordmark"
          aria-label="GamingPcWala home"
        >
          <svg viewBox="0 0 42 36" width="39" fill="currentColor" aria-hidden>
            <path d="M11 2H42L36 10H16L10 26H25L27 21H18L21 14H38L30 34H5L0 27Z" />
          </svg>
          <span>
            Gaming<span>PC</span>Wala
          </span>
        </Link>
        <nav id="main-navigation" data-open={menuOpen} aria-label="Main">
          {links.map(([url, label]) => (
            <Link
              key={url}
              href={url}
              aria-current={pathname === url ? 'page' : undefined}
              onClick={() => {
                setMenuOpen(false);
                setSearching(false);
              }}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="site-actions">
          <button
            aria-label="Search components"
            aria-expanded={searching}
            onClick={() => {
              setMenuOpen(false);
              setSearching(!searching);
            }}
          >
            {searching ? <X /> : <Search />}
          </button>
          {entries.length > 0 && (
            <button
              aria-label={'Compare ' + entries.length + ' items'}
              onClick={() => {
                setMenuOpen(false);
                setOpen(true);
              }}
            >
              <Scale />
              <b>{entries.length}</b>
            </button>
          )}
          <button
            aria-label={'Open shopping cart, ' + count + ' items'}
            onClick={() => {
              setMenuOpen(false);
              setCartOpen(true);
            }}
          >
            <ShoppingBag />
            {count > 0 && <b>{count}</b>}
          </button>
          {user ? (
            <Link
              onClick={() => setMenuOpen(false)}
              href={admin ? '/admin' : '/account'}
              aria-label={admin ? 'Store admin' : 'Account'}
            >
              <User />
              <span>{admin ? 'Admin' : user.name.split(' ')[0]}</span>
            </Link>
          ) : (
            <button
              onClick={() => {
                setMenuOpen(false);
                openAuthModal('login');
              }}
              aria-label="Sign in"
            >
              <User />
              <span>Sign in</span>
            </button>
          )}
          <button
            aria-controls="main-navigation"
            className="menu-button"
            aria-label="Menu"
            aria-expanded={menuOpen}
            onClick={() => {
              setSearching(false);
              setMenuOpen(!menuOpen);
            }}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {searching && (
        <form role="search" action="/shop" className="site-search">
          <input
            autoFocus
            aria-label="Search components"
            required
            name="q"
            maxLength={100}
            placeholder="Search components by name or brand"
          />
          <button>Search</button>
        </form>
      )}
    </header>
  );
}
