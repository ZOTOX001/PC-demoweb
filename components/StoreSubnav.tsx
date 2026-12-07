'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Store } from '@/lib/types';

export function StoreSubnav({ store }: { store: Store }) {
  const pathname = usePathname();
  const base = `/store/${store.slug}`;

  const tabs = [
    { label: 'Store Catalog', href: base, active: pathname === base },
    {
      label: 'Custom PC Builder',
      href: `${base}/builder`,
      active: pathname?.startsWith(`${base}/builder`),
    },
    {
      label: 'Find My PC',
      href: `${base}/find-my-pc`,
      active: pathname?.startsWith(`${base}/find-my-pc`),
    },
    {
      label: 'Checkout',
      href: `${base}/checkout`,
      active: pathname?.startsWith(`${base}/checkout`),
    },
  ];

  return (
    <div className="no-print border-b border-[#22252C] bg-[#0F1013]">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8E94A0]">
          <Link href={base} className="font-display text-sm font-semibold text-[#F1F3F5]">
            {store.name}
          </Link>
          <span aria-hidden="true">·</span>
          <span className="text-[#D4D7DD]">{store.city}</span>
          <span aria-hidden="true">·</span>
          <span>{store.workingHours}</span>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[#22252C] bg-[#131417] p-1">
          {tabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                tab.active
                  ? 'bg-[#C81E2B] text-white'
                  : 'text-[#9A9FA8] hover:bg-[#1A1C21] hover:text-[#F1F3F5]'
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
