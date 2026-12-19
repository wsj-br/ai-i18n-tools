/**
 * One catalog load for every command that needs the active provider's model list.
 *
 * `GET /models` is not enough for OpenRouter: a row can stay after every provider has stopped
 * serving it, with `expiration_date` still empty. Chat then fails with "no provider serves this
 * model anymore." `GET /models/<id>/endpoints` is the provider roster. `check-models`, `doctor`,
 * `list-models`, `suggest-models`, and the translation model filter all use this module for that
 * check instead of each calling the catalog on its own. A successful check is reused for six hours.
 */

import {
  fetchOpenRouterModelEndpoints,
  fetchProviderModelsCatalog,
  isExpirationDatePast,
  providerModelsCatalogUrl,
  type ProviderModelEntry,
} from "../api/provider-models-catalog.js";
import { t } from "../i18n/index.js";
import {
  mergeOpenRouterServingProviderCache,
  OPENROUTER_SERVING_PROVIDER_CACHE_TTL_MS,
  readOpenRouterServingProviderCache,
  servingProviderCacheEntryIsFresh,
} from "./openrouter-serving-provider-cache.js";
import { runMapWithConcurrency } from "../utils/concurrency.js";
import {
  findApiKeyEnvName,
  OPENROUTER_PROVIDER_KEY,
  providerModelsCatalogQuery,
  resolveModelsListRequestAuth,
  resolveProviderSettings,
} from "./llm-providers.js";
import type { I18nConfig } from "./types.js";

/** OpenRouter's sentinel price for a router row. The endpoints list is not a provider roster. */
const OPENROUTER_ROUTER_PRICE = "-1";

/**
 * How many `GET /models/<id>/endpoints` requests to run at once.
 * A full OpenRouter catalog is a few hundred rows; 12 finishes in a few seconds.
 */
const OPENROUTER_ENDPOINT_CONCURRENCY = 12;

export interface OpenRouterUnservedModel {
  id: string;
  /** Id in the endpoints document. OpenRouter may rewrite a retired slug. */
  resolvedId: string;
}

export interface OpenRouterProviderCheckError {
  id: string;
  message: string;
}

/**
 * `catalog` checks every non-expired row the provider check applies to (`list-models`,
 * `suggest-models`). `ids` checks only those ids when they are listed and not expired
 * (`check-models`, the translation filter).
 */
export type OpenRouterProviderVerification =
  { scope: "catalog" } | { scope: "ids"; ids: readonly string[] };

export interface ProviderModelList {
  /** Full `GET /models` map, including rows later reported in `unserved`. */
  catalog: Map<string, ProviderModelEntry>;
  catalogUrl: string;
  zeroDataRetention: boolean;
  /** Listed, not expired, and the endpoints document has no provider. */
  unserved: OpenRouterUnservedModel[];
  /** Endpoints request failed. The id is still in `catalog`. */
  providerCheckErrors: OpenRouterProviderCheckError[];
}

/** Catalog request did not run or failed. `check-models` keeps `catalogUrl` when the fetch itself failed. */
export class ProviderModelListError extends Error {
  readonly catalogUrl?: string;
  readonly zeroDataRetention?: boolean;

  constructor(message: string, extra?: { catalogUrl?: string; zeroDataRetention?: boolean }) {
    super(message);
    this.name = "ProviderModelListError";
    this.catalogUrl = extra?.catalogUrl;
    this.zeroDataRetention = extra?.zeroDataRetention;
  }
}

type ProviderModelListConfig = Pick<
  I18nConfig,
  "provider" | "providers" | "requestTimeout" | "requestTimeoutMs"
>;

/**
 * Rolling aliases (`~…`), `openrouter/…` routers, and rows priced `-1` stay available when the
 * endpoints document is empty. That document lists upstream providers for a concrete model.
 * It is empty for routers even while chat still accepts the id.
 */
export function openRouterServingProviderCheckApplies(
  entry: Pick<ProviderModelEntry, "id" | "pricing">
): boolean {
  const id = entry.id.trim();
  if (id.startsWith("~") || id.startsWith("openrouter/")) {
    return false;
  }
  const prompt = entry.pricing?.prompt?.trim();
  const completion = entry.pricing?.completion?.trim();
  if (prompt === OPENROUTER_ROUTER_PRICE || completion === OPENROUTER_ROUTER_PRICE) {
    return false;
  }
  return true;
}

