import { fetchWithTimeout, ProviderRequestError, redact } from './http';
import type { PromptBundle } from './prompts';
import { jsonSchemaFor } from './prompts';
import { parseJsonObject } from './schema';

/**
 * Gemini 3.5 Flash-Lite is free of charge on Google's API free tier
 * (pricing page, checked December 2026). Free-tier prompts may be used by
 * Google to improve its products. Do not swap this id for a paid-only model.
 */
export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

/**
 * Mistral's free plan does not include API calls (docs, December 2026).
 * This model is used only after the owner saves a key and opts in.
 * Change the id here if Mistral renames it.
 */
export const MISTRAL_MODEL = 'ministral-8b-latest';

export type ProviderId = 'gemini' | 'mistral';

export type IdeaProvider = {
  id: ProviderId;
  /** False means kusja will not call it unless the owner opts in. */
  freeOfCharge: boolean;
  generate(
    bundle: PromptBundle,
    key: string,
    signal: AbortSignal | undefined,
    fetchImpl: typeof fetch,
  ): Promise<unknown>;
};

let geminiThinking = true;
let mistralSchema = true;

function headers(key: string, extra?: Record<string, string>): Record<string, string> {
  return { 'content-type': 'application/json', ...extra, 'x-goog-api-key': key };
}

async function readError(response: Response, key: string): Promise<string> {
  try {
    return redact(await response.text(), key).slice(0, 200);
  } catch {
    return '';
  }
}

export const geminiProvider: IdeaProvider = {
  id: 'gemini',
  freeOfCharge: true,
  async generate(bundle, key, signal, fetchImpl) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
    const send = async (withThinking: boolean) => {
      const generationConfig: Record<string, unknown> = {
        temperature: 0.9,
        maxOutputTokens: 900,
        responseMimeType: 'application/json',
        responseSchema: jsonSchemaFor(bundle),
      };
      if (withThinking) generationConfig.thinkingConfig = { thinkingBudget: 0 };
      return fetchWithTimeout(
        fetchImpl,
        url,
        {
          method: 'POST',
          headers: headers(key),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: bundle.system }] },
            contents: [{ role: 'user', parts: [{ text: bundle.user }] }],
            generationConfig,
          }),
        },
        signal,
      );
    };

    let response = await send(geminiThinking);
    if (!response.ok && response.status === 400 && geminiThinking) {
      const detail = await readError(response, key);
      if (/thinking/i.test(detail)) {
        geminiThinking = false;
        response = await send(false);
      } else {
        throw new ProviderRequestError(400);
      }
    }
    if (!response.ok) throw new ProviderRequestError(response.status);
    const payload = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
    };
    const parts = payload.candidates?.[0]?.content?.parts ?? [];
    const text = parts
      .filter((part) => !part.thought && part.text)
      .map((part) => part.text)
      .join('');
    if (!text) throw new ProviderRequestError(502);
    return parseJsonObject(text);
  },
};

export const mistralProvider: IdeaProvider = {
  id: 'mistral',
  freeOfCharge: false,
  async generate(bundle, key, signal, fetchImpl) {
    const url = 'https://api.mistral.ai/v1/chat/completions';
    const send = async (mode: 'schema' | 'json') => {
      const responseFormat =
        mode === 'schema'
          ? {
              type: 'json_schema',
              json_schema: {
                name: 'kusja_idea',
                strict: false,
                schema: jsonSchemaFor(bundle),
              },
            }
          : { type: 'json_object' };
      return fetchWithTimeout(
        fetchImpl,
        url,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${key}`,
          },
          body: JSON.stringify({
            model: MISTRAL_MODEL,
            temperature: 0.9,
            messages: [
              { role: 'system', content: bundle.system },
              { role: 'user', content: bundle.user },
            ],
            response_format: responseFormat,
          }),
        },
        signal,
      );
    };
    let response = await send(mistralSchema ? 'schema' : 'json');
    if (!response.ok && response.status === 400 && mistralSchema) {
      await readError(response, key);
      mistralSchema = false;
      response = await send('json');
    }
    if (!response.ok) throw new ProviderRequestError(response.status);
    const payload = (await response.json()) as {
      choices?: { message?: { content?: string | { text?: string }[] } }[];
    };
    const content = payload.choices?.[0]?.message?.content;
    const text = typeof content === 'string' ? content : content?.map((part) => part.text ?? '').join('') ?? '';
    if (!text) throw new ProviderRequestError(502);
    return parseJsonObject(text);
  },
};

export function providerPlan(input: {
  geminiKey?: string;
  mistralKey?: string;
  allowMistral: boolean;
}): { provider: IdeaProvider; key: string }[] {
  const plan: { provider: IdeaProvider; key: string }[] = [];
  if (input.geminiKey) plan.push({ provider: geminiProvider, key: input.geminiKey });
  if (input.allowMistral && input.mistralKey) {
    plan.push({ provider: mistralProvider, key: input.mistralKey });
  }
  return plan;
}

export type KeyTestReason = 'empty' | 'invalid' | 'payment' | 'rate' | 'network' | 'not-found';

export type KeyTestResult = { ok: true; limited?: boolean } | { ok: false; reason: KeyTestReason };

export async function testGeminiKey(key: string, fetchImpl: typeof fetch = fetch): Promise<KeyTestResult> {
  const trimmed = key.trim();
  if (!trimmed) return { ok: false, reason: 'empty' };
  try {
    const response = await fetchWithTimeout(
      fetchImpl,
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}`,
      { method: 'GET', headers: { 'x-goog-api-key': trimmed } },
      undefined,
      15_000,
    );
    if (response.status === 429) return { ok: true, limited: true };
    if (response.status === 404) return { ok: false, reason: 'not-found' };
    if (response.status === 401 || response.status === 403 || response.status === 400) {
      return { ok: false, reason: 'invalid' };
    }
    if (!response.ok) return { ok: false, reason: 'network' };
    return { ok: true };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

export async function testMistralKey(key: string, fetchImpl: typeof fetch = fetch): Promise<KeyTestResult> {
  const trimmed = key.trim();
  if (!trimmed) return { ok: false, reason: 'empty' };
  try {
    const response = await fetchWithTimeout(
      fetchImpl,
      'https://api.mistral.ai/v1/models',
      { method: 'GET', headers: { authorization: `Bearer ${trimmed}` } },
      undefined,
      15_000,
    );
    if (response.status === 402) return { ok: false, reason: 'payment' };
    if (response.status === 401 || response.status === 403) return { ok: false, reason: 'invalid' };
    if (response.status === 429) return { ok: true, limited: true };
    if (!response.ok) return { ok: false, reason: 'network' };
    return { ok: true };
  } catch {
    return { ok: false, reason: 'network' };
  }
}
