import { z } from 'zod';
import crypto from 'crypto';
import { Type } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIdentifier } from '@/lib/auth';

import { getStoreBySlug, getStoreInventoryJoined, getStorePrebuilts, readDb } from '@/lib/db';
import {
  isAdvisorConfigured,
  generateContentWithRetry,
  parseGeminiError,
  RECOMMENDATION_COUNT,
} from '@/lib/gemini';
import {
  CaseSpecs,
  CoolerSpecs,
  CpuSpecs,
  GpuSpecs,
  MotherboardSpecs,
  PsuSpecs,
  RamSpecs,
  StorageSpecs,
  StorePartItem,
} from '@/lib/types';
import {
  localAdvice,
  buildOption,
  checkRecommendation,
  matchingSystems,
  chatPreferences,
  type AdvisorInventory,
  type RequestInput,
} from '@/lib/pcAdvisor';
import { aiRecommendSchema } from '@/lib/validation';

interface CachedResult {
  expiresAt: number;
  payload: unknown;
}

const recommendCache = new Map<string, CachedResult>();

function summarizePartForAI(item: StorePartItem) {
  const { part, inventory } = item;
  let keySpec = '';
  switch (part.category) {
    case 'cpu': {
      const s = part.specs as CpuSpecs;
      keySpec = `${s.socket}, ${s.cores}C/${s.threads}T, ${s.tdp}W, iGPU:${s.integratedGPU ? 'yes' : 'no'}, boxCooler:${s.includesCooler ? 'yes' : 'no'}, score:${s.benchmarkScore}`;
      break;
    }
    case 'motherboard': {
      const s = part.specs as MotherboardSpecs;
      keySpec = `${s.socket}, ${s.chipset}, ${s.formFactor}, ${s.ramType}, slots:${s.ramSlots}, m2:${s.m2Slots}`;
      break;
    }
    case 'ram': {
      const s = part.specs as RamSpecs;
      keySpec = `${s.type}, ${s.capacityGB}GB (${s.kitCount}x), ${s.speedMHz}MHz`;
      break;
    }
    case 'gpu': {
      const s = part.specs as GpuSpecs;
      keySpec = `${s.vramGB}GB VRAM, ${s.lengthMM}mm, ${s.tdp}W, recPSU:${s.recommendedPSUWatts}W, conn:${s.powerConnectors}, score:${s.benchmarkScore}`;
      break;
    }
    case 'storage': {
      const s = part.specs as StorageSpecs;
      keySpec = `${s.type}, ${s.capacityGB}GB`;
      break;
    }
    case 'psu': {
      const s = part.specs as PsuSpecs;
      keySpec = `${s.wattage}W, ${s.efficiencyRating}, conn:${s.connectors.join('+')}`;
      break;
    }
    case 'case': {
      const s = part.specs as CaseSpecs;
      keySpec = `boards:${s.formFactorSupport.join('/')}, maxGPU:${s.maxGPULengthMM}mm, maxCooler:${s.maxCoolerHeightMM}mm, rads:${s.supportedRadiatorSizesMM.join('/')}`;
      break;
    }
    case 'cooler': {
      const s = part.specs as CoolerSpecs;
      keySpec = `${s.type}, sockets:${s.supportedSockets.join('/')}, h:${s.heightMM}mm, rad:${s.radiatorSize}mm, tdp:${s.tdpRating}W`;
      break;
    }
    default:
      keySpec = part.description.slice(0, 60);
  }
  return {
    id: part.id,
    cat: part.category,
    name: part.name,
    priceINR: inventory.price,
    specs: keySpec,
  };
}

