import { afterEach, expect, it, vi } from 'vitest';
import { generateContentWithRetry, parseGeminiError } from '../gemini';

const generateContent = vi.hoisted(() => vi.fn());
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));
afterEach(() => {
  vi.unstubAllEnvs();
  generateContent.mockReset();
});

it('distinguishes missing configuration from temporary outages', async () => {
  vi.stubEnv('GEMINI_API_KEY', '');
  vi.stubEnv('GOOGLE_API_KEY', '');
  const result = await generateContentWithRetry({ contents: 'test' }).catch(parseGeminiError);
  expect(result).toMatchObject({ code: 'NOT_CONFIGURED', retryable: false });
  expect(generateContent).not.toHaveBeenCalled();
});
it('sends only one generation request for a successful recommendation', async () => {
  vi.stubEnv('GEMINI_API_KEY', 'test');
  generateContent.mockResolvedValue({ text: '{}' });
  await generateContentWithRetry({ contents: 'test' });
  expect(generateContent).toHaveBeenCalledTimes(1);
});
it('does not spend additional quota after a limit error', async () => {
  vi.stubEnv('GEMINI_API_KEY', 'test');
  generateContent.mockRejectedValue({ status: 429 });
  await expect(generateContentWithRetry({ contents: 'test' })).rejects.toMatchObject({
    status: 429,
  });
  expect(generateContent).toHaveBeenCalledTimes(1);
});
it('retries a temporary outage once', async () => {
  vi.stubEnv('GEMINI_API_KEY', 'test');
  generateContent.mockRejectedValueOnce({ status: 503 }).mockResolvedValueOnce({ text: '{}' });
  await generateContentWithRetry({ contents: 'test' });
  expect(generateContent).toHaveBeenCalledTimes(2);
});
it('keeps provider details out of client messages', () => {
  expect(
    parseGeminiError(new Error('{"error":{"code":400,"message":"private details"}}')).message
  ).not.toContain('private details');
});
