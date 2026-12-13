import { evaluatePartCandidate, type SelectedPartsMap } from './compatibility-engine';
import type {
  BuilderSlotCategory,
  CompatibilityReferenceData,
  CpuSpecs,
  MotherboardSpecs,
  RamSpecs,
  StorePartItem,
} from './types';

export const buildSlots = [
  {
    slot: 'cpu',
    label: 'Processor (CPU)',
    short: 'CPU',
    help: 'Runs your games and sets which motherboards fit.',
  },
  {
    slot: 'motherboard',
    label: 'Motherboard',
    short: 'motherboard',
    help: 'Connects your parts and determines which memory fits.',
  },
  {
    slot: 'ram',
    label: 'Memory (RAM)',
    short: 'RAM',
    help: 'Gives running games and apps room to work.',
  },
  {
    slot: 'gpu',
    label: 'Graphics card (GPU)',
    short: 'GPU',
    help: 'Draws the images in your games and drives your display.',
  },
  {
    slot: 'storage',
    label: 'Storage',
    short: 'storage',
    help: 'Holds your operating system, games and files.',
  },
  {
    slot: 'case',
    label: 'PC case',
    short: 'case',
    help: 'Houses the motherboard, graphics card and cooler.',
  },
  {
    slot: 'cooler',
    label: 'CPU cooler',
    short: 'cooler',
    help: 'Keeps the processor cool during long sessions.',
  },
  {
    slot: 'psu',
    label: 'Power supply (PSU)',
    short: 'power supply',
    help: 'Powers the whole build. Pick this last to account for every part.',
  },
] as const;

export type BuildSlot = (typeof buildSlots)[number];

/** Guide the buyer through essentials without fixing the order of selection. */
export function getBuildProgress(parts: SelectedPartsMap) {
  const cpu = parts.cpu?.specs as CpuSpecs | undefined;
  const essential = buildSlots.filter(({ slot }) => {
    if (slot === 'gpu') return parts.gpu || (cpu && !cpu.integratedGPU);
    if (slot === 'cooler') return parts.cooler || (cpu && !cpu.includesCooler);
    return true;
  });
  const missing = essential.filter(({ slot }) =>
    slot === 'storage' ? !parts.storage.length : !parts[slot]
  );
  return { missing, total: essential.length, completed: essential.length - missing.length };
}

/** Explain a compatibility constraint using the customer's actual selections. */
export function slotHint(row: BuildSlot, parts: SelectedPartsMap) {
  const cpu = parts.cpu?.specs as CpuSpecs | undefined;
  const board = parts.motherboard?.specs as MotherboardSpecs | undefined;
  const ram = parts.ram?.specs as RamSpecs | undefined;
  switch (row.slot) {
    case 'cpu':
      if (board) return 'Choose a processor for your motherboard’s ' + board.socket + ' socket.';
      break;
    case 'motherboard':
      if (cpu || ram)
        return (
          'Look for a board that supports ' +
          [cpu?.socket, ram?.type].filter(Boolean).join(' and ') +
          '.'
        );
      break;
    case 'ram':
      if (board)
        return (
          'Your motherboard takes ' + board.ramType + ' memory, up to ' + board.maxRam + ' GB.'
        );
      break;
    case 'gpu':
      if (cpu)
        return cpu.integratedGPU
          ? 'Your CPU has built-in graphics. Add a card for better gaming performance.'
          : 'Your CPU has no built-in graphics. Add a card to get a display.';
      break;
    case 'cooler':
      if (cpu)
        return cpu.includesCooler
          ? 'Your CPU includes a cooler. A separate cooler is optional.'
          : 'Your CPU comes without a cooler. Choose one that fits ' + cpu.socket + '.';
      break;
    case 'case':
      if (board) return 'Choose a case with room for your ' + board.formFactor + ' motherboard.';
      break;
  }
  return row.help;
}

/** Reserve each copy of a drive already in the build. Other categories are replacements. */
export function availableQuantity(item: StorePartItem, parts: SelectedPartsMap) {
  if (!item.inventory.isActive) return 0;
  const reserved =
    item.part.category === 'storage'
      ? parts.storage.filter((p) => p.id === item.part.id).length
      : 0;
  return Math.max(0, item.inventory.stockQty - reserved);
}

/** Estimate a selection without charging for the part being replaced. */
export function projectedTotal(item: StorePartItem, lines: StorePartItem[], assemblyFee: number) {
  const kept = lines.filter(
    (line) => line.part.category !== item.part.category || item.part.category === 'storage'
  );
  return kept.reduce((sum, line) => sum + line.inventory.price, item.inventory.price + assemblyFee);
}

export function selectedItems(slot: BuilderSlotCategory, parts: SelectedPartsMap) {
  const value = parts[slot];
  return Array.isArray(value) ? value : value ? [value] : [];
}

/** Catch CPU and RAM combinations that leave no compatible board in the store. */
export function evaluateBuilderChoice(
  parts: SelectedPartsMap,
  candidate: StorePartItem,
  inventory: StorePartItem[],
  rules: CompatibilityReferenceData
) {
  const { part } = candidate;
  const slot = part.category;
  if (slot === 'peripheral') throw new Error('Peripherals are not builder slots');
  const result = evaluatePartCandidate(parts, slot, part, rules);
  if (!result.compatible || parts.motherboard || (slot !== 'ram' && slot !== 'cpu')) return result;
  const pair = { ...parts, [slot]: part };
  if (!pair.cpu || !pair.ram) return result;
  const supported = inventory.some(
    (board) =>
      board.part.category === 'motherboard' &&
      availableQuantity(board, pair) > 0 &&
      evaluatePartCandidate(pair, 'motherboard', board.part, rules).compatible
  );
  if (supported) return result;
  return {
    ...result,
    compatible: false,
    reasons: ['No in-stock motherboard fits this combination. Try another CPU or memory kit.'],
  };
}
