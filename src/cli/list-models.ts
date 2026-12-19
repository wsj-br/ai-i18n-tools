import chalk from "chalk";
import type { I18nConfig } from "../core/types.js";
import { t } from "../i18n/index.js";
import { OPENROUTER_PROVIDER_KEY, resolveActiveProvider } from "../core/llm-providers.js";
import {
  catalogUsdPerMillionDisplay,
  isExpirationDatePast,
  modelDisplayName,
} from "../api/provider-models-catalog.js";
import { benchmarkIndexesForCatalog } from "../core/benchmark-index.js";
import {
  loadProviderModelList,
  type ProviderModelList,
  withoutUnservedModels,
} from "../core/list-provider-models.js";
import { openRouterServingProviderCachePath } from "../core/openrouter-serving-provider-cache.js";
import { formatBenchmarkIndex, formatCatalogModelLine } from "./catalog-model-line.js";

export interface RunListModelsResult {
  exitCode: number;
}

/**
 * List every model the active provider advertises via its OpenAI-compatible `GET /models` endpoint.
 * The active provider follows the resolved config `provider` key, which the global `-P` / `--provider`
 * flag overrides for a single run. Pricing (USD per 1M tokens) is shown only when the provider returns
 * it (OpenRouter per-token rates, or Cheaper Inference catalog rates). Each row also shows the
 * `suggest-models` quality index, or `—` when the row has neither ChrF nor Arena. Keyless
 * providers like Ollama need no API key. For OpenRouter, an id that no provider serves is
 * omitted. Expired rows stay, marked as expired.
 */
export async function runListModels(
  config: I18nConfig,
  projectRoot = process.cwd(),
  opts?: { refresh?: boolean }
): Promise<RunListModelsResult> {
  let activeProvider: string;
  try {
    activeProvider = resolveActiveProvider(config);
  } catch (e) {
    console.error(chalk.red(e instanceof Error ? e.message : String(e)));
    return { exitCode: 1 };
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
      xTitle: "ai-i18n-tools list-models",
      verifyServingProviders: { scope: "catalog" },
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
    console.error(chalk.red(e instanceof Error ? e.message : String(e)));
    return { exitCode: 1 };
  }

  const isOpenRouter = activeProvider === OPENROUTER_PROVIDER_KEY;
  const catalogUrl = loaded.catalogUrl;
  const entries = withoutUnservedModels(loaded.catalog, loaded.unserved).sort((a, b) =>
    a.id.localeCompare(b.id)
  );

  console.log(
    chalk.bold(
      t('list-models: provider "{{provider}}" — {{count}} models available.', {
        plurals: true,
        provider: activeProvider,
        count: entries.length,
      })
    )
  );
  console.log();
  if (loaded.zeroDataRetention) {
    console.log(chalk.gray(t("Zero-data-retention catalog (GET /models?zdr=true).")));
    console.log();
  }

  if (entries.length === 0) {
    console.log(chalk.yellow(t("No models returned by the provider.")));
    console.log();
  } else {
    const scored = await benchmarkIndexesForCatalog({
      config,
      projectRoot,
      provider: activeProvider,
      catalog: entries,
    });
    for (const warning of scored.warnings) {
      console.log(chalk.yellow(warning));
    }
    if (scored.warnings.length > 0) {
      console.log();
    }
    const showPricing = entries.some((entry) => catalogUsdPerMillionDisplay(entry) !== undefined);
    if (showPricing) {
      console.log(chalk.green.bold(t("Available models — pricing USD per 1M tokens")));
    } else {
      console.log(chalk.green.bold(t("Available models")));
    }

    const idW = Math.max(8, ...entries.map((e) => e.id.length));
    for (const entry of entries) {
      const expired =
        typeof entry.expiration_date === "string" && isExpirationDatePast(entry.expiration_date);
      const label = modelDisplayName(entry);
      const name = label.length > 0 ? chalk.gray(` (${label})`) : "";
      const expiredTag = expired ? chalk.red(t(" [expired]")) : "";
      const rates = showPricing ? catalogUsdPerMillionDisplay(entry) : undefined;
      console.log(
        formatCatalogModelLine({
          id: entry.id,
          idWidth: idW,
          indexLabel: formatBenchmarkIndex(scored.indexes.get(entry.id)),
          name,
          trailing: expiredTag,
          ...(showPricing
            ? { rates: { input: rates?.input ?? "—", output: rates?.output ?? "—" } }
            : {}),
        })
      );
    }
    console.log();
  }

  if (loaded.providerCheckErrors.length > 0) {
    console.log(
      chalk.yellow(
        t("Could not check serving providers for {{count}} models; they stay in the list.", {
          plurals: true,
          count: loaded.providerCheckErrors.length,
        })
      )
    );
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

  return { exitCode: 0 };
}
