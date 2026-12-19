import { z } from "zod";

/** A catalog rate: OpenRouter sends decimal strings; Cheaper Inference may send a number. */
const usdRateSchema = z.union([z.string(), z.number(), z.null()]).optional();

const pricingSchema = z
  .object({
    /** OpenRouter: USD per token. */
    prompt: z.string().optional(),
    /** OpenRouter: USD per token. */
    completion: z.string().optional(),
    /** Cheaper Inference: USD per 1M input tokens (already scaled). */
    input_per_million: usdRateSchema,
    /** Cheaper Inference: USD per 1M output tokens (already scaled). */
    output_per_million: usdRateSchema,
  })
  .passthrough();

const modelRowSchema = z
  .object({
    id: z.string(),
    name: z.string().optional(),
    /** Anthropic's `GET /models` returns a human label here instead of `name`. */
    display_name: z.string().optional(),
    pricing: pricingSchema.optional(),
    expiration_date: z.union([z.string(), z.null()]).optional(),
  })
  .passthrough();

const modelsListResponseSchema = z.object({
  data: z.array(modelRowSchema),
});

/**
 * A single entry from any provider's OpenAI-compatible `GET /models` response. All fields beyond
 * `id` are optional. OpenRouter fills `pricing.prompt` / `pricing.completion` (USD per token).
 * Cheaper Inference fills `pricing.input_per_million` / `pricing.output_per_million` (USD per 1M tokens).
 */
export type ProviderModelEntry = z.infer<typeof modelRowSchema>;

/** @deprecated Use {@link ProviderModelEntry}. */
export type OpenRouterCatalogModelEntry = ProviderModelEntry;

export function parseModelsListResponse(json: unknown): Map<string, ProviderModelEntry> {
  const parsed = modelsListResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error(`Provider models response: invalid JSON shape (${parsed.error.message})`);
  }
  const map = new Map<string, ProviderModelEntry>();
  for (const row of parsed.data.data) {
    map.set(row.id, row);
  }
  return map;
}

/** Human label for a model row: `name` (OpenRouter) or `display_name` (Anthropic), else empty. */
export function modelDisplayName(entry: ProviderModelEntry): string {
  const candidate = entry.name ?? entry.display_name;
  return typeof candidate === "string" ? candidate.trim() : "";
}

/** Compare YYYY-MM-DD (or ISO prefix) to today's UTC calendar date. */
export function isExpirationDatePast(expirationDate: string | null | undefined): boolean {
  if (expirationDate === null || expirationDate === undefined || expirationDate === "") {
    return false;
  }
  const day = expirationDate.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return false;
  }
  const todayUtc = new Date().toISOString().slice(0, 10);
  return day < todayUtc;
}

/** OpenRouter `/models` returns `pricing.prompt` / `pricing.completion` as USD per token (decimal strings). */
const TOKENS_PER_MILLION = 1_000_000;

/** OpenRouter's unpublished-price sentinel (`-1` per token) and any other negative rate. */
function formatUsdAmount(perMillion: number): string {
  if (perMillion < 0) {
    return "n.a.";
  }
  return `$${perMillion.toFixed(3)}`;
}

/**
 * Format API per-token USD strings as **USD per 1M tokens**, matching https://openrouter.ai/models (three fractional digits).
 * A negative rate (OpenRouter sends `-1` when a row has no published price) is `n.a.`.
 */
export function formatUsdPerMillionTokens(apiUsdPerToken: string | undefined): string {
  if (apiUsdPerToken === undefined || apiUsdPerToken === "") {
    return "—";
  }
  const perToken = Number(apiUsdPerToken);
  if (!Number.isFinite(perToken)) {
    return apiUsdPerToken;
  }
  return formatUsdAmount(perToken * TOKENS_PER_MILLION);
}

