import Link from 'next/link';
import { Clock, MapPin, MessageCircle, Phone, ShieldCheck, Truck } from 'lucide-react';
import { Store } from '@/lib/types';
import { buildWhatsAppUrl, DEFAULT_PHONE_DISPLAY, DEFAULT_SECONDARY_PHONE, getPhoneHref } from '@/lib/whatsapp';

export function SiteFooter({ store }: { store?: Store | null }) {
  const primaryPhone = store?.phone || DEFAULT_PHONE_DISPLAY;
  const secondaryPhone = store?.secondaryPhone || DEFAULT_SECONDARY_PHONE;
  const address =
    store?.address ||
    'G-8, Ground Floor, Kusal Bazar, 33-34 Nehru Place, New Delhi, Delhi 110019';
  const workingHours = store?.workingHours || 'Mon–Sat · 10:30 AM – 8:00 PM IST';
  const gstNumber = store?.gstNumber || '07AABCG4821K1Z5';

  const waHref = buildWhatsAppUrl(
    'Hi GamingPcWala, I want to inquire about a custom gaming PC / components and home delivery.',
    store
  );

  return (
    <footer className="no-print mt-20 border-t border-[#22252C] bg-[#0F1013]">
      <div className="mx-auto max-w-[1360px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand & Nehru Place Showroom */}
          <div className="space-y-4 md:col-span-5">
            <Link
              href="/"
              className="font-display text-xl font-bold tracking-tight text-[#F1F3F5]"
            >
              GamingPcWala
            </Link>
            <p className="max-w-md text-sm leading-relaxed text-[#9A9FA8]">
              Bespoke gaming rigs, creator workstations, and genuine boxed hardware built and
              stress-tested at our Nehru Place showroom with insured pan-India doorstep delivery.
            </p>
            <div className="space-y-2 pt-1 text-xs text-[#9A9FA8]">
              <p className="flex items-start gap-2 text-[#D4D7DD]">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
                <span>{address}</span>
              </p>
              <p className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#8E94A0]" />
                <span>{workingHours}</span>
              </p>
              <p className="flex items-center gap-2">
                <Truck className="h-3.5 w-3.5 shrink-0 text-[#8E94A0]" />
                <span>Pan-India Insured Air & Surface Home Delivery · Delhi NCR Same-Day</span>
              </p>
            </div>
          </div>

          {/* Store Navigation */}
          <div className="md:col-span-3">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E94A0]">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#9A9FA8]">
              <li>
                <Link href="/shop" className="hover:text-[#F1F3F5] transition-colors">
                  Shop PC Components
                </Link>
              </li>
              <li>
                <Link href="/prebuilts" className="hover:text-[#F1F3F5] transition-colors">
                  Signature Prebuilt PCs
                </Link>
              </li>
              <li>
                <Link href="/builder" className="hover:text-[#F1F3F5] transition-colors">
                  Custom PC Builder
                </Link>
              </li>
              <li>
                <Link href="/find-my-pc" className="hover:text-[#F1F3F5] transition-colors">
                  Find My PC Advisor
                </Link>
              </li>
              <li>
                <Link href="/account" className="hover:text-[#F1F3F5] transition-colors">
                  Track Orders & Bookings
                </Link>
              </li>
            </ul>
          </div>

          {/* Direct Call & WhatsApp Quote Desk */}
          <div className="md:col-span-4">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E94A0]">
              Instant Build Quotes & Support
            </h3>
            <p className="mt-3 text-xs leading-relaxed text-[#9A9FA8]">
              Need live component pricing, a custom build quotation, or pan-India home delivery
              confirmation? Talk directly with our Nehru Place build engineers.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#C81E2B] px-4 text-xs font-medium text-white hover:bg-[#AE1925] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp Quote
              </a>
              <a
                href={getPhoneHref(primaryPhone)}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#262930] bg-[#131417] px-4 text-xs font-medium text-[#F1F3F5] hover:border-[#3A3E48] hover:bg-[#1A1C21] transition-colors whitespace-nowrap font-mono tabular-nums"
              >
                <Phone className="h-3.5 w-3.5 text-[#EF4444]" />
                {primaryPhone}
              </a>
            </div>
            {secondaryPhone && (
              <p className="mt-2.5 text-xs text-[#8E94A0]">
                Alternate Desk:{' '}
                <a
                  href={getPhoneHref(secondaryPhone)}
                  className="font-mono tabular-nums text-[#D4D7DD] hover:text-[#F1F3F5]"
                >
                  {secondaryPhone}
                </a>
              </p>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#22252C] pt-6 text-xs text-[#8E94A0]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>© {new Date().getFullYear()} GamingPcWala · All prices in INR</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[#9A9FA8]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              GST Invoiced ({gstNumber})
            </span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/checkout" className="hover:text-[#F1F3F5] transition-colors">
              Checkout
            </Link>
            <Link href="/admin" className="hover:text-[#F1F3F5] transition-colors">
              Store Admin
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
