'use client';

import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { HardwareImage } from './HardwareImage';
import { formatINR } from '@/lib/format';
import type { CategorySummaryCard } from './HomeHub';

export function CategoryShelf({ categories }: { categories: CategorySummaryCard[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const shelf = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!shelf.current?.contains(event.target as Node)) setOpen(null);
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);
  return <div className="department-shelf" ref={shelf} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(null); }}>
    {categories.filter(cat => cat.count).map(cat => <div className="department" key={cat.category}
      onPointerEnter={event => { if (event.pointerType === 'mouse') setOpen(cat.category); }}
      onPointerLeave={event => { if (event.pointerType === 'mouse' && !event.currentTarget.contains(document.activeElement)) setOpen(null); }}
      onKeyDown={event => { if (event.key === 'Escape') { event.currentTarget.querySelector('button')?.focus(); setOpen(null); } }}>
      <button aria-expanded={open === cat.category} aria-controls={'dept-' + cat.category}
        onClick={event => setOpen(current => event.detail && matchMedia('(hover:hover)').matches ? cat.category : current === cat.category ? null : cat.category)}>
        <span className="department-image"><HardwareImage category={cat.category} alt="" /></span>
        <span>{cat.label}</span><ChevronDown size={13} />
      </button>
      <div className="department-flyout" id={'dept-' + cat.category} hidden={open !== cat.category}>
        <strong>{cat.label}</strong><small>{cat.count} in stock · From {formatINR(cat.startingPrice)}</small>
        {cat.preview.map(part => <Link key={part.id} href={'/product/' + part.id}>{part.model}<b>{formatINR(part.price)}</b></Link>)}
        <Link className="browse-department" href={'/shop?category=' + cat.category}>Shop all {cat.label.toLowerCase()} →</Link>
      </div>
    </div>)}
  </div>;
}
