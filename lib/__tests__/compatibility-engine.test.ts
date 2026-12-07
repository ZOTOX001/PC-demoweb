import { describe, expect, it } from 'vitest';
import {
  calculateBuildCapabilities,
  evaluateCompatibility,
  evaluatePartCandidate,
  optimizeBuildWithinBudget,
  SelectedPartsMap,
  validateAndRepairBuildFromInventory,
} from '../compatibility-engine';
import { createSeedDatabase, DEFAULT_REFERENCE_DATA } from '../seed-data';
import { Part, StorePartItem } from '../types';

const seed = createSeedDatabase();
const partById = (id: string): Part => {
  const found = seed.parts.find((p) => p.id === id);
  if (!found) throw new Error(`Seed part not found: ${id}`);
  return found;
};

const apexStoreItems: StorePartItem[] = seed.inventory
  .filter((i) => i.storeId === 'store-gamingpcwala')
  .map((inventory) => ({ inventory, part: partById(inventory.partId) }));

describe('GamingPcWala Compatibility Engine', () => {
  it('approves a complete, well-matched AM5 DDR5 build', () => {
    const build: SelectedPartsMap = {
      cpu: partById('cpu-r5-7600'),
      motherboard: partById('mobo-b650-tomahawk'),
      ram: partById('ram-ddr5-32-6000'),
      gpu: partById('gpu-rtx4070-super'),
      storage: [partById('sto-nvme-1tb-sn770')],
      psu: partById('psu-750-gold-atx3'),
      case: partById('case-nzxt-h5-flow'),
      cooler: partById('cool-ak400'),
    };

    const report = evaluateCompatibility(build, DEFAULT_REFERENCE_DATA);
    expect(report.canCheckout).toBe(true);
    expect(report.errors).toHaveLength(0);
    expect(report.warnings).toHaveLength(0);
    expect(report.estimatedWattage).toBeGreaterThan(300);
    expect(report.recommendedPsuWatts).toBeGreaterThanOrEqual(650);
  });

  it('flags CPU <-> Motherboard socket mismatch', () => {
    const build: SelectedPartsMap = {
      cpu: partById('cpu-r5-7600'), // AM5
      motherboard: partById('mobo-b760-tomahawk-ddr5'), // LGA1700
      storage: [],
    };
    const report = evaluateCompatibility(build, DEFAULT_REFERENCE_DATA);
    expect(report.canCheckout).toBe(false);
    expect(report.errors.some((e) => e.id === 'cpu-mobo-socket' && e.message.includes('AM5'))).toBe(true);
  });

  it('flags CPU generation not supported by motherboard chipset', () => {
    const customRef = {
      ...DEFAULT_REFERENCE_DATA,
      chipsetGenerations: {
        ...DEFAULT_REFERENCE_DATA.chipsetGenerations,
        B650: ['Ryzen 7000'], // Exclude Ryzen 8000 for test
      },
    };
    const build: SelectedPartsMap = {
      cpu: partById('cpu-r5-8500g'),
      motherboard: partById('mobo-b650m-pro-rs'),
      storage: [],
    };
    const report = evaluateCompatibility(build, customRef);
    expect(report.canCheckout).toBe(false);
    expect(report.errors.some((e) => e.id === 'cpu-mobo-chipset')).toBe(true);
  });

  it('flags Motherboard <-> RAM type, stick count, and max capacity violations', () => {
    // DDR4 RAM on DDR5 board
    const mismatchType = evaluateCompatibility({
      motherboard: partById('mobo-b650-tomahawk'), // DDR5
      ram: partById('ram-ddr4-16-3200'), // DDR4
      storage: [],
    });
    expect(mismatchType.errors.some((e) => e.id === 'mobo-ram-type')).toBe(true);

    // 4-stick 128GB kit on 2-slot ITX board (max 96GB)
    const tooManySticks = evaluateCompatibility({
      motherboard: partById('mobo-b650i-edge'), // 2 slots, max 96GB
      ram: partById('ram-ddr5-128-5200'), // 4 sticks, 128GB
      storage: [],
    });
    expect(tooManySticks.errors.some((e) => e.id === 'mobo-ram-slots')).toBe(true);
  });

  it('flags Motherboard <-> Case form factor mismatch', () => {
    const report = evaluateCompatibility({
      motherboard: partById('mobo-b650-tomahawk'), // ATX
      case: partById('case-nr200p'), // ITX only
      storage: [],
    });
    expect(report.canCheckout).toBe(false);
    expect(report.errors.some((e) => e.id === 'mobo-case-form')).toBe(true);
  });

  it('flags GPU <-> Case length clearance mismatch', () => {
    const report = evaluateCompatibility({
      gpu: partById('gpu-rtx4090'), // 348mm
      case: partById('case-nr200p'), // 330mm max
      storage: [],
    });
    expect(report.canCheckout).toBe(false);
    expect(report.errors.some((e) => e.id === 'gpu-case-length')).toBe(true);
  });

  it('flags Cooler <-> Case height (air) and radiator size (AIO) mismatches', () => {
    const airTooTall = evaluateCompatibility({
      cooler: partById('cool-nh-d15'), // 165mm
      case: partById('case-nr200p'), // 155mm max
      storage: [],
    });
    expect(airTooTall.errors.some((e) => e.id === 'cooler-case-height')).toBe(true);

    const aioTooBig = evaluateCompatibility({
      cooler: partById('cool-aio-360'), // 360mm rad
      case: partById('case-nzxt-h5-flow'), // max 280mm rad
      storage: [],
    });
    expect(aioTooBig.errors.some((e) => e.id === 'cooler-case-rad')).toBe(true);
  });

  it('flags Cooler <-> CPU TDP or socket incompatibility', () => {
    const customWeakCooler: Part = {
      ...partById('cool-ak400'),
      id: 'cool-weak-test',
      specs: {
        type: 'air',
        supportedSockets: ['AM4'], // no AM5
        heightMM: 130,
        radiatorSize: 0,
        tdpRating: 95,
      },
    };
    const socketErr = evaluateCompatibility({
      cpu: partById('cpu-r9-7950x'), // AM5 170W
      cooler: customWeakCooler,
      storage: [],
    });
    expect(socketErr.errors.some((e) => e.id === 'cooler-cpu-socket')).toBe(true);

    const lowTdpCooler: Part = {
      ...customWeakCooler,
      specs: {
        type: 'air',
        supportedSockets: ['AM5'],
        heightMM: 130,
        radiatorSize: 0,
        tdpRating: 95,
      },
    };
    const tdpErr = evaluateCompatibility({
      cpu: partById('cpu-r9-7950x'), // 170W
      cooler: lowTdpCooler,
      storage: [],
    });
    expect(tdpErr.errors.some((e) => e.id === 'cooler-cpu-tdp')).toBe(true);
  });

  it('flags PSU underpowered wattage (+30% headroom) and missing GPU connectors', () => {
    const underpowered = evaluateCompatibility({
      cpu: partById('cpu-r9-7950x'), // 170W
      gpu: partById('gpu-rtx4090'), // 450W, 12VHPWR
      psu: partById('psu-550-bronze'), // 550W, no 12VHPWR
      storage: [],
    });
    expect(underpowered.canCheckout).toBe(false);
    expect(underpowered.errors.some((e) => e.id === 'psu-wattage')).toBe(true);
    expect(underpowered.errors.some((e) => e.id === 'psu-gpu-connector')).toBe(true);
  });

  it('flags Storage count exceeding M.2 slots or SATA ports', () => {
    const tooManyM2 = evaluateCompatibility({
      motherboard: partById('mobo-b650i-edge'), // 2 M.2 slots
      storage: [
        partById('sto-nvme-500-sn580'),
        partById('sto-nvme-1tb-sn770'),
        partById('sto-nvme-2tb-t500'),
      ],
    });
    expect(tooManyM2.errors.some((e) => e.id === 'storage-m2')).toBe(true);

    const tooManySata = evaluateCompatibility({
      motherboard: partById('mobo-b650i-edge'), // 2 SATA ports
      storage: [
        partById('sto-sata-1tb-mx500'),
        partById('sto-hdd-2tb-barracuda'),
        { ...partById('sto-hdd-2tb-barracuda'), id: 'sto-hdd-extra' },
      ],
    });
    expect(tooManySata.errors.some((e) => e.id === 'storage-sata')).toBe(true);
  });

  it('emits non-blocking warnings for missing GPU (no iGPU) and missing cooler', () => {
    const report = evaluateCompatibility({
      cpu: partById('cpu-r7-5700x'), // No iGPU, no box cooler
      motherboard: partById('mobo-b550m-pro-vdh'),
      storage: [],
    });
    expect(report.canCheckout).toBe(true);
    expect(report.warnings.some((w) => w.id === 'cpu-no-igpu-warning')).toBe(true);
    expect(report.warnings.some((w) => w.id === 'cpu-no-cooler-warning')).toBe(true);
  });

  it('supports starting from Motherboard first and filters CPUs/RAM accurately', () => {
    const startWithMobo: SelectedPartsMap = {
      motherboard: partById('mobo-b550m-pro-vdh'), // AM4 DDR4
      storage: [],
    };
    const r5600Check = evaluatePartCandidate(startWithMobo, 'cpu', partById('cpu-r5-5600'));
    const r7600Check = evaluatePartCandidate(startWithMobo, 'cpu', partById('cpu-r5-7600'));
    expect(r5600Check.compatible).toBe(true);
    expect(r7600Check.compatible).toBe(false);
    expect(r7600Check.reasons[0]).toContain('Socket mismatch');
  });

  it('computes capabilities, FPS estimates, upgrade notes, and bottleneck warnings', () => {
    const bottleneckBuild: SelectedPartsMap = {
      cpu: partById('cpu-r5-5600'), // score 54
      motherboard: partById('mobo-b550m-pro-vdh'),
      ram: partById('ram-ddr4-16-3200'),
      gpu: partById('gpu-rtx4090'), // score 100
      storage: [partById('sto-nvme-1tb-sn770')],
      psu: partById('psu-1000-plat'),
      case: partById('case-lianli-lancool3'),
    };
    const caps = calculateBuildCapabilities(bottleneckBuild);
    expect(caps.bottleneck.hasBottleneck).toBe(true);
    expect(caps.estimatedFps.length).toBeGreaterThan(0);
    expect(caps.suitability.aiMl).toBe(5);
    expect(caps.upgradeNotes.length).toBeGreaterThan(0);
  });

  it('optimizes an over-budget build cleanly and repairs broken AI proposals', () => {
    const expensive: SelectedPartsMap = {
      cpu: partById('cpu-r7-7800x3d'),
      motherboard: partById('mobo-x670e-steel-legend'),
      ram: partById('ram-ddr5-64-6000'),
      gpu: partById('gpu-rtx4080-super'),
      storage: [partById('sto-nvme-2tb-t500')],
      psu: partById('psu-1000-plat'),
      case: partById('case-lianli-lancool3'),
      cooler: partById('cool-aio-360'),
    };
    const opt = optimizeBuildWithinBudget(expensive, apexStoreItems, 120000);
    expect(opt.totalPrice).toBeLessThanOrEqual(120000);
    expect(evaluateCompatibility(opt.optimized).canCheckout).toBe(true);

    // Deliberately broken AI part list (AM5 CPU + LGA1700 mobo + DDR4 + 450W PSU with RTX 4070 Super)
    const repaired = validateAndRepairBuildFromInventory(
      ['cpu-r5-7600', 'mobo-b760m-ds3h-ddr4', 'ram-ddr4-16-3200', 'gpu-rtx4070-super', 'psu-450-bronze'],
      apexStoreItems
    );
    expect(repaired.valid).toBe(true);
    expect(repaired.report.canCheckout).toBe(true);
    expect(repaired.repairsApplied.length).toBeGreaterThan(0);
  });
});
