'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  Calendar,
  ExternalLink,
  FileSpreadsheet,
  Package,
  Plus,
  Printer,
  Search,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Button,
  Dialog,
  DialogContent,
  Input,
  Select,
  Switch,
  Textarea,
} from '@/components/ui/primitives';
import { CATEGORY_SHORT_LABELS, formatDateIN, formatINR } from '@/lib/format';
import { authHeaders, useAuthStore } from '@/lib/store';
import {
  Booking,
  Order,
  OrderStatus,
  Part,
  PartCategory,
  PrebuiltPC,
  Store,
  StorePartItem,
  UseCaseTag,
} from '@/lib/types';

type SellerTab =
  | 'overview'
  | 'inventory'
  | 'catalog'
  | 'prebuilts'
  | 'orders'
  | 'bookings'
  | 'settings';

interface SellerOverviewData {
  store: Store;
  inventory: StorePartItem[];
  globalParts: Part[];
  prebuilts: PrebuiltPC[];
  orders: Order[];
  bookings: Booking[];
  analytics: {
    totalRevenue: number;
    totalOrders: number;
    pendingBookings: number;
    activeSkus: number;
    lowStockCount: number;
    lowStockItems: StorePartItem[];
    topSellers: { name: string; count: number; revenue: number }[];
    popularBuildParts: { partId: string; name: string; count: number }[];
    savedBuildsCount: number;
  };
}

const SAMPLE_CSV = `partId,price,stockQty,sku,warranty
cpu-r5-7600,18299,12,CSV-CPU-7600,3 Years Manufacturer Warranty
ram-ddr5-32-6000,10299,15,CSV-RAM-32G,5 Years Manufacturer Warranty
gpu-rtx4070-super,58999,6,CSV-GPU-4070S,3 Years Manufacturer Warranty`;

