'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Copy,
  FileDown,
  HelpCircle,
  Plus,
  RefreshCw,
  Save,
  Search,
  Share2,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  XCircle,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { StoreSubnav } from '@/components/StoreSubnav';
import {
  Button,
  Dialog,
  DialogContent,
  Input,
  SimpleTooltip,
  Switch,
  Textarea,
} from '@/components/ui/primitives';
import {
  calculateBuildCapabilities,
  evaluateCompatibility,
  evaluatePartCandidate,
  optimizeBuildWithinBudget,
  SelectedPartsMap,
} from '@/lib/compatibility-engine';
import { CATEGORY_LABELS, formatINR, JARGON_GLOSSARY } from '@/lib/format';
import { authHeaders, useAuthStore, useBuilderStore, useCartStore } from '@/lib/store';
import {
  Build,
  BuilderSlotCategory,
  CaseSpecs,
  CompatibilityReferenceData,
  CoolerSpecs,
  CpuSpecs,
  GpuSpecs,
  MotherboardSpecs,
  Part,
  PsuSpecs,
  RamSpecs,
  StorageSpecs,
  Store,
  StorePartItem,
} from '@/lib/types';

const BUILDER_SLOTS: {
  slot: BuilderSlotCategory;
  label: string;
  required: boolean;
  multi?: boolean;
}[] = [
  { slot: 'cpu', label: 'Processor (CPU)', required: true },
  { slot: 'motherboard', label: 'Motherboard', required: true },
  { slot: 'ram', label: 'Memory (RAM)', required: true },
  { slot: 'gpu', label: 'Graphics Card (GPU)', required: false },
  { slot: 'storage', label: 'Storage (NVMe / SATA)', required: true, multi: true },
  { slot: 'psu', label: 'Power Supply (PSU)', required: true },
  { slot: 'case', label: 'PC Case (Cabinet)', required: true },
  { slot: 'cooler', label: 'CPU Cooler', required: false },
];

function quickSpecLine(part: Part): string {
  switch (part.category) {
    case 'cpu': {
      const s = part.specs as CpuSpecs;
      return `${s.socket} · ${s.cores}C/${s.threads}T · ${s.boostClock}GHz · ${s.tdp}W TDP${s.integratedGPU ? ' · iGPU' : ''}`;
    }
    case 'motherboard': {
      const s = part.specs as MotherboardSpecs;
      return `${s.socket} · ${s.chipset} · ${s.formFactor} · ${s.ramType} · ${s.m2Slots} M.2`;
    }
    case 'ram': {
      const s = part.specs as RamSpecs;
      return `${s.type} · ${s.capacityGB}GB (${s.kitCount}x) · ${s.speedMHz}MHz ${s.latency}`;
    }
    case 'gpu': {
      const s = part.specs as GpuSpecs;
      return `${s.vramGB}GB VRAM · ${s.lengthMM}mm · ${s.tdp}W · ${s.powerConnectors}`;
    }
    case 'storage': {
      const s = part.specs as StorageSpecs;
      return `${s.type} · ${s.capacityGB >= 1000 ? `${s.capacityGB / 1000}TB` : `${s.capacityGB}GB`} · ${s.readSpeed} MB/s`;
    }
    case 'psu': {
      const s = part.specs as PsuSpecs;
      return `${s.wattage}W · ${s.efficiencyRating} · ${s.modular}`;
    }
    case 'case': {
      const s = part.specs as CaseSpecs;
      return `${s.formFactorSupport.join('/')} · Max GPU ${s.maxGPULengthMM}mm · Max Cooler ${s.maxCoolerHeightMM}mm`;
    }
    case 'cooler': {
      const s = part.specs as CoolerSpecs;
      return s.type === 'AIO'
        ? `AIO ${s.radiatorSize}mm · ${s.tdpRating}W TDP · ${s.supportedSockets.join('/')}`
        : `Air ${s.heightMM}mm · ${s.tdpRating}W TDP · ${s.supportedSockets.join('/')}`;
    }
    default:
      return part.description;
  }
}

