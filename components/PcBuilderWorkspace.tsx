'use client';

import { ContactLink } from './ContactLink';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Copy,
  FileDown,
  MessageCircle,
  Phone,
  RefreshCw,
  Save,
  Share2,
  ShoppingBag,
  SlidersHorizontal,
  XCircle,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import Link from 'next/link';
import Image from 'next/image';
import { QuoteDialog } from '@/components/QuoteForm';
import { estimateTotal, PRICE_NOTICE } from '@/lib/quotation';
import { SiteFooter } from '@/components/SiteFooter';
import { Button, Dialog, DialogContent, Input } from '@/components/ui/primitives';
import {
  calculateBuildCapabilities,
  evaluateCompatibility,
  optimizeBuildWithinBudget,
  SelectedPartsMap,
} from '@/lib/compatibility-engine';
import { BuildSheet } from './BuildSheet';
import { formatINR } from '@/lib/format';
import { authHeaders, useAuthStore, useBuilderStore, useCartStore } from '@/lib/store';
import { getPhoneHref } from '@/lib/whatsapp';
import {
  Build,
  PrebuiltPC,
  BuilderSlotCategory,
  CompatibilityReferenceData,
  Part,
  Store,
  StorePartItem,
} from '@/lib/types';

import { BuilderParts } from './BuilderParts';
import { PartPicker, type Choice } from './PartPicker';
import {
  evaluateBuilderChoice,
  buildSlots,
  getBuildProgress,
  slotHint,
  type BuildSlot,
} from '@/lib/builderGuide';
import './builder.css';

