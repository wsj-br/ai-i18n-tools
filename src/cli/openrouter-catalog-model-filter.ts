import path from "path";
import chalk from "chalk";
import type { I18nConfig } from "../core/types.js";
import { t } from "../i18n/index.js";
import {
  loadProviderModelList,
  ProviderModelListError,
  type ProviderModelList,
} from "../core/list-provider-models.js";
import { openRouterServingProviderCachePath } from "../core/openrouter-serving-provider-cache.js";
import {
  allConfiguredModelIdsForProvider,
  OPENROUTER_PROVIDER_KEY,
  resolveActiveProvider,
  resolveProviderSettings,
} from "../core/llm-providers.js";

export interface FilterTranslationModelsResult {
  /** Ids to pass to `LlmClient` (`translationModels`), order preserved. */
  models: string[];
  /** Configured ids not returned by OpenRouter `GET /models`. */
  unknownIds: string[];
  /** Configured ids OpenRouter still lists, but no provider serves. */
  unservedIds: string[];
}

/**
 * Drops model ids that OpenRouter does not currently serve, so the client never targets a removed
 * slug or a row whose provider list is empty.
 *
 * Only runs when the active provider is OpenRouter. When the active provider is anything else, the
 * API key is unset, or `models` is empty, returns inputs unchanged (no network). On catalog fetch
 * failure, logs once and returns inputs unchanged. An endpoints request that fails keeps that id.
 */
export async function filterTranslationModelsAgainstOpenRouterCatalog(
  models: string[],
  config: Pick<I18nConfig, "provider" | "providers"> & { cacheDir?: string },
  projectRoot = process.cwd()
): Promise<FilterTranslationModelsResult> {
  if (models.length === 0) {
    return { models, unknownIds: [], unservedIds: [] };
  }
  let activeProvider: string;
  try {
    activeProvider = resolveActiveProvider(config);
  } catch {
    return { models, unknownIds: [], unservedIds: [] };
  }
  if (activeProvider !== OPENROUTER_PROVIDER_KEY) {
    return { models, unknownIds: [], unservedIds: [] };
  }
  const settings = resolveProviderSettings(activeProvider, config);
  const apiKey = settings.apiKeyEnv ? (process.env[settings.apiKeyEnv]?.trim() ?? "") : "";
  if (!apiKey) {
    return { models, unknownIds: [], unservedIds: [] };
  }

  let loaded: ProviderModelList;
  try {
    const servingProviderCachePath = openRouterServingProviderCachePath(
      projectRoot,
      config.cacheDir
    );
    loaded = await loadProviderModelList({
      config,
      provider: activeProvider,
      xTitle: "ai-i18n-tools",
      verifyServingProviders: { scope: "ids", ids: models },
      ...(servingProviderCachePath
        ? { servingProviderCache: { path: servingProviderCachePath } }
        : {}),
    });
  } catch (e) {
    if (!(e instanceof ProviderModelListError)) {
      throw e;
    }
    console.warn(
      chalk.yellow(
        t(
          "[models] Could not load model catalog for the active provider; using configured model ids unchanged."
        )
      )
    );
    return { models, unknownIds: [], unservedIds: [] };
  }

  const unservedIds = new Set(loaded.unserved.map((item) => item.id));
  const unknownIds = models.filter((id) => !loaded.catalog.has(id));
  const known = models.filter((id) => loaded.catalog.has(id) && !unservedIds.has(id));
  return { models: known, unknownIds, unservedIds: [...unservedIds] };
}

function warnIgnoredModelIds(header: string, ids: readonly string[]): void {
  if (ids.length === 0) {
    return;
  }
  console.warn(chalk.yellow(header));
  for (const id of ids) {
    console.warn(chalk.yellow(`  • ${id}`));
  }
  console.warn(
    chalk.yellow(
      t("[models] Edit {{configKey}} in your config, then run {{command}}.", {
        configKey: "`providers.<name>.translationModels`",
        command: "`ai-i18n-tools check-models`",
      })
    )
  );
}

/** Warn about ids removed by {@link filterTranslationModelsAgainstOpenRouterCatalog}. */
export function warnIgnoredUnknownOpenRouterModels(unknownIds: string[]): void {
  warnIgnoredModelIds(
    t(
      "[models] Ignoring {{count}} model ids not listed by the provider (removed or unknown slug):",
      { plurals: true, count: unknownIds.length }
    ),
    unknownIds
  );
}

export const MODELS_ALL_UNKNOWN_AFTER_FILTER =
  "[models] No translation models left after removing unknown OpenRouter ids. Update `openrouter.translationModels` and run `ai-i18n-tools check-models`.";

interface PreparedTranslationModels {
  /** Ids removed from the configured chains for this run. */
  dropped: Set<string>;
  /** Ids already compared with the catalog, including ones that were kept. */
  checked: Set<string>;
  warned: Set<string>;
  /** Serializes checks for ids that were not in the configured chains. */
  extra: Promise<void>;
}