function isExpired(entry: ProviderModelEntry): boolean {
  return typeof entry.expiration_date === "string" && isExpirationDatePast(entry.expiration_date);
}

function entriesToVerify(
  catalog: Map<string, ProviderModelEntry>,
  verify: OpenRouterProviderVerification
): ProviderModelEntry[] {
  switch (verify.scope) {
    case "catalog":
      return [...catalog.values()].filter(
        (entry) => openRouterServingProviderCheckApplies(entry) && !isExpired(entry)
      );
    case "ids": {
      const entries: ProviderModelEntry[] = [];
      const seen = new Set<string>();
      for (const id of verify.ids) {
        if (seen.has(id)) {
          continue;
        }
        seen.add(id);
        const entry = catalog.get(id);
        if (!entry || isExpired(entry) || !openRouterServingProviderCheckApplies(entry)) {
          continue;
        }
        entries.push(entry);
      }
      return entries;
    }
    default: {
      const exhaustive: never = verify;
      return exhaustive;
    }
  }
}

export interface ServingProviderCacheRequest {
  path: string;
  /** Ignore fresh rows and check the requested ids again. */
  refresh?: boolean;
  now?: number;
  ttlMs?: number;
}

type EndpointCheck =
  { id: string; resolvedId: string; providerCount: number } | { id: string; error: string };

const endpointInflight = new Map<string, Promise<EndpointCheck>>();

async function fetchServingProvider(
  entry: ProviderModelEntry,
  request: {
    baseUrl: string;
    apiKey?: string;
    extraHeaders: Record<string, string>;
    requestTimeoutMs: number;
    fetchImpl?: typeof fetch;
    cachePath?: string;
  }
): Promise<EndpointCheck> {
  const run = async (): Promise<EndpointCheck> => {
    try {
      const providers = await fetchOpenRouterModelEndpoints({
        baseUrl: request.baseUrl,
        modelId: entry.id,
        apiKey: request.apiKey,
        extraHeaders: request.extraHeaders,
        requestTimeoutMs: request.requestTimeoutMs,
        ...(request.fetchImpl ? { fetchImpl: request.fetchImpl } : {}),
      });
      return { id: entry.id, resolvedId: providers.id, providerCount: providers.providerCount };
    } catch (e) {
      return { id: entry.id, error: e instanceof Error ? e.message : String(e) };
    }
  };
  const cachePath = request.cachePath;
  if (!cachePath) {
    return run();
  }
  const key = `${cachePath}\n${entry.id}`;
  const pending = endpointInflight.get(key);
  if (pending) {
    return pending;
  }
  const promise = run().finally(() => {
    if (endpointInflight.get(key) === promise) {
      endpointInflight.delete(key);
    }
  });
  endpointInflight.set(key, promise);
  return promise;
}

async function partitionByServingProvider(
  entries: readonly ProviderModelEntry[],
  request: {
    baseUrl: string;
    apiKey?: string;
    extraHeaders: Record<string, string>;
    requestTimeoutMs: number;
    fetchImpl?: typeof fetch;
  },
  cache?: ServingProviderCacheRequest
): Promise<{
  unserved: OpenRouterUnservedModel[];
  errors: OpenRouterProviderCheckError[];
}> {
  const now = cache?.now ?? Date.now();
  const ttlMs = cache?.ttlMs ?? OPENROUTER_SERVING_PROVIDER_CACHE_TTL_MS;
  const refresh = cache?.refresh === true;
  const stored = cache ? readOpenRouterServingProviderCache(cache.path) : null;
  const fresh: EndpointCheck[] = [];
  const pending: ProviderModelEntry[] = [];
  for (const entry of entries) {
    const hit = stored?.models[entry.id];
    if (!refresh && hit && servingProviderCacheEntryIsFresh(hit, now, ttlMs)) {
      fresh.push({ id: entry.id, resolvedId: hit.resolvedId, providerCount: hit.providerCount });
      continue;
    }
    pending.push(entry);
  }
  const fetched = await runMapWithConcurrency(
    pending,
    OPENROUTER_ENDPOINT_CONCURRENCY,
    async (entry): Promise<EndpointCheck> =>
      fetchServingProvider(entry, {
        ...request,
        ...(cache ? { cachePath: cache.path } : {}),
      })
  );
  const checkedAt = new Date(now).toISOString();
  const updates = fetched.flatMap((result) =>
    "error" in result
      ? []
      : [
          {
            id: result.id,
            resolvedId: result.resolvedId,
            providerCount: result.providerCount,
            checkedAt,
          },
        ]
  );
  if (cache && updates.length > 0) {
    await mergeOpenRouterServingProviderCache(cache.path, updates, now, ttlMs);
  }
  const checks = [...fresh, ...fetched];
  const unserved: OpenRouterUnservedModel[] = [];
  const errors: OpenRouterProviderCheckError[] = [];
  for (const result of checks) {
    if ("error" in result) {
      errors.push({ id: result.id, message: result.error });
      continue;
    }
    if (result.providerCount === 0) {
      unserved.push({ id: result.id, resolvedId: result.resolvedId });
    }
  }
  return { unserved, errors };
}