export function PcBuilderWorkspace({
  store,
  storeItems,
  referenceData,
  sharedBuild,
}: {
  store: Store;
  storeItems: StorePartItem[];
  referenceData: CompatibilityReferenceData;
  sharedBuild?: Build | null;
}) {
  const router = useRouter();
  const { user, openAuthModal } = useAuthStore();
  const { addItem, setCartOpen } = useCartStore();
  const {
    selectionsByStore,
    budgetByStore,
    assemblyByStore,
    showIncompatible,
    setSlot,
    addStorage,
    removeStorage,
    clearBuild,
    loadBuildPreset,
    setBudget,
    setAssembly,
    setShowIncompatible,
  } = useBuilderStore();

  const [activePickerSlot, setActivePickerSlot] = useState<BuilderSlotCategory | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerSort, setPickerSort] = useState<'price_asc' | 'price_desc'>('price_asc');
  const [buildName, setBuildName] = useState(sharedBuild?.name || `Custom ${store.name} Build`);
  const [saving, setSaving] = useState(false);

  // Pickup booking modal state
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingDate, setBookingDate] = useState(() => {
    const d = new Date(Date.now() + 86400_000 * 3);
    return d.toISOString().slice(0, 10);
  });
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingCustomerName, setBookingCustomerName] = useState(user?.name || '');
  const [bookingCustomerPhone, setBookingCustomerPhone] = useState(user?.phone || '');
  const [bookingCustomerEmail, setBookingCustomerEmail] = useState(user?.email || '');
  const [bookingBusy, setBookingBusy] = useState(false);

  // Hydrate shared build if URL has ?share=
  useEffect(() => {
    if (sharedBuild) {
      loadBuildPreset(store.slug, sharedBuild.parts, sharedBuild.assemblyRequested);
      toast.success(`Loaded shared build "${sharedBuild.name}"`);
    }
  }, [sharedBuild, store.slug, loadBuildPreset]);

  const selection = useMemo(
    () => selectionsByStore[store.slug] || { storage: [] },
    [selectionsByStore, store.slug]
  );
  const budget = budgetByStore[store.slug] ?? 100000;
  const assemblyRequested = assemblyByStore[store.slug] ?? true;

  const itemByPartId = useMemo(
    () => new Map(storeItems.map((i) => [i.part.id, i])),
    [storeItems]
  );

  // Resolve SelectedPartsMap from IDs
  const selectedMap: SelectedPartsMap = useMemo(() => {
    const getPart = (id?: string) => (id ? itemByPartId.get(id)?.part : undefined);
    return {
      cpu: getPart(selection.cpu),
      motherboard: getPart(selection.motherboard),
      ram: getPart(selection.ram),
      gpu: getPart(selection.gpu),
      storage: (selection.storage || [])
        .map((id) => getPart(id))
        .filter((p): p is Part => Boolean(p)),
      psu: getPart(selection.psu),
      case: getPart(selection.case),
      cooler: getPart(selection.cooler),
    };
  }, [selection, itemByPartId]);

  const compatReport = useMemo(
    () => evaluateCompatibility(selectedMap, referenceData),
    [selectedMap, referenceData]
  );

  const capabilities = useMemo(
    () => calculateBuildCapabilities(selectedMap, referenceData),
    [selectedMap, referenceData]
  );

  const selectedList = useMemo(() => {
    const list: { slot: BuilderSlotCategory; storageIndex?: number; item: StorePartItem }[] = [];
    const addIf = (slot: Exclude<BuilderSlotCategory, 'storage'>, id?: string) => {
      if (!id) return;
      const it = itemByPartId.get(id);
      if (it) list.push({ slot, item: it });
    };
    addIf('cpu', selection.cpu);
    addIf('motherboard', selection.motherboard);
    addIf('ram', selection.ram);
    addIf('gpu', selection.gpu);
    (selection.storage || []).forEach((id, idx) => {
      const it = itemByPartId.get(id);
      if (it) list.push({ slot: 'storage', storageIndex: idx, item: it });
    });
    addIf('psu', selection.psu);
    addIf('case', selection.case);
    addIf('cooler', selection.cooler);
    return list;
  }, [selection, itemByPartId]);

  const partsTotal = selectedList.reduce((sum, entry) => sum + entry.item.inventory.price, 0);
  const grandTotal = partsTotal + (assemblyRequested && selectedList.length > 0 ? store.assemblyFee : 0);
  const budgetDiff = budget - grandTotal;

  // Candidate list for currently opened slot picker
  const pickerCandidates = useMemo(() => {
    if (!activePickerSlot) return [];
    const q = pickerSearch.trim().toLowerCase();
    const raw = storeItems
      .filter(
        (i) =>
          i.part.category === activePickerSlot &&
          i.inventory.isActive &&
          i.inventory.stockQty > 0
      )
      .filter(
        (i) =>
          !q ||
          i.part.name.toLowerCase().includes(q) ||
          i.part.brand.toLowerCase().includes(q) ||
          quickSpecLine(i.part).toLowerCase().includes(q)
      )
      .map((item) => ({
        item,
        evaluation: evaluatePartCandidate(selectedMap, activePickerSlot, item.part, referenceData),
      }));

    const filtered = showIncompatible ? raw : raw.filter((r) => r.evaluation.compatible);
    filtered.sort((a, b) => {
      if (a.evaluation.compatible !== b.evaluation.compatible) {
        return a.evaluation.compatible ? -1 : 1;
      }
      return pickerSort === 'price_asc'
        ? a.item.inventory.price - b.item.inventory.price
        : b.item.inventory.price - a.item.inventory.price;
    });
    return filtered;
  }, [activePickerSlot, storeItems, pickerSearch, pickerSort, selectedMap, showIncompatible, referenceData]);

  // Count compatible in-stock parts per slot for immediate visibility
  const compatibleCountBySlot = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of BUILDER_SLOTS) {
      counts[s.slot] = storeItems.filter((item) => {
        if (item.part.category !== s.slot || item.inventory.stockQty <= 0) return false;
        return evaluatePartCandidate(selectedMap, s.slot, item.part, referenceData).compatible;
      }).length;
    }
    return counts;
  }, [storeItems, selectedMap, referenceData]);

  function handleOptimizeBudget() {
    const result = optimizeBuildWithinBudget(selectedMap, storeItems, budget, referenceData);
    const nextSel = {
      cpu: result.optimized.cpu?.id,
      motherboard: result.optimized.motherboard?.id,
      ram: result.optimized.ram?.id,
      gpu: result.optimized.gpu?.id,
      storage: result.optimized.storage.map((s) => s.id),
      psu: result.optimized.psu?.id,
      case: result.optimized.case?.id,
      cooler: result.optimized.cooler?.id,
    };
    loadBuildPreset(store.slug, nextSel, assemblyRequested);
    if (result.changesMade.length === 0) {
      toast.info('Your build is already optimized within budget');
    } else {
      toast.success(
        `Optimized to ${formatINR(result.totalPrice)} (${result.changesMade.length} adjustment${result.changesMade.length > 1 ? 's' : ''})`
      );
    }
  }

  async function saveOrShareBuild(mode: 'save' | 'share' | 'duplicate') {
    if (selectedList.length === 0) {
      toast.error('Select at least one component first');
      return;
    }
    if (mode === 'save' && !user) {
      openAuthModal('login');
      toast.info('Sign in to save builds to your account');
      return;
    }
    setSaving(true);
    try {
      const nameToUse =
        mode === 'duplicate' ? `${buildName} (Copy)` : buildName || `Custom ${store.name} Build`;
      const res = await fetch('/api/builds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          storeId: store.id,
          name: nameToUse,
          parts: selection,
          assemblyRequested,
          status: 'saved',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not save build');
        return;
      }
      const shareUrl = `${window.location.origin}/store/${store.slug}/builder?share=${data.build.shareToken}`;
      if (mode === 'share') {
        await navigator.clipboard?.writeText(shareUrl);
        toast.success('Shareable build link copied to clipboard');
      } else if (mode === 'duplicate') {
        setBuildName(nameToUse);
        toast.success(`Duplicated build as "${nameToUse}"`);
      } else {
        toast.success(`Saved "${nameToUse}" to your account`);
      }
    } catch {
      toast.error('Network error saving build');
    } finally {
      setSaving(false);
    }
  }

  function handleAddBuildToCart() {
    if (selectedList.length === 0) {
      toast.error('Add components before adding build to cart');
      return;
    }
    if (!compatReport.canCheckout) {
      toast.error(`Resolve ${compatReport.errors.length} compatibility error(s) before checkout`);
      return;
    }
    addItem({
      storeId: store.id,
      storeSlug: store.slug,
      storeName: store.name,
      itemType: 'custom-build',
      refId: `custom-${Date.now()}`,
      name: buildName || `Custom ${store.name} PC`,
      image: selectedMap.case?.image || '/images/gaming-rig-studio.jpg',
      unitPrice: partsTotal,
      quantity: 1,
      assemblyRequested,
      assemblyFee: assemblyRequested ? store.assemblyFee : 0,
      buildPartIds: selectedList.map((e) => e.item.part.id),
      buildPartNames: selectedList.map((e) => e.item.part.name),
    });
    setCartOpen(true);
    toast.success('Custom PC build added to cart');
  }

  async function handleBookPickup(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    setBookingBusy(true);
    try {
      const summary = selectedList
        .slice(0, 4)
        .map((x) => x.item.part.model)
        .join(' + ');
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          storeId: store.id,
          customerName: bookingCustomerName || user.name,
          customerPhone: bookingCustomerPhone || user.phone,
          customerEmail: bookingCustomerEmail || user.email,
          buildSummary: `${buildName}: ${summary} (${selectedList.length} parts)`,
          partIds: selectedList.map((x) => x.item.part.id),
          estimatedTotal: grandTotal,
          preferredDate: bookingDate,
          notes: bookingNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not create booking');
        return;
      }
      setBookingOpen(false);
      toast.success(`Pickup booking ${data.booking.bookingNumber} requested for ${bookingDate}`);
      router.push('/account');
    } finally {
      setBookingBusy(false);
    }
  }

  return (
    <div>
      <StoreSubnav store={store} />

      <main className="print-sheet mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10">
        {/* Builder Header */}
        <div className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-[#22252C] pb-5">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8E94A0]">
              Live Compatibility Workbench · {store.name} ({store.city})
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F1F3F5] sm:text-3xl">
              Custom PC Builder
            </h1>
            <p className="mt-1 text-sm text-[#9A9FA8]">
              Start from any part—selecting a component automatically filters all remaining slots to
              compatible in-stock parts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-[#22252C] bg-[#131417] px-3 py-2 text-xs text-[#D4D7DD]">
              <Switch
                id="show-incompatible-toggle"
                checked={showIncompatible}
                onCheckedChange={setShowIncompatible}
              />
              <label htmlFor="show-incompatible-toggle" className="cursor-pointer select-none">
                Show incompatible parts
              </label>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                clearBuild(store.slug);
                toast.info('Build cleared');
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Clear
            </Button>
          </div>
        </div>

        {/* Main 12-Column Split: Left Slots + Health + Capabilities | Right Sticky Summary */}
        <div className="mt-7 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-8">
            {/* Component Slot Workbench */}
            <section className="overflow-hidden rounded-xl border border-[#22252C] bg-[#131417]">
              <div className="flex items-center justify-between border-b border-[#22252C] bg-[#101114] px-5 py-3.5">
                <span className="text-xs font-semibold text-[#D4D7DD]">
                  Hardware Slots ({selectedList.length} selected)
                </span>
                <span className="font-mono text-xs tabular-nums text-[#8E94A0]">
                  Live Store Inventory · INR
                </span>
              </div>

              <div className="divide-y divide-[#22252C]">
                {BUILDER_SLOTS.map(({ slot, label, required, multi }) => {
                  const jargon = JARGON_GLOSSARY[slot];
                  const isStorage = Boolean(multi && slot === 'storage');
                  const singleSlotId = slot === 'storage' ? undefined : selection[slot];
                  const chosenIds: string[] =
                    slot === 'storage'
                      ? selection.storage || []
                      : singleSlotId
                        ? [singleSlotId]
                        : [];
                  const chosenItems = chosenIds
                    .map((id) => itemByPartId.get(id))
                    .filter((x): x is StorePartItem => Boolean(x));

                  return (
                    <div key={slot} className="p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <h2 className="font-display text-sm font-semibold text-[#F1F3F5]">
                            {label}
                          </h2>
                          {required && (
                            <span className="font-mono text-[10px] uppercase tracking-wider text-[#8E94A0]">
                              Required
                            </span>
                          )}
                          {jargon && (
                            <SimpleTooltip
                              trigger={
                                <button
                                  type="button"
                                  aria-label={`Explain ${label}`}
                                  className="text-[#8E94A0] hover:text-[#EF4444] cursor-pointer transition-colors"
                                >
                                  <HelpCircle className="h-3.5 w-3.5" />
                                </button>
                              }
                              content={
                                <div>
                                  <p className="font-semibold text-[#F1F3F5]">{jargon.title}</p>
                                  <p className="mt-0.5 text-[#D4D7DD]">{jargon.summary}</p>
                                </div>
                              }
                            />
                          )}
                        </div>

                        <div className="no-print flex items-center gap-3">
                          <span className="font-mono text-xs tabular-nums text-[#8E94A0]">
                            {compatibleCountBySlot[slot] || 0} compatible in stock
                          </span>
                          <Button
                            size="sm"
                            variant={chosenItems.length > 0 && !isStorage ? 'outline' : 'dark'}
                            onClick={() => {
                              setPickerSearch('');
                              setActivePickerSlot(slot);
                            }}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            {isStorage
                              ? chosenItems.length > 0
                                ? 'Add Another Drive'
                                : 'Select Storage'
                              : chosenItems.length > 0
                                ? 'Replace'
                                : `Choose ${slot.toUpperCase()}`}
                          </Button>
                        </div>
                      </div>

                      {chosenItems.length > 0 && (
                        <div className="mt-3 space-y-2">
                          {chosenItems.map((it, idx) => (
                            <div
                              key={`${it.part.id}-${idx}`}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#262930] bg-[#101114] px-4 py-3"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold text-[#F1F3F5]">
                                  {it.part.name}
                                </p>
                                <p className="mt-0.5 font-mono text-xs text-[#8E94A0]">
                                  {quickSpecLine(it.part)}
                                </p>
                              </div>
                              <div className="flex items-center gap-4">
                                <span className="font-mono text-sm font-bold tabular-nums text-[#F1F3F5]">
                                  {formatINR(it.inventory.price)}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Remove ${it.part.name}`}
                                  onClick={() => {
                                    if (isStorage) removeStorage(store.slug, idx);
                                    else setSlot(store.slug, slot as Exclude<BuilderSlotCategory, 'storage'>, undefined);
                                  }}
                                  className="no-print rounded-md p-1.5 text-[#8E94A0] hover:bg-[#1A1C21] hover:text-[#F87171] cursor-pointer transition-colors"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Build Health Panel */}
            <section className="rounded-xl border border-[#22252C] bg-[#131417] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#22252C] pb-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
                    Build Health & Compatibility Checks
                  </h2>
                  <p className="text-xs text-[#8E94A0]">
                    Errors block checkout; warnings are advisory and still allowed.
                  </p>
                </div>
                <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
                  <span className="font-semibold text-emerald-400">
                    {compatReport.checks.filter((c) => c.status === 'ok').length} Pass
                  </span>
                  <span className="font-semibold text-amber-400">
                    {compatReport.warnings.length} Warnings
                  </span>
                  <span className="font-semibold text-[#F87171]">
                    {compatReport.errors.length} Errors
                  </span>
                </div>
              </div>

              {compatReport.checks.length === 0 ? (
                <p className="py-6 text-sm text-[#8E94A0]">
                  Select components above to see live compatibility validation across sockets,
                  memory, clearances, storage ports, and power headroom.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-[#22252C]">
                  {compatReport.checks.map((chk) => (
                    <div key={chk.id} className="flex items-start gap-3 py-3 text-xs">
                      {chk.status === 'ok' && (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      )}
                      {chk.status === 'warning' && (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      )}
                      {chk.status === 'error' && (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
                      )}
                      <div className="flex-1">
                        <span className="font-semibold text-[#F1F3F5]">{chk.ruleName}:</span>{' '}
                        <span
                          className={
                            chk.status === 'error'
                              ? 'font-medium text-[#F87171]'
                              : chk.status === 'warning'
                                ? 'text-amber-300'
                                : 'text-[#9A9FA8]'
                          }
                        >
                          {chk.message}
                        </span>
                      </div>
                      <span
                        className={`font-mono text-[11px] font-semibold uppercase ${
                          chk.status === 'error'
                            ? 'text-[#F87171]'
                            : chk.status === 'warning'
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                        }`}
                      >
                        {chk.status === 'ok' ? 'Pass' : chk.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Live Build Capabilities Panel */}
            <section className="rounded-xl border border-[#22252C] bg-[#131417] p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#22252C] pb-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
                    Live Build Capabilities
                  </h2>
                  <p className="text-xs text-[#8E94A0]">
                    Updates automatically as you swap components.
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-[#8E94A0]">{capabilities.performanceTier}</p>
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#EF4444]">
                    {capabilities.performanceScore}
                    <span className="text-xs font-normal text-[#8E94A0]"> / 100</span>
                  </p>
                </div>
              </div>

              {/* Bottleneck & Power Strip */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-lg border border-[#22252C] bg-[#101114] p-4">
                  <p className="text-xs text-[#8E94A0]">Estimated System Draw</p>
                  <p className="mt-1 flex items-center gap-1.5 font-mono text-lg font-bold tabular-nums text-[#F1F3F5]">
                    <Zap className="h-4 w-4 text-amber-400" />
                    {capabilities.estimatedWattage}W
                  </p>
                </div>
                <div className="rounded-lg border border-[#22252C] bg-[#101114] p-4">
                  <p className="text-xs text-[#8E94A0]">Recommended PSU (+30%)</p>
                  <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#F1F3F5]">
                    {capabilities.recommendedPsuWatts > 0
                      ? `${capabilities.recommendedPsuWatts}W+`
                      : '—'}
                  </p>
                </div>
                <div className="rounded-lg border border-[#22252C] bg-[#101114] p-4">
                  <p className="text-xs text-[#8E94A0]">CPU / GPU Balance</p>
                  <p
                    className={`mt-1 text-xs font-semibold ${
                      capabilities.bottleneck.severity === 'high'
                        ? 'text-[#F87171]'
                        : capabilities.bottleneck.severity === 'mild'
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                    }`}
                  >
                    {capabilities.bottleneck.message}
                  </p>
                </div>
              </div>

              {/* Workload Suitability Ratings (/5) */}
              <div>
                <h3 className="text-xs font-semibold text-[#D4D7DD]">
                  Workload Suitability Ratings (out of 5)
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    { label: 'Gaming', val: capabilities.suitability.gaming },
                    { label: 'Video Editing', val: capabilities.suitability.videoEditing },
                    { label: '3D & Rendering', val: capabilities.suitability.rendering3d },
                    { label: 'Programming', val: capabilities.suitability.programming },
                    { label: 'Office & Study', val: capabilities.suitability.officeStudy },
                    { label: 'AI / ML Workloads', val: capabilities.suitability.aiMl },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-lg border border-[#22252C] bg-[#101114] p-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#D4D7DD]">{item.label}</span>
                        <span className="font-mono font-bold tabular-nums text-[#F1F3F5]">
                          {item.val.toFixed(1)}/5
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#22252C]">
                        <div
                          className="h-full rounded-full bg-[#C81E2B] transition-all"
                          style={{ width: `${(item.val / 5) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Estimated FPS Lookup Table */}
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[#D4D7DD]">
                    Estimated Game FPS ({capabilities.fpsTierLabel})
                  </h3>
                  <span className="text-[11px] text-[#8E94A0]">
                    Estimates based on GPU tier benchmarks
                  </span>
                </div>
                <div className="mt-2.5 overflow-x-auto rounded-lg border border-[#22252C]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#22252C] bg-[#101114] text-[#8E94A0]">
                        <th className="px-4 py-2.5 font-semibold">Game Title</th>
                        <th className="px-4 py-2.5 font-semibold">1080p High</th>
                        <th className="px-4 py-2.5 font-semibold">1440p High</th>
                        <th className="px-4 py-2.5 font-semibold">4K Ultra</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#22252C] font-mono tabular-nums">
                      {capabilities.estimatedFps.map((row) => (
                        <tr key={row.game}>
                          <td className="px-4 py-2.5 font-sans font-medium text-[#F1F3F5]">
                            {row.game}
                          </td>
                          <td className="px-4 py-2.5 text-[#D4D7DD]">{row.fps1080p}</td>
                          <td className="px-4 py-2.5 text-[#D4D7DD]">{row.fps1440p}</td>
                          <td className="px-4 py-2.5 text-[#D4D7DD]">{row.fps4k}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Upgrade Path Notes */}
              {capabilities.upgradeNotes.length > 0 && (
                <div className="border-t border-[#22252C] pt-4">
                  <h3 className="text-xs font-semibold text-[#D4D7DD]">Upgrade Path Notes</h3>
                  <ul className="mt-2 space-y-1 text-xs text-[#9A9FA8]">
                    {capabilities.upgradeNotes.map((note, idx) => (
                      <li key={idx}>· {note}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>

          {/* Sticky Summary Sidebar */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 space-y-5">
              {/* Budget Meter */}
              <div className="no-print rounded-xl border border-[#22252C] bg-[#131417] p-5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#D4D7DD]">Target Budget (INR)</label>
                  <Input
                    type="number"
                    step={5000}
                    min={25000}
                    max={500000}
                    value={budget}
                    onChange={(e) => setBudget(store.slug, Number(e.target.value) || 0)}
                    className="h-8 w-32 font-mono text-xs text-right"
                  />
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#22252C]">
                  <div
                    className={`h-full rounded-full transition-all ${
                      budgetDiff < 0 ? 'bg-[#EF4444]' : 'bg-[#C81E2B]'
                    }`}
                    style={{
                      width: `${Math.min(100, budget > 0 ? (grandTotal / budget) * 100 : 0)}%`,
                    }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      budgetDiff < 0 ? 'text-[#F87171]' : 'text-emerald-400'
                    }`}
                  >
                    {budgetDiff >= 0
                      ? `${formatINR(budgetDiff)} remaining`
                      : `${formatINR(Math.abs(budgetDiff))} over budget`}
                  </span>
                  <button
                    type="button"
                    onClick={handleOptimizeBudget}
                    className="inline-flex items-center gap-1 font-medium text-[#EF4444] hover:text-[#F87171] hover:underline cursor-pointer"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Optimize within budget
                  </button>
                </div>
              </div>

              {/* Build Summary Card */}
              <div className="rounded-xl border border-[#22252C] bg-[#131417] p-6 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#8E94A0]">
                    Build Title
                  </label>
                  <Input
                    value={buildName}
                    onChange={(e) => setBuildName(e.target.value)}
                    className="h-9 text-sm font-medium"
                  />
                </div>

                <div className="max-h-60 space-y-2 overflow-y-auto border-y border-[#22252C] py-3 text-xs">
                  {selectedList.length === 0 ? (
                    <p className="py-4 text-center text-[#8E94A0]">No parts selected yet.</p>
                  ) : (
                    selectedList.map((entry, idx) => (
                      <div key={`${entry.item.part.id}-${idx}`} className="flex justify-between gap-2">
                        <span className="truncate text-[#D4D7DD]">
                          <span className="font-mono text-[10px] uppercase text-[#8E94A0]">
                            {entry.slot}:
                          </span>{' '}
                          {entry.item.part.model}
                        </span>
                        <span className="font-mono font-medium tabular-nums text-[#F1F3F5] shrink-0">
                          {formatINR(entry.item.inventory.price)}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {/* Assembly Toggle */}
                <label className="flex items-start gap-2.5 rounded-lg border border-[#22252C] bg-[#101114] p-3 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={assemblyRequested}
                    onChange={(e) => setAssembly(store.slug, e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#C81E2B]"
                  />
                  <span className="flex-1">
                    <span className="block font-semibold text-[#F1F3F5]">
                      Request Professional Assembly (+{formatINR(store.assemblyFee)})
                    </span>
                    <span className="text-[#8E94A0]">
                      Built, cable-managed & stress-tested by {store.name} in{' '}
                      {store.assemblyTurnaroundDays} days.
                    </span>
                  </span>
                </label>

                <div className="space-y-1.5 pt-1 text-sm">
                  <div className="flex justify-between text-xs text-[#8E94A0]">
                    <span>Estimated Wattage</span>
                    <span className="font-mono tabular-nums text-[#D4D7DD]">
                      {capabilities.estimatedWattage}W
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-[#F1F3F5]">
                    <span>Total Estimate (incl. GST)</span>
                    <span className="font-mono tabular-nums">{formatINR(grandTotal)}</span>
                  </div>
                </div>

                {!compatReport.canCheckout && (
                  <p className="rounded-lg border border-[#C81E2B]/50 bg-[#C81E2B]/10 p-2.5 text-xs font-medium text-[#F87171]">
                    Fix {compatReport.errors.length} compatibility error(s) before checkout.
                  </p>
                )}

                <div className="no-print space-y-2.5 pt-1">
                  <Button
                    size="lg"
                    variant="primary"
                    className="w-full"
                    disabled={selectedList.length === 0 || !compatReport.canCheckout}
                    onClick={handleAddBuildToCart}
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Add Build to Cart
                  </Button>
                  <Button
                    size="md"
                    variant="dark"
                    className="w-full"
                    disabled={selectedList.length === 0 || !compatReport.canCheckout}
                    onClick={() => {
                      if (!user) {
                        openAuthModal('login');
                        toast.info('Sign in to book a store pickup');
                        return;
                      }
                      setBookingCustomerName(user.name);
                      setBookingCustomerEmail(user.email);
                      setBookingCustomerPhone(user.phone);
                      setBookingOpen(true);
                    }}
                  >
                    <Calendar className="h-4 w-4" />
                    Book This Build for Pickup
                  </Button>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={saving}
                      onClick={() => saveOrShareBuild('save')}
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Build
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={saving}
                      onClick={() => saveOrShareBuild('share')}
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Share Link
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={saving}
                      onClick={() => saveOrShareBuild('duplicate')}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Duplicate
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => window.print()}
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      Export PDF
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* Part Selection Modal */}
        <Dialog
          open={activePickerSlot !== null}
          onOpenChange={(o) => !o && setActivePickerSlot(null)}
        >
          <DialogContent
            title={
              activePickerSlot
                ? `Select ${CATEGORY_LABELS[activePickerSlot]} · ${store.name}`
                : 'Select Component'
            }
            description="Only live in-stock parts from this store are shown."
            className="max-w-3xl"
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E94A0]" />
                  <Input
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Filter by brand, socket, capacity..."
                    className="h-9 pl-8 text-xs"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 text-xs text-[#9A9FA8]">
                    <Switch checked={showIncompatible} onCheckedChange={setShowIncompatible} />
                    <span>Show incompatible</span>
                  </div>
                  <select
                    value={pickerSort}
                    onChange={(e) => setPickerSort(e.target.value as 'price_asc' | 'price_desc')}
                    className="h-9 rounded-lg border border-[#262930] bg-[#101114] px-2.5 text-xs text-[#F1F3F5]"
                  >
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                  </select>
                </div>
              </div>

              <div className="max-h-[55vh] divide-y divide-[#22252C] overflow-y-auto rounded-lg border border-[#22252C]">
                {pickerCandidates.length === 0 ? (
                  <div className="py-12 text-center text-sm text-[#8E94A0]">
                    No compatible in-stock parts match your current build and search. Toggle
                    &ldquo;Show incompatible&rdquo; to inspect why parts were filtered out.
                  </div>
                ) : (
                  pickerCandidates.map(({ item, evaluation }) => (
                    <div
                      key={item.inventory.id}
                      className={`flex flex-wrap items-center justify-between gap-4 p-4 ${
                        evaluation.compatible ? 'bg-[#131417]' : 'bg-[#101114] opacity-65'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs text-[#8E94A0]">
                          <span>{item.part.brand}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-emerald-400">
                            {item.inventory.stockQty} in stock
                          </span>
                        </div>
                        <p className="mt-0.5 text-sm font-semibold text-[#F1F3F5]">
                          {item.part.name}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-[#9A9FA8]">
                          {quickSpecLine(item.part)}
                        </p>
                        {!evaluation.compatible && (
                          <p className="mt-1.5 text-xs font-medium text-[#F87171]">
                            Incompatible: {evaluation.reasons.join(' · ')}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-bold tabular-nums text-[#F1F3F5]">
                          {formatINR(item.inventory.price)}
                        </span>
                        <Button
                          size="sm"
                          variant={evaluation.compatible ? 'primary' : 'outline'}
                          onClick={() => {
                            if (!activePickerSlot) return;
                            if (activePickerSlot === 'storage') {
                              addStorage(store.slug, item.part.id);
                            } else {
                              setSlot(store.slug, activePickerSlot, item.part.id);
                            }
                            setActivePickerSlot(null);
                            if (!evaluation.compatible) {
                              toast.warning(
                                `Selected ${item.part.model} — see Build Health to resolve conflict`
                              );
                            }
                          }}
                        >
                          {evaluation.compatible ? 'Select' : 'Select Anyway'}
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Book Build for Pickup Modal */}
        <Dialog open={bookingOpen} onOpenChange={setBookingOpen}>
          <DialogContent
            title={`Book Pickup at ${store.name}`}
            description="Reserve your custom build parts and assembly slot with a preferred store pickup date."
          >
            <form onSubmit={handleBookPickup} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Name</label>
                  <Input
                    required
                    value={bookingCustomerName}
                    onChange={(e) => setBookingCustomerName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Phone</label>
                  <Input
                    required
                    value={bookingCustomerPhone}
                    onChange={(e) => setBookingCustomerPhone(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Email</label>
                  <Input
                    type="email"
                    required
                    value={bookingCustomerEmail}
                    onChange={(e) => setBookingCustomerEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                    Preferred Pickup Date
                  </label>
                  <Input
                    type="date"
                    required
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                  Assembly or BIOS Notes
                </label>
                <Textarea
                  value={bookingNotes}
                  onChange={(e) => setBookingNotes(e.target.value)}
                  placeholder="Optional: Enable XMP/EXPO, install Linux/Windows trial, quiet fan curve..."
                />
              </div>
              <div className="flex items-center justify-between border-t border-[#22252C] pt-3 text-sm">
                <span className="text-[#9A9FA8]">Estimated Total</span>
                <span className="font-mono font-bold tabular-nums text-[#F1F3F5]">
                  {formatINR(grandTotal)}
                </span>
              </div>
              <Button type="submit" className="w-full" disabled={bookingBusy}>
                {bookingBusy ? 'Submitting Booking...' : 'Confirm Pickup Booking'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