export function PcBuilderWorkspace({
  store,
  storeItems,
  referenceData,
  sharedBuild,
  sampleBuilds,
}: {
  store: Store;
  storeItems: StorePartItem[];
  referenceData: CompatibilityReferenceData;
  sharedBuild?: Build | null;
  sampleBuilds: PrebuiltPC[];
}) {
  const { user, openAuthModal } = useAuthStore();
  const { addItem, setCartOpen } = useCartStore();
  const {
    selectionsByStore,
    budgetByStore,
    assemblyByStore,
    setSlot,
    addStorage,
    removeStorage,
    clearBuild,
    loadBuildPreset,
    setBudget,
    setAssembly,
  } = useBuilderStore();

  const [pendingSample, setPendingSample] = useState<PrebuiltPC | null>(null);
  const [picker, setPicker] = useState<BuildSlot | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [preview, setPreview] = useState<ReturnType<typeof optimizeBuildWithinBudget> | null>(null);
  const [buildName, setBuildName] = useState(sharedBuild?.name || `Custom ${store.name} Build`);
  const [saving, setSaving] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);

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

  const itemByPartId = useMemo(() => new Map(storeItems.map((i) => [i.part.id, i])), [storeItems]);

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

  const hasUnpricedParts = selectedList.some(({ item }) => !item.inventory.price);
  const partsTotal = selectedList.reduce((sum, entry) => sum + entry.item.inventory.price, 0);
  const grandTotal =
    partsTotal + (assemblyRequested && selectedList.length > 0 ? store.assemblyFee : 0);
  const previewHasUnpriced = Boolean(preview && Object.values(preview.optimized).flat().some(
    part => part && !itemByPartId.get(part.id)?.inventory.price
  ));
  const budgetDiff = budget - grandTotal;

  const progress = getBuildProgress(selectedMap);
  const hasParts = selectedList.length > 0;
  const choices = useMemo(() => {
    const groups = new Map<string, Choice[]>();
    for (const { slot } of buildSlots) {
      const candidates = storeItems
        .filter((item) => item.part.category === slot && item.inventory.isActive)
        .sort((a, b) => a.inventory.price - b.inventory.price)
        .map((item) => ({
          item,
          evaluation: evaluateBuilderChoice(selectedMap, item, storeItems, referenceData),
        }));
      groups.set(slot, candidates);
    }
    return groups;
  }, [selectedMap, storeItems, referenceData]);

  const conflicts = new Set(compatReport.errors.flatMap((error) => error.involvedParts));
  const needsRepair = conflicts.size > 0;
  const repairSlot = buildSlots.find((row) =>
    selectedList.some((line) => line.slot === row.slot && conflicts.has(line.item.part.id))
  );
  const next = needsRepair ? repairSlot : progress.missing[0];
  const canOrder = hasParts && !needsRepair && (!assemblyRequested || !progress.missing.length);
  const fee = assemblyRequested ? store.assemblyFee : 0;
  const nextLabel = next
    ? (needsRepair ? 'Review ' : hasParts ? 'Choose ' : 'Start with ') + next.short
    : 'Review build';

  function useSample(build: PrebuiltPC) {
    const parts: Build['parts'] = { storage: [] };
    for (const id of build.partIds) {
      const category = itemByPartId.get(id)?.part.category;
      if (category === 'storage') parts.storage.push(id);
      else if (category && category !== 'peripheral') parts[category] = id;
    }
    loadBuildPreset(store.slug, parts, assemblyRequested);
    setBuildName(build.name);
    setPendingSample(null);
    toast.success('Sample loaded. You can change any component.');
    document.getElementById('builder-components')?.scrollIntoView({ block: 'start' });
  }

  function suggestParts() {
    const result = optimizeBuildWithinBudget(
      selectedMap,
      storeItems,
      Math.max(0, budget - fee),
      referenceData
    );
    if (!result.changesMade.length) {
      toast.info(budgetDiff < 0 ? 'No cheaper compatible swaps found' : 'No changes suggested');
      return;
    }
    setPreview(result);
  }

  function applySuggestion(result: ReturnType<typeof optimizeBuildWithinBudget>) {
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
    setPreview(null);
    toast.success('Parts list updated');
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
      const shareUrl = `${window.location.origin}/builder?share=${data.build.shareToken}`;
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

  function handleAddBuildToCart(reference: string) {
    if (selectedList.length === 0) {
      toast.error('Add components before adding build to quote basket');
      return;
    }
    if (!canOrder) {
      toast.error('Review the missing or conflicting parts first');
      return;
    }
    addItem({
      storeId: store.id,
      storeSlug: store.slug,
      storeName: store.name,
      itemType: 'custom-build',
      refId: reference,
      name: buildName || `Custom ${store.name} PC`,
      image: selectedMap.case?.image || '/images/gaming-rig-studio.jpg',
      unitPrice: partsTotal,
      quantity: 1,
      assemblyRequested,
      assemblyFee: assemblyRequested ? store.assemblyFee : 0,
      buildPartIds: selectedList.map((e) => e.item.part.id),
      hasUnpricedParts,
      buildPartNames: selectedList.map((e) => e.item.part.name),
    });
    setCartOpen(true);
    toast.success('Custom PC build added to quote basket');
  }


  const buildQuantities = new Map<string, { name: string; quantity: number }>();
  for (const { item } of selectedList) {
    const entry = buildQuantities.get(item.part.id);
    buildQuantities.set(item.part.id, { name: item.part.name, quantity: (entry?.quantity ?? 0) + 1 });
  }
  const quoteLines = [
    `Build: ${buildName || 'Custom PC'}`,
    ...Array.from(buildQuantities.values(), item => `${item.quantity} × ${item.name}`),
    ...(assemblyRequested ? ['Workshop assembly requested'] : []),
    `Estimated budget: ${hasParts ? estimateTotal(grandTotal, hasUnpricedParts) : "No parts selected"}`,
    `Compatibility: ${compatReport.errors.length ? 'Conflicts found' : progress.missing.length ? 'Incomplete build' : compatReport.warnings.length ? 'Compatible with warnings' : 'Compatible'}`,
    ...compatReport.warnings.map(warning => warning.message),
  ];

  return (
    <div>
      <main className="pc-builder print-sheet">
        <header className="builder-heading">
          <div>
            <h1>Build your PC</h1>
            <p>Choose parts one step at a time, then request a quote for your build.</p>
          </div>
          {hasParts && (
            <button
              type="button"
              className="reset-build no-print"
              onClick={() => setConfirmClear(true)}
            >
              <RefreshCw size={16} />
              Start over
            </button>
          )}
        </header>
        <div className="builder-layout">
          <div className="builder-main">
            <section className="builder-guide-card no-print" aria-label="Next build step">
              <div className="builder-progress">
                <span aria-live="polite">{progress.completed} of {progress.total} parts selected</span>
                <progress max={progress.total} value={progress.completed} aria-label="Build progress" />
              </div>
              <h2>{needsRepair ? 'Review your selection' : next ? nextLabel : 'Your build is ready to review'}</h2>
              {next && <p>{needsRepair ? compatReport.errors[0]?.message : slotHint(next, selectedMap)}</p>}
              <div className="builder-guide-actions">
                {next ? <Button onClick={() => setPicker(next)}>{nextLabel}<ArrowRight size={16} /></Button>
                  : <Button onClick={() => setBookingOpen(true)}>Request a Quote<ArrowRight size={16} /></Button>}
                {!hasParts && <Link href="/find-my-pc">Help me choose a build</Link>}
              </div>
            </section>
            <div className="builder-parts-heading">
              <h2>Components</h2>
            </div>
            <BuilderParts
              parts={selectedMap}
              next={next}
              hasParts={hasParts}
              choices={choices}
              inventory={itemByPartId}
              conflicts={conflicts}
              onOpen={setPicker}
              onRemove={({ slot }, index) => {
                if (slot === 'storage') removeStorage(store.slug, index);
                else setSlot(store.slug, slot, undefined);
              }}
            />
            {sampleBuilds.length > 0 && (
              <section className="builder-samples no-print">
                <h2>Start from a sample build</h2>
                <p>Load a configuration, then change any part to make it your own.</p>
                <div className="builder-sample-grid">
                  {sampleBuilds.map(build => (
                    <article key={build.id}>
                      <div className="builder-sample-photo">
                        <Image src={build.images[0] || '/photos/black-tower.jpg'} alt="" fill sizes="(max-width:760px) 100vw, 300px" />
                      </div>
                      <div className="builder-sample-copy">
                        <h3>{build.name}</h3>
                        <Button variant="outline" size="sm" onClick={() => hasParts ? setPendingSample(build) : useSample(build)}>
                          Use this build <ArrowRight size={14} />
                        </Button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
            {hasParts && (
              <>
                <details className="builder-detail" open={needsRepair || undefined}>
                  <summary>Compatibility checks · {compatReport.errors.length} conflicts · {compatReport.warnings.length} warnings</summary>
                  <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
                      <div>
                        <h2 className="font-display text-lg font-semibold text-[var(--text)]">
                          Compatibility checks
                        </h2>
                        <p className="text-xs text-[var(--muted)]">
                          Resolve any conflicts before requesting your final quote.
                        </p>
                      </div>
                      <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
                        <span className="font-semibold text-emerald-700">
                          {compatReport.checks.filter((c) => c.status === 'ok').length} Pass
                        </span>
                        <span className="font-semibold text-amber-800">
                          {compatReport.warnings.length} Warnings
                        </span>
                        <span className="font-semibold text-[#a82430]">
                          {compatReport.errors.length} Errors
                        </span>
                      </div>
                    </div>

                    {compatReport.checks.length === 0 ? (
                      <p className="py-6 text-sm text-[var(--muted)]">
                        Select components above to see live compatibility validation across sockets,
                        memory, clearances, storage ports, and power headroom.
                      </p>
                    ) : (
                      <div className="mt-4 divide-y divide-[#e0e4e9]">
                        {compatReport.checks.map((chk) => (
                          <div key={chk.id} className="flex items-start gap-3 py-3 text-xs">
                            {chk.status === 'ok' && (
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                            )}
                            {chk.status === 'warning' && (
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
                            )}
                            {chk.status === 'error' && (
                              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#a82430]" />
                            )}
                            <div className="flex-1">
                              <span className="font-semibold text-[var(--text)]">
                                {chk.ruleName}:
                              </span>{' '}
                              <span
                                className={
                                  chk.status === 'error'
                                    ? 'font-medium text-[#a82430]'
                                    : chk.status === 'warning'
                                      ? 'text-amber-800'
                                      : 'text-[var(--muted)]'
                                }
                              >
                                {chk.message}
                              </span>
                            </div>
                            <span
                              className={`font-mono text-xs font-medium ${
                                chk.status === 'error'
                                  ? 'text-[#a82430]'
                                  : chk.status === 'warning'
                                    ? 'text-amber-800'
                                    : 'text-emerald-700'
                              }`}
                            >
                              {chk.status === 'ok' ? 'Pass' : chk.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </details>

                {selectedMap.cpu && (
                  <details className="builder-detail">
                    <summary>Performance estimates and upgrade notes</summary>
                    <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-6">
                      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
                        <div>
                          <h2 className="font-display text-lg font-semibold text-[var(--text)]">
                            Live Build Capabilities
                          </h2>
                          <p className="text-xs text-[var(--muted)]">
                            Estimates change as you add parts. Actual results depend on game
                            settings.
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-[var(--muted)]">
                            {capabilities.performanceTier}
                          </p>
                          <p className="font-mono text-2xl font-semibold tabular-nums text-[var(--accent)]">
                            {capabilities.performanceScore}
                            <span className="text-xs font-normal text-[var(--muted)]"> / 100</span>
                          </p>
                        </div>
                      </div>

                      {/* Bottleneck & Power Strip */}
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="rounded-lg border border-[var(--line)] bg-[#f5f7fa] p-4">
                          <p className="text-xs text-[var(--muted)]">Estimated System Draw</p>
                          <p className="mt-1 flex items-center gap-1.5 font-mono text-lg font-semibold tabular-nums text-[var(--text)]">
                            <Zap className="h-4 w-4 text-amber-800" />
                            {capabilities.estimatedWattage}W
                          </p>
                        </div>
                        <div className="rounded-lg border border-[var(--line)] bg-[#f5f7fa] p-4">
                          <p className="text-xs text-[var(--muted)]">Recommended PSU (+30%)</p>
                          <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[var(--text)]">
                            {capabilities.recommendedPsuWatts > 0
                              ? `${capabilities.recommendedPsuWatts}W+`
                              : '—'}
                          </p>
                        </div>
                        <div className="rounded-lg border border-[var(--line)] bg-[#f5f7fa] p-4">
                          <p className="text-xs text-[var(--muted)]">CPU / GPU Balance</p>
                          <p
                            className={`mt-1 text-xs font-semibold ${
                              capabilities.bottleneck.severity === 'high'
                                ? 'text-[#a82430]'
                                : capabilities.bottleneck.severity === 'mild'
                                  ? 'text-amber-800'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {capabilities.bottleneck.message}
                          </p>
                        </div>
                      </div>

                      {/* Workload Suitability Ratings (/5) */}
                      <div>
                        <h3 className="text-xs font-semibold text-[#354253]">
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
                              className="rounded-lg border border-[var(--line)] bg-[#f5f7fa] p-3"
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-[#354253]">{item.label}</span>
                                <span className="font-mono font-semibold tabular-nums text-[var(--text)]">
                                  {item.val.toFixed(1)}/5
                                </span>
                              </div>
                              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#e0e4e9]">
                                <div
                                  className="h-full rounded-full bg-[#C81E2B] transition-colors"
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
                          <h3 className="text-xs font-semibold text-[#354253]">
                            Estimated Game FPS ({capabilities.fpsTierLabel})
                          </h3>
                          <span className="text-xs text-[var(--muted)]">
                            Estimates based on GPU tier benchmarks
                          </span>
                        </div>
                        <div className="mt-2.5 overflow-x-auto rounded-lg border border-[var(--line)]">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-[var(--line)] bg-[#f5f7fa] text-[var(--muted)]">
                                <th className="px-4 py-2.5 font-semibold">Game Title</th>
                                <th className="px-4 py-2.5 font-semibold">1080p High</th>
                                <th className="px-4 py-2.5 font-semibold">1440p High</th>
                                <th className="px-4 py-2.5 font-semibold">4K Ultra</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#e0e4e9] font-mono tabular-nums">
                              {capabilities.estimatedFps.map((row) => (
                                <tr key={row.game}>
                                  <td className="px-4 py-2.5 font-sans font-medium text-[var(--text)]">
                                    {row.game}
                                  </td>
                                  <td className="px-4 py-2.5 text-[#354253]">{row.fps1080p}</td>
                                  <td className="px-4 py-2.5 text-[#354253]">{row.fps1440p}</td>
                                  <td className="px-4 py-2.5 text-[#354253]">{row.fps4k}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Upgrade Path Notes */}
                      {capabilities.upgradeNotes.length > 0 && (
                        <div className="border-t border-[var(--line)] pt-4">
                          <h3 className="text-xs font-semibold text-[#354253]">
                            Upgrade Path Notes
                          </h3>
                          <ul className="mt-2 space-y-1 text-xs text-[var(--muted)]">
                            {capabilities.upgradeNotes.map((note, idx) => (
                              <li key={idx}>· {note}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </section>
                  </details>
                )}
              </>
            )}
          </div>
          <aside>
            <section className="builder-quote" id="build-summary">
              <h2>Your build</h2>
              <div className="quote-total" aria-live="polite">
                {estimateTotal(grandTotal, hasUnpricedParts)}
              </div>
              <div className="quote-line">
                <span>Parts ({selectedList.length})</span>
                <span>{estimateTotal(partsTotal, hasUnpricedParts)}</span>
              </div>
              {hasParts && (
                <details className="quote-breakdown">
                  <summary>Itemized prices</summary>
                  <BuildSheet
                    lines={selectedList.map(({ item }) => ({
                      part: item.part,
                      price: item.inventory.price,
                    }))}
                  />
                </details>
              )}
              <label className="quote-line assembly">
                <input
                  type="checkbox"
                  checked={assemblyRequested}
                  onChange={(e) => setAssembly(store.slug, e.target.checked)}
                />
                Store assembly{' '}
                <span>
                  {assemblyRequested && hasParts
                    ? formatINR(fee)
                    : '+' + formatINR(store.assemblyFee)}
                </span>
              </label>
              <p className="quote-note">
                {!assemblyRequested
                  ? 'Parts only. You’ll assemble the PC yourself.'
                  : !hasParts
                    ? 'Assembly is added when you choose your first part.'
                    : 'Assembly and testing in ' + store.assemblyTurnaroundDays + ' days'}
              </p>
              {hasParts && (
                <div className="quote-line">
                  <span>Estimated power draw</span>
                  <span>{capabilities.estimatedWattage} W</span>
                </div>
              )}
              <div className="budget no-print">
                <label className="quote-line" htmlFor="budget">
                  Budget (₹)
                  <Input
                    id="budget"
                    type="number"
                    aria-label="Target budget in rupees"
                    step={1000}
                    min={0}
                    value={budget || ''}
                    onChange={(e) =>
                      setBudget(store.slug, Math.max(0, Number(e.target.value) || 0))
                    }
                  />
                </label>
                {!hasUnpricedParts && <>
                <progress
                  max={Math.max(1, budget)}
                  value={grandTotal}
                  aria-label="Budget used"
                  data-over={budgetDiff < 0}
                />
                <p className={budgetDiff < 0 ? 'part-problem' : ''}>
                  {formatINR(Math.abs(budgetDiff))} {budgetDiff < 0 ? 'over budget' : 'remaining'}
                </p></>}
                <p className="quote-notice">{PRICE_NOTICE}</p>
              </div>
              {!next && (
                <p className="ready-build">
                  <CheckCircle2 size={16} />
                  All essential parts selected
                </p>
              )}
              <div className="no-print space-y-3">
                {canOrder && (
                  <>
                    <Button
                      size="lg"
                      variant="primary"
                      className="w-full"
                      onClick={() => setBookingOpen(true)}
                    >
                      <Calendar className="h-4 w-4" />
                      Request a Quote
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => handleAddBuildToCart('custom-' + crypto.randomUUID())}
                    >
                      <ShoppingBag className="h-4 w-4" />
                      {assemblyRequested ? 'Add build to basket' : 'Add parts to basket'}
                    </Button>
                  </>
                )}
                <Button className="w-full" variant="outline" onClick={suggestParts}>
                  <SlidersHorizontal size={16} />
                  Suggest parts for my budget
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  {!canOrder && <Link href="/quote">Request a Quote</Link>}
                  <ContactLink
                    href={getPhoneHref(store.phone)}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#d6dde5] bg-[#f5f7fa] px-3 text-xs font-medium text-[#354253] hover:border-[#9aa8b7] hover:bg-[#edf1f5] transition-colors"
                  >
                    <Phone className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Call the store
                  </ContactLink>
                </div>

                {hasParts && (
                  <details className="builder-detail">
                    <summary>Save, share or export</summary>
                    <div className="quote-name">
                      <label htmlFor="build-name">Build name</label>
                      <Input
                        id="build-name"
                        value={buildName}
                        onChange={(e) => setBuildName(e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2">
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
                      <Button size="sm" variant="outline" onClick={() => window.print()}>
                        <FileDown className="h-3.5 w-3.5" />
                        Export PDF
                      </Button>
                    </div>
                  </details>
                )}
              </div>
            </section>
          </aside>
        </div>

        {picker && (
          <PartPicker
            row={picker}
            choices={choices.get(picker.slot) ?? []}
            parts={selectedMap}
            lines={selectedList.map((line) => line.item)}
            fee={fee}
            budget={budget}
            onClose={() => setPicker(null)}
            onPick={(item) => {
              if (picker.slot === 'storage') addStorage(store.slug, item.part.id);
              else setSlot(store.slug, picker.slot, item.part.id);
              setPicker(null);
            }}
          />
        )}
        <Dialog open={Boolean(pendingSample)} onOpenChange={open => { if (!open) setPendingSample(null); }}>
          <DialogContent className="light-workspace-dialog" title="Replace your current parts?"
            description="Loading this sample replaces your current component selection.">
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="outline" onClick={() => setPendingSample(null)}>Keep my build</Button>
              <Button onClick={() => { if (pendingSample) useSample(pendingSample); }}>Load sample</Button>
            </div>
          </DialogContent>
        </Dialog>
        <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
          <DialogContent
            className="light-workspace-dialog"
            title="Start over?"
            description="This removes your current parts. Your budget and saved builds stay the same."
          >
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setConfirmClear(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  clearBuild(store.slug);
                  setConfirmClear(false);
                }}
              >
                Remove parts
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        <Dialog
          open={!!preview}
          onOpenChange={(open) => {
            if (!open) setPreview(null);
          }}
        >
          <DialogContent
            className="light-workspace-dialog"
            title="Suggested changes"
            description="Review these changes before updating your build. You may still need a graphics card or cooler."
          >
            {preview && (
              <>
                <ul className="space-y-3 text-sm">
                  {preview.changesMade.map((change, index) => (
                    <li key={index}>{change}</li>
                  ))}
                </ul>
                <p className="my-5">
                  Estimated budget: {estimateTotal(preview.totalPrice + fee, previewHasUnpriced)}{' '}
                  {!previewHasUnpriced && preview.totalPrice + fee > budget && (
                    <span className="part-problem"> · Over budget</span>
                  )}
                </p>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setPreview(null)}>
                    Cancel
                  </Button>
                  <Button onClick={() => applySuggestion(preview)}>Apply changes</Button>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
        <QuoteDialog
          open={bookingOpen}
          onOpenChange={setBookingOpen}
          store={store}
          title="Your PC build quotation"
          lines={quoteLines}
          action="Get Final Quote on WhatsApp"
        />
      </main>

      <div className="no-print">
        <SiteFooter store={store} />
      </div>
    </div>
  );
}
