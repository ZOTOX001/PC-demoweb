'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Calendar, Copy, LogOut, MapPin, Package, Plus, Trash2, Truck, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { SiteFooter } from '@/components/SiteFooter';
import { Button, Input } from '@/components/ui/primitives';
import { formatDateIN, formatINR } from '@/lib/format';
import { authHeaders, useAuthStore, useBuilderStore } from '@/lib/store';
import { Booking, Build, Order, Store } from '@/lib/types';

export function AccountWorkspace({ stores }: { stores: Store[] }) {
  const primaryStore = stores.find((s) => s.slug === 'gamingpcwala') || stores[0];
  const router = useRouter();
  const { user, token, openAuthModal, logout, updateUser } = useAuthStore();
  const { loadBuildPreset } = useBuilderStore();

  const [tab, setTab] = useState<'orders' | 'builds' | 'bookings' | 'addresses'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [builds, setBuilds] = useState<Build[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);

  // New Address state
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('New Delhi');
  const [addrState, setAddrState] = useState('Delhi');
  const [addrPin, setAddrPin] = useState('');

  const storeById = new Map(stores.map((s) => [s.id, s]));

  useEffect(() => {
    if (!token) return;
    let active = true;
    const headers = authHeaders();
    Promise.resolve()
      .then(() => {
        if (active) setLoading(true);
        return Promise.all([
          fetch('/api/orders', { headers }),
          fetch('/api/builds', { headers }),
          fetch('/api/bookings', { headers }),
        ]);
      })
      .then(async ([ordRes, bldRes, bkgRes]) => {
        if (!active) return;
        if (ordRes.ok) setOrders((await ordRes.json()).orders || []);
        if (bldRes.ok) setBuilds((await bldRes.json()).builds || []);
        if (bkgRes.ok) setBookings((await bkgRes.json()).bookings || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function handleDeleteBuild(id: string) {
    const res = await fetch(`/api/builds?id=${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      setBuilds((prev) => prev.filter((b) => b.id !== id));
      toast.success('Build deleted');
    }
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const res = await fetch('/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        action: 'add_address',
        address: {
          label: addrLabel,
          fullName: user.name,
          phone: user.phone,
          line1: addrLine1,
          city: addrCity,
          state: addrState,
          pincode: addrPin,
        },
      }),
    });
    const data = await res.json();
    if (res.ok && data.user) {
      updateUser(data.user);
      setAddrLine1('');
      setAddrPin('');
      toast.success('Address saved');
    } else {
      toast.error(data.error || 'Could not save address');
    }
  }

  async function handleDeleteAddress(addressId: string) {
    const res = await fetch('/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ action: 'delete_address', addressId }),
    });
    const data = await res.json();
    if (res.ok && data.user) {
      updateUser(data.user);
      toast.success('Address removed');
    }
  }

  if (!user) {
    return (
      <div>
        <main className="mx-auto max-w-xl px-4 py-20 text-center">
          <h1 className="font-display text-2xl font-semibold text-[var(--text)]">
            Customer Account
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Sign in to track orders, manage saved PC builds, view delivery &amp; showroom bookings,
            and manage shipping addresses at GamingPcWala.
          </p>
          <Button className="mt-6" onClick={() => openAuthModal('login')}>
            Sign In to Your Account
          </Button>
        </main>
        {primaryStore && <SiteFooter store={primaryStore} />}
      </div>
    );
  }

  return (
    <div>
      <main className="mx-auto max-w-[1260px] px-4 py-8 sm:px-6 lg:px-10">
        <div className="workspace-heading flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[var(--text)]">{user.name}</h1>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {user.email} · {user.phone} · Role:{' '}
              {user.role === 'super_admin' || user.role === 'seller' ? 'Store Admin' : 'Customer'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(user.role === 'seller' || user.role === 'super_admin') && (
              <Link href="/admin">
                <Button variant="outline" size="sm">
                  Open Store Admin
                </Button>
              </Link>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                logout();
                toast.success('Signed out');
                router.push('/');
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-1 w-fit">
          {[
            { id: 'orders', label: `Orders (${orders.length})` },
            { id: 'builds', label: `Saved Builds (${builds.length})` },
            { id: 'bookings', label: `Store Bookings (${bookings.length})` },
            { id: 'addresses', label: `Addresses & Wishlist (${user.addresses.length})` },
          ].map((t) => (
            <button
              key={t.id}
              aria-pressed={tab === t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-md px-4 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-[#F1F3F5] text-[#0B0B0D]'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="mt-8 space-y-4">
            <div className="h-28 animate-pulse rounded-xl bg-[var(--surface)]" />
            <div className="h-28 animate-pulse rounded-xl bg-[var(--surface)]" />
          </div>
        ) : (
          <div className="mt-6">
            {tab === 'orders' && (
              <div className="space-y-4">
                {orders.length === 0 ? (
                  <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] py-12 text-center">
                    <Package className="mx-auto h-8 w-8 text-[#525866]" />
                    <p className="mt-2 text-sm text-[var(--muted)]">No orders placed yet.</p>
                  </div>
                ) : (
                  orders.map((ord) => {
                    const st = storeById.get(ord.storeId);
                    return (
                      <div
                        key={ord.id}
                        className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
                          <div>
                            <span className="font-mono text-sm font-semibold text-[var(--text)]">
                              {ord.orderNumber}
                            </span>
                            <span className="mx-2 text-[#525866]">·</span>
                            <span className="text-xs font-medium text-[#D4D7DD]">
                              {st?.name || ord.storeId}
                            </span>
                            <span className="mx-2 text-[#525866]">·</span>
                            <span className="text-xs text-[var(--muted)]">
                              {formatDateIN(ord.createdAt)}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-xs">
                            <span className="font-medium capitalize text-[var(--accent)]">
                              Status: {ord.status}
                            </span>
                            <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                              {formatINR(ord.totalAmount)}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1.5 text-xs text-[#D4D7DD]">
                          {ord.items.map((item, idx) => (
                            <div key={idx} className="flex justify-between">
                              <span>
                                {item.name} × {item.quantity}
                              </span>
                              <span className="font-mono tabular-nums text-[var(--text)]">
                                {formatINR(item.unitPrice * item.quantity)}
                              </span>
                            </div>
                          ))}
                        </div>

                        {/* Order Tracking Timeline */}
                        <div className="border-t border-[var(--line)] pt-3">
                          <p className="mb-2 text-xs font-semibold  text-[var(--muted)]">
                            Order Timeline
                          </p>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                            {ord.statusHistory.map((ev, i) => (
                              <div
                                key={i}
                                className="rounded-lg border border-[var(--line)] bg-[#101114] p-2.5 text-xs"
                              >
                                <p className="font-semibold capitalize text-[var(--text)]">
                                  {ev.status}
                                </p>
                                <p className="mt-0.5 text-xs text-[var(--muted)]">{ev.note}</p>
                                <p className="mt-1 font-mono text-[10px] text-[var(--muted)]">
                                  {formatDateIN(ev.timestamp)}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === 'builds' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {builds.length === 0 ? (
                  <div className="col-span-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] py-12 text-center">
                    <Wrench className="mx-auto h-8 w-8 text-[#525866]" />
                    <p className="mt-2 text-sm text-[var(--muted)]">No saved builds yet.</p>
                  </div>
                ) : (
                  builds.map((b) => {
                    const st = storeById.get(b.storeId);
                    const slug = st?.slug || 'gamingpcwala';
                    return (
                      <div
                        key={b.id}
                        className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs text-[var(--muted)]">
                              {st?.name || b.storeId} · {formatDateIN(b.updatedAt)}
                            </p>
                            <h3 className="mt-0.5 font-display text-base font-semibold text-[var(--text)]">
                              {b.name}
                            </h3>
                          </div>
                          <span className="font-mono text-base font-semibold tabular-nums text-[var(--text)]">
                            {formatINR(b.totalPrice)}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              loadBuildPreset(slug, b.parts, b.assemblyRequested);
                              router.push('/builder');
                            }}
                          >
                            Open in Builder
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const shareUrl = `${window.location.origin}/builder?share=${b.shareToken}`;
                              navigator.clipboard?.writeText(shareUrl);
                              toast.success('Share link copied to clipboard');
                            }}
                          >
                            <Copy className="h-3.5 w-3.5" />
                            Copy Share Link
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => handleDeleteBuild(b.id)}>
                            <Trash2 className="h-3.5 w-3.5 text-[#F87171]" />
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === 'bookings' && (
              <div className="space-y-4">
                {bookings.length === 0 ? (
                  <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] py-12 text-center">
                    <Calendar className="mx-auto h-8 w-8 text-[#525866]" />
                    <p className="mt-2 text-sm text-[var(--muted)]">
                      No store pickup bookings yet.
                    </p>
                  </div>
                ) : (
                  bookings.map((bk) => {
                    const st = storeById.get(bk.storeId);
                    return (
                      <div
                        key={bk.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5"
                      >
                        <div>
                          <p className="text-xs text-[var(--muted)]">
                            <span className="font-mono font-semibold text-[var(--text)]">
                              {bk.bookingNumber}
                            </span>{' '}
                            ·{' '}
                            <span className="inline-flex items-center gap-1 text-[#D4D7DD]">
                              <Truck className="h-3 w-3 text-[var(--accent)]" />
                              {bk.fulfilmentType === 'delivery'
                                ? 'Insured Home Delivery'
                                : 'Nehru Place Showroom Pickup'}
                            </span>{' '}
                            · Preferred Date:{' '}
                            <span className="font-mono text-[#D4D7DD]">{bk.preferredDate}</span>
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[var(--text)]">
                            {bk.buildSummary}
                          </p>
                          {bk.fulfilmentType === 'delivery' && bk.deliveryAddress && (
                            <p className="mt-1 text-xs text-[var(--muted)]">
                              Delivery Address: {bk.deliveryAddress}
                            </p>
                          )}
                          {bk.notes && (
                            <p className="mt-1 text-xs text-[var(--muted)]">Notes: {bk.notes}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-base font-semibold tabular-nums text-[var(--text)]">
                            {formatINR(bk.estimatedTotal)}
                          </p>
                          <p className="mt-0.5 text-xs font-medium capitalize text-[var(--accent)]">
                            {bk.status}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === 'addresses' && (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-6">
                  <h2 className="font-display text-base font-semibold text-[var(--text)]">
                    Saved Delivery Addresses
                  </h2>
                  {user.addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="flex items-start justify-between rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[var(--text)]">
                          <MapPin className="mr-1 inline h-3.5 w-3.5 text-[var(--muted)]" />
                          {addr.label} · {addr.fullName}
                        </p>
                        <p className="mt-1 text-[var(--muted)]">
                          {addr.line1}, {addr.city}, {addr.state} — {addr.pincode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(addr.id)}
                        className="p-1 text-[var(--muted)] hover:text-[#F87171] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}

                  <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                    <p className="text-xs font-semibold text-[var(--text)]">
                      Wishlist ({user.wishlist.length} saved items)
                    </p>
                    <ul className="mt-2 space-y-1 text-xs text-[var(--muted)]">
                      {user.wishlist.length === 0 ? (
                        <li>No items wishlisted yet.</li>
                      ) : (
                        user.wishlist.map((key) => {
                          const [, , itemId] = key.split(':');
                          return (
                            <li key={key}>
                              <Link
                                href={`/product/${itemId}`}
                                className="text-[var(--accent)] hover:underline"
                              >
                                View saved item ({itemId})
                              </Link>
                            </li>
                          );
                        })
                      )}
                    </ul>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <form
                    onSubmit={handleAddAddress}
                    className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-3.5"
                  >
                    <h3 className="font-display text-base font-semibold text-[var(--text)]">
                      Add New Address
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                          Label
                        </label>
                        <Input
                          required
                          value={addrLabel}
                          onChange={(e) => setAddrLabel(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                          Pincode
                        </label>
                        <Input
                          required
                          value={addrPin}
                          onChange={(e) => setAddrPin(e.target.value)}
                          placeholder="110019"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                        Address Line
                      </label>
                      <Input
                        required
                        value={addrLine1}
                        onChange={(e) => setAddrLine1(e.target.value)}
                        placeholder="Apartment, Street, Area"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                          City
                        </label>
                        <Input
                          required
                          value={addrCity}
                          onChange={(e) => setAddrCity(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                          State
                        </label>
                        <Input
                          required
                          value={addrState}
                          onChange={(e) => setAddrState(e.target.value)}
                        />
                      </div>
                    </div>
                    <Button type="submit" size="sm" className="w-full">
                      <Plus className="h-3.5 w-3.5" />
                      Save Address
                    </Button>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      {primaryStore && <SiteFooter store={primaryStore} />}
    </div>
  );
}
