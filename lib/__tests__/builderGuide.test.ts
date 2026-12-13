import { evaluateBuilderChoice } from '../builderGuide';
import { expect, it } from 'vitest';
import { createSeedDatabase } from '../seed-data';
import {
  availableQuantity,
  getBuildProgress,
  projectedTotal,
  slotHint,
  buildSlots,
} from '../builderGuide';
const seed = createSeedDatabase();
function item(id: string) {
  const part = seed.parts.find((p) => p.id === id);
  const inventory = seed.inventory.find((i) => i.partId === id);
  if (!part || !inventory) throw new Error('Missing demo part ' + id);
  return { part, inventory };
}
const drive = item('sto-nvme-1tb-sn770');
const cpu = item('cpu-r5-7600');
const core = {
  cpu: cpu.part,
  motherboard: item('mobo-b650-tomahawk').part,
  ram: item('ram-ddr5-32-6000').part,
  case: item('case-nzxt-h5-flow').part,
  psu: item('psu-750-gold-atx3').part,
  storage: [drive.part],
};
it('suggests a processor after a GPU-first start', () => {
  expect(
    getBuildProgress({ gpu: item('gpu-rtx4070-super').part, storage: [] }).missing[0].slot
  ).toBe('cpu');
});
it('counts drives as one step and respects the included cooler and graphics', () => {
  expect(getBuildProgress({ ...core, storage: [drive.part, drive.part] })).toMatchObject({
    completed: 6,
    total: 6,
    missing: [],
  });
});
it('identifies both missing display output and missing cooling after a CPU swap', () => {
  const parts = { ...core, cpu: item('cpu-r7-5700x').part };
  expect(getBuildProgress(parts).missing.map((row) => row.slot)).toEqual(['gpu', 'cooler']);
});
it('guides the buyer toward the correct socket and memory', () => {
  expect(slotHint(buildSlots[1], { cpu: core.cpu, storage: [] })).toContain('AM5');
  expect(slotHint(buildSlots[2], core)).toContain('DDR5');
});
it('does not offer a drive already at the store stock limit', () => {
  expect(
    availableQuantity(
      { ...drive, inventory: { ...drive.inventory, stockQty: 1 } },
      { storage: [drive.part] }
    )
  ).toBe(0);
});
it('counts extra drives and assembly once, and deducts the old CPU when replacing it', () => {
  const next = item('cpu-r5-5600');
  expect(projectedTotal(next, [cpu, drive], 1499)).toBe(
    next.inventory.price + drive.inventory.price + 1499
  );
  expect(projectedTotal(drive, [drive], 0)).toBe(2 * drive.inventory.price);
});

it('keeps a GPU-first selection visible in the progress count', () => {
  expect(getBuildProgress({ gpu: item('gpu-rtx4070-super').part, storage: [] }).completed).toBe(1);
});
it('checks for a matching board before pairing processor and memory in either order', () => {
  const ddr4 = item('ram-ddr4-16-3200');
  const ddr5 = item('ram-ddr5-32-6000');
  const boards = [item('mobo-b650-tomahawk'), item('mobo-b550m-pro-vdh')];
  const result = (
    parts: Parameters<typeof getBuildProgress>[0],
    candidate: ReturnType<typeof item>
  ) => evaluateBuilderChoice(parts, candidate, boards, seed.referenceData);
  expect(result({ cpu: cpu.part, storage: [] }, ddr4).compatible).toBe(false);
  expect(result({ ram: ddr4.part, storage: [] }, cpu).compatible).toBe(false);
  expect(result({ cpu: cpu.part, storage: [] }, ddr5).compatible).toBe(true);
});
