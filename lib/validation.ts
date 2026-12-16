import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  phone: z.string().trim().min(8, 'Phone number is required').max(20),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  role: z.enum(['customer', 'seller']).default('customer'),
  storeName: z.string().trim().min(2).max(80).optional(),
  storeCity: z.string().trim().min(2).max(60).optional(),
  gstNumber: z.string().trim().max(30).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export const cpuSpecsSchema = z.object({
  socket: z.string().trim().min(2),
  cores: z.coerce.number().int().min(2).max(128),
  threads: z.coerce.number().int().min(2).max(256),
  baseClock: z.coerce.number().min(1).max(7),
  boostClock: z.coerce.number().min(1).max(7.5),
  tdp: z.coerce.number().int().min(15).max(400),
  integratedGPU: z.boolean(),
  includesCooler: z.boolean(),
  generation: z.string().trim().min(2),
  benchmarkScore: z.coerce.number().int().min(1).max(100),
});

export const motherboardSpecsSchema = z.object({
  socket: z.string().trim().min(2),
  chipset: z.string().trim().min(2),
  formFactor: z.enum(['ATX', 'mATX', 'ITX']),
  ramType: z.enum(['DDR4', 'DDR5']),
  ramSlots: z.coerce.number().int().min(2).max(8),
  maxRam: z.coerce.number().int().min(16).max(512),
  m2Slots: z.coerce.number().int().min(0).max(8),
  sataPorts: z.coerce.number().int().min(0).max(12),
  pcieVersion: z.string().trim().min(2),
  wifi: z.boolean(),
});

export const ramSpecsSchema = z.object({
  type: z.enum(['DDR4', 'DDR5']),
  capacityGB: z.coerce.number().int().min(4).max(256),
  kitCount: z.coerce.number().int().min(1).max(8),
  speedMHz: z.coerce.number().int().min(2133).max(9600),
  latency: z.string().trim().min(2),
});

export const gpuSpecsSchema = z.object({
  chipset: z.string().trim().min(2),
  vramGB: z.coerce.number().int().min(2).max(48),
  lengthMM: z.coerce.number().int().min(120).max(420),
  tdp: z.coerce.number().int().min(30).max(600),
  recommendedPSUWatts: z.coerce.number().int().min(300).max(1600),
  powerConnectors: z.string().trim().min(2),
  benchmarkScore: z.coerce.number().int().min(1).max(100),
});

export const storageSpecsSchema = z.object({
  type: z.enum(['NVMe', 'SATA SSD', 'HDD']),
  capacityGB: z.coerce.number().int().min(120).max(24000),
  interface: z.string().trim().min(2),
  formFactor: z.string().trim().min(2),
  readSpeed: z.coerce.number().int().min(80).max(15000),
});

export const psuSpecsSchema = z.object({
  wattage: z.coerce.number().int().min(300).max(2000),
  efficiencyRating: z.string().trim().min(2),
  modular: z.enum(['Full', 'Semi', 'Non-Modular']),
  connectors: z.array(z.string().trim().min(2)).min(1),
});

export const caseSpecsSchema = z.object({
  formFactorSupport: z.array(z.enum(['ATX', 'mATX', 'ITX'])).min(1),
  maxGPULengthMM: z.coerce.number().int().min(180).max(500),
  maxCoolerHeightMM: z.coerce.number().int().min(60).max(220),
  supportedRadiatorSizesMM: z.array(z.coerce.number().int()).default([120, 240]),
  fanSlots: z.coerce.number().int().min(1).max(16),
});

export const coolerSpecsSchema = z.object({
  type: z.enum(['air', 'AIO']),
  supportedSockets: z.array(z.string().trim().min(2)).min(1),
  heightMM: z.coerce.number().int().min(0).max(220),
  radiatorSize: z.coerce.number().int().min(0).max(420),
  tdpRating: z.coerce.number().int().min(45).max(450),
});

export const peripheralSpecsSchema = z.object({
  subType: z.enum(['Monitor', 'Keyboard', 'Mouse', 'Headset']),
  keySpec: z.string().trim().min(2),
  connectivity: z.string().trim().min(2),
});

export const createPartSchema = z.object({
  category: z.enum([
    'cpu',
    'motherboard',
    'ram',
    'gpu',
    'storage',
    'psu',
    'case',
    'cooler',
    'peripheral',
  ]),
  brand: z.string().trim().min(2).max(60),
  model: z.string().trim().min(2).max(100),
  name: z.string().trim().min(3).max(140),
  image: z.string().trim().default('/images/cpu-mobo-studio.jpg'),
  description: z.string().trim().min(5).max(600),
  specs: z.record(z.string(), z.unknown()),
});

export function validateSpecsForCategory(category: string, specs: unknown) {
  switch (category) {
    case 'cpu':
      return cpuSpecsSchema.safeParse(specs);
    case 'motherboard':
      return motherboardSpecsSchema.safeParse(specs);
    case 'ram':
      return ramSpecsSchema.safeParse(specs);
    case 'gpu':
      return gpuSpecsSchema.safeParse(specs);
    case 'storage':
      return storageSpecsSchema.safeParse(specs);
    case 'psu':
      return psuSpecsSchema.safeParse(specs);
    case 'case':
      return caseSpecsSchema.safeParse(specs);
    case 'cooler':
      return coolerSpecsSchema.safeParse(specs);
    case 'peripheral':
      return peripheralSpecsSchema.safeParse(specs);
    default:
      return { success: false as const, error: new Error('Invalid category') };
  }
}

