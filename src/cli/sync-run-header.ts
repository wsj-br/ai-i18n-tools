import path from "path";
import {
  dedupeOrderedModelIds,
  resolveTranslationModels,
  resolveTranslationModelsForLocale,
  resolveUITranslationModels,
  toDocTranslateConfig,
} from "../core/config.js";
import {
  localeModelsMapForProvider,
  safeResolveActiveProvider,
  uiModelsForProvider,
} from "../core/llm-providers.js";
import { describeEmphasisPlaceholdersPolicy } from "../core/markdown-emphasis-defaults.js";
import { normalizeLocale } from "../core/locale-utils.js";
import type { I18nConfig } from "../core/types.js";
import { configHasJsonWork, configHasUiWork, resolveUiGlossaryPaths } from "../core/ui-blocks.js";
import { Glossary } from "../glossary/glossary.js";
import { loadTranslationContextFromConfig } from "../glossary/translation-context.js";
import { t } from "../i18n/index.js";
import type { TranslateRunOptions } from "./doc-translate.js";
import {
  localeModelRowsForRun,
  printDetail,
  printRunHeader,
  printTranslationModelSummary,
} from "./format.js";

export interface SyncRunHeaderOptions {
  config: I18nConfig;
  projectRoot: string;
  uiLocales: string[];
  svgLocales: string[];
  translateOpts: TranslateRunOptions;
  noUi: boolean;
  noSvg: boolean;
  noDocs: boolean;
  noJson: boolean;
}

function uniqueLocales(locales: readonly string[]): string[] {
  return [...new Set(locales.map((locale) => normalizeLocale(locale)))];
}

/** One shared provider / model / concurrency banner for the whole `sync` run. */
export function printSyncRunHeader(opts: SyncRunHeaderOptions): void {
  const { config, projectRoot, translateOpts } = opts;
  const runUi = Boolean(
    config.features.translateUIStrings && configHasUiWork(config) && !opts.noUi
  );
  const runSvg = Boolean(config.features.translateSVG && config.svg && !opts.noSvg);
  const runDocs = Boolean(!opts.noDocs && config.features.translateDocs);
  const runJson = Boolean(
    !opts.noJson && config.features.translateJson && configHasJsonWork(config)
  );
  if (!runUi && !runSvg && !runDocs && !runJson) {
    return;
  }

  const provider = safeResolveActiveProvider(config);
  const docsLocales = uniqueLocales(translateOpts.locales);
  const uiLocales = uniqueLocales(opts.uiLocales);
  const svgLocales = uniqueLocales(opts.svgLocales);
  const headerLocales = uniqueLocales([
    ...(runUi ? uiLocales : []),
    ...(runSvg ? svgLocales : []),
    ...(runDocs || runJson ? docsLocales : []),
  ]);

  const defaultModels = dedupeOrderedModelIds(
    ...(headerLocales.length > 0
      ? headerLocales.map((locale) => resolveTranslationModelsForLocale(config, locale))
      : [resolveTranslationModels(config)])
  );
  const uiModels =
    runUi && provider !== undefined
      ? dedupeOrderedModelIds(
          ...uiLocales.map((locale) => resolveUITranslationModels(config, locale))
        )
      : [];

  const scope = [
    runUi ? t("UI") : "",
    runSvg ? t("SVG") : "",
    runDocs ? t("Docs") : "",
    runJson ? t("JSON") : "",
  ]
    .filter((part) => part.length > 0)
    .join(", ");
  console.log("");
  printRunHeader({
    command: t("Sync"),
    scope,
    dryRun: Boolean(translateOpts.dryRun),
  });
  printTranslationModelSummary({
    resolvedModels: runUi && !runDocs && !runSvg && !runJson ? uiModels : defaultModels,
    provider,
    uiModels: runUi && provider !== undefined ? uiModelsForProvider(config, provider) : undefined,
    localeModels:
      provider !== undefined
        ? localeModelRowsForRun(localeModelsMapForProvider(config, provider), headerLocales)
        : undefined,
  });

  const glossaryUser = config.glossary?.userGlossary
    ? path.join(projectRoot, config.glossary.userGlossary)
    : undefined;
  const glossaryUi =
    runDocs || runSvg || runJson ? resolveUiGlossaryPaths(config, projectRoot) : undefined;
  const glossary = new Glossary(glossaryUi, glossaryUser, headerLocales, {
    labelCheckSkips: config.glossary?.labelCheckSkips,
  });
  printDetail(t("Glossary terms:"), `${glossary.size}`);

  if (runDocs || runJson) {
    const translationContext = loadTranslationContextFromConfig(config, projectRoot);
    if (translationContext.loadedPaths.length > 0) {
      printDetail(
        t("Translation context:"),
        t("{{count}} files", {
          plurals: true,
          count: translationContext.loadedPaths.length,
        }) +
          ", " +
          t("{{count}} characters", {
            plurals: true,
            count: translationContext.text.length,
          })
      );
    }
  }

  if (translateOpts.logPath) {
    printDetail(t("Output log:"), translateOpts.logPath);
  }

  if (runUi) {
    const uiBatchLimit = Math.max(1, Math.floor(config.uiBatchConcurrency ?? 2));
    const parallelLimit = Math.max(
      1,
      Math.floor(translateOpts.concurrency ?? config.concurrency ?? 4)
    );
    printDetail(t("Parallel UI batches per locale:"), `${uiBatchLimit}`);
    if (uiLocales.length > 1) {
      printDetail(
        t("Parallel translations:"),
        t("up to {{count}}", { count: Math.min(parallelLimit, uiLocales.length) })
      );
    }
  }

  if (runDocs || runSvg || runJson) {
    const localeConcurrency = Math.max(
      1,
      Math.floor(translateOpts.concurrency ?? config.concurrency ?? 3)
    );
    const batchConcurrency = Math.max(
      1,
      Math.floor(translateOpts.batchConcurrency ?? config.batchConcurrency ?? 4)
    );
    printDetail(t("Locale concurrency:"), `${localeConcurrency}`);
    if (runDocs) {
      const fileConcurrency = Math.max(
        1,
        Math.floor(translateOpts.fileConcurrency ?? config.fileConcurrency ?? 1)
      );
      printDetail(t("File concurrency per locale:"), `${fileConcurrency}`);
    }
    printDetail(t("Parallel API calls per file:"), `${batchConcurrency}`);
    if (runDocs || runJson) {
      printDetail(t("Batch prompt format:"), `${translateOpts.promptFormat ?? "json-array"}`);
    }
    if (runDocs) {
      const policies = [
        ...new Set(
          config.docs.map((block) =>
            describeEmphasisPlaceholdersPolicy(
              toDocTranslateConfig(config, block).doc,
              translateOpts
            )
          )
        ),
      ];
      printDetail(t("Markdown emphasis placeholders:"), policies.join("; "));
    }
  }

  console.log("");
}