export function SellerDashboard() {
  const { user, token, openAuthModal, updateStore } = useAuthStore();
  const [tab, setTab] = useState<SellerTab>('overview');
  const [data, setData] = useState<SellerOverviewData | null>(null);
  const [loading, setLoading] = useState(false);

  // Inventory search & edit
  const [invSearch, setInvSearch] = useState('');
  const [editInvItem, setEditInvItem] = useState<{
    partId: string;
    partName: string;
    price: string;
    stockQty: string;
    sku: string;
    warranty: string;
    isActive: boolean;
  } | null>(null);

  // CSV Import state
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvReport, setCsvReport] = useState<{
    importedCount: number;
    updatedCount: number;
    errorCount: number;
    errors: { row: number; raw: string; message: string }[];
  } | null>(null);
  const [csvBusy, setCsvBusy] = useState(false);

  // Global Catalog Search & Create New Part
  const [catSearch, setCatSearch] = useState('');
  const [newPartOpen, setNewPartOpen] = useState(false);
  const [npCategory, setNpCategory] = useState<PartCategory>('cpu');
  const [npBrand, setNpBrand] = useState('');
  const [npModel, setNpModel] = useState('');
  const [npName, setNpName] = useState('');
  const [npDesc, setNpDesc] = useState('');
  const [npPrice, setNpPrice] = useState('15000');
  const [npStock, setNpStock] = useState('10');
  // Category-specific mandatory spec inputs
  const [specFields, setSpecFields] = useState<Record<string, string>>({
    socket: 'AM5',
    cores: '8',
    threads: '16',
    baseClock: '3.8',
    boostClock: '5.2',
    tdp: '65',
    integratedGPU: 'true',
    includesCooler: 'true',
    generation: 'Ryzen 7000',
    benchmarkScore: '76',
    chipset: 'B650',
    formFactor: 'ATX',
    ramType: 'DDR5',
    ramSlots: '4',
    maxRam: '192',
    m2Slots: '3',
    sataPorts: '4',
    pcieVersion: 'PCIe 4.0',
    wifi: 'true',
    type: 'DDR5',
    capacityGB: '32',
    kitCount: '2',
    speedMHz: '6000',
    latency: 'CL30',
    vramGB: '12',
    lengthMM: '280',
    recommendedPSUWatts: '650',
    powerConnectors: '1x 16-pin (12VHPWR)',
    storageType: 'NVMe',
    interface: 'PCIe 4.0 x4',
    storageForm: 'M.2 2280',
    readSpeed: '5500',
    wattage: '750',
    efficiencyRating: '80+ Gold',
    modular: 'Full',
    connectors: '3x 8-pin PCIe, 1x 16-pin (12VHPWR)',
    formFactorSupport: 'ATX, mATX, ITX',
    maxGPULengthMM: '370',
    maxCoolerHeightMM: '165',
    supportedRadiatorSizesMM: '120, 240, 360',
    fanSlots: '6',
    coolerType: 'air',
    supportedSockets: 'AM4, AM5, LGA1700',
    heightMM: '158',
    radiatorSize: '0',
    tdpRating: '240',
    subType: 'Monitor',
    keySpec: '27" 1440p 165Hz IPS',
    connectivity: 'HDMI 2.1, DisplayPort 1.4',
  });

  // Prebuilt PC modal
  const [pbOpen, setPbOpen] = useState(false);
  const [pbEditId, setPbEditId] = useState<string | null>(null);
  const [pbName, setPbName] = useState('');
  const [pbDesc, setPbDesc] = useState('');
  const [pbPrice, setPbPrice] = useState('79999');
  const [pbStock, setPbStock] = useState('4');
  const [pbTags, setPbTags] = useState<UseCaseTag[]>(['gaming', 'coding']);
  const [pbPartIds, setPbPartIds] = useState<string[]>([
    'cpu-r5-7600',
    'mobo-b650m-pro-rs',
    'ram-ddr5-32-6000',
    'sto-nvme-1tb-sn770',
    'psu-650-gold',
    'case-nzxt-h5-flow',
  ]);

  // Invoice Print Modal
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Store Settings State
  const [settingsForm, setSettingsForm] = useState({
    name: '',
    tagline: '',
    address: '',
    city: '',
    phone: '',
    email: '',
    gstNumber: '',
    assemblyFee: '1499',
    assemblyTurnaroundDays: '2',
    workingHours: '',
    deliveryAreas: '',
    razorpay: true,
    payAtStore: true,
  });

  const fetchOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/seller/overview', { headers: authHeaders() });
      if (!res.ok) return;
      const json = (await res.json()) as SellerOverviewData;
      setData(json);
      setSettingsForm({
        name: json.store.name,
        tagline: json.store.tagline,
        address: json.store.address,
        city: json.store.city,
        phone: json.store.phone,
        email: json.store.email,
        gstNumber: json.store.gstNumber,
        assemblyFee: String(json.store.assemblyFee),
        assemblyTurnaroundDays: String(json.store.assemblyTurnaroundDays),
        workingHours: json.store.workingHours,
        deliveryAreas: json.store.deliveryAreas.join(', '),
        razorpay: json.store.paymentOptions.razorpay,
        payAtStore: json.store.paymentOptions.payAtStore,
      });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (user?.role !== 'seller' || !token) return;
    let active = true;
    Promise.resolve()
      .then(() => {
        if (active) setLoading(true);
        return fetch('/api/seller/overview', { headers: authHeaders() });
      })
      .then(async (res) => {
        if (!active || !res.ok) return;
        const json = (await res.json()) as SellerOverviewData;
        if (!active) return;
        setData(json);
        setSettingsForm({
          name: json.store.name,
          tagline: json.store.tagline,
          address: json.store.address,
          city: json.store.city,
          phone: json.store.phone,
          email: json.store.email,
          gstNumber: json.store.gstNumber,
          assemblyFee: String(json.store.assemblyFee),
          assemblyTurnaroundDays: String(json.store.assemblyTurnaroundDays),
          workingHours: json.store.workingHours,
          deliveryAreas: json.store.deliveryAreas.join(', '),
          razorpay: json.store.paymentOptions.razorpay,
          payAtStore: json.store.paymentOptions.payAtStore,
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.role, token]);

  const filteredInventory = useMemo(() => {
    if (!data) return [];
    const q = invSearch.trim().toLowerCase();
    return data.inventory.filter(
      (i) =>
        !q ||
        i.part.name.toLowerCase().includes(q) ||
        i.part.brand.toLowerCase().includes(q) ||
        i.inventory.sku.toLowerCase().includes(q)
    );
  }, [data, invSearch]);

  const filteredGlobalParts = useMemo(() => {
    if (!data) return [];
    const q = catSearch.trim().toLowerCase();
    return data.globalParts.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [data, catSearch]);

  const stockedPartIds = useMemo(
    () => new Set(data?.inventory.map((i) => i.part.id) || []),
    [data]
  );

  async function saveInventoryEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editInvItem) return;
    const res = await fetch('/api/seller/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        partId: editInvItem.partId,
        price: Number(editInvItem.price),
        stockQty: Number(editInvItem.stockQty),
        sku: editInvItem.sku,
        warranty: editInvItem.warranty,
        isActive: editInvItem.isActive,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || 'Failed to update inventory');
      return;
    }
    toast.success(`Saved ${editInvItem.partName}`);
    setEditInvItem(null);
    fetchOverview();
  }

  async function deleteInventoryItem(invId: string) {
    const res = await fetch(`/api/seller/inventory?id=${invId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      toast.success('Removed from store inventory');
      fetchOverview();
    }
  }

  async function runCsvImport() {
    if (!csvText.trim()) {
      toast.error('Paste or upload CSV rows first');
      return;
    }
    setCsvBusy(true);
    try {
      const res = await fetch('/api/seller/inventory/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ csv: csvText }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'CSV import failed');
        return;
      }
      setCsvReport(json);
      toast.success(
        `CSV processed: ${json.importedCount} added, ${json.updatedCount} updated, ${json.errorCount} errors`
      );
      fetchOverview();
    } finally {
      setCsvBusy(false);
    }
  }

  async function handleCreatePart(e: React.FormEvent) {
    e.preventDefault();
    let specs: Record<string, unknown> = {};
    if (npCategory === 'cpu') {
      specs = {
        socket: specFields.socket,
        cores: Number(specFields.cores),
        threads: Number(specFields.threads),
        baseClock: Number(specFields.baseClock),
        boostClock: Number(specFields.boostClock),
        tdp: Number(specFields.tdp),
        integratedGPU: specFields.integratedGPU === 'true',
        includesCooler: specFields.includesCooler === 'true',
        generation: specFields.generation,
        benchmarkScore: Number(specFields.benchmarkScore),
      };
    } else if (npCategory === 'motherboard') {
      specs = {
        socket: specFields.socket,
        chipset: specFields.chipset,
        formFactor: specFields.formFactor,
        ramType: specFields.ramType,
        ramSlots: Number(specFields.ramSlots),
        maxRam: Number(specFields.maxRam),
        m2Slots: Number(specFields.m2Slots),
        sataPorts: Number(specFields.sataPorts),
        pcieVersion: specFields.pcieVersion,
        wifi: specFields.wifi === 'true',
      };
    } else if (npCategory === 'ram') {
      specs = {
        type: specFields.type,
        capacityGB: Number(specFields.capacityGB),
        kitCount: Number(specFields.kitCount),
        speedMHz: Number(specFields.speedMHz),
        latency: specFields.latency,
      };
    } else if (npCategory === 'gpu') {
      specs = {
        chipset: npModel,
        vramGB: Number(specFields.vramGB),
        lengthMM: Number(specFields.lengthMM),
        tdp: Number(specFields.tdp),
        recommendedPSUWatts: Number(specFields.recommendedPSUWatts),
        powerConnectors: specFields.powerConnectors,
        benchmarkScore: Number(specFields.benchmarkScore),
      };
    } else if (npCategory === 'storage') {
      specs = {
        type: specFields.storageType,
        capacityGB: Number(specFields.capacityGB),
        interface: specFields.interface,
        formFactor: specFields.storageForm,
        readSpeed: Number(specFields.readSpeed),
      };
    } else if (npCategory === 'psu') {
      specs = {
        wattage: Number(specFields.wattage),
        efficiencyRating: specFields.efficiencyRating,
        modular: specFields.modular,
        connectors: specFields.connectors
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
    } else if (npCategory === 'case') {
      specs = {
        formFactorSupport: specFields.formFactorSupport
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        maxGPULengthMM: Number(specFields.maxGPULengthMM),
        maxCoolerHeightMM: Number(specFields.maxCoolerHeightMM),
        supportedRadiatorSizesMM: specFields.supportedRadiatorSizesMM
          .split(',')
          .map((n) => Number(n.trim()))
          .filter((n) => !Number.isNaN(n)),
        fanSlots: Number(specFields.fanSlots),
      };
    } else if (npCategory === 'cooler') {
      specs = {
        type: specFields.coolerType,
        supportedSockets: specFields.supportedSockets
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        heightMM: Number(specFields.heightMM),
        radiatorSize: Number(specFields.radiatorSize),
        tdpRating: Number(specFields.tdpRating),
      };
    } else {
      specs = {
        subType: specFields.subType,
        keySpec: specFields.keySpec,
        connectivity: specFields.connectivity,
      };
    }

    const res = await fetch('/api/seller/parts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        category: npCategory,
        brand: npBrand,
        model: npModel,
        name: npName,
        description: npDesc,
        image:
          npCategory === 'gpu'
            ? '/images/gpu-studio.jpg'
            : npCategory === 'case' || npCategory === 'psu'
              ? '/images/workstation-studio.jpg'
              : '/images/cpu-mobo-studio.jpg',
        specs,
        initialPrice: Number(npPrice),
        initialStock: Number(npStock),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || 'Failed to add part');
      return;
    }
    toast.success(`Created "${json.part.name}" and added to your store stock`);
    setNewPartOpen(false);
    setNpBrand('');
    setNpModel('');
    setNpName('');
    setNpDesc('');
    fetchOverview();
  }

  async function handleSavePrebuilt(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/seller/prebuilts', {
      method: pbEditId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        id: pbEditId || undefined,
        name: pbName,
        description: pbDesc,
        images: ['/images/gaming-rig-studio.jpg'],
        partIds: pbPartIds,
        price: Number(pbPrice),
        useCaseTags: pbTags,
        stock: Number(pbStock),
        warranty: '1 Year Store Assembly + Brand Part Warranties',
        isActive: true,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || 'Could not save prebuilt PC');
      return;
    }
    toast.success(pbEditId ? 'Prebuilt PC updated' : 'Prebuilt PC published');
    setPbOpen(false);
    setPbEditId(null);
    fetchOverview();
  }

  async function handleDeletePrebuilt(id: string) {
    const res = await fetch(`/api/seller/prebuilts?id=${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      toast.success('Prebuilt PC deleted');
      fetchOverview();
    }
  }

  async function updateOrderStatus(orderId: string, status: OrderStatus, paymentStatus?: string) {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ status, paymentStatus }),
    });
    if (res.ok) {
      toast.success(`Order updated to ${status}`);
      fetchOverview();
    } else {
      toast.error('Failed to update order');
    }
  }

  async function updateBookingStatus(id: string, status: Booking['status']) {
    const res = await fetch('/api/bookings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      toast.success(`Booking marked ${status}`);
      fetchOverview();
    }
  }

  async function saveStoreSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/seller/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        name: settingsForm.name,
        tagline: settingsForm.tagline,
        address: settingsForm.address,
        city: settingsForm.city,
        phone: settingsForm.phone,
        email: settingsForm.email,
        gstNumber: settingsForm.gstNumber,
        assemblyFee: Number(settingsForm.assemblyFee),
        assemblyTurnaroundDays: Number(settingsForm.assemblyTurnaroundDays),
        workingHours: settingsForm.workingHours,
        deliveryAreas: settingsForm.deliveryAreas
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        paymentOptions: {
          razorpay: settingsForm.razorpay,
          payAtStore: settingsForm.payAtStore,
        },
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || 'Could not save settings');
      return;
    }
    updateStore(json.store);
    toast.success('Store settings saved');
    fetchOverview();
  }

  if (!user || user.role !== 'seller') {
    return (
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#F1F3F5]">Seller Studio</h1>
        <p className="mt-2 text-sm text-[#9A9FA8]">
          Sign in with a Seller account (try the one-click Seller demo buttons in Sign In) to manage
          store-scoped inventory, CSV imports, prebuilts, orders, and GST invoices.
        </p>
        <Button className="mt-6" onClick={() => openAuthModal('login')}>
          Sign In as Seller
        </Button>
      </main>
    );
  }

  const navItems: { id: SellerTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Analytics Overview', icon: BarChart3 },
    { id: 'inventory', label: 'My Inventory & CSV', icon: Boxes },
    { id: 'catalog', label: 'Global Catalog & New Part', icon: Plus },
    { id: 'prebuilts', label: 'Prebuilt PCs', icon: Package },
    { id: 'orders', label: 'Orders & Invoices', icon: FileSpreadsheet },
    { id: 'bookings', label: 'Pickup Bookings', icon: Calendar },
    { id: 'settings', label: 'Store Settings', icon: Settings },
  ];

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col lg:flex-row">
      {/* Left Workspace Sidebar */}
      <aside className="no-print w-full border-b border-[#22252C] bg-[#0F1013] p-4 lg:min-h-[calc(100vh-65px)] lg:w-64 lg:border-b-0 lg:border-r">
        <div className="mb-4 px-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E94A0]">
            Seller Dashboard
          </p>
          <p className="mt-0.5 truncate font-display text-base font-bold text-[#F1F3F5]">
            {data?.store.name || 'Loading store...'}
          </p>
          {data?.store && (
            <Link
              href={`/store/${data.store.slug}`}
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#EF4444] hover:text-[#F87171] hover:underline"
            >
              View Public Storefront
              <ExternalLink className="h-3 w-3" />
            </Link>
          )}
        </div>

        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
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

      {/* Main Dashboard Viewport */}
      <main className="flex-1 p-5 sm:p-8">
        {loading && !data ? (
          <div className="space-y-4">
            <div className="h-24 animate-pulse rounded-xl bg-[#131417]" />
            <div className="h-64 animate-pulse rounded-xl bg-[#131417]" />
          </div>
        ) : !data ? null : (
          <>
            {/* OVERVIEW & ANALYTICS */}
            {tab === 'overview' && (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#F1F3F5]">
                    {data.store.name} · Operations Overview
                  </h1>
                  <p className="mt-1 text-xs text-[#8E94A0]">
                    Strict store-scoped metrics · Plan: {data.store.plan.replace('_', ' ')} ·
                    Assembly fee {formatINR(data.store.assemblyFee)}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <div className="rounded-xl border border-[#22252C] bg-[#131417] p-5">
                    <p className="text-xs text-[#8E94A0]">Store Revenue (INR)</p>
                    <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#F1F3F5]">
                      {formatINR(data.analytics.totalRevenue)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#22252C] bg-[#131417] p-5">
                    <p className="text-xs text-[#8E94A0]">Total Orders</p>
                    <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#F1F3F5]">
                      {data.analytics.totalOrders}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#22252C] bg-[#131417] p-5">
                    <p className="text-xs text-[#8E94A0]">Active Catalog SKUs</p>
                    <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#F1F3F5]">
                      {data.analytics.activeSkus}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#22252C] bg-[#131417] p-5">
                    <p className="text-xs text-[#8E94A0]">Low-Stock Alerts (≤ 4)</p>
                    <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-amber-400">
                      {data.analytics.lowStockCount}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  {/* Low-Stock Alerts */}
                  <div className="rounded-xl border border-[#22252C] bg-[#131417] p-5">
                    <div className="flex items-center justify-between border-b border-[#22252C] pb-3">
                      <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F1F3F5]">
                        <AlertTriangle className="h-4 w-4 text-amber-400" />
                        Low-Stock Alerts
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab('inventory')}
                        className="text-xs font-medium text-[#EF4444] hover:underline cursor-pointer"
                      >
                        Manage stock
                      </button>
                    </div>
                    <div className="mt-3 divide-y divide-[#22252C] text-xs">
                      {data.analytics.lowStockItems.length === 0 ? (
                        <p className="py-4 text-[#8E94A0]">All active SKUs are comfortably stocked.</p>
                      ) : (
                        data.analytics.lowStockItems.slice(0, 6).map((item) => (
                          <div key={item.inventory.id} className="flex items-center justify-between py-2.5">
                            <span className="truncate font-medium text-[#D4D7DD]">
                              {item.part.name}
                            </span>
                            <span className="font-mono font-bold tabular-nums text-amber-400 shrink-0">
                              {item.inventory.stockQty} left
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Top Sellers & Popular Builds */}
                  <div className="rounded-xl border border-[#22252C] bg-[#131417] p-5">
                    <h2 className="border-b border-[#22252C] pb-3 text-sm font-semibold text-[#F1F3F5]">
                      Top Sellers & Popular Build Parts
                    </h2>
                    <div className="mt-3 space-y-4 text-xs">
                      <div>
                        <p className="font-medium text-[#8E94A0]">Top Selling Products</p>
                        {data.analytics.topSellers.length === 0 ? (
                          <p className="mt-1 text-[#8E94A0]">No completed sales yet.</p>
                        ) : (
                          data.analytics.topSellers.map((t, i) => (
                            <div key={i} className="mt-1.5 flex justify-between">
                              <span className="truncate text-[#D4D7DD]">
                                {t.name} ({t.count} sold)
                              </span>
                              <span className="font-mono font-semibold tabular-nums text-[#F1F3F5]">
                                {formatINR(t.revenue)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="border-t border-[#22252C] pt-3">
                        <p className="font-medium text-[#8E94A0]">
                          Most Picked in Customer Custom Builds ({data.analytics.savedBuildsCount}{' '}
                          builds)
                        </p>
                        {data.analytics.popularBuildParts.length === 0 ? (
                          <p className="mt-1 text-[#8E94A0]">No saved customer builds yet.</p>
                        ) : (
                          data.analytics.popularBuildParts.map((p) => (
                            <div key={p.partId} className="mt-1.5 flex justify-between">
                              <span className="truncate text-[#D4D7DD]">{p.name}</span>
                              <span className="font-mono tabular-nums text-[#9A9FA8]">
                                {p.count} builds
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STORE INVENTORY & CSV IMPORT */}
            {tab === 'inventory' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-xl font-bold text-[#F1F3F5]">
                      Store Inventory ({data.inventory.length} SKUs)
                    </h1>
                    <p className="text-xs text-[#8E94A0]">
                      Set your store&apos;s own INR prices, live stock quantities, and visibility.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-56">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E94A0]" />
                      <Input
                        value={invSearch}
                        onChange={(e) => setInvSearch(e.target.value)}
                        placeholder="Search SKU or part..."
                        className="h-9 pl-8 text-xs"
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setCsvReport(null);
                        setCsvOpen(true);
                      }}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Bulk CSV Import
                    </Button>
                    <Button size="sm" onClick={() => setTab('catalog')}>
                      <Plus className="h-3.5 w-3.5" />
                      Add Part
                    </Button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[#22252C] bg-[#131417]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#22252C] bg-[#101114] text-[#8E94A0]">
                        <th className="px-4 py-3 font-semibold">Part / SKU</th>
                        <th className="px-4 py-3 font-semibold">Category</th>
                        <th className="px-4 py-3 font-semibold text-right">Price (INR)</th>
                        <th className="px-4 py-3 font-semibold text-right">Stock</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#22252C]">
                      {filteredInventory.map((item) => (
                        <tr key={item.inventory.id} className="hover:bg-[#1A1C21]">
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#F1F3F5]">{item.part.name}</p>
                            <p className="font-mono text-[11px] text-[#8E94A0]">
                              {item.inventory.sku} · {item.part.id}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-[#9A9FA8]">
                            {CATEGORY_SHORT_LABELS[item.part.category]}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#F1F3F5]">
                            {formatINR(item.inventory.price)}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                              item.inventory.stockQty <= 4 ? 'text-amber-400' : 'text-[#F1F3F5]'
                            }`}
                          >
                            {item.inventory.stockQty}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={
                                item.inventory.isActive
                                  ? 'font-medium text-emerald-400'
                                  : 'text-[#8E94A0]'
                              }
                            >
                              {item.inventory.isActive ? 'Active' : 'Disabled'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2.5 text-[11px]"
                                onClick={() =>
                                  setEditInvItem({
                                    partId: item.part.id,
                                    partName: item.part.name,
                                    price: String(item.inventory.price),
                                    stockQty: String(item.inventory.stockQty),
                                    sku: item.inventory.sku,
                                    warranty: item.inventory.warranty,
                                    isActive: item.inventory.isActive,
                                  })
                                }
                              >
                                Edit
                              </Button>
                              <button
                                type="button"
                                onClick={() => deleteInventoryItem(item.inventory.id)}
                                className="p-1.5 text-[#8E94A0] hover:text-[#F87171] cursor-pointer"
                                aria-label="Remove item"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* GLOBAL CATALOG SEARCH & CREATE NEW SPEC-VALIDATED PART */}
            {tab === 'catalog' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-xl font-bold text-[#F1F3F5]">
                      Global Parts Catalog ({data.globalParts.length} parts)
                    </h1>
                    <p className="text-xs text-[#8E94A0]">
                      Add existing canonical parts to your store, or create a missing part with
                      mandatory compatibility specs.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      value={catSearch}
                      onChange={(e) => setCatSearch(e.target.value)}
                      placeholder="Search global catalog..."
                      className="h-9 w-56 text-xs"
                    />
                    <Button size="sm" onClick={() => setNewPartOpen(true)}>
                      <Plus className="h-3.5 w-3.5" />
                      Create Missing Part
                    </Button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[#22252C] bg-[#131417]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#22252C] bg-[#101114] text-[#8E94A0]">
                        <th className="px-4 py-3 font-semibold">Part</th>
                        <th className="px-4 py-3 font-semibold">Category</th>
                        <th className="px-4 py-3 font-semibold">ID (for CSV)</th>
                        <th className="px-4 py-3 font-semibold text-right">Store Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#22252C]">
                      {filteredGlobalParts.map((part) => {
                        const alreadyStocked = stockedPartIds.has(part.id);
                        return (
                          <tr key={part.id} className="hover:bg-[#1A1C21]">
                            <td className="px-4 py-3">
                              <p className="font-medium text-[#F1F3F5]">{part.name}</p>
                              <p className="text-[11px] text-[#8E94A0]">{part.brand}</p>
                            </td>
                            <td className="px-4 py-3 text-[#9A9FA8]">
                              {CATEGORY_SHORT_LABELS[part.category]}
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-[#8E94A0]">
                              {part.id}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Button
                                size="sm"
                                variant={alreadyStocked ? 'outline' : 'dark'}
                                className="h-7 px-3 text-[11px]"
                                onClick={() =>
                                  setEditInvItem({
                                    partId: part.id,
                                    partName: part.name,
                                    price: '14999',
                                    stockQty: '10',
                                    sku: `SKU-${part.id.slice(-6).toUpperCase()}`,
                                    warranty: '3 Years Manufacturer Warranty',
                                    isActive: true,
                                  })
                                }
                              >
                                {alreadyStocked ? 'Update Price/Stock' : 'Add to My Store'}
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* PREBUILT PCS MANAGER */}
            {tab === 'prebuilts' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="font-display text-xl font-bold text-[#F1F3F5]">
                      Readymade Prebuilt PCs ({data.prebuilts.length})
                    </h1>
                    <p className="text-xs text-[#8E94A0]">
                      Curated rigs displayed on your storefront and surfaced by the PC Finder.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setPbEditId(null);
                      setPbName('');
                      setPbDesc('');
                      setPbPrice('89999');
                      setPbStock('4');
                      setPbOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Prebuilt PC
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {data.prebuilts.map((pb) => (
                    <div
                      key={pb.id}
                      className="rounded-xl border border-[#22252C] bg-[#131417] p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs text-[#8E94A0]">
                            {pb.useCaseTags.join(' · ')} · {pb.partIds.length} parts
                          </p>
                          <h3 className="font-display text-base font-semibold text-[#F1F3F5]">
                            {pb.name}
                          </h3>
                        </div>
                        <span className="font-mono text-base font-bold tabular-nums text-[#F1F3F5]">
                          {formatINR(pb.price)}
                        </span>
                      </div>
                      <p className="text-xs text-[#9A9FA8]">{pb.description}</p>
                      <div className="flex items-center justify-between border-t border-[#22252C] pt-3 text-xs">
                        <span className="font-mono text-[#D4D7DD]">Stock: {pb.stock}</span>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setPbEditId(pb.id);
                              setPbName(pb.name);
                              setPbDesc(pb.description);
                              setPbPrice(String(pb.price));
                              setPbStock(String(pb.stock));
                              setPbTags(pb.useCaseTags);
                              setPbPartIds(pb.partIds);
                              setPbOpen(true);
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeletePrebuilt(pb.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[#F87171]" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ORDERS & PRINTABLE GST INVOICES */}
            {tab === 'orders' && (
              <div className="space-y-5">
                <h1 className="font-display text-xl font-bold text-[#F1F3F5]">
                  Customer Orders ({data.orders.length})
                </h1>

                <div className="space-y-4">
                  {data.orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="rounded-xl border border-[#22252C] bg-[#131417] p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#22252C] pb-3">
                        <div>
                          <span className="font-mono text-sm font-bold text-[#F1F3F5]">
                            {ord.orderNumber}
                          </span>
                          <span className="mx-2 text-[#525866]">·</span>
                          <span className="text-xs font-medium text-[#D4D7DD]">
                            {ord.customerName} ({ord.customerPhone})
                          </span>
                          <span className="mx-2 text-[#525866]">·</span>
                          <span className="text-xs text-[#8E94A0]">
                            {ord.fulfilmentType} · {ord.paymentMethod.replace('_', ' ')} (
                            {ord.paymentStatus})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-base font-bold tabular-nums text-[#F1F3F5]">
                            {formatINR(ord.totalAmount)}
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setInvoiceOrder(ord)}
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Invoice
                          </Button>
                        </div>
                      </div>

                      <div className="text-xs text-[#D4D7DD] space-y-1">
                        {ord.items.map((it, idx) => (
                          <div key={idx} className="flex justify-between">
                            <span>
                              {it.name} × {it.quantity}
                            </span>
                            <span className="font-mono tabular-nums text-[#F1F3F5]">
                              {formatINR(it.unitPrice * it.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#22252C] pt-3">
                        <span className="text-xs font-semibold capitalize text-[#EF4444]">
                          Current Status: {ord.status}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            ['confirmed', 'assembling', 'ready', 'delivered', 'cancelled'] as OrderStatus[]
                          ).map((st) => (
                            <Button
                              key={st}
                              size="sm"
                              variant={ord.status === st ? 'dark' : 'outline'}
                              className="h-7 px-2.5 text-[11px] capitalize"
                              onClick={() =>
                                updateOrderStatus(
                                  ord.id,
                                  st,
                                  st === 'delivered' ? 'paid' : undefined
                                )
                              }
                            >
                              {st}
                            </Button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PICKUP BOOKINGS */}
            {tab === 'bookings' && (
              <div className="space-y-5">
                <h1 className="font-display text-xl font-bold text-[#F1F3F5]">
                  Custom Build Pickup Bookings ({data.bookings.length})
                </h1>
                <div className="space-y-3">
                  {data.bookings.map((bk) => (
                    <div
                      key={bk.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#22252C] bg-[#131417] p-5"
                    >
                      <div>
                        <p className="text-xs text-[#8E94A0]">
                          <span className="font-mono font-bold text-[#F1F3F5]">
                            {bk.bookingNumber}
                          </span>{' '}
                          · {bk.customerName} ({bk.customerPhone}) · Date:{' '}
                          <span className="font-mono text-[#D4D7DD]">{bk.preferredDate}</span>
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#F1F3F5]">
                          {bk.buildSummary}
                        </p>
                        {bk.notes && (
                          <p className="mt-1 text-xs text-[#9A9FA8]">Notes: {bk.notes}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="mr-2 font-mono text-sm font-bold tabular-nums text-[#F1F3F5]">
                          {formatINR(bk.estimatedTotal)}
                        </span>
                        {(['confirmed', 'completed', 'cancelled'] as Booking['status'][]).map(
                          (st) => (
                            <Button
                              key={st}
                              size="sm"
                              variant={bk.status === st ? 'dark' : 'outline'}
                              className="h-7 px-2.5 text-[11px] capitalize"
                              onClick={() => updateBookingStatus(bk.id, st)}
                            >
                              {st}
                            </Button>
                          )
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* STORE SETTINGS */}
            {tab === 'settings' && (
              <form
                onSubmit={saveStoreSettings}
                className="max-w-2xl rounded-xl border border-[#22252C] bg-[#131417] p-6 space-y-4"
              >
                <h1 className="font-display text-xl font-bold text-[#F1F3F5]">Store Settings</h1>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                      Store Name
                    </label>
                    <Input
                      required
                      value={settingsForm.name}
                      onChange={(e) => setSettingsForm({ ...settingsForm, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">City</label>
                    <Input
                      required
                      value={settingsForm.city}
                      onChange={(e) => setSettingsForm({ ...settingsForm, city: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Tagline</label>
                    <Input
                      required
                      value={settingsForm.tagline}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, tagline: e.target.value })
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                      Store Address
                    </label>
                    <Input
                      required
                      value={settingsForm.address}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, address: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Phone</label>
                    <Input
                      required
                      value={settingsForm.phone}
                      onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">GSTIN</label>
                    <Input
                      required
                      value={settingsForm.gstNumber}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, gstNumber: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                      Assembly Fee (INR)
                    </label>
                    <Input
                      type="number"
                      required
                      value={settingsForm.assemblyFee}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, assemblyFee: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                      Assembly Turnaround (Days)
                    </label>
                    <Input
                      type="number"
                      required
                      value={settingsForm.assemblyTurnaroundDays}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          assemblyTurnaroundDays: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                      Working Hours
                    </label>
                    <Input
                      required
                      value={settingsForm.workingHours}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, workingHours: e.target.value })
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                      Delivery Areas (comma-separated)
                    </label>
                    <Input
                      required
                      value={settingsForm.deliveryAreas}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, deliveryAreas: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-6 border-t border-[#22252C] pt-4 text-xs text-[#D4D7DD]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Switch
                      checked={settingsForm.razorpay}
                      onCheckedChange={(v) => setSettingsForm({ ...settingsForm, razorpay: v })}
                    />
                    Accept Razorpay (INR Online)
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Switch
                      checked={settingsForm.payAtStore}
                      onCheckedChange={(v) => setSettingsForm({ ...settingsForm, payAtStore: v })}
                    />
                    Accept Pay at Store / Pickup
                  </label>
                </div>

                <Button type="submit">Save Store Settings</Button>
              </form>
            )}
          </>
        )}

        {/* EDIT / ADD INVENTORY MODAL */}
        <Dialog open={editInvItem !== null} onOpenChange={(o) => !o && setEditInvItem(null)}>
          <DialogContent title={editInvItem?.partName || 'Edit Inventory'}>
            {editInvItem && (
              <form onSubmit={saveInventoryEdit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                      Store Price (INR)
                    </label>
                    <Input
                      type="number"
                      required
                      value={editInvItem.price}
                      onChange={(e) => setEditInvItem({ ...editInvItem, price: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                      Stock Quantity
                    </label>
                    <Input
                      type="number"
                      required
                      value={editInvItem.stockQty}
                      onChange={(e) =>
                        setEditInvItem({ ...editInvItem, stockQty: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">SKU</label>
                    <Input
                      required
                      value={editInvItem.sku}
                      onChange={(e) => setEditInvItem({ ...editInvItem, sku: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                      Warranty
                    </label>
                    <Input
                      required
                      value={editInvItem.warranty}
                      onChange={(e) =>
                        setEditInvItem({ ...editInvItem, warranty: e.target.value })
                      }
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-[#D4D7DD] cursor-pointer">
                  <Switch
                    checked={editInvItem.isActive}
                    onCheckedChange={(v) => setEditInvItem({ ...editInvItem, isActive: v })}
                  />
                  Listing active on storefront & PC builder
                </label>
                <Button type="submit" className="w-full">
                  Save Inventory
                </Button>
              </form>
            )}
          </DialogContent>
        </Dialog>

        {/* BULK CSV IMPORT MODAL */}
        <Dialog open={csvOpen} onOpenChange={setCsvOpen}>
          <DialogContent
            title="Bulk Inventory CSV Import"
            description="Upload or paste CSV rows (partId,price,stockQty,sku,warranty). Invalid rows are reported cleanly."
            className="max-w-2xl"
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setCsvText(String(reader.result || ''));
                    reader.readAsText(file);
                  }}
                  className="text-xs text-[#9A9FA8]"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setCsvText(SAMPLE_CSV)}
                >
                  Load Sample CSV
                </Button>
              </div>
              <Textarea
                rows={7}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="font-mono text-xs"
                placeholder={SAMPLE_CSV}
              />
              <Button onClick={runCsvImport} disabled={csvBusy} className="w-full">
                {csvBusy ? 'Validating & Importing...' : 'Validate & Import CSV'}
              </Button>

              {csvReport && (
                <div className="rounded-lg border border-[#22252C] bg-[#101114] p-4 text-xs space-y-2">
                  <p className="font-semibold text-[#F1F3F5]">
                    Import Report: {csvReport.importedCount} added · {csvReport.updatedCount}{' '}
                    updated · {csvReport.errorCount} errors
                  </p>
                  {csvReport.errors.length > 0 && (
                    <div className="max-h-32 overflow-y-auto space-y-1 text-[#F87171]">
                      {csvReport.errors.map((err, i) => (
                        <p key={i}>
                          Row {err.row}: {err.message}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* CREATE NEW GLOBAL PART WITH MANDATORY COMPATIBILITY SPECS */}
        <Dialog open={newPartOpen} onOpenChange={setNewPartOpen}>
          <DialogContent
            title="Create New Catalog Part"
            description="All compatibility fields are required so the PC Builder engine validates accurately."
            className="max-w-2xl"
          >
            <form onSubmit={handleCreatePart} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Category</label>
                  <Select
                    value={npCategory}
                    onChange={(e) => setNpCategory(e.target.value as PartCategory)}
                  >
                    <option value="cpu">CPU</option>
                    <option value="motherboard">Motherboard</option>
                    <option value="ram">RAM</option>
                    <option value="gpu">GPU</option>
                    <option value="storage">Storage</option>
                    <option value="psu">PSU</option>
                    <option value="case">Case</option>
                    <option value="cooler">Cooler</option>
                    <option value="peripheral">Peripheral</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Brand</label>
                  <Input
                    required
                    value={npBrand}
                    onChange={(e) => setNpBrand(e.target.value)}
                    placeholder="AMD / ASUS / Corsair"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Model</label>
                  <Input
                    required
                    value={npModel}
                    onChange={(e) => setNpModel(e.target.value)}
                    placeholder="Ryzen 5 9600X"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                    Display Name
                  </label>
                  <Input
                    required
                    value={npName}
                    onChange={(e) => setNpName(e.target.value)}
                    placeholder="AMD Ryzen 5 9600X (6C/12T AM5)"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                      Price ₹
                    </label>
                    <Input
                      type="number"
                      required
                      value={npPrice}
                      onChange={(e) => setNpPrice(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Stock</label>
                    <Input
                      type="number"
                      required
                      value={npStock}
                      onChange={(e) => setNpStock(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Description</label>
                <Input
                  required
                  value={npDesc}
                  onChange={(e) => setNpDesc(e.target.value)}
                  placeholder="Short product summary"
                />
              </div>

              {/* Dynamic Mandatory Compatibility Fields */}
              <div className="rounded-lg border border-[#22252C] bg-[#101114] p-4 space-y-3">
                <p className="text-xs font-semibold text-[#F1F3F5]">
                  Mandatory {npCategory.toUpperCase()} Compatibility Specs
                </p>

                {npCategory === 'cpu' && (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
                    {['socket', 'generation', 'cores', 'threads', 'baseClock', 'boostClock', 'tdp', 'benchmarkScore'].map((f) => (
                      <div key={f}>
                        <label className="block capitalize text-[#9A9FA8]">{f}</label>
                        <Input
                          value={specFields[f]}
                          onChange={(e) => setSpecFields({ ...specFields, [f]: e.target.value })}
                          className="mt-1 h-8 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {npCategory === 'motherboard' && (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
                    {['socket', 'chipset', 'formFactor', 'ramType', 'ramSlots', 'maxRam', 'm2Slots', 'sataPorts'].map((f) => (
                      <div key={f}>
                        <label className="block capitalize text-[#9A9FA8]">{f}</label>
                        <Input
                          value={specFields[f]}
                          onChange={(e) => setSpecFields({ ...specFields, [f]: e.target.value })}
                          className="mt-1 h-8 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {npCategory === 'ram' && (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 text-xs">
                    {['type', 'capacityGB', 'kitCount', 'speedMHz', 'latency'].map((f) => (
                      <div key={f}>
                        <label className="block capitalize text-[#9A9FA8]">{f}</label>
                        <Input
                          value={specFields[f]}
                          onChange={(e) => setSpecFields({ ...specFields, [f]: e.target.value })}
                          className="mt-1 h-8 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {npCategory === 'gpu' && (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 text-xs">
                    {['vramGB', 'lengthMM', 'tdp', 'recommendedPSUWatts', 'powerConnectors', 'benchmarkScore'].map((f) => (
                      <div key={f}>
                        <label className="block capitalize text-[#9A9FA8]">{f}</label>
                        <Input
                          value={specFields[f]}
                          onChange={(e) => setSpecFields({ ...specFields, [f]: e.target.value })}
                          className="mt-1 h-8 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {npCategory === 'storage' && (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 text-xs">
                    {['storageType', 'capacityGB', 'interface', 'storageForm', 'readSpeed'].map((f) => (
                      <div key={f}>
                        <label className="block capitalize text-[#9A9FA8]">{f}</label>
                        <Input
                          value={specFields[f]}
                          onChange={(e) => setSpecFields({ ...specFields, [f]: e.target.value })}
                          className="mt-1 h-8 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {npCategory === 'psu' && (
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    {['wattage', 'efficiencyRating', 'modular', 'connectors'].map((f) => (
                      <div key={f}>
                        <label className="block capitalize text-[#9A9FA8]">{f}</label>
                        <Input
                          value={specFields[f]}
                          onChange={(e) => setSpecFields({ ...specFields, [f]: e.target.value })}
                          className="mt-1 h-8 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {npCategory === 'case' && (
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    {['formFactorSupport', 'maxGPULengthMM', 'maxCoolerHeightMM', 'supportedRadiatorSizesMM', 'fanSlots'].map((f) => (
                      <div key={f}>
                        <label className="block capitalize text-[#9A9FA8]">{f}</label>
                        <Input
                          value={specFields[f]}
                          onChange={(e) => setSpecFields({ ...specFields, [f]: e.target.value })}
                          className="mt-1 h-8 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {npCategory === 'cooler' && (
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    {['coolerType', 'supportedSockets', 'heightMM', 'radiatorSize', 'tdpRating'].map((f) => (
                      <div key={f}>
                        <label className="block capitalize text-[#9A9FA8]">{f}</label>
                        <Input
                          value={specFields[f]}
                          onChange={(e) => setSpecFields({ ...specFields, [f]: e.target.value })}
                          className="mt-1 h-8 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {npCategory === 'peripheral' && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
                    {['subType', 'keySpec', 'connectivity'].map((f) => (
                      <div key={f}>
                        <label className="block capitalize text-[#9A9FA8]">{f}</label>
                        <Input
                          value={specFields[f]}
                          onChange={(e) => setSpecFields({ ...specFields, [f]: e.target.value })}
                          className="mt-1 h-8 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <Button type="submit" className="w-full">
                Create Part & Add to Store Inventory
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* CREATE / EDIT PREBUILT PC MODAL */}
        <Dialog open={pbOpen} onOpenChange={setPbOpen}>
          <DialogContent
            title={pbEditId ? 'Edit Prebuilt PC' : 'Create Readymade Prebuilt PC'}
            className="max-w-xl"
          >
            <form onSubmit={handleSavePrebuilt} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Build Name</label>
                <Input
                  required
                  value={pbName}
                  onChange={(e) => setPbName(e.target.value)}
                  placeholder="GamingPcWala Carbon S1 1440p"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                    Bundle Price (INR)
                  </label>
                  <Input
                    type="number"
                    required
                    value={pbPrice}
                    onChange={(e) => setPbPrice(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Stock Qty</label>
                  <Input
                    type="number"
                    required
                    value={pbStock}
                    onChange={(e) => setPbStock(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Description</label>
                <Textarea
                  required
                  value={pbDesc}
                  onChange={(e) => setPbDesc(e.target.value)}
                  placeholder="Describe ideal games, apps, and thermals..."
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D4D7DD]">
                  Use Case Tags
                </label>
                <div className="flex flex-wrap gap-2">
                  {(['gaming', 'editing', 'office', 'student', 'coding', 'ai_ml'] as UseCaseTag[]).map(
                    (tag) => {
                      const active = pbTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            setPbTags((prev) =>
                              active
                                ? prev.length > 1
                                  ? prev.filter((t) => t !== tag)
                                  : prev
                                : [...prev, tag]
                            )
                          }
                          className={`rounded-md border px-2.5 py-1 text-xs capitalize cursor-pointer transition-colors ${
                            active
                              ? 'border-[#C81E2B] bg-[#C81E2B]/15 text-[#F1F3F5]'
                              : 'border-[#262930] bg-[#101114] text-[#9A9FA8]'
                          }`}
                        >
                          {tag.replace('_', '/')}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
              <Button type="submit" className="w-full">
                {pbEditId ? 'Save Changes' : 'Publish Prebuilt PC'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* PRINTABLE GST TAX INVOICE MODAL */}
        <Dialog open={invoiceOrder !== null} onOpenChange={(o) => !o && setInvoiceOrder(null)}>
          <DialogContent
            title={`Tax Invoice · ${invoiceOrder?.orderNumber || ''}`}
            className="max-w-2xl"
          >
            {invoiceOrder && data && (
              <div className="print-sheet space-y-5 text-xs">
                <div className="flex justify-between border-b border-[#22252C] pb-4">
                  <div>
                    <p className="font-display text-base font-bold text-[#F1F3F5]">
                      {data.store.name}
                    </p>
                    <p className="text-[#9A9FA8]">{data.store.address}</p>
                    <p className="font-mono text-[#D4D7DD]">GSTIN: {data.store.gstNumber}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold text-[#F1F3F5]">{invoiceOrder.orderNumber}</p>
                    <p className="text-[#9A9FA8]">Date: {formatDateIN(invoiceOrder.createdAt)}</p>
                    <p className="capitalize text-[#D4D7DD]">
                      Payment: {invoiceOrder.paymentStatus}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="font-semibold text-[#F1F3F5]">Billed To:</p>
                  <p className="text-[#D4D7DD]">
                    {invoiceOrder.customerName} · {invoiceOrder.customerPhone} ·{' '}
                    {invoiceOrder.customerEmail}
                  </p>
                </div>

                <table className="w-full border-collapse border border-[#22252C] text-left">
                  <thead>
                    <tr className="bg-[#101114] text-[#9A9FA8]">
                      <th className="border-b border-[#22252C] px-3 py-2">Item</th>
                      <th className="border-b border-[#22252C] px-3 py-2 text-right">Qty</th>
                      <th className="border-b border-[#22252C] px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoiceOrder.items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="border-b border-[#22252C] px-3 py-2 text-[#F1F3F5]">
                          {it.name}
                        </td>
                        <td className="border-b border-[#22252C] px-3 py-2 text-right font-mono text-[#D4D7DD]">
                          {it.quantity}
                        </td>
                        <td className="border-b border-[#22252C] px-3 py-2 text-right font-mono text-[#F1F3F5]">
                          {formatINR(it.unitPrice * it.quantity)}
                        </td>
                      </tr>
                    ))}
                    {invoiceOrder.assemblyFee > 0 && (
                      <tr>
                        <td className="border-b border-[#22252C] px-3 py-2 text-[#F1F3F5]">
                          Custom PC Assembly & Testing
                        </td>
                        <td className="border-b border-[#22252C] px-3 py-2 text-right font-mono text-[#D4D7DD]">
                          1
                        </td>
                        <td className="border-b border-[#22252C] px-3 py-2 text-right font-mono text-[#F1F3F5]">
                          {formatINR(invoiceOrder.assemblyFee)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>

                <div className="space-y-1 text-right font-mono">
                  <p className="text-[#9A9FA8]">
                    Includes 18% GST: {formatINR(invoiceOrder.gstAmount)}
                  </p>
                  <p className="text-base font-bold text-[#F1F3F5]">
                    Grand Total: {formatINR(invoiceOrder.totalAmount)}
                  </p>
                </div>

                <div className="no-print flex justify-end pt-2">
                  <Button onClick={() => window.print()}>
                    <Printer className="h-4 w-4" />
                    Print / Save Invoice PDF
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
