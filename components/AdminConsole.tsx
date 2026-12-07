'use client';

import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Cpu, Database, GitMerge, ShieldCheck, Store as StoreIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Input, Select } from '@/components/ui/primitives';
import { CATEGORY_SHORT_LABELS, formatINR } from '@/lib/format';
import { authHeaders, useAuthStore } from '@/lib/store';
import { CompatibilityReferenceData, Part, Store } from '@/lib/types';

interface AdminStoreRow extends Store {
  revenue: number;
  orderCount: number;
  activeSkus: number;
}

interface AdminOverview {
  stores: AdminStoreRow[];
  parts: Part[];
  referenceData: CompatibilityReferenceData;
  analytics: {
    platformGmv: number;
    totalOrders: number;
    totalBookings: number;
    totalSavedBuilds: number;
    totalStores: number;
    activeStores: number;
    totalGlobalParts: number;
    usersByRole: { super_admin: number; seller: number; customer: number };
  };
}

export function AdminConsole() {
  const { user, token, openAuthModal } = useAuthStore();
  const [tab, setTab] = useState<'analytics' | 'stores' | 'catalog' | 'reference'>('analytics');
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);

  // Merge duplicates state
  const [mergeSource, setMergeSource] = useState('');
  const [mergeTarget, setMergeTarget] = useState('');
  const [partSearch, setPartSearch] = useState('');

  // Reference data editor state
  const [newChipset, setNewChipset] = useState('');
  const [newGens, setNewGens] = useState('');

  const loadOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', { headers: authHeaders() });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (user?.role !== 'super_admin' || !token) return;
    let active = true;
    Promise.resolve()
      .then(() => {
        if (active) setLoading(true);
        return fetch('/api/admin/overview', { headers: authHeaders() });
      })
      .then(async (res) => {
        if (active && res.ok) setData(await res.json());
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.role, token]);

  async function updateStore(storeId: string, patch: { status?: Store['status']; plan?: Store['plan'] }) {
    const res = await fetch('/api/admin/stores', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ storeId, ...patch }),
    });
    if (res.ok) {
      toast.success('Store governance updated');
      loadOverview();
    } else {
      toast.error('Update failed');
    }
  }

  async function handleMergeParts(e: React.FormEvent) {
    e.preventDefault();
    if (!mergeSource || !mergeTarget || mergeSource === mergeTarget) {
      toast.error('Pick two different parts to merge');
      return;
    }
    const res = await fetch('/api/admin/parts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        action: 'merge',
        sourcePartId: mergeSource,
        targetPartId: mergeTarget,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || 'Merge failed');
      return;
    }
    toast.success('Merged duplicate part across all store inventories & prebuilts');
    setMergeSource('');
    setMergeTarget('');
    loadOverview();
  }

  async function handleAddChipsetMap(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !newChipset.trim() || !newGens.trim()) return;
    const nextMap = {
      ...data.referenceData.chipsetGenerations,
      [newChipset.trim()]: newGens
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    const res = await fetch('/api/admin/reference-data', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ chipsetGenerations: nextMap }),
    });
    if (res.ok) {
      toast.success(`Saved chipset mapping for ${newChipset.trim()}`);
      setNewChipset('');
      setNewGens('');
      loadOverview();
    }
  }

  if (!user || user.role !== 'super_admin') {
    return (
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#F1F3F5]">Super Admin Console</h1>
        <p className="mt-2 text-sm text-[#9A9FA8]">
          Sign in as Super Admin (use the one-click Super Admin demo button in Sign In) to govern
          stores, plans, the global parts catalog, and compatibility reference matrices.
        </p>
        <Button className="mt-6" onClick={() => openAuthModal('login')}>
          Sign In as Super Admin
        </Button>
      </main>
    );
  }

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col lg:flex-row">
      <aside className="w-full border-b border-[#22252C] bg-[#0F1013] p-4 lg:min-h-[calc(100vh-65px)] lg:w-64 lg:border-b-0 lg:border-r">
        <div className="mb-4 px-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E94A0]">
            Platform Governance
          </p>
          <p className="mt-0.5 font-display text-base font-bold text-[#F1F3F5]">
            GamingPcWala Admin
          </p>
        </div>
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {[
            { id: 'analytics', label: 'Platform Analytics', icon: BarChart3 },
            { id: 'stores', label: 'Stores & Plans', icon: StoreIcon },
            { id: 'catalog', label: 'Global Parts Catalog', icon: Cpu },
            { id: 'reference', label: 'Compatibility Data', icon: Database },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  tab === item.id
                    ? 'bg-[#C81E2B] text-white'
                    : 'text-[#9A9FA8] hover:bg-[#1A1C21] hover:text-[#F1F3F5]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="flex-1 p-5 sm:p-8">
        {loading && !data ? (
          <div className="h-64 animate-pulse rounded-xl bg-[#131417]" />
        ) : !data ? null : (
          <>
            {tab === 'analytics' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-[#F1F3F5]">
                  Platform Analytics
                </h1>
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <div className="rounded-xl border border-[#22252C] bg-[#131417] p-5">
                    <p className="text-xs text-[#8E94A0]">Total Platform GMV</p>
                    <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#F1F3F5]">
                      {formatINR(data.analytics.platformGmv)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#22252C] bg-[#131417] p-5">
                    <p className="text-xs text-[#8E94A0]">Active Stores</p>
                    <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#F1F3F5]">
                      {data.analytics.activeStores} / {data.analytics.totalStores}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#22252C] bg-[#131417] p-5">
                    <p className="text-xs text-[#8E94A0]">Orders & Bookings</p>
                    <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#F1F3F5]">
                      {data.analytics.totalOrders} / {data.analytics.totalBookings}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#22252C] bg-[#131417] p-5">
                    <p className="text-xs text-[#8E94A0]">Global Parts Catalog</p>
                    <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#F1F3F5]">
                      {data.analytics.totalGlobalParts}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-[#22252C] bg-[#131417] p-5">
                  <h2 className="text-sm font-semibold text-[#F1F3F5]">Storefront Performance</h2>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#22252C] text-[#8E94A0]">
                          <th className="py-2.5 font-semibold">Store</th>
                          <th className="py-2.5 font-semibold">Plan</th>
                          <th className="py-2.5 font-semibold text-right">SKUs</th>
                          <th className="py-2.5 font-semibold text-right">Orders</th>
                          <th className="py-2.5 font-semibold text-right">Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#22252C]">
                        {data.stores.map((s) => (
                          <tr key={s.id}>
                            <td className="py-3 font-medium text-[#F1F3F5]">
                              {s.name} ({s.city})
                            </td>
                            <td className="py-3 capitalize text-[#9A9FA8]">
                              {s.plan.replace('_', ' ')}
                            </td>
                            <td className="py-3 text-right font-mono tabular-nums text-[#D4D7DD]">
                              {s.activeSkus}
                            </td>
                            <td className="py-3 text-right font-mono tabular-nums text-[#D4D7DD]">
                              {s.orderCount}
                            </td>
                            <td className="py-3 text-right font-mono font-semibold tabular-nums text-[#F1F3F5]">
                              {formatINR(s.revenue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === 'stores' && (
              <div className="space-y-5">
                <h1 className="font-display text-xl font-bold text-[#F1F3F5]">
                  Stores & Subscription Plans
                </h1>
                <div className="space-y-3">
                  {data.stores.map((store) => (
                    <div
                      key={store.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#22252C] bg-[#131417] p-5"
                    >
                      <div>
                        <p className="font-display text-base font-semibold text-[#F1F3F5]">
                          {store.name}{' '}
                          <span className="font-mono text-xs font-normal text-[#8E94A0]">
                            /{store.slug}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-[#9A9FA8]">
                          {store.city} · GSTIN {store.gstNumber} · Status:{' '}
                          <strong
                            className={
                              store.status === 'active' ? 'text-emerald-400' : 'text-[#F87171]'
                            }
                          >
                            {store.status}
                          </strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Select
                          value={store.plan}
                          onChange={(e) =>
                            updateStore(store.id, { plan: e.target.value as Store['plan'] })
                          }
                          className="h-8 w-36 text-xs"
                        >
                          <option value="free_trial">Free Trial</option>
                          <option value="monthly">Monthly Pro</option>
                        </Select>

                        {store.status !== 'active' ? (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => updateStore(store.id, { status: 'active' })}
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Approve
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => updateStore(store.id, { status: 'suspended' })}
                          >
                            Suspend
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'catalog' && (
              <div className="space-y-6">
                <h1 className="font-display text-xl font-bold text-[#F1F3F5]">
                  Global Parts Catalog & Duplicate Merger
                </h1>

                <form
                  onSubmit={handleMergeParts}
                  className="rounded-xl border border-[#22252C] bg-[#131417] p-5 space-y-3"
                >
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F1F3F5]">
                    <GitMerge className="h-4 w-4 text-[#EF4444]" />
                    Merge Duplicate Parts (Re-points all store inventories & prebuilts atomically)
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <Select
                      value={mergeSource}
                      onChange={(e) => setMergeSource(e.target.value)}
                      className="text-xs"
                    >
                      <option value="">Duplicate part to remove...</option>
                      {data.parts.map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.category.toUpperCase()}] {p.name}
                        </option>
                      ))}
                    </Select>
                    <Select
                      value={mergeTarget}
                      onChange={(e) => setMergeTarget(e.target.value)}
                      className="text-xs"
                    >
                      <option value="">Canonical part to keep...</option>
                      {data.parts.map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.category.toUpperCase()}] {p.name}
                        </option>
                      ))}
                    </Select>
                    <Button type="submit" size="sm" variant="dark">
                      Merge Duplicate
                    </Button>
                  </div>
                </form>

                <div className="space-y-3">
                  <Input
                    value={partSearch}
                    onChange={(e) => setPartSearch(e.target.value)}
                    placeholder="Filter global parts..."
                    className="max-w-sm h-9 text-xs"
                  />
                  <div className="overflow-x-auto rounded-xl border border-[#22252C] bg-[#131417]">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#22252C] bg-[#101114] text-[#8E94A0]">
                          <th className="px-4 py-2.5 font-semibold">Part Name</th>
                          <th className="px-4 py-2.5 font-semibold">Brand</th>
                          <th className="px-4 py-2.5 font-semibold">Category</th>
                          <th className="px-4 py-2.5 font-semibold">Canonical ID</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#22252C]">
                        {data.parts
                          .filter(
                            (p) =>
                              !partSearch.trim() ||
                              p.name.toLowerCase().includes(partSearch.toLowerCase()) ||
                              p.brand.toLowerCase().includes(partSearch.toLowerCase())
                          )
                          .slice(0, 40)
                          .map((p) => (
                            <tr key={p.id}>
                              <td className="px-4 py-2.5 font-medium text-[#F1F3F5]">{p.name}</td>
                              <td className="px-4 py-2.5 text-[#9A9FA8]">{p.brand}</td>
                              <td className="px-4 py-2.5 text-[#9A9FA8]">
                                {CATEGORY_SHORT_LABELS[p.category]}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[11px] text-[#8E94A0]">
                                {p.id}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === 'reference' && (
              <div className="space-y-6">
                <h1 className="font-display text-xl font-bold text-[#F1F3F5]">
                  Compatibility Reference Matrices
                </h1>

                {/* Chipset <-> CPU Generation Map */}
                <div className="rounded-xl border border-[#22252C] bg-[#131417] p-5 space-y-4">
                  <h2 className="text-sm font-semibold text-[#F1F3F5]">
                    Motherboard Chipset → Supported CPU Generations
                  </h2>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                    {Object.entries(data.referenceData.chipsetGenerations).map(([chip, gens]) => (
                      <div
                        key={chip}
                        className="flex items-center justify-between rounded-lg border border-[#22252C] bg-[#101114] px-3 py-2"
                      >
                        <span className="font-mono font-bold text-[#F1F3F5]">{chip}</span>
                        <span className="text-[#9A9FA8]">{gens.join(', ')}</span>
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={handleAddChipsetMap}
                    className="grid grid-cols-1 gap-3 border-t border-[#22252C] pt-4 sm:grid-cols-3"
                  >
                    <Input
                      required
                      value={newChipset}
                      onChange={(e) => setNewChipset(e.target.value)}
                      placeholder="Chipset (e.g. X870E)"
                      className="h-9 text-xs"
                    />
                    <Input
                      required
                      value={newGens}
                      onChange={(e) => setNewGens(e.target.value)}
                      placeholder="Generations (e.g. Ryzen 7000, Ryzen 9000)"
                      className="h-9 text-xs"
                    />
                    <Button type="submit" size="sm">
                      Add / Update Chipset Rule
                    </Button>
                  </form>
                </div>

                {/* GPU FPS Tiers Table */}
                <div className="rounded-xl border border-[#22252C] bg-[#131417] p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-[#F1F3F5]">
                    GPU Game FPS Benchmark Lookup Tiers
                  </h2>
                  <div className="space-y-3">
                    {data.referenceData.gpuFpsTiers.map((tier) => (
                      <div
                        key={tier.id}
                        className="rounded-lg border border-[#22252C] bg-[#101114] p-4 text-xs"
                      >
                        <div className="flex justify-between font-semibold text-[#F1F3F5]">
                          <span>{tier.tierName}</span>
                          <span className="font-mono text-[#8E94A0]">
                            Score {tier.minBenchmark}–{tier.maxBenchmark}
                          </span>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 text-[11px] text-[#9A9FA8]">
                          {tier.games.map((g) => (
                            <div key={g.game}>
                              <strong className="text-[#D4D7DD]">{g.game}:</strong> {g.fps1080p}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
