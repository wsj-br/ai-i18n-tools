import chalk from "chalk";
import type { I18nConfig } from "../core/types.js";
import { t } from "../i18n/index.js";
import { resolveAllConfiguredModelIds, resolveTranslationModels } from "../core/config.js";
import {
  OPENROUTER_PROVIDER_KEY,
  resolveActiveProvider,
  resolveProviderSettings,
} from "../core/llm-providers.js";
import {
  catalogUsdPerMillionDisplay,
  isExpirationDatePast,
  modelDisplayName,
  type ProviderModelEntry,
} from "../api/provider-models-catalog.js";
import { benchmarkIndexesForCatalog } from "../core/benchmark-index.js";
import {
  loadProviderModelList,
  ProviderModelListError,
  withoutUnservedModels,
  type ProviderModelList,
} from "../core/list-provider-models.js";
import { openRouterServingProviderCachePath } from "../core/openrouter-serving-provider-cache.js";
import { formatBenchmarkIndex, formatCatalogModelLine } from "./catalog-model-line.js";

export interface RunCheckModelsResult {
  exitCode: number;
}

export interface ModelCatalogStatus {
  activeProvider: string;
  configured: string[];
  ok: { id: string; entry: ProviderModelEntry }[];
  missing: { id: string }[];
  expired: { id: string; expirationDate: string }[];
  /**
   * OpenRouter only. The id is in `GET /models` and not expired, but
   * `GET /models/{id}/endpoints` lists no provider.
   */
  unserved: { id: string; resolvedId: string }[];
  /** OpenRouter only. The endpoints request failed, so the id was not treated as valid. */
  providerCheckErrors: { id: string; message: string }[];
  /** Set when the catalog request did not run or failed. */
  error?: string;
  catalogUrl?: string;
  zeroDataRetention?: boolean;
  /**
   * Catalog rows used to score the quality index. Unserved configured ids are
   * omitted. Empty when the catalog request did not run or failed.
   */
  catalog: ProviderModelEntry[];
}

/**
 * Fetch the active provider catalog and classify configured model ids.
 * Does not print. `check-models` and `doctor` share this.
 */
