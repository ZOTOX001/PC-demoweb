import { GenerateContentParameters, GenerateContentResponse, GoogleGenAI, ThinkingLevel } from '@google/genai';

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check Settings > Secrets to attach a valid Gemini API key.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export const RECOMMENDATION_COUNT = 1;

export const GEMINI_MODEL = 'gemini-4-hydrogen';
export const GEMINI_FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
] as const;

export interface ParsedGeminiError {
  status: number;
  code?: string;
  message: string;
  retryable: boolean;
}

export function parseGeminiError(err: unknown): ParsedGeminiError {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown AI error');
  let status = 500;
  let code: string | undefined;
  let message = raw;

  // @google/genai often embeds JSON error bodies in err.message
  const jsonStart = raw.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(raw.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed.error) {
        if (typeof parsed.error.code === 'number') status = parsed.error.code;
        if (typeof parsed.error.status === 'string') code = parsed.error.status;
        if (typeof parsed.error.message === 'string') message = parsed.error.message;
      }
    } catch {
      // keep raw message
    }
  }

  const upper = `${code ?? ''} ${raw}`.toUpperCase();
  if (status === 503 || upper.includes('UNAVAILABLE') || upper.includes('HIGH DEMAND') || upper.includes('OVERLOADED')) {
    return {
      status: 503,
      code: 'UNAVAILABLE',
      message: 'The free Gemini AI model is temporarily experiencing high demand. Please try again in a few seconds.',
      retryable: true,
    };
  }
  if (status === 429 || upper.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message:
        'Free Gemini API quota limit reached. Please wait a moment and try again.',
      retryable: true,
    };
  }
  if (status === 403 || upper.includes('PERMISSION_DENIED') || upper.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      code: 'API_KEY_ERROR',
      message: 'Please check your Gemini API key in Settings > Secrets and try again.',
      retryable: false,
    };
  }
  if (status >= 500 || upper.includes('FETCH FAILED') || upper.includes('ECONNRESET') || upper.includes('TIMEOUT') || upper.includes('ABORT')) {
    return {
      status: 503,
      code: 'TRANSIENT_ERROR',
      message: 'Temporary issue reaching the AI service. Please try again shortly.',
      retryable: true,
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    code,
    message,
    retryable: false,
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Gemini request timeout after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function generateContentWithRetry(
  params: Omit<GenerateContentParameters, 'model'>
): Promise<{ response: GenerateContentResponse; modelUsed: string }> {
  const ai = getGeminiClient();

  const callModel = async (
    model: string,
    useLowThinking: boolean,
    timeoutMs: number
  ): Promise<{ response: GenerateContentResponse; modelUsed: string }> => {
    const config = useLowThinking
      ? {
          ...params.config,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        }
      : params.config;

    const response = await withTimeout(
      ai.models.generateContent({
        ...params,
        model,
        config,
      }),
      timeoutMs
    );
    return { response, modelUsed: model };
  };

  // Wave 1: Race strictly free-tier Gemini Flash models in parallel so a 503 or stall
  // on one model never adds serial delay or trips the 30s gateway timeout.
  const wave1Start = Date.now();
  try {
    return await Promise.any([
      callModel(GEMINI_MODEL, true, 16000),
      callModel(GEMINI_FALLBACK_MODELS[0], false, 16000),
      callModel(GEMINI_FALLBACK_MODELS[1], true, 16000),
    ]);
  } catch (aggErr) {
    const errors = aggErr instanceof AggregateError ? aggErr.errors : [aggErr];
    const firstNonRetryable = errors.find((e) => !parseGeminiError(e).retryable);
    if (firstNonRetryable) {
      throw firstNonRetryable;
    }

    // Only attempt a brief second wave if wave 1 failed fast (e.g. quick 503 spike)
    if (Date.now() - wave1Start < 8000) {
      await sleep(500);
      try {
        return await Promise.any([
          callModel(GEMINI_MODEL, true, 12000),
          callModel(GEMINI_FALLBACK_MODELS[0], false, 12000),
          callModel(GEMINI_FALLBACK_MODELS[2], false, 12000),
        ]);
      } catch (aggErr2) {
        const errors2 = aggErr2 instanceof AggregateError ? aggErr2.errors : [aggErr2];
        throw errors2[0] ?? errors[0];
      }
    }

    throw errors[0];
  }
}
