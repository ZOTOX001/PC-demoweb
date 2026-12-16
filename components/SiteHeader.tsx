'use client';

import { BrandMark } from './BrandMark';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Scale, ShoppingBag, User, Search, Menu, X, Home, Wrench, Compass, Cpu, FileText, Monitor, BookOpen, Tags } from 'lucide-react';
import { useState } from 'react';
import { useAuthStore, useCartStore, useCompareStore } from '@/lib/store';

import { storefrontLinks } from '@/lib/storefront-links';

export function SiteHeader() {
  const pathname = usePathname();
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
        }
      }}
    >
      <div className="store-strip"><div className="shell"><span>Demo storefront</span><Link href="/account">Track an order <span aria-hidden>↗</span></Link></div></div>
      <div className="site-row">
        <Link
          onClick={() => {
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
        <div className="site-actions">
          <button
            className="mobile-search-toggle"
            aria-label="Search components"
            aria-expanded={searching}
            onClick={() => {
              setSearching(!searching);
            }}
          >
            {searching ? <X /> : <Search />}
          </button>
          {entries.length > 0 && (
            <button
              aria-label={'Compare ' + entries.length + ' items'}
              onClick={() => {
                setOpen(true);
              }}
            >
              <Scale />
              <b>{entries.length}</b>
            </button>
          )}
          <button
            aria-label={'Open quotation basket, ' + count + ' items'}
            onClick={() => {
              setCartOpen(true);
            }}
          >
            <ShoppingBag />
            {count > 0 && <b>{count}</b>}
          </button>
          {user ? (
            <Link
              href={admin ? '/admin' : '/account'}
              aria-label={admin ? 'Store admin' : 'Account'}
            >
              <User />
              <span>{admin ? 'Admin' : user.name.split(' ')[0]}</span>
            </Link>
          ) : (
            <button
              onClick={() => {
                openAuthModal('login');
              }}
              aria-label="Sign in"
            >
              <User />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </div>
      <nav className="hero-shortcuts" aria-label="Store sections">
        <button id="hero-category-toggle" className="hero-category-toggle" type="button" aria-label="Open all categories" aria-controls="rail-links" onPointerEnter={event => { if (event.pointerType === 'mouse') window.dispatchEvent(new CustomEvent('store:open-categories', { detail: { hover: true } })); }} onClick={() => window.dispatchEvent(new Event('store:open-categories'))}><Menu size={18}/></button>
        <div className="hero-shortcut-links">
          {storefrontLinks.map(([url,label])=><Link key={url} href={url} className="nav-feature-link" aria-current={pathname === url ? 'page' : undefined}>
            {url === '/' && <Home size={14} aria-hidden="true" />}
            {url === '/shop' && <Cpu size={14} aria-hidden="true" />}
            {url === '/builder' && <Wrench size={14} aria-hidden="true" />}
            {url === '/quote' && <FileText size={14} aria-hidden="true" />}
            {url === '/find-my-pc' && <Compass size={14} aria-hidden="true" />}
            {url === '/prebuilts' && <Monitor size={14} aria-hidden="true" />}
            {url === '/#blog' && <BookOpen size={14} aria-hidden="true" />}
            {url === '/#brands' && <Tags size={14} aria-hidden="true" />}
            {label}
          </Link>)}
        </div>
        <span className="hero-trust-label">Trusted Brands &amp; Genuine Products</span>
      </nav>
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