export async function loadConfiguredModelCatalogStatus(
  config: I18nConfig,
  opts?: { xTitle?: string; fetchImpl?: typeof fetch; projectRoot?: string; refresh?: boolean }
): Promise<ModelCatalogStatus> {
  let activeProvider: string;
  try {
    activeProvider = resolveActiveProvider(config);
  } catch (e) {
    return {
      activeProvider: "",
      configured: [],
      ok: [],
      missing: [],
      expired: [],
      unserved: [],
      providerCheckErrors: [],
      catalog: [],
      error: e instanceof Error ? e.message : String(e),
    };
  }

  const configured = resolveAllConfiguredModelIds(config);
  const empty = {
    activeProvider,
    configured,
    ok: [] as { id: string; entry: ProviderModelEntry }[],
    missing: [] as { id: string }[],
    expired: [] as { id: string; expirationDate: string }[],
    unserved: [] as { id: string; resolvedId: string }[],
    providerCheckErrors: [] as { id: string; message: string }[],
    catalog: [] as ProviderModelEntry[],
  };

  if (resolveTranslationModels(config).length === 0) {
    return {
      ...empty,
      error: t("No models configured (set {{configKey}}).", {
        configKey: `providers.${activeProvider}.translationModels`,
      }),
    };
  }

  let loaded: ProviderModelList;
  try {
    const servingProviderCachePath = openRouterServingProviderCachePath(
      opts?.projectRoot ?? process.cwd(),
      config.cacheDir
    );
    loaded = await loadProviderModelList({
      config,
      provider: activeProvider,
      xTitle: opts?.xTitle ?? "ai-i18n-tools check-models",
      verifyServingProviders: { scope: "ids", ids: configured },
      ...(opts?.fetchImpl ? { fetchImpl: opts.fetchImpl } : {}),
      ...(servingProviderCachePath
        ? {
            servingProviderCache: {
              path: servingProviderCachePath,
              refresh: opts?.refresh === true,
            },
          }
        : {}),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (e instanceof ProviderModelListError) {
      return {
        ...empty,
        ...(e.catalogUrl ? { catalogUrl: e.catalogUrl } : {}),
        ...(e.zeroDataRetention !== undefined ? { zeroDataRetention: e.zeroDataRetention } : {}),
        error: message,
      };
    }
    return { ...empty, error: message };
  }

  const unservedById = new Map(loaded.unserved.map((item) => [item.id, item] as const));
  const errorsById = new Map(loaded.providerCheckErrors.map((item) => [item.id, item] as const));
  const missing: { id: string }[] = [];
  const expired: { id: string; expirationDate: string }[] = [];
  const unserved: { id: string; resolvedId: string }[] = [];
  const providerCheckErrors: { id: string; message: string }[] = [];
  const ok: { id: string; entry: ProviderModelEntry }[] = [];
  for (const id of configured) {
    const entry = loaded.catalog.get(id);
    if (!entry) {
      missing.push({ id });
      continue;
    }
    const exp = entry.expiration_date;
    if (typeof exp === "string" && isExpirationDatePast(exp)) {
      expired.push({ id, expirationDate: exp });
      continue;
    }
    const unservedItem = unservedById.get(id);
    if (unservedItem) {
      unserved.push(unservedItem);
      continue;
    }
    const providerError = errorsById.get(id);
    if (providerError) {
      providerCheckErrors.push(providerError);
      continue;
    }
    ok.push({ id, entry });
  }

  return {
    activeProvider,
    configured,
    ok,
    missing,
    expired,
    unserved,
    providerCheckErrors,
    catalogUrl: loaded.catalogUrl,
    zeroDataRetention: loaded.zeroDataRetention,
    catalog: withoutUnservedModels(loaded.catalog, loaded.unserved),
  };
}

export async function runCheckModels(
  config: I18nConfig,
  projectRoot = process.cwd(),
  opts?: { refresh?: boolean }
): Promise<RunCheckModelsResult> {
  const status = await loadConfiguredModelCatalogStatus(config, {
    projectRoot,
    refresh: opts?.refresh === true,
  });
  if (status.error) {
    console.error(chalk.red(status.error));
    return { exitCode: 1 };
  }

  const { activeProvider, missing, expired, unserved, providerCheckErrors, ok, configured } =
    status;
  const settings = resolveProviderSettings(activeProvider, config);
  const isOpenRouter = activeProvider === OPENROUTER_PROVIDER_KEY;
  const catalogUrl = status.catalogUrl ?? "";

  const problemCount =
    missing.length + expired.length + unserved.length + providerCheckErrors.length;
  const total = configured.length;

  console.log(
    chalk.bold(
      t('check-models: provider "{{provider}}" — {{count}} configured models', {
        plurals: true,
        provider: activeProvider,
        count: total,
      }) +
        "; " +
        t("{{ok}} ok", { ok: ok.length }) +
        "; " +
        t("{{count}} problems", { plurals: true, count: problemCount }) +
        "."
    )
  );
  console.log();

  if (missing.length > 0) {
    console.log(
      chalk.red.bold(
        settings.zeroDataRetention
          ? t("Not in the Cheaper Inference zero-data-retention catalog")
          : t("Not in {{provider}} models list", { provider: activeProvider })
      )
    );
    for (const m of missing) {
      console.log(chalk.red(`  • ${m.id}`));
    }
    const listModelsCommand = `ai-i18n-tools list-models -P ${activeProvider}`;
    console.log(
      chalk.yellow(
        t("\n  Run {{command}} to see the available models.", {
          command: chalk.cyan(listModelsCommand),
        })
      )
    );
    console.log();
  }

  if (expired.length > 0) {
    console.log(chalk.red.bold(t("Past expiration date (removed or scheduled removal)")));
    for (const e of expired) {
      console.log(chalk.red(`  • ${e.id}`));
      console.log(chalk.gray(`    expiration_date: ${e.expirationDate}`));
    }
    console.log();
  }

  if (unserved.length > 0) {
    console.log(chalk.red.bold(t("Listed in the catalog, but no provider serves it")));
    for (const item of unserved) {
      console.log(chalk.red(`  • ${item.id}`));
      if (item.resolvedId !== item.id) {
        console.log(chalk.gray(t("    resolved id: {{id}}", { id: item.resolvedId })));
      }
    }
    console.log();
  }

  if (providerCheckErrors.length > 0) {
    console.log(chalk.red.bold(t("Could not read which providers serve this model")));
    for (const item of providerCheckErrors) {
      console.log(chalk.red(`  • ${item.id}`));
      console.log(chalk.gray(`    ${item.message}`));
    }
    console.log();
  }

  if (ok.length > 0) {
    const scored = await benchmarkIndexesForCatalog({
      config,
      projectRoot,
      provider: activeProvider,
      catalog: status.catalog,
    });
    for (const warning of scored.warnings) {
      console.log(chalk.yellow(warning));
    }
    if (scored.warnings.length > 0) {
      console.log();
    }
    const showPricing = ok.some(({ entry }) => catalogUsdPerMillionDisplay(entry) !== undefined);
    console.log(
      chalk.green.bold(
        showPricing
          ? t("Valid (in models list) — pricing USD per 1M tokens")
          : t("Valid (in models list)")
      )
    );
    const idW = Math.max(8, ...ok.map((o) => o.id.length));
    for (const { id, entry } of ok) {
      const label = modelDisplayName(entry);
      const name = label.length > 0 ? chalk.gray(` (${label})`) : "";
      const rates = showPricing ? catalogUsdPerMillionDisplay(entry) : undefined;
      console.log(
        formatCatalogModelLine({
          id,
          idWidth: idW,
          indexLabel: formatBenchmarkIndex(scored.indexes.get(id)),
          name,
          ...(showPricing
            ? { rates: { input: rates?.input ?? "—", output: rates?.output ?? "—" } }
            : {}),
        })
      );
    }
    console.log();
  }

  if (isOpenRouter) {
    console.log(
      chalk.gray(t("Source: OpenRouter models directory @ ")) +
        chalk.cyan("https://openrouter.ai/models\n")
    );
  } else {
    console.log(chalk.gray(t("Source: {{catalogUrl}}\n", { catalogUrl })));
  }

  const exitCode = problemCount > 0 ? 1 : 0;
  return { exitCode };
}
