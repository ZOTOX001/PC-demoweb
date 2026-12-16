import { ContactLink } from './ContactLink';
import { BrandMark } from './BrandMark';
import Link from 'next/link';
import { Clock, MapPin, MessageCircle, Phone, ShieldCheck, Truck } from 'lucide-react';
import { Store } from '@/lib/types';
import {
  buildWhatsAppUrl,
  getPhoneHref,
} from '@/lib/whatsapp';

export function SiteFooter({ store }: { store?: Store | null }) {
  const primaryPhone = store?.phone;
  const secondaryPhone = store?.secondaryPhone;
  const address = store?.address || 'Store showroom';
  const workingHours = store?.workingHours || 'Mon–Sat · 10:30 AM – 8:00 PM IST';
  const gstNumber = store?.gstNumber;

  const waHref = buildWhatsAppUrl(
    'Hello, I want to inquire about a custom gaming PC / components and home delivery.',
    store
  );

  return (
    <footer className="no-print mt-20 border-t border-[var(--line)] bg-[var(--rail)]">
      <div className="mx-auto max-w-[1360px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand & Showroom */}
          <div className="space-y-4 md:col-span-5">
            <Link
              href="/"
              className="font-display text-xl font-semibold tracking-tight text-[var(--text)]"
            >
              <BrandMark />
            </Link>
            <p className="max-w-md text-sm leading-relaxed text-[var(--muted)]">
              Visit our workshop for custom PCs, component upgrades and help choosing
              parts.
            </p>
            <div className="space-y-2 pt-1 text-xs text-[var(--muted)]">
              <p className="flex items-start gap-2 text-[#D4D7DD]">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                <span>{address}</span>
              </p>
              <p className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                <span>{workingHours}</span>
              </p>
              <p className="flex items-center gap-2">
                <Truck className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                <span>Insured delivery across India</span>
              </p>
            </div>
          </div>

          {/* Store Navigation */}
          <div className="md:col-span-3">
            <h3 className="font-mono text-xs font-semibold  text-[var(--muted)]">Explore</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--muted)]">
              <li>
                <Link href="/shop" className="hover:text-[var(--text)] transition-colors">
                  Shop PC Components
                </Link>
              </li>
              <li>
                <Link href="/prebuilts" className="hover:text-[var(--text)] transition-colors">
                  Signature Prebuilt PCs
                </Link>
              </li>
              <li>
                <Link href="/builder" className="hover:text-[var(--text)] transition-colors">
                  Custom PC Builder
                </Link>
              </li>
              <li>
                <Link href="/find-my-pc" className="hover:text-[var(--text)] transition-colors">
                  Find My PC Advisor
                </Link>
              </li>
              <li>
                <Link href="/account" className="hover:text-[var(--text)] transition-colors">
                  Track Orders & Bookings
                </Link>
              </li>
            </ul>
          </div>

          {/* Direct Call & WhatsApp Quote Desk */}
          <div className="md:col-span-4">
            <h3 className="font-mono text-xs font-semibold  text-[var(--muted)]">
              Instant Build Quotes & Support
            </h3>
            <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">
              {waHref || primaryPhone
                ? 'Contact the build team for current pricing and delivery estimates.'
                : 'Choose your parts and get an itemized estimate for your build.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {!waHref && !primaryPhone && (
                <Link href="/builder" className="text-sm underline underline-offset-4">
                  Get a build estimate
                </Link>
              )}
              <ContactLink
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#C81E2B] px-4 text-xs font-medium text-white hover:bg-[#AE1925] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp Quote
              </ContactLink>
              <ContactLink
                href={getPhoneHref(primaryPhone)}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#262930] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--text)] hover:border-[#3A3E48] hover:bg-[#1A1C21] transition-colors whitespace-nowrap font-mono tabular-nums"
              >
                <Phone className="h-3.5 w-3.5 text-[var(--accent)]" />
                {primaryPhone}
              </ContactLink>
            </div>
            {secondaryPhone && (
              <p className="mt-2.5 text-xs text-[var(--muted)]">
                Alternate Desk:{' '}
                <ContactLink
                  href={getPhoneHref(secondaryPhone)}
                  className="font-mono tabular-nums text-[#D4D7DD] hover:text-[var(--text)]"
                >
                  {secondaryPhone}
                </ContactLink>
              </p>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--line)] pt-6 text-xs text-[var(--muted)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>© {new Date().getFullYear()} Brand Name · All prices in INR</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[var(--muted)]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              GST invoiced{gstNumber && ` (${gstNumber})`}
            </span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/quote" className="hover:text-[var(--text)] transition-colors">
              Request a Quote
            </Link>
            <Link href="/admin" className="hover:text-[var(--text)] transition-colors">
              Store Admin
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
