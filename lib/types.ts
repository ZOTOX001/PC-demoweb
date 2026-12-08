export type Role = 'super_admin' | 'seller' | 'customer';

export type PartCategory =
  | 'cpu'
  | 'motherboard'
  | 'ram'
  | 'gpu'
  | 'storage'
  | 'psu'
  | 'case'
  | 'cooler'
  | 'peripheral';

export type BuilderSlotCategory =
  | 'cpu'
  | 'motherboard'
  | 'ram'
  | 'gpu'
  | 'storage'
  | 'psu'
  | 'case'
  | 'cooler';

export type FormFactor = 'ATX' | 'mATX' | 'ITX';
export type RamType = 'DDR4' | 'DDR5';
export type StorageType = 'NVMe' | 'SATA SSD' | 'HDD';
export type CoolerType = 'air' | 'AIO';
export type UseCaseTag = 'gaming' | 'editing' | 'office' | 'student' | 'coding' | 'ai_ml';

export interface CpuSpecs {
  socket: string;
  cores: number;
  threads: number;
  baseClock: number; // GHz
  boostClock: number; // GHz
  tdp: number; // Watts
  integratedGPU: boolean;
  includesCooler: boolean;
  generation: string; // e.g., 'Ryzen 7000', 'Ryzen 8000', 'Ryzen 5000', 'Intel 12th', 'Intel 13th', 'Intel 14th'
  benchmarkScore: number; // 1-100 normalized performance score
}

export interface MotherboardSpecs {
  socket: string;
  chipset: string; // e.g., 'B650', 'X670E', 'B550', 'B760', 'Z790'
  formFactor: FormFactor;
  ramType: RamType;
  ramSlots: number;
  maxRam: number; // GB
  m2Slots: number;
  sataPorts: number;
  pcieVersion: string; // e.g., 'PCIe 4.0', 'PCIe 5.0'
  wifi: boolean;
}

export interface RamSpecs {
  type: RamType;
  capacityGB: number; // Total kit capacity in GB
  kitCount: number; // Number of sticks (e.g., 1, 2, 4)
  speedMHz: number;
  latency: string; // e.g., 'CL30', 'CL16'
}

export interface GpuSpecs {
  chipset: string; // e.g., 'RTX 4070 Super'
  vramGB: number;
  lengthMM: number;
  tdp: number; // Watts
  recommendedPSUWatts: number;
  powerConnectors: string; // e.g., '1x 8-pin', '2x 8-pin', '1x 16-pin (12VHPWR)'
  benchmarkScore: number; // 1-100 normalized performance score
}

export interface StorageSpecs {
  type: StorageType;
  capacityGB: number;
  interface: string; // e.g., 'PCIe 4.0 x4', 'SATA III'
  formFactor: string; // e.g., 'M.2 2280', '2.5"', '3.5"'
  readSpeed: number; // MB/s
}

export interface PsuSpecs {
  wattage: number;
  efficiencyRating: string; // e.g., '80+ Bronze', '80+ Gold', '80+ Platinum'
  modular: 'Full' | 'Semi' | 'Non-Modular';
  connectors: string[]; // e.g., ['2x 8-pin PCIe', '1x 16-pin (12VHPWR)']
}

export interface CaseSpecs {
  formFactorSupport: FormFactor[];
  maxGPULengthMM: number;
  maxCoolerHeightMM: number;
  supportedRadiatorSizesMM: number[]; // e.g., [120, 240, 280, 360]
  fanSlots: number;
}

export interface CoolerSpecs {
  type: CoolerType;
  supportedSockets: string[];
  heightMM: number; // For air coolers (0 or pump block height for AIO)
  radiatorSize: number; // 0 for air, 120/240/280/360 for AIO
  tdpRating: number; // Max CPU TDP supported
}

export interface PeripheralSpecs {
  subType: 'Monitor' | 'Keyboard' | 'Mouse' | 'Headset';
  keySpec: string;
  connectivity: string;
}

export type PartSpecs =
  | CpuSpecs
  | MotherboardSpecs
  | RamSpecs
  | GpuSpecs
  | StorageSpecs
  | PsuSpecs
  | CaseSpecs
  | CoolerSpecs
  | PeripheralSpecs;

