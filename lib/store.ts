'use client';

import { create } from 'zustand';
import {
  Address,
  BuilderSlotCategory,
  BuildPartsSelection,
  Part,
  PrebuiltPC,
  PublicUser,
  Store,
  StorePartItem,
} from './types';

// ================= AUTH STORE (Token held strictly in JS memory) =================
interface AuthState {
  token: string | null;
  user: PublicUser | null;
  store: Store | null;
  authModalOpen: boolean;
  authModalTab: 'login' | 'register';
  openAuthModal: (tab?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  setSession: (token: string, user: PublicUser, store: Store | null) => void;
  updateUser: (user: PublicUser) => void;
  updateStore: (store: Store) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  store: null,
  authModalOpen: false,
  authModalTab: 'login',
  openAuthModal: (tab = 'login') => set({ authModalOpen: true, authModalTab: tab }),
  closeAuthModal: () => set({ authModalOpen: false }),
  setSession: (token, user, store) =>
    set({ token, user, store, authModalOpen: false }),
  updateUser: (user) => set({ user }),
  updateStore: (store) => set({ store }),
  logout: () => set({ token: null, user: null, store: null }),
}));

export function authHeaders(): Record<string, string> {
  const token = useAuthStore.getState().token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ================= CART STORE (Store-scoped shopping cart) =================
export interface CartItem {
  id: string;
  storeId: string;
  storeSlug: string;
  storeName: string;
  itemType: 'part' | 'prebuilt' | 'custom-build';
  refId: string;
  name: string;
  image: string;
  unitPrice: number;
  quantity: number;
  sku?: string;
  assemblyRequested?: boolean;
  assemblyFee?: number;
  buildPartIds?: string[];
  hasUnpricedParts?: boolean;
  buildPartNames?: string[];
}

interface CartState {
  items: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addItem: (item: Omit<CartItem, 'id'>) => void;
  updateQty: (id: string, delta: number) => void;
  removeItem: (id: string) => void;
  clearStoreCart: (storeId: string) => void;
}

export const useCartStore = create<CartState>((set) => ({
  items: [],
  cartOpen: false,
  setCartOpen: (open) => set({ cartOpen: open }),
  addItem: (newItem) =>
    set((state) => {
      // Combine identical part/prebuilt items from the same store
      if (newItem.itemType !== 'custom-build') {
        const existing = state.items.find(
          (i) =>
            i.storeId === newItem.storeId &&
            i.itemType === newItem.itemType &&
            i.refId === newItem.refId
        );
        if (existing) {
          return {
            items: state.items.map((i) =>
              i.id === existing.id ? { ...i, quantity: i.quantity + newItem.quantity } : i
            ),
          };
        }
      }
      return {
        items: [
          ...state.items,
          { ...newItem, id: `${newItem.storeId}-${newItem.refId}-${Date.now()}` },
        ],
      };
    }),
  updateQty: (id, delta) =>
    set((state) => ({
      items: state.items
        .map((i) => (i.id === id ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    })),
  removeItem: (id) =>
    set((state) => ({
      items: state.items.filter((i) => i.id !== id),
    })),
  clearStoreCart: (storeId) =>
    set((state) => ({
      items: state.items.filter((i) => i.storeId !== storeId),
    })),
}));

// ================= PC BUILDER STORE (Per-store state) =================
const EMPTY_SELECTION: BuildPartsSelection = { storage: [] };

interface BuilderState {
  selectionsByStore: Record<string, BuildPartsSelection>;
  budgetByStore: Record<string, number>;
  assemblyByStore: Record<string, boolean>;
  showIncompatible: boolean;
  setSlot: (storeSlug: string, slot: Exclude<BuilderSlotCategory, 'storage'>, partId?: string) => void;
  addStorage: (storeSlug: string, partId: string) => void;
  removeStorage: (storeSlug: string, index: number) => void;
  clearBuild: (storeSlug: string) => void;
  loadBuildPreset: (storeSlug: string, parts: BuildPartsSelection, assembly?: boolean) => void;
  setBudget: (storeSlug: string, budget: number) => void;
  setAssembly: (storeSlug: string, assembly: boolean) => void;
  setShowIncompatible: (show: boolean) => void;
}

export const useBuilderStore = create<BuilderState>((set) => ({
  selectionsByStore: {},
  budgetByStore: {},
  assemblyByStore: {},
  showIncompatible: false,
  setSlot: (storeSlug, slot, partId) =>
    set((state) => {
      const current = state.selectionsByStore[storeSlug] || EMPTY_SELECTION;
      return {
        selectionsByStore: {
          ...state.selectionsByStore,
          [storeSlug]: {
            ...current,
            storage: [...(current.storage || [])],
            [slot]: partId,
          },
        },
      };
    }),
  addStorage: (storeSlug, partId) =>
    set((state) => {
      const current = state.selectionsByStore[storeSlug] || EMPTY_SELECTION;
      return {
        selectionsByStore: {
          ...state.selectionsByStore,
          [storeSlug]: {
            ...current,
            storage: [...(current.storage || []), partId],
          },
        },
      };
    }),
  removeStorage: (storeSlug, index) =>
    set((state) => {
      const current = state.selectionsByStore[storeSlug] || EMPTY_SELECTION;
      const next = [...(current.storage || [])];
      next.splice(index, 1);
      return {
        selectionsByStore: {
          ...state.selectionsByStore,
          [storeSlug]: {
            ...current,
            storage: next,
          },
        },
      };
    }),
  clearBuild: (storeSlug) =>
    set((state) => ({
      selectionsByStore: {
        ...state.selectionsByStore,
        [storeSlug]: { storage: [] },
      },
    })),
  loadBuildPreset: (storeSlug, parts, assembly) =>
    set((state) => ({
      selectionsByStore: {
        ...state.selectionsByStore,
        [storeSlug]: {
          ...parts,
          storage: [...(parts.storage || [])],
        },
      },
      assemblyByStore:
        assembly !== undefined
          ? { ...state.assemblyByStore, [storeSlug]: assembly }
          : state.assemblyByStore,
    })),
  setBudget: (storeSlug, budget) =>
    set((state) => ({
      budgetByStore: { ...state.budgetByStore, [storeSlug]: budget },
    })),
  setAssembly: (storeSlug, assembly) =>
    set((state) => ({
      assemblyByStore: { ...state.assemblyByStore, [storeSlug]: assembly },
    })),
  setShowIncompatible: (show) => set({ showIncompatible: show }),
}));

// ================= COMPARE TRAY STORE (Up to 3 items) =================
export interface CompareEntry {
  id: string;
  storeSlug: string;
  itemType: 'part' | 'prebuilt';
  name: string;
  brand: string;
  category: string;
  price: number;
  image: string;
  stock: number;
  warranty: string;
  specs: Record<string, string | number | boolean | string[]>;
}

interface CompareState {
  entries: CompareEntry[];
  open: boolean;
  setOpen: (open: boolean) => void;
  toggleEntry: (entry: CompareEntry) => { added: boolean; limitReached?: boolean };
  removeEntry: (id: string) => void;
  clear: () => void;
}

export const useCompareStore = create<CompareState>((set, get) => ({
  entries: [],
  open: false,
  setOpen: (open) => set({ open }),
  toggleEntry: (entry) => {
    const existing = get().entries.some((e) => e.id === entry.id);
    if (existing) {
      set((s) => ({ entries: s.entries.filter((e) => e.id !== entry.id) }));
      return { added: false };
    }
    if (get().entries.length >= 3) {
      return { added: false, limitReached: true };
    }
    set((s) => ({ entries: [...s.entries, entry] }));
    return { added: true };
  },
  removeEntry: (id) =>
    set((s) => ({ entries: s.entries.filter((e) => e.id !== id) })),
  clear: () => set({ entries: [] }),
}));

export function partItemToCompareEntry(storeSlug: string, item: StorePartItem): CompareEntry {
  const flatSpecs: Record<string, string | number | boolean | string[]> = {};
  Object.entries(item.part.specs as unknown as Record<string, unknown>).forEach(([k, v]) => {
    if (Array.isArray(v)) flatSpecs[k] = v.join(', ');
    else if (typeof v === 'boolean') flatSpecs[k] = v ? 'Yes' : 'No';
    else if (typeof v === 'string' || typeof v === 'number') flatSpecs[k] = v;
  });
  return {
    id: `${storeSlug}:part:${item.part.id}`,
    storeSlug,
    itemType: 'part',
    name: item.part.name,
    brand: item.part.brand,
    category: item.part.category.toUpperCase(),
    price: item.inventory.price,
    image: item.part.image,
    stock: item.inventory.stockQty,
    warranty: item.inventory.warranty,
    specs: flatSpecs,
  };
}

export function prebuiltToCompareEntry(
  storeSlug: string,
  prebuilt: PrebuiltPC & { partsDetail?: Part[] }
): CompareEntry {
  const flatSpecs: Record<string, string | number | boolean | string[]> = {
    'Use Cases': prebuilt.useCaseTags.join(', '),
    Components: `${prebuilt.partIds.length} parts`,
  };
  (prebuilt.partsDetail || []).forEach((p) => {
    flatSpecs[p.category.toUpperCase()] = p.model;
  });
  return {
    id: `${storeSlug}:prebuilt:${prebuilt.id}`,
    storeSlug,
    itemType: 'prebuilt',
    name: prebuilt.name,
    brand: 'Custom Prebuilt',
    category: 'Prebuilt PC',
    price: prebuilt.price,
    image: prebuilt.images[0] || '/images/gaming-rig-studio.jpg',
    stock: prebuilt.stock,
    warranty: prebuilt.warranty,
    specs: flatSpecs,
  };
}

export type { Address };
