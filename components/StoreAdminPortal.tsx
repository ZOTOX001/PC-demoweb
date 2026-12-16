'use client';

import { ContactLink } from './ContactLink';
import Link from 'next/link';
import { BrandMark } from './BrandMark';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Cpu,
  Edit3,
  FileText,
  Layers,
  MessageCircle,
  Package,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, Dialog, DialogContent, Input, Select, Textarea } from '@/components/ui/primitives';
import { CATEGORY_LABELS, CATEGORY_SHORT_LABELS, formatDateIN, formatINR } from '@/lib/format';
import { authHeaders, useAuthStore } from '@/lib/store';
import {
  Booking,
  CompatibilityReferenceData,
  Order,
  Part,
  PartCategory,
  PrebuiltPC,
  Store,
  StorePartItem,
} from '@/lib/types';
import { buildWhatsAppUrl, getPhoneHref } from '@/lib/whatsapp';

interface AdminOverviewData {
  store: Store;
  inventory: StorePartItem[];
  globalParts: Part[];
  prebuilts: PrebuiltPC[];
  orders: Order[];
  bookings: Booking[];
  referenceData: CompatibilityReferenceData;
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

type AdminTab =
  | 'overview'
  | 'inventory'
  | 'catalog'
  | 'prebuilts'
  | 'orders'
  | 'bookings'
  | 'compatibility'
  | 'settings';

const SAMPLE_CSV = `partId,price,stockQty,sku,warranty
cpu-r5-7600,18900,12,PC-R5-7600,3 Years AMD India Warranty
gpu-rtx4070s,59500,6,PC-4070S,3 Years Brand Warranty
ram-ddr5-32-6000,9800,16,PC-DDR5-32,Limited Lifetime Warranty`;

export function StoreAdminPortal() {
  const { user, token, openAuthModal } = useAuthStore();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);

  // Inventory search & modals
  const [invSearch, setInvSearch] = useState('');
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [invPartId, setInvPartId] = useState('');
  const [invPrice, setInvPrice] = useState('');
  const [invStock, setInvStock] = useState('8');
  const [invSku, setInvSku] = useState('');
  const [invWarranty, setInvWarranty] = useState('3 Years Brand Warranty');
  const [invActive, setInvActive] = useState(true);

  // Bulk CSV modal
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [csvResult, setCsvResult] = useState<{
    importedCount: number;
    updatedCount: number;
    errorCount: number;
    errors: { row: number; message: string }[];
  } | null>(null);

  // Parts Catalog: search, add part modal, duplicate merge
  const [catSearch, setCatSearch] = useState('');
  const [newPartOpen, setNewPartOpen] = useState(false);
  const [npCategory, setNpCategory] = useState<PartCategory>('cpu');
  const [npBrand, setNpBrand] = useState('');
  const [npModel, setNpModel] = useState('');
  const [npName, setNpName] = useState('');
  const [npDesc, setNpDesc] = useState('');
  const [npInitPrice, setNpInitPrice] = useState('');
  const [npInitStock, setNpInitStock] = useState('6');
  const [npSpecA, setNpSpecA] = useState('AM5');
  const [npSpecB, setNpSpecB] = useState('65');
  const [npSpecC, setNpSpecC] = useState('DDR5');
  const [npSpecD, setNpSpecD] = useState('ATX');
  const [mergeSource, setMergeSource] = useState('');
  const [mergeTarget, setMergeTarget] = useState('');

  // Prebuilt modal
  const [pbModalOpen, setPbModalOpen] = useState(false);
  const [pbEditId, setPbEditId] = useState<string | null>(null);
  const [pbName, setPbName] = useState('');
  const [pbDesc, setPbDesc] = useState('');
  const [pbPrice, setPbPrice] = useState('');
  const [pbActive, setPbActive] = useState(true);
  const [pbStock, setPbStock] = useState('4');
  const [pbWarranty, setPbWarranty] = useState('3 Years Onsite + Component Warranty');
  const [pbImage, setPbImage] = useState('/images/gaming-rig-studio.jpg');
  const [pbTags, setPbTags] = useState<PrebuiltPC['useCaseTags']>(['gaming']);
  const [pbPartIds, setPbPartIds] = useState<string[]>([]);

  // GST Tax Invoice modal
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Compatibility Rules state
  const [newChipset, setNewChipset] = useState('');
  const [newChipsetGens, setNewChipsetGens] = useState('');

  // Store Settings state
  const [settingsForm, setSettingsForm] = useState({
    name: '',
    tagline: '',
    address: '',
    city: '',
    phone: '',
    secondaryPhone: '',
    whatsappNumber: '',
    email: '',
    gstNumber: '',
    assemblyFee: '1999',
    assemblyTurnaroundDays: '2',
    workingHours: '',
    deliveryAreas: '',
    razorpay: true,
    payAtStore: true,
  });

  const isAuthorized = user && (user.role === 'super_admin' || user.role === 'seller');