export interface Part {
  id: string;
  category: PartCategory;
  brand: string;
  model: string;
  name: string;
  image: string;
  description: string;
  specs: PartSpecs;
  createdAt: string;
}

export interface Store {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  logo: string;
  bannerImage: string;
  address: string;
  city: string;
  phone: string;
  secondaryPhone?: string;
  whatsappNumber?: string;
  email: string;
  gstNumber: string;
  ownerId: string;
  status: 'pending' | 'active' | 'suspended';
  plan: 'free_trial' | 'monthly';
  assemblyFee: number;
  assemblyTurnaroundDays: number;
  workingHours: string;
  deliveryAreas: string[];
  paymentOptions: {
    razorpay: boolean;
    payAtStore: boolean;
  };
  createdAt: string;
}

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  pincode: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: Role;
  storeId?: string;
  addresses: Address[];
  wishlist: string[]; // `${storeId}:${itemType}:${itemId}`
  createdAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  storeId?: string;
  addresses: Address[];
  wishlist: string[];
}

export interface StoreInventory {
  id: string;
  storeId: string;
  partId: string;
  price: number;
  stockQty: number;
  sku: string;
  warranty: string;
  isActive: boolean;
  updatedAt: string;
}

export interface StorePartItem {
  inventory: StoreInventory;
  part: Part;
}

export interface PrebuiltPC {
  id: string;
  storeId: string;
  name: string;
  images: string[];
  description: string;
  partIds: string[];
  price: number;
  useCaseTags: UseCaseTag[];
  stock: number;
  warranty: string;
  isActive: boolean;
  createdAt: string;
}

export interface BuildPartsSelection {
  cpu?: string; // partId
  motherboard?: string;
  ram?: string;
  gpu?: string;
  storage: string[]; // multiple allowed
  psu?: string;
  case?: string;
  cooler?: string;
}

export interface Build {
  id: string;
  userId?: string;
  storeId: string;
  name: string;
  parts: BuildPartsSelection;
  totalPrice: number;
  assemblyRequested: boolean;
  status: 'draft' | 'saved' | 'ordered';
  shareToken: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  itemType: 'part' | 'prebuilt' | 'custom-build';
  refId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  sku?: string;
  buildPartNames?: string[];
}

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'assembling'
  | 'ready'
  | 'delivered'
  | 'cancelled';

export interface OrderStatusEvent {
  status: OrderStatus;
  note: string;
  timestamp: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  storeId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  items: OrderItem[];
  type: 'prebuilt' | 'parts' | 'custom-build';
  assemblyRequested: boolean;
  assemblyFee: number;
  subtotal: number;
  gstAmount: number;
  totalAmount: number;
  paymentMethod: 'razorpay' | 'pay_at_store';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  fulfilmentType: 'pickup' | 'delivery';
  status: OrderStatus;
  address?: Address;
  statusHistory: OrderStatusEvent[];
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface Booking {
  id: string;
  bookingNumber: string;
  userId: string;
  storeId: string;
  buildId?: string;
  prebuiltId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  buildSummary: string;
  partIds: string[];
  estimatedTotal: number;
  fulfilmentType?: 'delivery' | 'pickup';
  deliveryAddress?: string;
  preferredDate: string;
  notes: string;
  status: BookingStatus;
  createdAt: string;
}

export interface Review {
  id: string;
  storeId: string;
  targetType: 'store' | 'part' | 'prebuilt';
  targetId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface GpuFpsTier {
  id: string;
  tierName: string;
  minBenchmark: number;
  maxBenchmark: number;
  games: {
    game: string;
    fps1080p: string;
    fps1440p: string;
    fps4k: string;
  }[];
}

export interface CompatibilityReferenceData {
  chipsetGenerations: Record<string, string[]>;
  gpuFpsTiers: GpuFpsTier[];
}

export interface DatabaseSchema {
  stores: Store[];
  users: User[];
  parts: Part[];
  inventory: StoreInventory[];
  prebuilts: PrebuiltPC[];
  builds: Build[];
  orders: Order[];
  bookings: Booking[];
  reviews: Review[];
  referenceData: CompatibilityReferenceData;
}