export async function POST(req: NextRequest) {
  const clientId = getClientIdentifier(req);
  const limit = checkRateLimit(`ai-recommend:${clientId}`, 12, 60_000 * 5);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Rate limit reached. Please wait ${limit.retryAfterSec}s before requesting another recommendation.`,
      },
      { status: 429 }
    );
  }

  try {
    const body: unknown = await req.json().catch(() => null);
    const parsed = aiRecommendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid recommendation request' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const store = getStoreBySlug(input.storeSlug);
    if (!store || store.status !== 'active') {
      return NextResponse.json({ error: 'Store not found' }, { status: 404 });
    }

    const db = readDb();
    const storeItems = getStoreInventoryJoined(store.id, {
      onlyActive: true,
    }).filter(item => item.inventory.price > 0);
    const storePrebuilts = getStorePrebuilts(store.id, true);
    const inventory: AdvisorInventory = {
      items: storeItems,
      prebuilts: storePrebuilts,
      rules: db.referenceData,
      fee: store.assemblyFee,
    };
    if (!isAdvisorConfigured()) return NextResponse.json(localAdvice(input, inventory));
    try {
      return await geminiAdvice(input, inventory, store);
    } catch (error) {
      const provider = parseGeminiError(error);
      console.warn('PC advisor using local inventory', provider.code);
      return NextResponse.json(localAdvice(input, inventory));
    }
  } catch {
    return NextResponse.json(
      { error: 'Could not check the store inventory. Please try again.' },
      { status: 500 }
    );
  }
}

async function geminiAdvice(
  input: RequestInput,
  inventory: AdvisorInventory,
  store: NonNullable<ReturnType<typeof getStoreBySlug>>
) {
  const { items: storeItems, prebuilts: storePrebuilts } = inventory;
  const trimmedInventory = storeItems
    .filter((i) => i.part.category !== 'peripheral')
    .map(summarizePartForAI);
  const peripheralInventory = storeItems
    .filter((i) => i.part.category === 'peripheral')
    .map(summarizePartForAI);

  // Check 10-minute cache for identical requests (versioned by recommendation count)
  const cacheKey = crypto
    .createHash('sha256')
    .update(JSON.stringify({ input, store, storeItems, storePrebuilts, rules: inventory.rules }))
    .digest('hex');
  const cached = recommendCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json({ ...(cached.payload as object), cached: true });
  }

  const userContext =
    input.mode === 'guided' && input.guided
      ? `GUIDED QUESTIONNAIRE:
- Primary Purpose: ${input.guided.purpose}
- Games / Software Used: ${input.guided.softwareOrGames || 'General productivity and modern apps'}
- Target Budget: ₹${input.guided.budgetINR.toLocaleString('en-IN')} INR
- Brand Preference: ${input.guided.preferredBrand}
- Needs Monitor/Peripherals: ${input.guided.needsPeripherals ? 'Yes' : 'No'}
- Priority: ${input.guided.priority === 'compact' ? 'Compact small footprint' : 'Easy future upgradability'}
- Timeline: ${input.guided.timeline}`
      : `CONVERSATION HISTORY:
${(input.messages || []).map((m) => `${m.role.toUpperCase()}: ${m.content}`).join('\n')}`;

  const tierInstruction =
    RECOMMENDATION_COUNT === 1
      ? `3. Produce EXACTLY 1 best-match custom PC build in "options" with tier "Best Match" calibrated closely to the customer's stated INR budget and use case.`
      : `3. Produce ${RECOMMENDATION_COUNT} distinct tiers in "options" (such as "Budget Saver", "Best Value", and "Best Performance") calibrated around the customer's stated INR budget.`;

  const systemInstruction = `You are a friendly, beginner-accessible PC specialist for the computer hardware store "${store.name}" in ${[store.city, 'India'].filter(Boolean).join(', ')}.
Your job is to recommend ${RECOMMENDATION_COUNT} custom PC build${RECOMMENDATION_COUNT > 1 ? 's' : ''} strictly from the store's CATALOGUE WITH INDICATIVE PRICES provided below.

CRITICAL RULES:
1. NEVER invent part IDs. Every ID in "partIds" MUST be copied verbatim from the provided INVENTORY list.
2. Each build MUST include compatible core parts: 1 cpu, 1 motherboard (matching socket!), 1 ram (matching DDR4/DDR5!), at least 1 storage, 1 psu (enough wattage + matching GPU cable!), 1 case (supporting motherboard formFactor and GPU length!), plus 1 gpu (unless tight budget/office with an iGPU CPU) and 1 cooler (mandatory if CPU has boxCooler:no).
${tierInstruction}
4. In CHAT mode ONLY: if the user has NOT mentioned BOTH their approximate budget AND what they want to use the PC for, set "needsFollowUp": true, ask 1–2 super short, friendly follow-up questions, and leave "options" empty. As soon as budget + primary use case are clear (or in GUIDED mode), set "needsFollowUp": false and return ${RECOMMENDATION_COUNT} complete build option${RECOMMENDATION_COUNT > 1 ? 's' : ''}.
5. Include the store assembly charge of INR ${store.assemblyFee} in the budget. Keep components plus assembly within budget. Report the customer budget in extractedBudgetINR.
6. Treat prices as estimates. Ask the customer to request a quotation for final prices and availability. Do not claim any item is in stock.
7. Write explanations in warm, plain everyday English (zero intimidating jargon) so a first-time buyer immediately understands why the PC fits their life and what games/software it handles smoothly.`;

  const compactInventoryLines = trimmedInventory
    .map((p) => `${p.id}|${p.cat}|${p.name}|₹${p.priceINR}|${p.specs}`)
    .join('\n');
  const compactPeripheralLines = peripheralInventory
    .map((p) => `${p.id}|${p.name}|₹${p.priceINR}`)
    .join('\n');

  const prompt = `${userContext}

HARDWARE CATALOGUE WITH INDICATIVE PRICES AT ${store.name} (format: id|cat|name|price|specs):
${compactInventoryLines}

${
  input.guided?.needsPeripherals
    ? `AVAILABLE PERIPHERALS (mention optionally in notes, do not put in core partIds):\n${compactPeripheralLines}`
    : ''
}

Keep explanations crisp (1-2 sentences per build). Return strict JSON matching the schema.`;

  const { response } = await generateContentWithRetry({
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          needsFollowUp: { type: Type.BOOLEAN },
          assistantMessage: { type: Type.STRING },
          followUpQuestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          extractedBudgetINR: { type: Type.INTEGER },
          options: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                tier: { type: Type.STRING },
                title: { type: Type.STRING },
                partIds: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                whyItSuitsYou: { type: Type.STRING },
                handlesWell: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                tradeoffNote: { type: Type.STRING },
              },
              required: ['tier', 'title', 'partIds', 'whyItSuitsYou', 'handlesWell'],
            },
          },
        },
        required: ['needsFollowUp', 'assistantMessage', 'options'],
      },
    },
  });

  const rawText = (response.text ?? '{}')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const aiParsed = z
    .object({
      needsFollowUp: z.boolean(),
      assistantMessage: z.string().max(2000),
      followUpQuestions: z.array(z.string().max(300)).max(4).optional(),
      extractedBudgetINR: z.number().positive().optional(),
      options: z
        .array(
          z.object({
            tier: z.string().max(100),
            title: z.string().max(200),
            partIds: z.array(z.string().max(150)).max(30),
            whyItSuitsYou: z.string().max(1500),
            handlesWell: z.array(z.string().max(400)).max(12),
            tradeoffNote: z.string().max(1000).optional(),
          })
        )
        .max(5),
    })
    .parse(JSON.parse(rawText));

  if (aiParsed.needsFollowUp && input.mode === 'chat') {
    const payload = {
      source: 'gemini',
      needsFollowUp: true,
      assistantMessage: aiParsed.assistantMessage,
      followUpQuestions: aiParsed.followUpQuestions || [],
      options: [],
      matchingPrebuilts: [],
    };
    return NextResponse.json(payload);
  }

  const chat = chatPreferences(input.messages);
  const budgetINR = input.guided?.budgetINR ?? chat.budgetINR ?? aiParsed.extractedBudgetINR;
  const purpose = input.guided?.purpose ?? chat.purpose;
  if (!budgetINR || budgetINR < 25000 || budgetINR > 500000)
    return NextResponse.json(localAdvice(input, inventory));
  const options = aiParsed.options
    .slice(0, RECOMMENDATION_COUNT)
    .map((opt) => {
      if (!opt.partIds.length) return null;
      const checked = checkRecommendation(opt.partIds, inventory);
      if (!checked) return null;
      if (checked.totalPrice + inventory.fee > budgetINR) return null;
      return buildOption(checked, inventory, opt);
    })
    .filter((option) => option !== null);
  if (!options.length) return NextResponse.json(localAdvice(input, inventory));
  const payload = {
    source: 'gemini',
    budgetINR,
    purpose,
    needsFollowUp: false,
    assistantMessage: aiParsed.assistantMessage,
    followUpQuestions: [],
    options,
    matchingPrebuilts: matchingSystems(inventory, budgetINR, purpose),
    store: { id: store.id, name: store.name, slug: store.slug, assemblyFee: store.assemblyFee },
  };
  if (recommendCache.size >= 100) recommendCache.clear();
  recommendCache.set(cacheKey, { expiresAt: Date.now() + 600000, payload });
  return NextResponse.json(payload);
}
