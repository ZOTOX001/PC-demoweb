import crypto from 'crypto';
import { Type } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIdentifier } from '@/lib/auth';
import {
  calculateBuildCapabilities,
  validateAndRepairBuildFromInventory,
} from '@/lib/compatibility-engine';
import { getStoreBySlug, getStoreInventoryJoined, getStorePrebuilts, readDb } from '@/lib/db';
import {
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
      { error: `Rate limit reached. Please wait ${limit.retryAfterSec}s before requesting another recommendation.` },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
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

    // Check 10-minute cache for identical requests (versioned by recommendation count)
    const cacheKey = crypto
      .createHash('sha256')
      .update(JSON.stringify({ v: 2, count: RECOMMENDATION_COUNT, input }))
      .digest('hex');
    const cached = recommendCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return NextResponse.json({ ...(cached.payload as object), cached: true });
    }

    const db = readDb();
    const storeItems = getStoreInventoryJoined(store.id, {
      onlyActive: true,
      onlyInStock: true,
    });
    const trimmedInventory = storeItems
      .filter((i) => i.part.category !== 'peripheral')
      .map(summarizePartForAI);
    const peripheralInventory = storeItems
      .filter((i) => i.part.category === 'peripheral')
      .map(summarizePartForAI);

    const storePrebuilts = getStorePrebuilts(store.id, true).filter((p) => p.stock > 0);
    const invByPartId = new Map(storeItems.map((i) => [i.part.id, i]));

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

    const systemInstruction = `You are a friendly, beginner-accessible PC specialist for the computer hardware store "${store.name}" in ${store.city}, India.
Your job is to recommend ${RECOMMENDATION_COUNT} custom PC build${RECOMMENDATION_COUNT > 1 ? 's' : ''} strictly from the store's LIVE IN-STOCK INVENTORY provided below.

CRITICAL RULES:
1. NEVER invent part IDs. Every ID in "partIds" MUST be copied verbatim from the provided INVENTORY list.
2. Each build MUST include compatible core parts: 1 cpu, 1 motherboard (matching socket!), 1 ram (matching DDR4/DDR5!), at least 1 storage, 1 psu (enough wattage + matching GPU cable!), 1 case (supporting motherboard formFactor and GPU length!), plus 1 gpu (unless tight budget/office with an iGPU CPU) and 1 cooler (mandatory if CPU has boxCooler:no).
${tierInstruction}
4. In CHAT mode ONLY: if the user has NOT mentioned BOTH their approximate budget AND what they want to use the PC for, set "needsFollowUp": true, ask 1–2 super short, friendly follow-up questions, and leave "options" empty. As soon as budget + primary use case are clear (or in GUIDED mode), set "needsFollowUp": false and return ${RECOMMENDATION_COUNT} complete build option${RECOMMENDATION_COUNT > 1 ? 's' : ''}.
5. Write explanations in warm, plain everyday English (zero intimidating jargon) so a first-time buyer immediately understands why the PC fits their life and what games/software it handles smoothly.`;

    const compactInventoryLines = trimmedInventory
      .map((p) => `${p.id}|${p.cat}|${p.name}|₹${p.priceINR}|${p.specs}`)
      .join('\n');
    const compactPeripheralLines = peripheralInventory
      .map((p) => `${p.id}|${p.name}|₹${p.priceINR}`)
      .join('\n');

    const prompt = `${userContext}

LIVE IN-STOCK HARDWARE INVENTORY AT ${store.name} (format: id|cat|name|price|specs):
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
    const aiParsed = JSON.parse(rawText) as {
      needsFollowUp: boolean;
      assistantMessage: string;
      followUpQuestions?: string[];
      extractedBudgetINR?: number;
      options: {
        tier: string;
        title: string;
        partIds: string[];
        whyItSuitsYou: string;
        handlesWell: string[];
        tradeoffNote?: string;
      }[];
    };

    if (aiParsed.needsFollowUp && input.mode === 'chat') {
      const payload = {
        needsFollowUp: true,
        assistantMessage: aiParsed.assistantMessage,
        followUpQuestions: aiParsed.followUpQuestions || [],
        options: [],
        matchingPrebuilts: [],
      };
      return NextResponse.json(payload);
    }

    // Validate & repair EVERY returned build through the deterministic Compatibility Engine
    // and compute live prices strictly from store inventory (never trusting AI pricing).
    const validatedOptions = (aiParsed.options || [])
      .slice(0, RECOMMENDATION_COUNT)
      .map((opt) => {
        const checked = validateAndRepairBuildFromInventory(
          opt.partIds || [],
          storeItems,
          db.referenceData
        );
        if (!checked.valid) return null;

        const capabilities = calculateBuildCapabilities(checked.selected, db.referenceData);
        const partsList = checked.partIds
          .map((id) => {
            const item = invByPartId.get(id);
            if (!item) return null;
            return {
              partId: item.part.id,
              category: item.part.category,
              name: item.part.name,
              brand: item.part.brand,
              price: item.inventory.price,
              stockQty: item.inventory.stockQty,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        return {
          tier: opt.tier,
          title: opt.title,
          partIds: checked.partIds,
          selectedSlots: {
            cpu: checked.selected.cpu?.id,
            motherboard: checked.selected.motherboard?.id,
            ram: checked.selected.ram?.id,
            gpu: checked.selected.gpu?.id,
            storage: checked.selected.storage.map((s) => s.id),
            psu: checked.selected.psu?.id,
            case: checked.selected.case?.id,
            cooler: checked.selected.cooler?.id,
          },
          parts: partsList,
          totalPrice: checked.totalPrice,
          whyItSuitsYou: opt.whyItSuitsYou,
          handlesWell: opt.handlesWell || [],
          tradeoffNote: opt.tradeoffNote || '',
          compatibilityReport: checked.report,
          capabilities,
          repairsApplied: checked.repairsApplied,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (validatedOptions.length === 0) {
      return NextResponse.json(
        {
          error:
            'Could not assemble a verified in-stock PC matching that request. Please try again or adjust your budget.',
        },
        { status: 502 }
      );
    }

    // Also include store's matching Prebuilt PCs that fit within +15% of target budget
    const targetBudget =
      input.guided?.budgetINR || aiParsed.extractedBudgetINR || 100000;
    const matchingPrebuilts = storePrebuilts
      .filter((pb) => pb.price <= targetBudget * 1.15 && pb.price >= targetBudget * 0.45)
      .slice(0, 2);

    const payload = {
      needsFollowUp: false,
      assistantMessage: aiParsed.assistantMessage,
      followUpQuestions: [],
      options: validatedOptions,
      matchingPrebuilts,
      store: {
        id: store.id,
        name: store.name,
        slug: store.slug,
        assemblyFee: store.assemblyFee,
      },
    };

    recommendCache.set(cacheKey, {
      expiresAt: Date.now() + 1000 * 60 * 10,
      payload,
    });

    return NextResponse.json(payload);
  } catch (err) {
    const parsed = parseGeminiError(err);
    return NextResponse.json({ error: parsed.message }, { status: parsed.status });
  }
}