/** Catalog rows minus ids that no OpenRouter provider serves. Input order otherwise. */
export function withoutUnservedModels(
  catalog: Map<string, ProviderModelEntry>,
  unserved: readonly { id: string }[]
): ProviderModelEntry[] {
  const hidden = new Set(unserved.map((item) => item.id));
  return [...catalog.values()].filter((entry) => !hidden.has(entry.id));
}

/**
 * Fetch the active provider's `GET /models` list. For OpenRouter, optionally reject ids that
 * no provider serves. Other providers ignore `verifyServingProviders`.
 */
export async function loadProviderModelList(opts: {
  config: ProviderModelListConfig;
  provider: string;
  xTitle: string;
  fetchImpl?: typeof fetch;
  verifyServingProviders?: OpenRouterProviderVerification;
  /** Reuse OpenRouter provider checks. Ignored for other providers. */
  servingProviderCache?: ServingProviderCacheRequest;
}): Promise<ProviderModelList> {
  let settings;
  try {
    settings = resolveProviderSettings(opts.provider, opts.config);
  } catch (e) {
    throw new ProviderModelListError(e instanceof Error ? e.message : String(e));
  }

  const keyName = findApiKeyEnvName(settings);
  const apiKey = keyName ? (process.env[keyName]?.trim() ?? "") : "";
  if (!apiKey && settings.requiresApiKey) {
    throw new ProviderModelListError(
      t("{{keyName}} is required", { keyName: settings.apiKeyEnv ?? "API key" })
    );
  }

  const auth = resolveModelsListRequestAuth(opts.provider, apiKey, { xTitle: opts.xTitle });
  const catalogQuery = providerModelsCatalogQuery(settings);
  const catalogUrl = providerModelsCatalogUrl(settings.baseUrl, catalogQuery);

  let catalog: Map<string, ProviderModelEntry>;
  try {
    catalog = await fetchProviderModelsCatalog({
      baseUrl: settings.baseUrl,
      apiKey: auth.apiKey,
      providerLabel: opts.provider,
      requestTimeoutMs: settings.requestTimeoutMs,
      extraHeaders: auth.extraHeaders,
      query: catalogQuery,
      ...(opts.fetchImpl ? { fetchImpl: opts.fetchImpl } : {}),
    });
  } catch (e) {
    throw new ProviderModelListError(e instanceof Error ? e.message : String(e), {
      catalogUrl,
      zeroDataRetention: settings.zeroDataRetention,
    });
  }

  const verify =
    opts.provider === OPENROUTER_PROVIDER_KEY ? opts.verifyServingProviders : undefined;
  if (!verify) {
    return {
      catalog,
      catalogUrl,
      zeroDataRetention: settings.zeroDataRetention,
      unserved: [],
      providerCheckErrors: [],
    };
  }

  const partition = await partitionByServingProvider(
    entriesToVerify(catalog, verify),
    {
      baseUrl: settings.baseUrl,
      apiKey: auth.apiKey,
      extraHeaders: auth.extraHeaders,
      requestTimeoutMs: settings.requestTimeoutMs,
      ...(opts.fetchImpl ? { fetchImpl: opts.fetchImpl } : {}),
    },
    opts.servingProviderCache
  );
  return {
    catalog,
    catalogUrl,
    zeroDataRetention: settings.zeroDataRetention,
    unserved: partition.unserved,
    providerCheckErrors: partition.errors,
  };
}