/** Format a catalog rate that is already USD per 1M tokens (do not multiply by 1e6). */
export function formatListedUsdPerMillion(apiUsdPerMillion: string | number | undefined): string {
  if (apiUsdPerMillion === undefined || apiUsdPerMillion === "") {
    return "—";
  }
  if (typeof apiUsdPerMillion === "number") {
    return Number.isFinite(apiUsdPerMillion) ? formatUsdAmount(apiUsdPerMillion) : "—";
  }
  const perMillion = Number(apiUsdPerMillion);
  if (!Number.isFinite(perMillion)) {
    return apiUsdPerMillion;
  }
  return formatUsdAmount(perMillion);
}

function listedPerMillionRate(
  value: string | number | null | undefined
): string | number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    return value.trim();
  }
  return undefined;
}

/**
 * USD per 1M tokens for `list-models` / `check-models`.
 * OpenRouter per-token `prompt` / `completion` win when present. Otherwise Cheaper Inference's
 * already-per-million `input_per_million` / `output_per_million` are formatted as-is.
 * Returns `undefined` when the row has neither shape.
 */
export function catalogUsdPerMillionDisplay(
  entry: ProviderModelEntry
): { input: string; output: string } | undefined {
  const pricing = entry.pricing;
  if (!pricing) {
    return undefined;
  }
  const hasPerToken =
    (typeof pricing.prompt === "string" && pricing.prompt !== "") ||
    (typeof pricing.completion === "string" && pricing.completion !== "");
  if (hasPerToken) {
    return {
      input: formatUsdPerMillionTokens(pricing.prompt),
      output: formatUsdPerMillionTokens(pricing.completion),
    };
  }
  const input = listedPerMillionRate(pricing.input_per_million);
  const output = listedPerMillionRate(pricing.output_per_million);
  if (input === undefined && output === undefined) {
    return undefined;
  }
  return {
    input: formatListedUsdPerMillion(input),
    output: formatListedUsdPerMillion(output),
  };
}

export interface FetchProviderModelsCatalogOpts {
  baseUrl: string;
  /** Bearer token; omit (or empty) for keyless providers such as local Ollama. */
  apiKey?: string;
  /** Extra request headers (e.g. OpenRouter's `HTTP-Referer`/`X-Title`). */
  extraHeaders?: Record<string, string>;
  /** Query parameters appended to `GET /models` (e.g. Cheaper Inference `zdr=true`). */
  query?: Record<string, string>;
  /** Human-readable provider name used in error messages (e.g. `OpenRouter`, `openai`). */
  providerLabel?: string;
  /** Per-request timeout; defaults to 30s when omitted. */
  requestTimeoutMs?: number;
  /** Test override. Defaults to global `fetch`. */
  fetchImpl?: typeof fetch;
}

/** Absolute `GET /models` URL, including an optional query string. */
export function providerModelsCatalogUrl(baseUrl: string, query?: Record<string, string>): string {
  const base = baseUrl.replace(/\/$/, "");
  const url = new URL(`${base}/models`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

/**
 * GET `{baseUrl}/models` for any OpenAI-compatible provider (after stripping a trailing slash from
 * `baseUrl`), returning a map keyed by model id. The `Authorization: Bearer` header is added only
 * when an `apiKey` is supplied so keyless providers (e.g. Ollama) work too.
 */
export async function fetchProviderModelsCatalog(
  opts: FetchProviderModelsCatalogOpts
): Promise<Map<string, ProviderModelEntry>> {
  const url = providerModelsCatalogUrl(opts.baseUrl, opts.query);
  const requestTimeoutMs = opts.requestTimeoutMs ?? 30_000;
  const label = opts.providerLabel ?? "Provider";
  const headers: Record<string, string> = { ...(opts.extraHeaders ?? {}) };
  if (opts.apiKey) {
    headers.Authorization = `Bearer ${opts.apiKey}`;
  }

  const fetchImpl = opts.fetchImpl ?? fetch;
  const response = await fetchImpl(url, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(requestTimeoutMs),
  });

  const rawBody = await response.text();
  if (!response.ok) {
    const snippet = rawBody.length > 500 ? `${rawBody.slice(0, 500)}…` : rawBody;
    throw new Error(`${label} models API error: ${response.status} - ${snippet}`);
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody) as unknown;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`${label} models API: invalid JSON (${msg})`);
  }

  return parseModelsListResponse(json);
}

