'use client';

import { ContactLink } from './ContactLink';
import Link from 'next/link';
import { useState } from 'react';
import { CheckCircle2, MapPin, MessageCircle, Phone, Store as StoreIcon, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Dialog, DialogContent, Input, Textarea } from '@/components/ui/primitives';
import { formatINR } from '@/lib/format';
import { authHeaders, useAuthStore } from '@/lib/store';
import { Booking, Store } from '@/lib/types';
import { buildWhatsAppUrl, getPhoneHref } from '@/lib/whatsapp';

interface DirectBookingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  store: Store;
  itemTitle: string;
  buildSummary: string;
  partIds: string[];
  estimatedTotal: number;
  prebuiltId?: string;
  defaultNotes?: string;
}

export function DirectBookingDialog({
  open,
  onOpenChange,
  store,
  itemTitle,
  buildSummary,
  partIds,
  estimatedTotal,
  prebuiltId,
  defaultNotes = '',
}: DirectBookingDialogProps) {
  const { user } = useAuthStore();

  const [fulfilmentType, setFulfilmentType] = useState<'delivery' | 'pickup'>('delivery');
  const [customerName, setCustomerName] = useState(() => user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(() => user?.phone || '');
  const [customerEmail, setCustomerEmail] = useState(() => user?.email || '');
  const [deliveryAddress, setDeliveryAddress] = useState(() => {
    const a = user?.addresses?.[0];
    return a ? `${a.line1}, ${a.city}, ${a.state} - ${a.pincode}` : '';
  });
  const [preferredDate, setPreferredDate] = useState(() =>
    new Date(Date.now() + 86400_000 * 3).toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState(defaultNotes);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<Booking | null>(null);

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setConfirmed(null);
    } else if (defaultNotes && !notes) {
      setNotes(defaultNotes);
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          storeId: store.id,
          prebuiltId,
          customerName,
          customerPhone,
          customerEmail,
          buildSummary,
          partIds,
          estimatedTotal,
          fulfilmentType,
          deliveryAddress: fulfilmentType === 'delivery' ? deliveryAddress : undefined,
          preferredDate,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not complete booking');
        return;
      }
      setConfirmed(data.booking);
      toast.success(`Booking ${data.booking.bookingNumber} confirmed with Brand Name`);
    } catch {
      toast.error('Network error while submitting booking');
    } finally {
      setSubmitting(false);
    }
  }

  const confirmedWaHref = confirmed
    ? buildWhatsAppUrl(
        [
          `Hello, I just booked ${confirmed.bookingNumber} on your website:`,
          `Item/Build: ${confirmed.buildSummary}`,
          `Estimated Total: ${formatINR(confirmed.estimatedTotal)} (incl. GST)`,
          `Fulfilment: ${
            confirmed.fulfilmentType === 'delivery'
              ? `Insured Home Delivery to ${confirmed.deliveryAddress}`
              : 'Showroom Pickup'
          }`,
          `Preferred Date: ${confirmed.preferredDate}`,
          `Name: ${confirmed.customerName} (${confirmed.customerPhone})`,
        ].join('\n'),
        store
      )
    : '#';

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent
        title={confirmed ? `Booking ${confirmed.bookingNumber} Confirmed` : `Book ${itemTitle}`}
        description={
          confirmed
            ? 'Our store team has reserved your hardware and will call/WhatsApp you shortly.'
            : 'Reserve your parts or complete PC directly for insured pan-India home delivery or showroom pickup.'
        }
        className="max-w-lg"
      >
        {confirmed ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-300">
              <div className="flex items-center gap-2 font-semibold text-emerald-200">
                <CheckCircle2 className="h-4 w-4" />
                Direct Booking Received · {confirmed.bookingNumber}
              </div>
              <p className="mt-1.5 text-[#D4D7DD]">{confirmed.buildSummary}</p>
              <p className="mt-1 font-mono tabular-nums text-[#F1F3F5]">
                Estimated Total: {formatINR(confirmed.estimatedTotal)} (incl. 18% GST)
              </p>
              <p className="mt-1 text-[#9A9FA8]">
                {confirmed.fulfilmentType === 'delivery'
                  ? `Insured Home Delivery → ${confirmed.deliveryAddress}`
                  : `Showroom Pickup → ${store.address}`}
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <ContactLink
                href={confirmedWaHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#C81E2B] px-4 text-xs font-medium text-white hover:bg-[#AE1925] transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
                Fast-Track on WhatsApp
              </ContactLink>
              <ContactLink
                href={getPhoneHref(store.phone)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#262930] bg-[#101114] px-4 text-xs font-medium text-[#F1F3F5] hover:bg-[#1A1C21]"
              >
                <Phone className="h-3.5 w-3.5 text-[#EF4444]" />
                Call Desk
              </ContactLink>
            </div>

            <div className="flex items-center justify-between pt-2 text-xs">
              {user ? (
                <Link
                  href="/account"
                  onClick={() => onOpenChange(false)}
                  className="font-medium text-[#EF4444] hover:underline"
                >
                  View in My Account →
                </Link>
              ) : (
                <span className="text-[#8E94A0]">Confirmation details ready for WhatsApp</span>
              )}
              <Button size="sm" variant="outline" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Fulfilment Switcher: Home Delivery vs Showroom Pickup */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setFulfilmentType('delivery')}
                className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                  fulfilmentType === 'delivery'
                    ? 'border-[#C81E2B] bg-[#C81E2B]/10'
                    : 'border-[#262930] bg-[#101114] hover:border-[#343844]'
                }`}
              >
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
                <div>
                  <p className="text-xs font-semibold text-[#F1F3F5]">Home Delivery</p>
                  <p className="mt-0.5 text-[11px] text-[#8E94A0]">Insured pan-India</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setFulfilmentType('pickup')}
                className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                  fulfilmentType === 'pickup'
                    ? 'border-[#C81E2B] bg-[#C81E2B]/10'
                    : 'border-[#262930] bg-[#101114] hover:border-[#343844]'
                }`}
              >
                <StoreIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
                <div>
                  <p className="text-xs font-semibold text-[#F1F3F5]">Showroom Pickup</p>
                  <p className="mt-0.5 text-[11px] text-[#8E94A0]">Store showroom</p>
                </div>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Full Name</label>
                <Input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Rohan Sharma"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                  Phone / WhatsApp
                </label>
                <Input
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98110 55421"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Email</label>
                <Input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.in"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                  {fulfilmentType === 'delivery' ? 'Target Dispatch Date' : 'Preferred Visit Date'}
                </label>
                <Input
                  type="date"
                  required
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                />
              </div>
            </div>

            {fulfilmentType === 'delivery' ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                  Complete Home Delivery Address (with City & Pincode)
                </label>
                <Textarea
                  required
                  rows={2}
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Flat / House No., Street, Landmark, City, State - Pincode"
                />
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-lg border border-[#22252C] bg-[#101114] p-3 text-xs text-[#9A9FA8]">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
                <span>
                  Showroom: <strong className="text-[#F1F3F5]">{store.address}</strong> (
                  {store.workingHours})
                </span>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                Build / Delivery Notes (Optional)
              </label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Install Windows 11 trial, send stress-test video before dispatch..."
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[#22252C] bg-[#101114] px-4 py-3 text-xs">
              <span className="truncate pr-3 text-[#9A9FA8]">{buildSummary}</span>
              <span className="font-mono text-sm font-bold tabular-nums text-[#F1F3F5] shrink-0">
                {formatINR(estimatedTotal)}
              </span>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting
                ? 'Confirming Booking...'
                : fulfilmentType === 'delivery'
                  ? 'Confirm Home Delivery Booking'
                  : 'Confirm Showroom Pickup Booking'}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