type ModelFilterConfig = Pick<I18nConfig, "provider" | "providers"> & { cacheDir?: string };

const preparedByProviders = new WeakMap<object, Map<string, Promise<PreparedTranslationModels>>>();

function emptyPrepared(): PreparedTranslationModels {
  return { dropped: new Set(), checked: new Set(), warned: new Set(), extra: Promise.resolve() };
}

function preparationScope(
  config: ModelFilterConfig,
  projectRoot: string
): {
  bucket: object;
  key: string;
} {
  const cacheDir = config.cacheDir ?? "";
  return {
    bucket: config.providers ?? config,
    key: `${path.resolve(projectRoot)}\0${cacheDir}`,
  };
}

function warnUnknownIds(prepared: PreparedTranslationModels, unknownIds: readonly string[]): void {
  const fresh = unknownIds.filter((id) => !prepared.warned.has(id));
  if (fresh.length === 0) {
    return;
  }
  for (const id of fresh) {
    prepared.warned.add(id);
  }
  warnIgnoredUnknownOpenRouterModels(fresh);
}

function rememberFilteredIds(
  prepared: PreparedTranslationModels,
  checkedIds: readonly string[],
  filtered: FilterTranslationModelsResult
): void {
  for (const id of checkedIds) {
    prepared.checked.add(id);
  }
  for (const id of filtered.unknownIds) {
    prepared.dropped.add(id);
  }
  for (const id of filtered.unservedIds) {
    prepared.dropped.add(id);
  }
  warnUnknownIds(prepared, filtered.unknownIds);
}

function stripConfiguredModelIds(
  config: ModelFilterConfig,
  providerName: string,
  dropped: ReadonlySet<string>
): void {
  const entry = config.providers?.[providerName];
  if (!entry || dropped.size === 0) {
    return;
  }
  const keep = (id: string) => !dropped.has(id.trim());
  if (entry.translationModels) {
    entry.translationModels = entry.translationModels.filter(keep);
  }
  if (entry.uiModels) {
    entry.uiModels = entry.uiModels.filter(keep);
  }
  if (entry.localeModels) {
    entry.localeModels = entry.localeModels
      .map((row) => ({ ...row, models: row.models.filter(keep) }))
      .filter((row) => row.models.length > 0);
  }
}

async function prepareTranslationModels(
  config: ModelFilterConfig,
  projectRoot: string
): Promise<PreparedTranslationModels> {
  const prepared = emptyPrepared();
  let active: string;
  try {
    active = resolveActiveProvider(config);
  } catch {
    return prepared;
  }
  const ids = allConfiguredModelIdsForProvider(config, active);
  if (ids.length === 0) {
    return prepared;
  }
  const filtered = await filterTranslationModelsAgainstOpenRouterCatalog(ids, config, projectRoot);
  rememberFilteredIds(prepared, ids, filtered);
  stripConfiguredModelIds(config, active, prepared.dropped);
  return prepared;
}

/**
 * Compare the active provider's configured model ids with the catalog once per run.
 * Unknown and unserved ids are removed from `translationModels`, `uiModels`, and `localeModels`
 * so later headers and clients use the remaining list. The unknown-id warning is printed once.
 */
export function prepareTranslationModelsForRun(
  config: ModelFilterConfig,
  projectRoot = process.cwd()
): Promise<PreparedTranslationModels> {
  const { bucket, key } = preparationScope(config, projectRoot);
  let byRoot = preparedByProviders.get(bucket);
  if (!byRoot) {
    byRoot = new Map();
    preparedByProviders.set(bucket, byRoot);
  }
  const runs = byRoot;
  const existing = runs.get(key);
  if (existing) {
    return existing;
  }
  const pending = prepareTranslationModels(config, projectRoot).catch((error: unknown) => {
    if (runs.get(key) === pending) {
      runs.delete(key);
    }
    throw error;
  });
  runs.set(key, pending);
  return pending;
}

/**
 * Keep ids that survived {@link prepareTranslationModelsForRun}. An explicit id that was not part
 * of the configured chains is checked once and then remembered for the rest of the run.
 */
export async function retainRunnableTranslationModels(
  config: ModelFilterConfig,
  models: readonly string[],
  projectRoot = process.cwd()
): Promise<string[]> {
  const prepared = await prepareTranslationModelsForRun(config, projectRoot);
  const trimmed = models.map((id) => id.trim()).filter((id) => id.length > 0);
  if (trimmed.some((id) => !prepared.checked.has(id))) {
    const queued = prepared.extra;
    const mine = queued.then(async () => {
      const stillExtra = trimmed.filter((id) => !prepared.checked.has(id));
      if (stillExtra.length === 0) {
        return;
      }
      const filtered = await filterTranslationModelsAgainstOpenRouterCatalog(
        stillExtra,
        config,
        projectRoot
      );
      rememberFilteredIds(prepared, stillExtra, filtered);
    });
    prepared.extra = mine.then(
      () => undefined,
      () => undefined
    );
    await mine;
  }
  return trimmed.filter((id) => !prepared.dropped.has(id));
}
