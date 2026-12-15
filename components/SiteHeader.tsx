'use client';

import { BrandMark } from './BrandMark';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Scale, ShoppingBag, User, Search, Menu, X, Wrench } from 'lucide-react';
import { useState } from 'react';
import { useAuthStore, useCartStore, useCompareStore } from '@/lib/store';

import { storefrontLinks } from '@/lib/storefront-links';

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
      <div className="store-strip"><div className="shell"><span>Demo storefront</span><Link href="/account">Track an order <span aria-hidden>↗</span></Link></div></div>
      <div className="site-row">
        <Link
          onClick={() => {
            setMenuOpen(false);
            setSearching(false);
          }}
          href="/"
          aria-label="[Your Brand] demo home"
        >
          <BrandMark />
        </Link>
        <form role="search" action="/shop" className="desktop-search">
          <input aria-label="Search the catalogue" name="q" required maxLength={100} placeholder="Search graphics cards, processors, and more" />
          <button aria-label="Search catalogue"><Search size={19} /></button>
        </form>
        <nav id="main-navigation" data-open={menuOpen} aria-label="Main" className={pathname === '/' ? 'home-header-navigation' : undefined}>
          {storefrontLinks.map(([url, label]) => (
            <Link
              key={url}
              href={url}
              className={url === '/builder' ? 'builder-nav-link' : undefined}
              aria-current={pathname === url ? 'page' : undefined}
              onClick={() => {
                setMenuOpen(false);
                setSearching(false);
              }}
            >
              {url === '/builder' ? <><Wrench size={15} aria-hidden="true"/><span>{label}</span><small>Start building</small></> : label}
            </Link>
          ))}
        </nav>
        <div className="site-actions">
          <button
            className="mobile-search-toggle"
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
          {pathname !== '/' && <button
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
          </button>}
        </div>
      </div>
      {pathname === '/' && <nav className="hero-shortcuts" aria-label="Store sections">
        <button className="hero-category-toggle" type="button" aria-label="Open all categories" aria-controls="rail-links" onClick={() => window.dispatchEvent(new Event('store:open-categories'))}><Menu size={18}/></button>
        <div className="hero-shortcut-links">
          {storefrontLinks.map(([url,label])=><Link key={url} href={url} className={url === '/builder' ? 'builder-nav-link' : undefined} aria-current={url === '/' ? 'page' : undefined}>
            {url === '/builder' ? <><Wrench size={15} aria-hidden="true"/><span>{label}</span><small>Start building</small></> : label}
          </Link>)}
        </div>
        <span className="hero-trust-label">Trusted Brands &amp; Genuine Products</span>
      </nav>}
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