export interface FetchOpenRouterModelsCatalogOpts {
  baseUrl: string;
  apiKey: string;
  httpReferer?: string;
  xTitle?: string;
  /** Per-request timeout; defaults to 30s when omitted (matches `openrouter.requestTimeoutMs`). */
  requestTimeoutMs?: number;
}

/**
 * OpenRouter-specific wrapper over {@link fetchProviderModelsCatalog} that always sends the
 * `HTTP-Referer`/`X-Title` attribution headers OpenRouter expects.
 */
export async function fetchOpenRouterModelsCatalog(
  opts: FetchOpenRouterModelsCatalogOpts
): Promise<Map<string, ProviderModelEntry>> {
  return fetchProviderModelsCatalog({
    baseUrl: opts.baseUrl,
    apiKey: opts.apiKey,
    providerLabel: "OpenRouter",
    requestTimeoutMs: opts.requestTimeoutMs,
    extraHeaders: {
      "HTTP-Referer": opts.httpReferer ?? "https://github.com/wsj-br/ai-i18n-tools",
      "X-Title": opts.xTitle ?? "ai-i18n-tools check-models",
    },
  });
}

const openRouterEndpointsResponseSchema = z.object({
  data: z.object({
    id: z.string(),
    endpoints: z.array(z.unknown()),
  }),
});

/** Providers that currently serve one OpenRouter model id. */
export interface OpenRouterModelProviderList {
  /** Id in the endpoints document. OpenRouter may rewrite a retired slug to another id. */
  id: string;
  providerCount: number;
}

/**
 * `GET /models/{id}/endpoints` body. `endpoints` is the list of providers that route the id,
 * which is separate from the API routes on `GET /models`.
 */
export function parseOpenRouterModelEndpoints(json: unknown): OpenRouterModelProviderList {
  const parsed = openRouterEndpointsResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error(`OpenRouter model endpoints: invalid JSON shape (${parsed.error.message})`);
  }
  return {
    id: parsed.data.data.id,
    providerCount: parsed.data.data.endpoints.length,
  };
}

/** Absolute OpenRouter `GET /models/{id}/endpoints` URL. */
export function openRouterModelEndpointsUrl(baseUrl: string, modelId: string): string {
  if (
    !/^[A-Za-z0-9_.:~/-]+$/.test(modelId) ||
    modelId.includes("..") ||
    modelId.startsWith("/") ||
    modelId.endsWith("/")
  ) {
    throw new Error(`Invalid model id for OpenRouter endpoints: ${modelId}`);
  }
  const base = baseUrl.replace(/\/$/, "");
  return `${base}/models/${modelId}/endpoints`;
}

export interface FetchOpenRouterModelEndpointsOpts {
  baseUrl: string;
  modelId: string;
  apiKey?: string;
  extraHeaders?: Record<string, string>;
  requestTimeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/** GET the providers that currently serve one OpenRouter model id. */
export async function fetchOpenRouterModelEndpoints(
  opts: FetchOpenRouterModelEndpointsOpts
): Promise<OpenRouterModelProviderList> {
  const url = openRouterModelEndpointsUrl(opts.baseUrl, opts.modelId);
  const requestTimeoutMs = opts.requestTimeoutMs ?? 30_000;
  const headers: Record<string, string> = { ...(opts.extraHeaders ?? {}) };
  if (opts.apiKey) {
    headers.Authorization = `Bearer ${opts.apiKey}`;
  }
  const fetchImpl = opts.fetchImpl ?? fetch;
  const response = await fetchImpl(url, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(requestTimeoutMs),
  });
  const rawBody = await response.text();
  if (!response.ok) {
    const snippet = rawBody.length > 500 ? `${rawBody.slice(0, 500)}…` : rawBody;
    throw new Error(`OpenRouter model endpoints API error: ${response.status} - ${snippet}`);
  }
  let json: unknown;
  try {
    json = JSON.parse(rawBody) as unknown;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`OpenRouter model endpoints API: invalid JSON (${msg})`);
  }
  return parseOpenRouterModelEndpoints(json);
}