export const inventoryUpsertSchema = z.object({
  partId: z.string().trim().min(1),
  partName: z.string().trim().min(2).max(180).optional(),
  partDescription: z.string().trim().max(1200).optional(),
  price: z.coerce.number().int().min(0).max(2000000).default(0),
  stockQty: z.coerce.number().int().min(0).max(10000).default(0),
  sku: z.string().trim().min(2).max(50),
  warranty: z.string().trim().min(2).max(80).default('3 Years Manufacturer Warranty'),
  isActive: z.boolean().default(true),
});

export const prebuiltSchema = z.object({
  name: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(800),
  images: z.array(z.string().trim().min(1)).min(1),
  partIds: z.array(z.string().trim().min(1)).min(3),
  price: z.coerce.number().int().min(0).max(3000000).default(0),
  useCaseTags: z
    .array(z.enum(['gaming', 'editing', 'office', 'student', 'coding', 'ai_ml']))
    .min(1),
  stock: z.coerce.number().int().min(0).max(500).default(0),
  warranty: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .default('1 Year On-Site Store Assembly + Part Warranties'),
  isActive: z.boolean().default(true),
});

export const storeSettingsSchema = z.object({
  name: z.string().trim().min(2).max(100),
  tagline: z.string().trim().min(4).max(160),
  address: z.string().trim().min(5).max(250),
  city: z.string().trim().min(2).max(60),
  phone: z.string().trim().min(8).max(24),
  secondaryPhone: z.string().trim().max(24).optional(),
  whatsappNumber: z.string().trim().max(24).optional(),
  email: z.string().trim().email(),
  gstNumber: z.string().trim().min(5).max(30),
  assemblyFee: z.coerce.number().int().min(0).max(25000),
  assemblyTurnaroundDays: z.coerce.number().int().min(1).max(30),
  workingHours: z.string().trim().min(4).max(100),
  deliveryAreas: z.array(z.string().trim().min(2)).min(1),
  paymentOptions: z.object({
    razorpay: z.boolean(),
    payAtStore: z.boolean(),
  }),
});

export const saveBuildSchema = z.object({
  storeId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(100),
  parts: z.object({
    cpu: z.string().optional(),
    motherboard: z.string().optional(),
    ram: z.string().optional(),
    gpu: z.string().optional(),
    storage: z.array(z.string()).default([]),
    psu: z.string().optional(),
    case: z.string().optional(),
    cooler: z.string().optional(),
  }),
  assemblyRequested: z.boolean().default(false),
  status: z.enum(['draft', 'saved', 'ordered']).default('saved'),
});

export const addressSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(2).max(40),
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(8).max(20),
  line1: z.string().trim().min(5).max(200),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  pincode: z.string().trim().min(5).max(12),
});

export const createOrderSchema = z.object({
  storeId: z.string().trim().min(1),
  customerName: z.string().trim().min(2).max(80),
  customerEmail: z.string().trim().email(),
  customerPhone: z.string().trim().min(8).max(20),
  items: z
    .array(
      z.object({
        itemType: z.enum(['part', 'prebuilt', 'custom-build']),
        refId: z.string().trim().min(1),
        name: z.string().trim().min(2).max(160),
        quantity: z.coerce.number().int().min(1).max(20),
        unitPrice: z.coerce.number().int().min(100),
        sku: z.string().optional(),
        buildPartIds: z.array(z.string()).optional(),
        buildPartNames: z.array(z.string()).optional(),
      })
    )
    .min(1),
  type: z.enum(['prebuilt', 'parts', 'custom-build']),
  assemblyRequested: z.boolean().default(false),
  paymentMethod: z.enum(['razorpay', 'pay_at_store']),
  razorpayOrderId: z.string().optional(),
  razorpayPaymentId: z.string().optional(),
  fulfilmentType: z.enum(['pickup', 'delivery']),
  address: addressSchema.optional(),
});

export const createBookingSchema = z.object({
  storeId: z.string().trim().min(1),
  buildId: z.string().optional(),
  prebuiltId: z.string().optional(),
  customerName: z.string().trim().min(2).max(80),
  customerPhone: z.string().trim().min(8).max(20),
  customerEmail: z.string().trim().email(),
  buildSummary: z.string().trim().min(4).max(300),
  partIds: z.array(z.string()).default([]),
  estimatedTotal: z.coerce.number().int().min(0),
  fulfilmentType: z.enum(['delivery', 'pickup']).default('delivery'),
  deliveryAddress: z.string().trim().max(300).optional(),
  preferredDate: z.string().trim().min(6).max(30),
  notes: z.string().trim().max(500).default(''),
});

export const reviewSchema = z.object({
  storeId: z.string().trim().min(1),
  targetType: z.enum(['store', 'part', 'prebuilt']),
  targetId: z.string().trim().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(4).max(600),
});

export const aiRecommendSchema = z
  .object({
    storeSlug: z.string().trim().min(1),
    mode: z.enum(['guided', 'chat']),
    guided: z
      .object({
        purpose: z.enum(['gaming', 'study', 'office', 'editing', 'coding', 'ai_ml', 'mixed']),
        softwareOrGames: z.string().trim().max(300).default(''),
        budgetINR: z.coerce.number().int().min(25000).max(500000),
        preferredBrand: z.enum(['any', 'amd', 'intel', 'nvidia']).default('any'),
        needsPeripherals: z.boolean().default(false),
        priority: z.enum(['upgradable', 'compact']).default('upgradable'),
        timeline: z.string().trim().max(80).default('This week'),
      })
      .optional(),
    messages: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().trim().min(1).max(1200),
        })
      )
      .min(1)
      .max(20)
      .optional(),
  })
  .strict()
  .refine(
    (input) =>
      input.mode === 'guided'
        ? !!input.guided && !input.messages
        : !!input.messages && !input.guided,
    { message: 'Choose a guided request or provide chat messages.' }
  );
