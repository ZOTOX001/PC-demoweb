import type { z } from 'zod';
import type { aiRecommendSchema } from './validation';
import type {
  StorePartItem,
  CompatibilityReferenceData,
  PrebuiltPC,
  CpuSpecs,
  GpuSpecs,
  PsuSpecs,
  MotherboardSpecs,
  RamSpecs,
} from './types';
import {
  calculateBuildCapabilities,
  validateAndRepairBuildFromInventory,
} from './compatibility-engine';
import { getBuildProgress } from './builderGuide';
import { formatINR } from './format';

export type RequestInput = z.infer<typeof aiRecommendSchema>;
export type Preferences = NonNullable<RequestInput['guided']>;
export type Purpose = Preferences['purpose'];
export type AdvisorInventory = {
  items: StorePartItem[];
  prebuilts: PrebuiltPC[];
  rules: CompatibilityReferenceData;
  fee: number;
};
type Checked = ReturnType<typeof validateAndRepairBuildFromInventory>;
type Description = {
  tier: string;
  title: string;
  whyItSuitsYou: string;
  handlesWell: string[];
  tradeoffNote?: string;
};

const purposes: [Purpose, RegExp][] = [
  ['ai_ml', /\b(ai|ml|machine learning|blender|3d|llms?)\b/i],
  ['editing', /\b(editing|premiere|photoshop|davinci|video production)\b/i],
  ['gaming', /\b(gaming|gamer|games?|valorant|fortnite|gta|cs2|minecraft|cyberpunk|esports)\b/i],
  ['coding', /\b(coding|programming|development|python|developer|docker)\b/i],
  ['study', /\b(student|study|studying|studies|school|college|classes)\b/i],
  ['office', /\b(office|work|excel|business|everyday|browsing)\b/i],
  ['mixed', /\b(mixed|general|everything|all.rounder)\b/i],
];

/** Read common Indian budget formats, ignoring resolutions and model numbers. */
export function readBudget(text: string) {
  const match = text
    .replace(/\b[248]k\b/gi, ' ')
    .replace(/(\d),(?=\d)/g, '$1')
    .match(/\b(\d{1,3}(?:\.\d+)?)\s*(lakhs?|lacs?|l|k|thousand)\b|\b(\d{5,7})\b/i);
  if (!match) return undefined;
  if (match[3]) return Number(match[3]);
  return Math.round(Number(match[1]) * (/^l/i.test(match[2]) ? 100000 : 1000));
}

/** Only customer messages can supply or revise local matching criteria. */
export function chatPreferences(messages: RequestInput['messages']) {
  let budgetINR: number | undefined;
  let purpose: Purpose | undefined;
  let preferredBrand: Preferences['preferredBrand'] = 'any';
  let compact = false;
  for (const m of messages ?? []) {
    if (m.role !== 'user') continue;
    budgetINR = readBudget(m.content) ?? budgetINR;
    purpose = purposes.find(([, pattern]) => pattern.test(m.content))?.[0] ?? purpose;
    if (/compact|small desk/i.test(m.content)) compact = true;
    if (/nvidia|geforce|rtx/i.test(m.content)) preferredBrand = 'nvidia';
    else if (/amd|ryzen/i.test(m.content)) preferredBrand = 'amd';
    else if (/intel/i.test(m.content)) preferredBrand = 'intel';
  }
  return { purpose, budgetINR, preferredBrand, compact };
}

/** Price each component from inventory and expose only verified, complete builds. */
export function buildOption(
  checked: Checked,
  inventory: AdvisorInventory,
  description: Description
) {
  const s = checked.selected;
  if (!checked.valid || getBuildProgress(s).missing.length) return null;
  const byId = new Map(inventory.items.map((item) => [item.part.id, item]));
  const parts = checked.partIds.map((id) => {
    const item = byId.get(id);
    if (!item) throw new Error('Missing validated component');
    return {
      partId: id,
      category: item.part.category,
      name: item.part.name,
      brand: item.part.brand,
      price: item.inventory.price,
      stockQty: item.inventory.stockQty,
    };
  });
  return {
    ...description,
    partIds: checked.partIds,
    selectedSlots: {
      cpu: s.cpu?.id,
      motherboard: s.motherboard?.id,
      ram: s.ram?.id,
      gpu: s.gpu?.id,
      storage: s.storage.map((p) => p.id),
      psu: s.psu?.id,
      case: s.case?.id,
      cooler: s.cooler?.id,
    },
    parts,
    totalPrice: checked.totalPrice,
    compatibilityReport: checked.report,
    capabilities: calculateBuildCapabilities(s, inventory.rules),
    repairsApplied: checked.repairsApplied,
  };
}
export type RecommendedOption = NonNullable<ReturnType<typeof buildOption>>;

