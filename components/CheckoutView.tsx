'use client';

import { ContactLink } from './ContactLink';
import Link from 'next/link';
import { useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  MessageCircle,
  Phone,
  ShieldCheck,
  Store as StoreIcon,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { SiteFooter } from '@/components/SiteFooter';
import { Button, Dialog, DialogContent, Input } from '@/components/ui/primitives';
import { formatINR } from '@/lib/format';
import { authHeaders, useAuthStore, useCartStore } from '@/lib/store';
import { Order, Store } from '@/lib/types';
import { buildWhatsAppUrl, getPhoneHref } from '@/lib/whatsapp';

export function CheckoutView({ store }: { store: Store }) {
  const { user, openAuthModal } = useAuthStore();
  const { items, clearStoreCart } = useCartStore();

  const storeItems = items.filter((i) => i.storeId === store.id);
  const hasCustomBuild = storeItems.some((i) => i.itemType === 'custom-build');
  const assemblyRequested = storeItems.some((i) => i.assemblyRequested);
  const subtotal = storeItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const assemblyFee = assemblyRequested ? store.assemblyFee : 0;
  const totalAmount = subtotal + assemblyFee;
  const gstIncluded = Math.round(totalAmount - totalAmount / 1.18);

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [fulfilmentType, setFulfilmentType] = useState<'pickup' | 'delivery'>('delivery');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'pay_at_store'>(
    store.paymentOptions.razorpay ? 'razorpay' : 'pay_at_store'
  );
  const [line1, setLine1] = useState(user?.addresses[0]?.line1 || '');
  const [city, setCity] = useState(user?.addresses[0]?.city || store.city);
  const [stateName, setStateName] = useState(user?.addresses[0]?.state || '');
  const [pincode, setPincode] = useState(user?.addresses[0]?.pincode || '');

  const [placing, setPlacing] = useState(false);
  const [razorpayDialogOpen, setRazorpayDialogOpen] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  async function finalizeOrder(razorpayRef?: { orderId: string; paymentId: string }) {
    if (!user) {
      openAuthModal('login');
      return;
    }
    setPlacing(true);
    try {
      const orderType = hasCustomBuild
        ? 'custom-build'
        : storeItems.every((i) => i.itemType === 'prebuilt')
          ? 'prebuilt'
          : 'parts';

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          storeId: store.id,
          customerName: customerName || user.name,
          customerEmail: customerEmail || user.email,
          customerPhone: customerPhone || user.phone,
          items: storeItems.map((i) => ({
            itemType: i.itemType,
            refId: i.refId,
            name: i.name,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            sku: i.sku,
            buildPartIds: i.buildPartIds,
            buildPartNames: i.buildPartNames,
          })),
          type: orderType,
          assemblyRequested,
          paymentMethod,
          razorpayOrderId: razorpayRef?.orderId,
          razorpayPaymentId: razorpayRef?.paymentId,
          fulfilmentType,
          address:
            fulfilmentType === 'delivery'
              ? {
                  label: 'Delivery',
                  fullName: customerName || user.name,
                  phone: customerPhone || user.phone,
                  line1,
                  city,
                  state: stateName,
                  pincode,
                }
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Checkout failed');
        return;
      }
      clearStoreCart(store.id);
      setRazorpayDialogOpen(false);
      setConfirmedOrder(data.order);
      toast.success(`Order ${data.order.orderNumber} placed`);
    } catch {
      toast.error('Network error placing order');
    } finally {
      setPlacing(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      toast.info('Please sign in to complete your order');
      return;
    }
    if (paymentMethod === 'razorpay') {
      setRazorpayDialogOpen(true);
    } else {
      finalizeOrder();
    }
  }

  return (
    <div>
      <main className="mx-auto max-w-[1220px] px-4 py-8 sm:px-6 lg:px-10">
        {confirmedOrder ? (
          <div className="mx-auto max-w-2xl rounded-xl border border-[var(--line)] bg-[var(--surface)] p-8">
            <div className="flex items-center gap-3 text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
              <span className="text-sm font-semibold">Order Confirmed</span>
            </div>
            <h1 className="mt-3 font-display text-2xl font-semibold text-[var(--text)]">
              Order {confirmedOrder.orderNumber} Placed with {store.name}
            </h1>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {confirmedOrder.fulfilmentType === 'pickup'
                ? `Prepare for pickup at ${store.address}. We will notify you when your order is ready.`
                : `Your order is scheduled for insured delivery to ${confirmedOrder.address?.line1}, ${confirmedOrder.address?.city}.`}
            </p>

            <div className="mt-6 space-y-2 rounded-lg border border-[var(--line)] bg-[#101114] p-5 text-sm">
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">Payment Mode</span>
                <span className="font-medium text-[var(--text)]">
                  {confirmedOrder.paymentMethod === 'razorpay'
                    ? `Razorpay Paid (${confirmedOrder.razorpayPaymentId})`
                    : 'Pay on Delivery / Pay at Showroom'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">Total Amount (incl. GST)</span>
                <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                  {formatINR(confirmedOrder.totalAmount)}
                </span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/account">
                <Button variant="primary">Track Order in My Account</Button>
              </Link>
              <Link href="/shop">
                <Button variant="outline">Continue Shopping</Button>
              </Link>
              <ContactLink
                href={buildWhatsAppUrl(
                  `Hello, I placed order ${confirmedOrder.orderNumber} (${formatINR(confirmedOrder.totalAmount)}). Please confirm dispatch updates.`,
                  store
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#262930] bg-[#101114] px-4 text-xs font-medium text-[var(--text)] hover:bg-[#1A1C21]"
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                Track via WhatsApp
              </ContactLink>
            </div>
          </div>
        ) : storeItems.length === 0 ? (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] py-16 text-center">
            <h1 className="text-3xl font-semibold tracking-tight">Your cart is empty</h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Add parts, a signature prebuilt PC, or a custom build for pan-India home delivery or
              showroom pickup.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href="/shop">
                <Button variant="dark">Shop Components</Button>
              </Link>
              <Link href="/prebuilts">
                <Button variant="outline">Explore Prebuilt PCs</Button>
              </Link>
              <Link href="/builder">
                <Button variant="outline">Open PC Builder</Button>
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6">
                <h1 className="font-display text-3xl tracking-tight font-semibold text-[var(--text)]">
                  Checkout
                </h1>
                {!user && (
                  <div className="mt-4 flex items-center justify-between rounded-lg border border-[#C81E2B]/40 bg-[#C81E2B]/10 p-3.5 text-xs text-[var(--text)]">
                    <span>Sign in to place your order and track assembly.</span>
                    <Button size="sm" type="button" onClick={() => openAuthModal('login')}>
                      Sign In
                    </Button>
                  </div>
                )}

                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                      Full Name
                    </label>
                    <Input
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Full name"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                      Phone Number
                    </label>
                    <Input
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+91 98110 55421"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                      Email for GST Invoice & Status Updates
                    </label>
                    <Input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="customer@example.com"
                    />
                  </div>
                </div>
              </div>

              {/* Fulfilment Option */}
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6">
                <h2 className="font-display text-base font-semibold text-[var(--text)]">
                  Fulfilment Method
                </h2>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setFulfilmentType('delivery')}
                    className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                      fulfilmentType === 'delivery'
                        ? 'border-[#C81E2B] bg-[#C81E2B]/10'
                        : 'border-[var(--line)] bg-[#101114] hover:border-[#343844]'
                    }`}
                  >
                    <Truck className="mt-0.5 h-4 w-4 text-[var(--accent)] shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-[var(--text)]">
                        Pan-India Insured Home Delivery
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--muted)]">
                        Instapak foam-protected transit ·{' '}
                        {store.deliveryAreas.slice(0, 2).join(', ')}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFulfilmentType('pickup')}
                    className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                      fulfilmentType === 'pickup'
                        ? 'border-[#C81E2B] bg-[#C81E2B]/10'
                        : 'border-[var(--line)] bg-[#101114] hover:border-[#343844]'
                    }`}
                  >
                    <StoreIcon className="mt-0.5 h-4 w-4 text-[var(--accent)] shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-[var(--text)]">
                        Showroom Pickup
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--muted)]">
                        Collect directly from the showroom · Free
                      </p>
                    </div>
                  </button>
                </div>

                {fulfilmentType === 'pickup' ? (
                  <p className="mt-4 rounded-lg border border-[var(--line)] bg-[#101114] p-3.5 text-xs text-[var(--muted)]">
                    Pickup Location: <strong className="text-[var(--text)]">{store.address}</strong>{' '}
                    ({store.workingHours})
                  </p>
                ) : (
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                        Street Address
                      </label>
                      <Input
                        required
                        value={line1}
                        onChange={(e) => setLine1(e.target.value)}
                        placeholder="Flat / Building, Street, Locality"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">City</label>
                      <Input required value={city} onChange={(e) => setCity(e.target.value)} />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">State</label>
                      <Input
                        required
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                        Pincode
                      </label>
                      <Input
                        required
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Payment Method */}
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6">
                <h2 className="font-display text-base font-semibold text-[var(--text)]">
                  Payment Method (INR)
                </h2>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {store.paymentOptions.razorpay && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('razorpay')}
                      className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                        paymentMethod === 'razorpay'
                          ? 'border-[#C81E2B] bg-[#C81E2B]/10'
                          : 'border-[var(--line)] bg-[#101114] hover:border-[#343844]'
                      }`}
                    >
                      <CreditCard className="mt-0.5 h-4 w-4 text-[var(--accent)] shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-[var(--text)]">Razorpay (INR)</p>
                        <p className="mt-0.5 text-xs text-[var(--muted)]">
                          UPI, Credit/Debit Card, Netbanking
                        </p>
                      </div>
                    </button>
                  )}
                  {store.paymentOptions.payAtStore && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('pay_at_store')}
                      className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                        paymentMethod === 'pay_at_store'
                          ? 'border-[#C81E2B] bg-[#C81E2B]/10'
                          : 'border-[var(--line)] bg-[#101114] hover:border-[#343844]'
                      }`}
                    >
                      <ShieldCheck className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-[var(--text)]">
                          Pay on Delivery / Pay at Showroom
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--muted)]">
                          Reserve parts now, settle on dispatch confirmation or showroom pickup
                        </p>
                      </div>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-5">
              <div className="sticky top-24 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6">
                <h2 className="font-display text-base font-semibold text-[var(--text)]">
                  Order Summary
                </h2>
                <div className="mt-4 divide-y divide-[#22252C]">
                  {storeItems.map((item) => (
                    <div key={item.id} className="flex justify-between gap-3 py-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--text)]">{item.name}</p>
                        <p className="text-[var(--muted)]">Qty {item.quantity}</p>
                      </div>
                      <span className="font-mono font-semibold tabular-nums text-[var(--text)] shrink-0">
                        {formatINR(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 space-y-2 border-t border-[var(--line)] pt-4 text-sm">
                  <div className="flex justify-between text-[var(--muted)]">
                    <span>Parts / Systems Subtotal</span>
                    <span className="font-mono tabular-nums text-[#D4D7DD]">
                      {formatINR(subtotal)}
                    </span>
                  </div>
                  {assemblyFee > 0 && (
                    <div className="flex justify-between text-[var(--muted)]">
                      <span>Store Assembly & Stress Test</span>
                      <span className="font-mono tabular-nums text-[#D4D7DD]">
                        {formatINR(assemblyFee)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs text-[var(--muted)]">
                    <span>Included GST (18%)</span>
                    <span className="font-mono tabular-nums">{formatINR(gstIncluded)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[var(--line)] pt-3 text-base font-semibold text-[var(--text)]">
                    <span>Total Payable</span>
                    <span className="font-mono tabular-nums">{formatINR(totalAmount)}</span>
                  </div>
                </div>

                <Button type="submit" size="lg" className="mt-6 w-full" disabled={placing}>
                  {placing
                    ? 'Processing...'
                    : paymentMethod === 'razorpay'
                      ? `Pay ${formatINR(totalAmount)} with Razorpay`
                      : `Confirm Order (${formatINR(totalAmount)})`}
                </Button>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--line)] pt-4 text-xs text-[var(--muted)]">
                  <span>Need a custom GST quote?</span>
                  <div className="flex items-center gap-3">
                    <ContactLink
                      href={buildWhatsAppUrl(
                        `Hello, I'm checking out ${storeItems.map((i) => `${i.name} x${i.quantity}`).join(', ')} (${formatINR(totalAmount)}). Can you assist?`,
                        store
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[var(--text)] hover:text-[var(--accent)]"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                      WhatsApp
                    </ContactLink>
                    <ContactLink
                      href={getPhoneHref(store.phone)}
                      className="inline-flex items-center gap-1 font-medium text-[#D4D7DD] hover:text-[var(--text)]"
                    >
                      <Phone className="h-3.5 w-3.5 text-[var(--accent)]" />
                      Call
                    </ContactLink>
                  </div>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* Razorpay Interactive INR Checkout Modal */}
        <Dialog open={razorpayDialogOpen} onOpenChange={setRazorpayDialogOpen}>
          <DialogContent
            title={`Razorpay Checkout · ${store.name}`}
            description="Complete payment in Indian Rupees (Sandbox Test Mode)."
          >
            <div className="space-y-4">
              <div className="rounded-lg border border-[var(--line)] bg-[#101114] p-4">
                <p className="font-mono text-xs text-[var(--muted)]">
                  Merchant GSTIN: {store.gstNumber}
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[var(--text)]">
                  {formatINR(totalAmount)}
                </p>
              </div>
              <div className="space-y-2 text-xs text-[var(--muted)]">
                <p className="font-medium text-[#D4D7DD]">Selected Payment Rail</p>
                <div className="rounded-lg border border-[#C81E2B]/40 bg-[#C81E2B]/10 p-3 text-[var(--text)]">
                  UPI / Instant Card Authorization (Razorpay INR Test Mode)
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setRazorpayDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  className="flex-1"
                  disabled={placing}
                  onClick={() =>
                    finalizeOrder({
                      orderId: `order_rzp_${Date.now().toString(36)}`,
                      paymentId: `pay_rzp_${Math.random().toString(36).slice(2, 10)}`,
                    })
                  }
                >
                  {placing ? 'Authorizing...' : `Authorize ${formatINR(totalAmount)}`}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </main>

      <SiteFooter store={store} />
    </div>
  );
}
