/**
 * Disk cache for OpenRouter `GET /models/<id>/endpoints` results.
 * A full catalog check is one request per concrete model. This file reuses a result for six hours.
 * `GET /models` itself is not cached: prices and newly listed ids stay current.
 */

import fs from "fs";
import path from "path";

export const OPENROUTER_SERVING_PROVIDER_CACHE_VERSION = 1;
export const OPENROUTER_SERVING_PROVIDER_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
export const OPENROUTER_SERVING_PROVIDER_CACHE_FILENAME = "openrouter-serving-providers.json";

export interface OpenRouterServingProviderCacheEntry {
  resolvedId: string;
  providerCount: number;
  checkedAt: string;
}

export interface OpenRouterServingProviderCacheFile {
  cacheVersion: number;
  models: Record<string, OpenRouterServingProviderCacheEntry>;
}

const writeTail = new Map<string, Promise<void>>();

/**
 * Path under `cacheDir`, or `undefined` while tests are running.
 * Tests pass a path into `loadProviderModelList` when they want the cache.
 */
export function openRouterServingProviderCachePath(
  projectRoot: string,
  cacheDir: string | undefined
): string | undefined {
  if (process.env.VITEST === "true" || cacheDir === undefined || cacheDir.trim() === "") {
    return undefined;
  }
  const dir = path.isAbsolute(cacheDir) ? cacheDir : path.join(projectRoot, cacheDir);
  return path.join(dir, OPENROUTER_SERVING_PROVIDER_CACHE_FILENAME);
}

export function servingProviderCacheEntryIsFresh(
  entry: OpenRouterServingProviderCacheEntry,
  now: number,
  ttlMs: number
): boolean {
  const checkedAt = Date.parse(entry.checkedAt);
  if (Number.isNaN(checkedAt)) {
    return false;
  }
  const age = now - checkedAt;
  return age >= 0 && age < ttlMs;
}

function readEntry(value: unknown): OpenRouterServingProviderCacheEntry | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const row = value as Record<string, unknown>;
  if (typeof row.resolvedId !== "string" || row.resolvedId.trim() === "") {
    return null;
  }
  if (
    typeof row.providerCount !== "number" ||
    !Number.isInteger(row.providerCount) ||
    row.providerCount < 0
  ) {
    return null;
  }
  if (typeof row.checkedAt !== "string") {
    return null;
  }
  return {
    resolvedId: row.resolvedId,
    providerCount: row.providerCount,
    checkedAt: row.checkedAt,
  };
}

/** `null` when the file is missing or from another cache version. Throws when the file cannot be read. */
export function readOpenRouterServingProviderCache(
  cachePath: string
): OpenRouterServingProviderCacheFile | null {
  if (!fs.existsSync(cachePath)) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(cachePath, "utf8")) as unknown;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not read OpenRouter serving-provider cache ${cachePath}: ${message}`);
  }
  if (!parsed || typeof parsed !== "object") {
    return null;
  }
  const file = parsed as { cacheVersion?: unknown; models?: unknown };
  if (
    file.cacheVersion !== OPENROUTER_SERVING_PROVIDER_CACHE_VERSION ||
    !file.models ||
    typeof file.models !== "object"
  ) {
    return null;
  }
  const models: Record<string, OpenRouterServingProviderCacheEntry> = {};
  for (const [id, value] of Object.entries(file.models)) {
    const entry = readEntry(value);
    if (entry) {
      models[id] = entry;
    }
  }
  return { cacheVersion: OPENROUTER_SERVING_PROVIDER_CACHE_VERSION, models };
}

function writeOpenRouterServingProviderCache(
  cachePath: string,
  payload: OpenRouterServingProviderCacheFile
): void {
  const dir = path.dirname(cachePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${cachePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(payload)}\n`, "utf8");
  fs.renameSync(tmp, cachePath);
}

/**
 * Merge successful checks into the cache and drop rows older than the TTL.
 * Writes for one path run one after another so parallel locale clients do not drop each other's rows.
 */
export async function mergeOpenRouterServingProviderCache(
  cachePath: string,
  updates: readonly (OpenRouterServingProviderCacheEntry & { id: string })[],
  now: number,
  ttlMs: number
): Promise<void> {
  const previous = writeTail.get(cachePath) ?? Promise.resolve();
  const job = previous.then(() => {
    const current = readOpenRouterServingProviderCache(cachePath) ?? {
      cacheVersion: OPENROUTER_SERVING_PROVIDER_CACHE_VERSION,
      models: {},
    };
    for (const [id, entry] of Object.entries(current.models)) {
      if (!servingProviderCacheEntryIsFresh(entry, now, ttlMs)) {
        delete current.models[id];
      }
    }
    for (const update of updates) {
      current.models[update.id] = {
        resolvedId: update.resolvedId,
        providerCount: update.providerCount,
        checkedAt: update.checkedAt,
      };
    }
    writeOpenRouterServingProviderCache(cachePath, current);
  });
  writeTail.set(
    cachePath,
    job.then(
      () => undefined,
      () => undefined
    )
  );
  await job;
}