export function matchingSystems(inventory: AdvisorInventory, budget: number, purpose?: Purpose) {
  const tag = purpose === 'study' ? 'student' : purpose;
  return inventory.prebuilts
    .filter(
      (pb) =>
        pb.price > 0 &&
        pb.isActive &&
        pb.price <= budget &&
        (!tag || tag === 'mixed' || pb.useCaseTags.includes(tag))
    )
    .sort((a, b) => b.price - a.price)
    .slice(0, 2);
}

function candidates({ items, prebuilts }: AdvisorInventory) {
  const pool = items
    .filter((i) => i.inventory.price > 0 && i.inventory.isActive)
    .sort((a, b) => a.inventory.price - b.inventory.price);
  // Bound search cost as the catalogue grows. Include full store configurations too.
  const cpus = pool.filter((i) => i.part.category === 'cpu').slice(0, 16);
  const gpus = pool.filter((i) => i.part.category === 'gpu').slice(0, 16);
  const sets = prebuilts.slice(0, 32).map((pb) => pb.partIds);
  for (const { part } of cpus) {
    if ((part.specs as CpuSpecs).integratedGPU) sets.push([part.id]);
    for (const gpu of gpus) sets.push([part.id, gpu.part.id]);
  }
  return sets;
}

type Criteria = {
  purpose: Purpose;
  budgetINR: number;
  preferredBrand: Preferences['preferredBrand'];
  compact: boolean;
};

function rank(checked: Checked, inventory: AdvisorInventory, criteria: Criteria) {
  const { cpu, gpu, motherboard } = checked.selected;
  const { suitability: r } = calculateBuildCapabilities(checked.selected, inventory.rules);
  const ratings = {
    gaming: r.gaming,
    editing: r.videoEditing,
    ai_ml: r.aiMl,
    coding: r.programming,
    office: r.officeStudy,
    study: r.officeStudy,
    mixed: (r.programming + r.gaming) / 2,
  };
  const preferred =
    criteria.preferredBrand !== 'any' &&
    [cpu, gpu].some((p) => p?.name.toLowerCase().includes(criteria.preferredBrand));
  const small = criteria.compact && (motherboard?.specs as MotherboardSpecs).formFactor !== 'ATX';
  return ratings[criteria.purpose] + (preferred ? 0.5 : 0) + (small ? 0.25 : 0);
}

/** Avoid handing a first-time builder a supply below the GPU manufacturer's recommendation. */
export function checkRecommendation(ids: string[], inventory: AdvisorInventory) {
  const checked = validateAndRepairBuildFromInventory(ids, inventory.items, inventory.rules);
  const { gpu, psu } = checked.selected;
  if (!gpu || !psu || !checked.report.warnings.some((w) => w.id === 'psu-gpu-rec')) return checked;
  const minimum = (gpu.specs as GpuSpecs).recommendedPSUWatts;
  const supplies = inventory.items
    .filter(
      (i) =>
        i.inventory.isActive &&
        i.inventory.price > 0 &&
        i.part.category === 'psu' &&
        (i.part.specs as PsuSpecs).wattage >= minimum
    )
    .sort((a, b) => a.inventory.price - b.inventory.price);
  for (const { part } of supplies) {
    const revised = validateAndRepairBuildFromInventory(
      checked.partIds.map((id) => (id === psu.id ? part.id : id)),
      inventory.items,
      inventory.rules
    );
    if (revised.valid && !revised.report.warnings.some((w) => w.id === 'psu-gpu-rec'))
      return {
        ...revised,
        repairsApplied: [
          ...checked.repairsApplied,
          ...revised.repairsApplied,
          'Selected a power supply that meets the graphics card’s ' +
            minimum +
            ' W recommendation.',
        ],
      };
  }
  return null;
}
function chooseLocalBuild(inventory: AdvisorInventory, criteria: Criteria) {
  let winner: Checked | undefined;
  let bestScore = -Infinity;
  let lowest = Infinity;
  for (const ids of candidates(inventory)) {
    const checked = checkRecommendation(ids, inventory);
    if (!checked) continue;
    if (!checked.valid || getBuildProgress(checked.selected).missing.length) continue;
    const total = checked.totalPrice + inventory.fee;
    lowest = Math.min(lowest, total);
    if (total > criteria.budgetINR) continue;
    const score = rank(checked, inventory, criteria);
    if (
      score > bestScore ||
      (score === bestScore && winner && total < winner.totalPrice + inventory.fee)
    ) {
      winner = checked;
      bestScore = score;
    }
  }
  return { winner, lowest };
}