  const fetchOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/seller/overview', { headers: authHeaders() });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Could not load Store Admin data');
        return;
      }
      setData(json);
      const s: Store = json.store;
      setSettingsForm({
        name: s.name || '',
        tagline: s.tagline || '',
        address: s.address || '',
        city: s.city || '',
        phone: s.phone || '',
        secondaryPhone: s.secondaryPhone || '',
        whatsappNumber: s.whatsappNumber || '',
        email: s.email || '',
        gstNumber: s.gstNumber || '',
        assemblyFee: String(s.assemblyFee ?? 1999),
        assemblyTurnaroundDays: String(s.assemblyTurnaroundDays ?? 2),
        workingHours: s.workingHours || '',
        deliveryAreas: (s.deliveryAreas || []).join(', '),
        razorpay: Boolean(s.paymentOptions?.razorpay),
        payAtStore: Boolean(s.paymentOptions?.payAtStore),
      });
    } catch {
      toast.error('Network error loading Store Admin');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!isAuthorized) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchOverview();
    });
    return () => {
      active = false;
    };
  }, [isAuthorized, fetchOverview]);

  const filteredInventory = useMemo(() => {
    if (!data) return [];
    const q = invSearch.trim().toLowerCase();
    if (!q) return data.inventory;
    return data.inventory.filter(
      (item) =>
        item.part.name.toLowerCase().includes(q) ||
        item.part.brand.toLowerCase().includes(q) ||
        item.part.category.toLowerCase().includes(q) ||
        item.inventory.sku.toLowerCase().includes(q)
    );
  }, [data, invSearch]);

  const filteredCatalog = useMemo(() => {
    if (!data) return [];
    const q = catSearch.trim().toLowerCase();
    if (!q) return data.globalParts;
    return data.globalParts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
    );
  }, [data, catSearch]);

  function openEditInventory(item?: StorePartItem) {
    if (item) {
      setInvPartId(item.part.id);
      setInvPrice(item.inventory.price ? String(item.inventory.price) : '');
      setInvStock(String(item.inventory.stockQty));
      setInvSku(item.inventory.sku);
      setInvWarranty(item.inventory.warranty);
      setInvActive(item.inventory.isActive);
    } else {
      const unlisted = data?.globalParts.find(
        (p) => !data.inventory.some((inv) => inv.part.id === p.id)
      );
      setInvPartId(unlisted?.id || data?.globalParts[0]?.id || '');
      setInvPrice('');
      setInvStock('6');
      setInvSku(`PC-${Math.random().toString(36).slice(2, 7).toUpperCase()}`);
      setInvWarranty('3 Years Brand Warranty');
      setInvActive(true);
    }
    setInvModalOpen(true);
  }

  async function handleSaveInventory(e: React.FormEvent) {
    e.preventDefault();
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const res = await fetch('/api/seller/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        partId: invPartId,
        partName: form.get('partName') ?? undefined,
        partDescription: form.get('partDescription') ?? undefined,
        price: Number(invPrice),
        stockQty: Number(invStock),
        sku: invSku,
        warranty: invWarranty,
        isActive: invActive,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || 'Could not update inventory');
      return;
    }
    toast.success('Inventory updated');
    setInvModalOpen(false);
    void fetchOverview();
  }

  async function handleDeleteInventory(inventoryId: string) {
    const res = await fetch(`/api/seller/inventory?id=${encodeURIComponent(inventoryId)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      toast.success('Removed item from store inventory');
      void fetchOverview();
    } else {
      toast.error('Failed to remove inventory item');
    }
  }

  async function handleCsvImport(e: React.FormEvent) {
    e.preventDefault();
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
    setCsvResult(json);
    toast.success(`CSV processed: ${json.importedCount} added, ${json.updatedCount} updated`);
    void fetchOverview();
  }

  function buildNewPartSpecs(): Record<string, unknown> {
    const numB = Number(npSpecB) || 65;
    switch (npCategory) {
      case 'cpu':
        return {
          socket: npSpecA || 'AM5',
          cores: 8,
          threads: 16,
          baseClock: 3.8,
          boostClock: 5.2,
          tdp: numB,
          integratedGPU: true,
          generation: npSpecC || 'Ryzen 7000',
          supportedRamTypes: npSpecC === 'DDR4' ? ['DDR4'] : ['DDR5'],
          includesCooler: false,
          benchmarkScore: 84,
        };
      case 'motherboard':
        return {
          socket: npSpecA || 'AM5',
          chipset: npSpecB || 'B650',
          formFactor: ['ATX', 'Micro-ATX', 'Mini-ITX'].includes(npSpecD) ? npSpecD : 'ATX',
          ramType: npSpecC === 'DDR4' ? 'DDR4' : 'DDR5',
          ramSlots: 4,
          maxRamGB: 128,
          maxRamSpeedMHz: 6400,
          m2Slots: 2,
          sataPorts: 4,
          pcieSlots: 2,
          wifi: true,
        };
      case 'ram':
        return {
          type: npSpecC === 'DDR4' ? 'DDR4' : 'DDR5',
          capacityGB: Number(npSpecB) || 32,
          speedMHz: Number(npSpecA) || 6000,
          kitCount: 2,
          latency: 'CL30',
        };
      case 'gpu':
        return {
          vramGB: Number(npSpecA) || 12,
          vramType: 'GDDR6X',
          lengthMM: Number(npSpecD) || 295,
          tdp: numB || 220,
          recommendedPSUWatts: 650,
          powerConnectors: npSpecC || '1x 16-pin',
          benchmarkScore: 82,
        };
      case 'storage':
        return {
          type: npSpecA === 'SATA SSD' ? 'SATA SSD' : npSpecA === 'HDD' ? 'HDD' : 'NVMe M.2',
          capacityGB: Number(npSpecB) || 1000,
          interface: npSpecA === 'NVMe M.2' ? 'PCIe 4.0 x4' : 'SATA III',
          readSpeed: 5000,
          writeSpeed: 4200,
        };
      case 'psu':
        return {
          wattage: Number(npSpecB) || 750,
          efficiencyRating: npSpecA || '80+ Gold',
          modular: 'Full',
          connectors: ['1x 24-pin', '2x 8-pin EPS', '2x 8-pin', '1x 16-pin'],
        };
      case 'case':
        return {
          formFactorSupport: ['ATX', 'Micro-ATX', 'Mini-ITX'],
          maxGPULengthMM: Number(npSpecB) || 360,
          maxCoolerHeightMM: Number(npSpecA) || 168,
          supportedRadiatorSizesMM: [240, 360],
          driveBays25: 2,
          driveBays35: 2,
        };
      case 'cooler':
        return {
          type: npSpecA === 'AIO' ? 'AIO' : 'Air',
          supportedSockets: ['AM5', 'AM4', 'LGA1700'],
          heightMM: npSpecA === 'AIO' ? 56 : 158,
          radiatorSize: npSpecA === 'AIO' ? 240 : 0,
          tdpRating: numB || 220,
        };
      default:
        return {
          subType: npSpecA || 'Monitor',
          highlights: npSpecC || '180Hz IPS Display',
        };
    }
  }

  async function handleCreatePart(e: React.FormEvent) {
    e.preventDefault();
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
            : npCategory === 'case'
              ? '/images/gaming-rig-studio.jpg'
              : '/images/cpu-mobo-studio.jpg',
        specs: buildNewPartSpecs(),
        initialPrice: Number(npInitPrice) || 0,
        initialStock: Number(npInitStock) || 0,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || 'Could not create hardware part');
      return;
    }
    toast.success(`Added ${json.part.name} to catalog`);
    setNewPartOpen(false);
    setNpBrand('');
    setNpModel('');
    setNpName('');
    setNpDesc('');
    void fetchOverview();
  }

  async function handleMergeDuplicates(e: React.FormEvent) {
    e.preventDefault();
    if (!mergeSource || !mergeTarget || mergeSource === mergeTarget) {
      toast.error('Select two distinct parts to merge');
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
    toast.success('Merged duplicate part cleanly');
    setMergeSource('');
    setMergeTarget('');
    void fetchOverview();
  }

  function openPrebuiltModal(pb?: PrebuiltPC) {
    if (pb) {
      setPbEditId(pb.id);
      setPbName(pb.name);
      setPbDesc(pb.description);
      setPbPrice(pb.price ? String(pb.price) : '');
      setPbActive(pb.isActive);
      setPbStock(String(pb.stock));
      setPbWarranty(pb.warranty);
      setPbImage(pb.images[0] || '/images/gaming-rig-studio.jpg');
      setPbTags(pb.useCaseTags);
      setPbPartIds(pb.partIds);
    } else {
      setPbEditId(null);
      setPbName('');
      setPbDesc('');
      setPbPrice('');
      setPbActive(true);
      setPbStock('4');
      setPbWarranty('3 Years Onsite + Component Warranty');
      setPbImage('/images/gaming-rig-studio.jpg');
      setPbTags(['gaming']);
      setPbPartIds([]);
    }
    setPbModalOpen(true);
  }

  async function handleSavePrebuilt(e: React.FormEvent) {
    e.preventDefault();
    const method = pbEditId ? 'PATCH' : 'POST';
    const res = await fetch('/api/seller/prebuilts', {
      method,
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        id: pbEditId || undefined,
        name: pbName,
        description: pbDesc,
        price: Number(pbPrice),
        stock: Number(pbStock),
        warranty: pbWarranty,
        images: [pbImage || '/images/gaming-rig-studio.jpg'],
        useCaseTags: pbTags.length > 0 ? pbTags : ['gaming'],
        partIds: pbPartIds,
        isActive: pbActive,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || 'Could not save prebuilt PC');
      return;
    }
    toast.success(pbEditId ? 'Prebuilt PC updated' : 'Prebuilt PC created');
    setPbModalOpen(false);
    void fetchOverview();
  }

  async function handleDeletePrebuilt(id: string) {
    const res = await fetch(`/api/seller/prebuilts?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      toast.success('Prebuilt PC deleted');
      void fetchOverview();
    } else {
      toast.error('Failed to delete prebuilt');
    }
  }

  async function handleUpdateOrder(
    orderId: string,
    status: Order['status'],
    paymentStatus?: Order['paymentStatus']
  ) {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ status, paymentStatus }),
    });
    if (res.ok) {
      toast.success(`Order status updated to ${status}`);
      void fetchOverview();
    } else {
      toast.error('Could not update order');
    }
  }

  async function handleUpdateBooking(bookingId: string, status: Booking['status']) {
    const res = await fetch('/api/bookings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ id: bookingId, status }),
    });
    if (res.ok) {
      toast.success(`Booking marked ${status}`);
      void fetchOverview();
    } else {
      toast.error('Could not update booking');
    }
  }

  async function handleAddChipsetRule(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !newChipset.trim() || !newChipsetGens.trim()) return;
    const nextMap = {
      ...data.referenceData.chipsetGenerations,
      [newChipset.trim()]: newChipsetGens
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
      setNewChipsetGens('');
      void fetchOverview();
    } else {
      toast.error('Failed to save compatibility rule');
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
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
        secondaryPhone: settingsForm.secondaryPhone,
        whatsappNumber: settingsForm.whatsappNumber,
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
      toast.error(json.error || 'Could not save store settings');
      return;
    }
    toast.success('Brand Name store settings saved');
    void fetchOverview();
  }

  if (!isAuthorized) {
    return (
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-[var(--accent)]" />
        <h1 className="mt-4 font-display text-2xl font-semibold text-[var(--text)]">
          Store Admin
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Sign in with your Brand Name admin account to manage live inventory, prebuilt PCs,
          pan-India orders, home-delivery bookings, GST invoices, and showroom settings.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={() => openAuthModal('login')}>Sign In as Store Admin</Button>
          <Link href="/">
            <Button variant="outline">Back to Storefront</Button>
          </Link>
        </div>
      </main>
    );
  }

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] =
    [
      { id: 'overview', label: 'Overview', icon: Layers },
      { id: 'inventory', label: `Inventory (${data?.inventory.length ?? 0})`, icon: Package },
      { id: 'catalog', label: `Parts Catalog (${data?.globalParts.length ?? 0})`, icon: Cpu },
      {
        id: 'prebuilts',
        label: `Prebuilt PCs (${data?.prebuilts.length ?? 0})`,
        icon: ShoppingBag,
      },
      { id: 'orders', label: `Orders & GST (${data?.orders.length ?? 0})`, icon: FileText },
      { id: 'bookings', label: `Bookings (${data?.bookings.length ?? 0})`, icon: Calendar },
      { id: 'compatibility', label: 'Compat Rules', icon: ShieldCheck },
      { id: 'settings', label: 'Store Settings', icon: Settings },
    ];

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10">
      {/* Header */}
      <div className="no-print workspace-heading flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-[var(--accent)]">Store management</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[var(--text)] sm:text-3xl">
            {data?.store.name || 'Brand Name'} Store Admin
          </h1>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Signed in as {user.name} · {user.email}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/shop">
            <Button size="sm" variant="outline">
              View Live Storefront
            </Button>
          </Link>
          <Button size="sm" variant="dark" onClick={() => fetchOverview()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Tab Strip */}
      <div className="no-print mt-6 flex flex-wrap items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              aria-pressed={tab === t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-[#F1F3F5] text-[#0B0B0D]'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {!data ? (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-xl bg-[var(--surface)]" />
          ))}
        </div>
      ) : (
        <div className="mt-7">
          {/* 1. OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-8">
              <div className="metrics grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                  <p className="text-xs text-[var(--muted)]">Total Revenue (INR)</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[var(--text)]">
                    {formatINR(data.analytics.totalRevenue)}
                  </p>
                  <p className="mt-1 text-xs text-emerald-400">
                    {data.analytics.totalOrders} orders recorded
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                  <p className="text-xs text-[var(--muted)]">Pending Bookings</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[var(--accent)]">
                    {data.analytics.pendingBookings}
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Home delivery &amp; showroom slots
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                  <p className="text-xs text-[var(--muted)]">Active In-Store SKUs</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[var(--text)]">
                    {data.analytics.activeSkus}
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {data.prebuilts.length} signature prebuilts live
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                  <p className="text-xs text-[var(--muted)]">Low Stock Alerts (≤ 4)</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-amber-400">
                    {data.analytics.lowStockCount}
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {data.analytics.savedBuildsCount} customer builds saved
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                  <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-[var(--text)]">
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                    Low Stock Alerts
                  </h2>
                  <div className="mt-4 divide-y divide-[#22252C] text-xs">
                    {data.analytics.lowStockItems.length === 0 ? (
                      <p className="py-4 text-[var(--muted)]">
                        All active SKUs have healthy stock.
                      </p>
                    ) : (
                      data.analytics.lowStockItems.slice(0, 6).map((item) => (
                        <div
                          key={item.inventory.id}
                          className="flex items-center justify-between py-2.5"
                        >
                          <span className="truncate pr-2 text-[#D4D7DD]">{item.part.name}</span>
                          <span className="font-mono font-semibold tabular-nums text-amber-400 shrink-0">
                            {item.inventory.stockQty} left
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                  <h2 className="font-display text-sm font-semibold text-[var(--text)]">
                    Top Selling Items
                  </h2>
                  <div className="mt-4 divide-y divide-[#22252C] text-xs">
                    {data.analytics.topSellers.length === 0 ? (
                      <p className="py-4 text-[var(--muted)]">No sales recorded yet.</p>
                    ) : (
                      data.analytics.topSellers.map((row, idx) => (
                        <div key={idx} className="flex items-center justify-between py-2.5">
                          <span className="truncate pr-2 text-[#D4D7DD]">
                            {row.name} ({row.count}×)
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-[var(--text)] shrink-0">
                            {formatINR(row.revenue)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                  <h2 className="font-display text-sm font-semibold text-[var(--text)]">
                    Popular Builder Components
                  </h2>
                  <div className="mt-4 divide-y divide-[#22252C] text-xs">
                    {data.analytics.popularBuildParts.length === 0 ? (
                      <p className="py-4 text-[var(--muted)]">No saved custom builds yet.</p>
                    ) : (
                      data.analytics.popularBuildParts.map((row) => (
                        <div key={row.partId} className="flex items-center justify-between py-2.5">
                          <span className="truncate pr-2 text-[#D4D7DD]">{row.name}</span>
                          <span className="font-mono font-semibold tabular-nums text-[var(--accent)] shrink-0">
                            {row.count} builds
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. INVENTORY & CSV */}
          {tab === 'inventory' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
                  <Input
                    value={invSearch}
                    onChange={(e) => setInvSearch(e.target.value)}
                    placeholder="Search part name, brand, category, SKU..."
                    className="h-9 pl-8 text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setCsvOpen(true)}>
                    <Upload className="h-3.5 w-3.5" />
                    Bulk CSV Import
                  </Button>
                  <Button size="sm" variant="primary" onClick={() => openEditInventory()}>
                    <Plus className="h-3.5 w-3.5" />
                    Add / Edit Listing
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--line)] bg-[#101114] text-[var(--muted)]">
                      <th className="px-4 py-3 font-semibold">Part</th>
                      <th className="px-4 py-3 font-semibold">Category</th>
                      <th className="px-4 py-3 font-semibold">SKU</th>
                      <th className="px-4 py-3 font-semibold text-right">Price (INR)</th>
                      <th className="px-4 py-3 font-semibold text-right">Stock</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#22252C]">
                    {filteredInventory.map((item) => (
                      <tr key={item.inventory.id} className="hover:bg-[#101114]">
                        <td className="px-4 py-3">
                          <p className="font-medium text-[var(--text)]">{item.part.name}</p>
                          <p className="text-xs text-[var(--muted)]">{item.inventory.warranty}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-[var(--muted)]">
                          {CATEGORY_SHORT_LABELS[item.part.category]}
                        </td>
                        <td className="px-4 py-3 font-mono text-[#D4D7DD]">{item.inventory.sku}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[var(--text)]">
                          {item.inventory.price ? formatINR(item.inventory.price) : "Request Price"}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                            item.inventory.stockQty <= 4 ? 'text-amber-400' : 'text-emerald-400'
                          }`}
                        >
                          {item.inventory.stockQty}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-mono text-xs ${
                              item.inventory.isActive ? 'text-emerald-400' : 'text-[var(--muted)]'
                            }`}
                          >
                            {item.inventory.isActive ? 'Active' : 'Hidden'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEditInventory(item)}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteInventory(item.inventory.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[#F87171]" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. PARTS CATALOG & DUPLICATE MERGE */}
          {tab === 'catalog' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
                  <Input
                    value={catSearch}
                    onChange={(e) => setCatSearch(e.target.value)}
                    placeholder="Filter catalog parts by ID, name, or category..."
                    className="h-9 pl-8 text-xs"
                  />
                </div>
                <Button size="sm" variant="primary" onClick={() => setNewPartOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Add New Hardware Part
                </Button>
              </div>

              {/* Duplicate Part Merge Tool */}
              <form
                onSubmit={handleMergeDuplicates}
                className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5"
              >
                <h2 className="font-display text-sm font-semibold text-[var(--text)]">
                  Merge Duplicate Parts
                </h2>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Re-point store inventory and prebuilt references from a duplicate part into the
                  canonical record.
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Select value={mergeSource} onChange={(e) => setMergeSource(e.target.value)}>
                    <option value="">Duplicate part (will be removed)</option>
                    {data.globalParts.map((p) => (
                      <option key={p.id} value={p.id}>
                        [{p.category.toUpperCase()}] {p.name}
                      </option>
                    ))}
                  </Select>
                  <Select value={mergeTarget} onChange={(e) => setMergeTarget(e.target.value)}>
                    <option value="">Canonical target part (keep)</option>
                    {data.globalParts.map((p) => (
                      <option key={p.id} value={p.id}>
                        [{p.category.toUpperCase()}] {p.name}
                      </option>
                    ))}
                  </Select>
                  <Button type="submit" variant="dark" size="sm" className="h-10">
                    Merge Duplicate
                  </Button>
                </div>
              </form>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {filteredCatalog.map((part) => (
                  <div
                    key={part.id}
                    className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 text-xs"
                  >
                    <div className="flex items-center justify-between text-[var(--muted)]">
                      <span className="font-mono uppercase text-[var(--accent)]">
                        {CATEGORY_SHORT_LABELS[part.category]}
                      </span>
                      <span className="font-mono text-[10px]">{part.id}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[var(--text)]">{part.name}</p>
                    <p className="mt-1 line-clamp-2 text-[var(--muted)]">{part.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. PREBUILT PCS */}
          {tab === 'prebuilts' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[var(--muted)]">
                  Signature Brand Name prebuilt rigs featured on the Homepage &amp; Prebuilt PCs
                  showcase.
                </p>
                <Button size="sm" variant="primary" onClick={() => openPrebuiltModal()}>
                  <Plus className="h-3.5 w-3.5" />
                  Create Prebuilt PC
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {data.prebuilts.map((pb) => (
                  <div
                    key={pb.id}
                    className="flex flex-col justify-between rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono uppercase text-[var(--accent)]">
                          {pb.useCaseTags.join(' · ')}
                        </span>
                        <span className="font-mono tabular-nums text-emerald-400">
                          {pb.stock} ready
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-base font-semibold text-[var(--text)]">
                        {pb.name}
                      </h3>
                      <p className="mt-1 text-xs text-[var(--muted)]">{pb.description}</p>
                      <p className="mt-2 font-mono text-xs text-[var(--muted)]">
                        {pb.partIds.length} configured components · {pb.warranty}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-[var(--line)] pt-4">
                      <span className="font-mono text-lg font-semibold tabular-nums text-[var(--text)]">
                        {pb.price ? formatINR(pb.price) : "Request Price"}
                      </span>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => openPrebuiltModal(pb)}>
                          <Edit3 className="h-3.5 w-3.5" />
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

          {/* 5. ORDERS & GST INVOICES */}
          {tab === 'orders' && (
            <div className="space-y-4">
              {data.orders.length === 0 ? (
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] py-14 text-center text-sm text-[var(--muted)]">
                  No orders yet.
                </div>
              ) : (
                data.orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-[var(--text)]">
                            {ord.orderNumber}
                          </span>
                          <span className="text-xs text-[var(--muted)]">·</span>
                          <span className="text-xs font-medium text-[#D4D7DD]">
                            {ord.customerName}
                          </span>
                          <span className="text-xs text-[var(--muted)]">({ord.customerPhone})</span>
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--muted)]">
                          {formatDateIN(ord.createdAt)} ·{' '}
                          {ord.fulfilmentType === 'delivery'
                            ? `Pan-India Home Delivery → ${ord.address?.line1}, ${ord.address?.city} (${ord.address?.pincode})`
                            : 'Showroom Pickup'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-base font-semibold tabular-nums text-[var(--text)]">
                          {formatINR(ord.totalAmount)}
                        </span>
                        <Select
                          value={ord.status}
                          onChange={(e) =>
                            handleUpdateOrder(ord.id, e.target.value as Order['status'])
                          }
                          className="h-8 w-36 text-xs"
                        >
                          <option value="placed">Placed</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="assembling">Assembling</option>
                          <option value="ready">Ready / Dispatched</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </Select>
                        <Button size="sm" variant="outline" onClick={() => setInvoiceOrder(ord)}>
                          <Printer className="h-3.5 w-3.5" />
                          GST Invoice
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1 text-xs text-[#D4D7DD]">
                      {ord.items.map((item, i) => (
                        <div key={i} className="flex justify-between">
                          <span>
                            {item.name} × {item.quantity}
                          </span>
                          <span className="font-mono tabular-nums text-[var(--text)]">
                            {formatINR(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 6. DIRECT BOOKINGS (HOME DELIVERY & SHOWROOM PICKUP) */}
          {tab === 'bookings' && (
            <div className="space-y-4">
              {data.bookings.length === 0 ? (
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] py-14 text-center text-sm text-[var(--muted)]">
                  No direct bookings received yet.
                </div>
              ) : (
                data.bookings.map((bk) => {
                  const customerWaHref = buildWhatsAppUrl(
                    `Hi ${bk.customerName}, this is Brand Name regarding your booking ${bk.bookingNumber} (${bk.buildSummary}).`,
                    { phone: bk.customerPhone, whatsappNumber: bk.customerPhone }
                  );
                  return (
                    <div
                      key={bk.id}
                      className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-semibold text-[var(--text)]">
                              {bk.bookingNumber}
                            </span>
                            <span className="text-[#525866]">·</span>
                            <span className="inline-flex items-center gap-1 font-medium text-[var(--accent)]">
                              <Truck className="h-3.5 w-3.5" />
                              {bk.fulfilmentType === 'delivery'
                                ? 'Insured Home Delivery'
                                : 'Showroom Pickup'}
                            </span>
                            <span className="text-[#525866]">·</span>
                            <span className="font-mono text-[#D4D7DD]">
                              Target Date: {bk.preferredDate}
                            </span>
                          </div>
                          <h3 className="text-sm font-semibold text-[var(--text)]">
                            {bk.buildSummary}
                          </h3>
                          <p className="text-xs text-[var(--muted)]">
                            Customer: <strong className="text-[#D4D7DD]">{bk.customerName}</strong>{' '}
                            · {bk.customerPhone} · {bk.customerEmail}
                          </p>
                          {bk.fulfilmentType === 'delivery' && bk.deliveryAddress && (
                            <p className="text-xs text-[#D4D7DD]">
                              Delivery Address: {bk.deliveryAddress}
                            </p>
                          )}
                          {bk.notes && (
                            <p className="text-xs text-[var(--muted)]">Notes: {bk.notes}</p>
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          <span className="font-mono text-base font-semibold tabular-nums text-[var(--text)]">
                            {formatINR(bk.estimatedTotal)}
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            <ContactLink
                              href={customerWaHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#262930] bg-[#101114] px-2.5 text-xs text-[var(--text)] hover:bg-[#1A1C21]"
                            >
                              <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                              WhatsApp
                            </ContactLink>
                            <ContactLink
                              href={getPhoneHref(bk.customerPhone)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#262930] bg-[#101114] px-2.5 text-xs text-[#D4D7DD] hover:bg-[#1A1C21]"
                            >
                              <Phone className="h-3.5 w-3.5 text-[var(--accent)]" />
                              Call
                            </ContactLink>
                            <Select
                              value={bk.status}
                              onChange={(e) =>
                                handleUpdateBooking(bk.id, e.target.value as Booking['status'])
                              }
                              className="h-8 w-32 text-xs"
                            >
                              <option value="pending">Pending</option>
                              <option value="confirmed">Confirmed</option>
                              <option value="completed">Completed</option>
                              <option value="cancelled">Cancelled</option>
                            </Select>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* 7. COMPATIBILITY RULES */}
          {tab === 'compatibility' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-6">
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
                  <h2 className="font-display text-sm font-semibold text-[var(--text)]">
                    Chipset → Supported CPU Generations
                  </h2>
                  <div className="mt-3 divide-y divide-[#22252C] text-xs">
                    {Object.entries(data.referenceData.chipsetGenerations).map(([chip, gens]) => (
                      <div key={chip} className="flex items-center justify-between py-2.5">
                        <span className="font-mono font-semibold text-[var(--accent)]">{chip}</span>
                        <span className="text-[#D4D7DD]">{gens.join(', ')}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={handleAddChipsetRule}
                  className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3"
                >
                  <h3 className="font-display text-sm font-semibold text-[var(--text)]">
                    Add / Update Chipset Rule
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Input
                      required
                      value={newChipset}
                      onChange={(e) => setNewChipset(e.target.value)}
                      placeholder="Chipset (e.g. X870)"
                    />
                    <Input
                      required
                      value={newChipsetGens}
                      onChange={(e) => setNewChipsetGens(e.target.value)}
                      placeholder="Generations (e.g. Ryzen 7000, Ryzen 9000)"
                    />
                  </div>
                  <Button type="submit" size="sm">
                    Save Chipset Rule
                  </Button>
                </form>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 lg:col-span-6">
                <h2 className="font-display text-sm font-semibold text-[var(--text)]">
                  GPU Benchmark FPS Tiers
                </h2>
                <div className="mt-3 space-y-3">
                  {data.referenceData.gpuFpsTiers.map((tier) => (
                    <div
                      key={tier.id}
                      className="rounded-lg border border-[var(--line)] bg-[#101114] p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--text)]">{tier.tierName}</span>
                        <span className="font-mono text-[var(--muted)]">
                          Score {tier.minBenchmark}–{tier.maxBenchmark}
                        </span>
                      </div>
                      <p className="mt-1 text-[var(--muted)]">
                        {tier.games.map((g) => `${g.game}: ${g.fps1440p}`).join(' · ')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 8. STORE SETTINGS */}
          {tab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="max-w-3xl rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5"
            >
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--text)]">
                  Brand Name Showroom &amp; Delivery Settings
                </h2>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Updates live phone numbers, WhatsApp quote routing, showroom address, GSTIN, and
                  assembly fee across the entire website.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                    Store Name
                  </label>
                  <Input
                    required
                    value={settingsForm.name}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, name: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">City</label>
                  <Input
                    required
                    value={settingsForm.city}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, city: e.target.value }))}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Tagline</label>
                  <Input
                    required
                    value={settingsForm.tagline}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, tagline: e.target.value }))}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                    Showroom Address
                  </label>
                  <Input
                    required
                    value={settingsForm.address}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, address: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                    Primary Phone
                  </label>
                  <Input
                    required
                    value={settingsForm.phone}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, phone: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                    Secondary Phone
                  </label>
                  <Input
                    value={settingsForm.secondaryPhone}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, secondaryPhone: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                    WhatsApp Number (Country Code + Digits)
                  </label>
                  <Input
                    value={settingsForm.whatsappNumber}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, whatsappNumber: e.target.value }))
                    }
                    placeholder="Country code and number"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                    Support Email
                  </label>
                  <Input
                    type="email"
                    required
                    value={settingsForm.email}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, email: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">GSTIN</label>
                  <Input
                    required
                    value={settingsForm.gstNumber}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, gstNumber: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                    Working Hours
                  </label>
                  <Input
                    required
                    value={settingsForm.workingHours}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, workingHours: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                    Assembly &amp; Burn-in Fee (INR)
                  </label>
                  <Input
                    type="number"
                    required
                    value={settingsForm.assemblyFee}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, assemblyFee: e.target.value }))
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
                      setSettingsForm((s) => ({ ...s, assemblyTurnaroundDays: e.target.value }))
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                    Delivery Coverage (comma-separated)
                  </label>
                  <Input
                    required
                    value={settingsForm.deliveryAreas}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, deliveryAreas: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 border-t border-[var(--line)] pt-4 text-xs text-[#D4D7DD]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.razorpay}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, razorpay: e.target.checked }))}
                    className="h-4 w-4 accent-[#C81E2B]"
                  />
                  Enable Razorpay (UPI / Cards / Netbanking)
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.payAtStore}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, payAtStore: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#C81E2B]"
                  />
                  Enable Pay on Delivery / Pay at Showroom
                </label>
              </div>

              <Button type="submit" size="md">
                Save Store Settings
              </Button>
            </form>
          )}
        </div>
      )}

      {/* Inventory Upsert Modal */}
      <Dialog open={invModalOpen} onOpenChange={setInvModalOpen}>
        <DialogContent title="Edit component listing">
          <form onSubmit={handleSaveInventory} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Hardware Part</label>
              <Select value={invPartId} onChange={(e) => setInvPartId(e.target.value)}>
                {data?.globalParts.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.category.toUpperCase()}] {p.name}
                  </option>
                ))}
              </Select>
            </div>
            {data?.inventory.filter(item => item.part.id === invPartId).map(({ part }) => (
              <div className="space-y-3" key={part.id}>
                <label className="grid gap-1 text-xs">Product name
                  <Input name="partName" defaultValue={part.name} required maxLength={180} />
                </label>
                <label className="grid gap-1 text-xs">Product description
                  <Textarea name="partDescription" defaultValue={part.description} rows={3} maxLength={1200} />
                </label>
              </div>
            ))}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                  Indicative price (₹, optional)
                </label>
                <Input
                  type="number"
                  min={0}
                  placeholder="Request Price"
                  value={invPrice}
                  onChange={(e) => setInvPrice(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Stock Qty</label>
                <Input
                  type="number"
                  min={0}
                  value={invStock}
                  onChange={(e) => setInvStock(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">SKU</label>
                <Input required value={invSku} onChange={(e) => setInvSku(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Warranty</label>
                <Input
                  required
                  value={invWarranty}
                  onChange={(e) => setInvWarranty(e.target.value)}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#D4D7DD] cursor-pointer">
              <input
                type="checkbox"
                checked={invActive}
                onChange={(e) => setInvActive(e.target.checked)}
                className="h-4 w-4 accent-[#C81E2B]"
              />
              Visible on live storefront &amp; PC Builder
            </label>
            <Button type="submit" className="w-full">
              Save Inventory Item
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bulk CSV Import Modal */}
      <Dialog open={csvOpen} onOpenChange={setCsvOpen}>
        <DialogContent
          title="Bulk CSV Inventory Import"
          description="Format: partId,price,stockQty,sku,warranty"
          className="max-w-2xl"
        >
          <form onSubmit={handleCsvImport} className="space-y-4">
            <Textarea
              rows={7}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="font-mono text-xs"
            />
            {csvResult && (
              <div className="rounded-lg border border-[var(--line)] bg-[#101114] p-3 text-xs text-[#D4D7DD]">
                Imported: {csvResult.importedCount} · Updated: {csvResult.updatedCount} · Errors:{' '}
                {csvResult.errorCount}
                {csvResult.errors.length > 0 && (
                  <ul className="mt-2 space-y-1 text-[#F87171]">
                    {csvResult.errors.map((err, i) => (
                      <li key={i}>
                        Row {err.row}: {err.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <Button type="submit" className="w-full">
              Run CSV Import
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add New Hardware Part Modal */}
      <Dialog open={newPartOpen} onOpenChange={setNewPartOpen}>
        <DialogContent
          title="Add New Hardware Part"
          description="Validated with mandatory compatibility specs and optionally listed directly in stock."
          className="max-w-xl"
        >
          <form onSubmit={handleCreatePart} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Category</label>
                <Select
                  value={npCategory}
                  onChange={(e) => setNpCategory(e.target.value as PartCategory)}
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Brand</label>
                <Input
                  required
                  value={npBrand}
                  onChange={(e) => setNpBrand(e.target.value)}
                  placeholder="AMD / NVIDIA / ASUS"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Model</label>
                <Input
                  required
                  value={npModel}
                  onChange={(e) => setNpModel(e.target.value)}
                  placeholder="Ryzen 7 9700X"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Full Name</label>
                <Input
                  required
                  value={npName}
                  onChange={(e) => setNpName(e.target.value)}
                  placeholder="AMD Ryzen 7 9700X Processor"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Description</label>
              <Input
                required
                value={npDesc}
                onChange={(e) => setNpDesc(e.target.value)}
                placeholder="8-core Zen 5 processor for high-refresh 1440p gaming"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                  Spec A (Socket / VRAM / Type / Rating)
                </label>
                <Input value={npSpecA} onChange={(e) => setNpSpecA(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                  Spec B (TDP / Chipset / Capacity / Watts)
                </label>
                <Input value={npSpecB} onChange={(e) => setNpSpecB(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                  Spec C (RAM Type / Gen / Connector)
                </label>
                <Input value={npSpecC} onChange={(e) => setNpSpecC(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                  Spec D (Form Factor / GPU Length mm)
                </label>
                <Input value={npSpecD} onChange={(e) => setNpSpecD(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-[var(--line)] pt-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                  Initial Store Price (INR)
                </label>
                <Input
                  type="number"
                  value={npInitPrice}
                  onChange={(e) => setNpInitPrice(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                  Initial Stock Qty
                </label>
                <Input
                  type="number"
                  value={npInitStock}
                  onChange={(e) => setNpInitStock(e.target.value)}
                />
              </div>
            </div>
            <Button type="submit" className="w-full">
              Add Part &amp; List in Store
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Prebuilt PC Create/Edit Modal */}
      <Dialog open={pbModalOpen} onOpenChange={setPbModalOpen}>
        <DialogContent
          title={pbEditId ? 'Edit Prebuilt PC' : 'Create Brand Name Prebuilt PC'}
          className="max-w-2xl"
        >
          <form onSubmit={handleSavePrebuilt} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">System Name</label>
                <Input required value={pbName} onChange={(e) => setPbName(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">
                  Indicative price (₹, optional)
                </label>
                <Input
                  type="number"
                  min={0}
                  placeholder="Request Price"
                  value={pbPrice}
                  onChange={(e) => setPbPrice(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Stock Qty</label>
                <Input
                  type="number"
                  min={0}
                  value={pbStock}
                  onChange={(e) => setPbStock(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Warranty</label>
                <Input
                  required
                  value={pbWarranty}
                  onChange={(e) => setPbWarranty(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#D4D7DD]">Description</label>
              <Textarea
                rows={2}
                required
                value={pbDesc}
                onChange={(e) => setPbDesc(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={pbActive} onChange={e => setPbActive(e.target.checked)} /> Show this PC in the catalogue</label>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D4D7DD]">
                Use-Case Tags
              </label>
              <div className="flex flex-wrap gap-2">
                {(['gaming', 'editing', 'ai_ml', 'coding', 'student', 'office'] as const).map(
                  (tag) => {
                    const active = pbTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setPbTags((prev) =>
                            active ? prev.filter((t) => t !== tag) : [...prev, tag]
                          )
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs capitalize cursor-pointer ${
                          active
                            ? 'border-[#C81E2B] bg-[#C81E2B]/15 text-[var(--text)]'
                            : 'border-[#262930] bg-[#101114] text-[var(--muted)]'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  }
                )}
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D4D7DD]">
                Included Components ({pbPartIds.length} selected)
              </label>
              <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-[var(--line)] bg-[#101114] p-3">
                {data?.globalParts
                  .filter((p) => p.category !== 'peripheral')
                  .map((p) => {
                    const checked = pbPartIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="flex items-center gap-2 text-xs text-[#D4D7DD] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setPbPartIds((prev) =>
                              checked ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                            )
                          }
                          className="h-3.5 w-3.5 accent-[#C81E2B]"
                        />
                        <span className="font-mono text-[10px] uppercase text-[var(--muted)]">
                          {p.category}
                        </span>
                        <span className="truncate">{p.name}</span>
                      </label>
                    );
                  })}
              </div>
            </div>
            <Button type="submit" className="w-full">
              {pbEditId ? 'Save Changes' : 'Create Prebuilt PC'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Printable GST Tax Invoice Modal */}
      <Dialog open={invoiceOrder !== null} onOpenChange={(o) => !o && setInvoiceOrder(null)}>
        <DialogContent
          title={`GST Tax Invoice · ${invoiceOrder?.orderNumber || ''}`}
          className="max-w-2xl"
        >
          {invoiceOrder && data && (
            <div className="print-sheet space-y-4 text-xs text-[#D4D7DD]">
              <div className="flex flex-wrap justify-between gap-4 border-b border-[var(--line)] pb-4">
                <div>
                  <p className="font-display text-base font-semibold text-[var(--text)]">
                    <BrandMark />
                  </p>
                  <p className="mt-0.5 text-[var(--muted)]">{data.store.address}</p>
                  <p className="mt-0.5 font-mono text-[var(--muted)]">
                    {[data.store.gstNumber && `GSTIN: ${data.store.gstNumber}`, data.store.phone].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <div className="text-right font-mono">
                  <p className="font-semibold text-[var(--text)]">{invoiceOrder.orderNumber}</p>
                  <p className="text-[var(--muted)]">{formatDateIN(invoiceOrder.createdAt)}</p>
                  <p className="capitalize text-emerald-400">
                    Payment: {invoiceOrder.paymentStatus}
                  </p>
                </div>
              </div>

              <div>
                <p className="font-semibold text-[var(--text)]">
                  Billed To: {invoiceOrder.customerName}
                </p>
                <p className="text-[var(--muted)]">
                  {invoiceOrder.customerEmail} · {invoiceOrder.customerPhone}
                </p>
                {invoiceOrder.fulfilmentType === 'delivery' && invoiceOrder.address ? (
                  <p className="text-[var(--muted)]">
                    Ship To: {invoiceOrder.address.line1}, {invoiceOrder.address.city},{' '}
                    {invoiceOrder.address.state} — {invoiceOrder.address.pincode}
                  </p>
                ) : (
                  <p className="text-[var(--muted)]">Fulfilment: Showroom Pickup</p>
                )}
              </div>

              <div className="overflow-hidden rounded-lg border border-[var(--line)]">
                <table className="w-full text-left">
                  <thead className="bg-[#101114] text-[var(--muted)]">
                    <tr>
                      <th className="px-3 py-2">Description</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Rate</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#22252C]">
                    {invoiceOrder.items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 text-[var(--text)]">{item.name}</td>
                        <td className="px-3 py-2 text-right font-mono">{item.quantity}</td>
                        <td className="px-3 py-2 text-right font-mono">
                          {formatINR(item.unitPrice)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-[var(--text)]">
                          {formatINR(item.unitPrice * item.quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {(() => {
                const taxable = Math.round(invoiceOrder.totalAmount / 1.18);
                const gst = invoiceOrder.totalAmount - taxable;
                return (
                  <div className="space-y-1 border-t border-[var(--line)] pt-3 text-right font-mono">
                    <p className="text-[var(--muted)]">Taxable Value: {formatINR(taxable)}</p>
                    <p className="text-[var(--muted)]">
                      GST @ 18% (CGST 9% + SGST 9% / IGST 18%): {formatINR(gst)}
                    </p>
                    <p className="text-base font-semibold text-[var(--text)]">
                      Grand Total: {formatINR(invoiceOrder.totalAmount)}
                    </p>
                  </div>
                );
              })()}

              <div className="no-print flex justify-end gap-2 pt-2">
                <Button variant="outline" size="sm" onClick={() => setInvoiceOrder(null)}>
                  Close
                </Button>
                <Button variant="primary" size="sm" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save PDF
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
