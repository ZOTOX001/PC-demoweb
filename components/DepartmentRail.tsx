'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Home, Menu, Monitor, SlidersHorizontal, Fan, PcCase, MonitorSmartphone, Ear, Headphones, HardDrive, Gamepad2, CircuitBoard, Disc3, AudioLines, Keyboard, Laptop, Wind, Cpu, MemoryStick, Plug, Mouse, ShoppingCart, Wrench, Compass, MapPin, Star } from 'lucide-react';
import { useCartStore } from '@/lib/store';

const departments = [
  { name:'Pre-built PCs', icon:Monitor, href:'/prebuilts' },
  { name:'Processors', icon:Cpu, href:'/#collection-cpu' },
  { name:'Graphics cards', icon:CircuitBoard, href:'/#collection-gpu' },
  { name:'Motherboards', icon:CircuitBoard, href:'/shop?category=motherboard' },
  { name:'RAM memory', icon:MemoryStick, href:'/shop?category=ram' },
  { name:'SSD storage', icon:HardDrive, href:'/shop?category=storage' },
  { name:'Computer coolers', icon:Fan, href:'/shop?category=cooler' },
  { name:'Computer cabinets', icon:PcCase, href:'/#collection-case' },
  { name:'Power supplies', icon:Plug, href:'/shop?category=psu' },
  { name:'Monitors & peripherals', icon:Mouse, href:'/shop?category=peripheral' },
  { name:'Desktop computers', icon:MonitorSmartphone, href:'/prebuilts' },
  { name:'Keyboards', icon:Keyboard, href:'/shop?q=keyboard' },
  { name:'Hard disk drives', icon:Disc3, href:'/shop?q=HDD' },
  { name:'Audio mixers', icon:SlidersHorizontal, href:'/shop?q=audio+mixer' },
  { name:'Earbuds', icon:Ear, href:'/shop?q=earbuds' },
  { name:'Earphones', icon:AudioLines, href:'/shop?q=earphone' },
  { name:'External hard disks', icon:HardDrive, href:'/shop?q=external' },
  { name:'Gaming consoles', icon:Gamepad2, href:'/shop?q=console' },
  { name:'Headphone stands', icon:Headphones, href:'/shop?q=headphone+stand' },
  { name:'Headphones', icon:Headphones, href:'/shop?q=headphones' },
  { name:'Laptops', icon:Laptop, href:'/shop?q=laptop' },
  { name:'Laptop coolers', icon:Wind, href:'/shop?q=laptop+cooler' },
];
const shortcuts = [
  { name:'Showroom & directions', icon:MapPin, href:'/#visit-store' },
  { name:'Customer reviews', icon:Star, href:'/#store-reviews' },
];

export function DepartmentRail({ docked }: { docked: boolean }) {
  const [open,setOpen] = useState(false);
  const rail = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const openCart = useCartStore(s => s.setCartOpen);
  useEffect(() => {
    const showCategories = (event: Event) => {
      setOpen(true);
      if (!(event instanceof CustomEvent && event.detail?.hover)) {
        requestAnimationFrame(() => rail.current?.querySelector<HTMLAnchorElement>('a')?.focus({ preventScroll: true }));
      }
    };
    window.addEventListener('store:open-categories', showCategories);
    return () => window.removeEventListener('store:open-categories', showCategories);
  }, []);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!rail.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown',outside);
    return () => document.removeEventListener('pointerdown',outside);
  },[open]);
  return <nav ref={rail} className="department-rail no-print" data-open={open} data-docked={docked} aria-label="Store departments"
    onPointerEnter={e => { if(docked && e.pointerType==='mouse') setOpen(true); }}
    onPointerLeave={e => { if(e.pointerType==='mouse') setOpen(false); }}
    onBlur={e => { if(!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    onKeyDown={e => { if(e.key==='Escape'){document.getElementById('hero-category-toggle')?.focus();setOpen(false);} }}>
    <button ref={toggle} className="rail-menu" aria-label="All categories" aria-expanded={open} aria-controls="rail-links" onClick={() => setOpen(!open)}><Menu/><span>All categories</span></button>
    <div id="rail-links" onFocus={() => setOpen(true)}>
      {[...shortcuts,...departments].map(({name,icon:Icon,href}) => <Link key={name} prefetch={false} href={href} aria-label={name} onClick={() => setOpen(false)}><Icon/><span>{name}</span></Link>)}
      <button aria-label="Open quote basket" onClick={() => {setOpen(false);openCart(true);}}><ShoppingCart/><span>Open quote basket</span></button>
    </div>
  </nav>;
}