function describe(checked: Checked, purpose: Purpose): Description {
  const { cpu, gpu, ram } = checked.selected;
  const memory = (ram?.specs as RamSpecs).capacityGB + ' GB';
  const use = {
    gaming: 'Gaming',
    editing: 'Editing',
    office: 'Office',
    study: 'Study',
    coding: 'Coding',
    ai_ml: 'AI and 3D',
    mixed: 'All-round',
  }[purpose];
  const focus = {
    gaming: 'game graphics',
    editing: 'editing video',
    office: 'everyday office apps',
    study: 'classes and schoolwork',
    coding: 'development tools',
    ai_ml: 'graphics and AI workloads',
    mixed: 'a mix of work and play',
  }[purpose];
  return {
    tier: 'Store match',
    title: use + ' PC',
    whyItSuitsYou: gpu
      ? 'For ' +
        focus +
        ', this build pairs the ' +
        gpu.model +
        ' with ' +
        memory +
        ' of memory and a ' +
        cpu?.model +
        '.'
      : 'This build uses the graphics built into the ' +
        cpu?.model +
        ' to leave room in your budget. It includes ' +
        memory +
        ' of memory.',
    handlesWell: [],
    tradeoffNote: gpu
      ? 'Compare individual components in the builder before ordering.'
      : 'There’s no dedicated graphics card. For demanding games, video work or AI models, consider adding one.',
  };
}

/** A deterministic inventory match when Gemini is offline or cannot return a suitable build. */
export function localAdvice(input: RequestInput, inventory: AdvisorInventory) {
  const criteria = input.guided
    ? { ...input.guided, compact: input.guided.priority === 'compact' }
    : chatPreferences(input.messages);
  const { purpose, budgetINR } = criteria;
  const base = {
    source: 'local' as const,
    budgetINR,
    purpose,
    options: [] as RecommendedOption[],
    matchingPrebuilts: [] as PrebuiltPC[],
    followUpQuestions: [] as string[],
  };
  if (!purpose || !budgetINR || budgetINR < 25000 || budgetINR > 500000) {
    const question = !purpose
      ? 'What will you use the PC for most? Try gaming, studying, coding or editing.'
      : 'What’s your PC budget? Enter ₹25,000 to ₹5,00,000, for example ₹80,000.';
    return { ...base, needsFollowUp: true, assistantMessage: question };
  }
  const matchingPrebuilts = matchingSystems(inventory, budgetINR, purpose);
  const { winner, lowest } = chooseLocalBuild(inventory, { ...criteria, budgetINR, purpose });
  const option = winner && buildOption(winner, inventory, describe(winner, purpose));
  const reason = Number.isFinite(lowest)
    ? 'The lowest complete build I found costs ' +
      formatINR(lowest) +
      ' with assembly. Try a higher budget or browse individual parts.'
    : 'There aren’t enough compatible parts with indicative pricing to finish a PC right now.';
  return {
    ...base,
    matchingPrebuilts,
    needsFollowUp: false,
    options: option ? [option] : [],
    assistantMessage: option
      ? 'Matched using your budget, main use and the store catalogue.'
      : reason,
  };
}
