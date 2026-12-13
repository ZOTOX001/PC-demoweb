import { GoogleGenAI, type GenerateContentParameters } from '@google/genai';

export const RECOMMENDATION_COUNT = 1;
const defaultModel = 'gemini-3.1-flash-lite';
class MissingKeyError extends Error {}

/** Convert SDK failures into messages safe to display to a shopper. */
export function parseGeminiError(error: unknown) {
  const raw = error instanceof Error ? error.message.toUpperCase() : '';
  const status =
    error && typeof error === 'object' && 'status' in error ? Number(error.status) : undefined;
  if (error instanceof MissingKeyError) {
    return {
      status: 503,
      code: 'NOT_CONFIGURED',
      message: 'The AI advisor hasn’t been set up for this store yet.',
      retryable: false,
    };
  }
  if (
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|API KEY NOT VALID|PERMISSION_DENIED/.test(raw)
  ) {
    return {
      status: 503,
      code: 'API_KEY_ERROR',
      message: 'The store needs to reconnect the AI advisor.',
      retryable: false,
    };
  }
  if (status === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'The AI advisor has reached its usage limit. Please try later.',
      retryable: false,
    };
  }
  if (status === 404 || raw.includes('NOT_FOUND')) {
    return {
      status: 503,
      code: 'MODEL_UNAVAILABLE',
      message: 'The selected AI model is unavailable.',
      retryable: false,
    };
  }
  const retryable =
    Boolean(status && status >= 500) || /FETCH FAILED|ECONNRESET|UNAVAILABLE/.test(raw);
  return {
    status: retryable ? 503 : 502,
    code: retryable ? 'TRANSIENT_ERROR' : 'AI_ERROR',
    message: 'The advisor couldn’t complete your request. Try again or build your PC manually.',
    retryable,
  };
}

function configuredKey() {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key && key !== 'MY_GEMINI_API_KEY' ? key : undefined;
}

/** Only pass the configuration status to the browser. */
export function isAdvisorConfigured() {
  return Boolean(configuredKey());
}

/** Keep a single request in flight and retry only short-lived provider failures. */
export async function generateContentWithRetry(params: Omit<GenerateContentParameters, 'model'>) {
  const apiKey = configuredKey();
  if (!apiKey) throw new MissingKeyError();
  const client = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL?.trim() || defaultModel;
  const signal = AbortSignal.timeout(25000);
  const request = async () => ({
    modelUsed: model,
    response: await client.models.generateContent({
      ...params,
      model,
      config: { ...params.config, abortSignal: signal },
    }),
  });
  try {
    return await request();
  } catch (error) {
    if (signal.aborted || !parseGeminiError(error).retryable) throw error;
    await new Promise((resolve) => setTimeout(resolve, 500));
    signal.throwIfAborted();
    return request();
  }
}
