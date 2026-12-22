import fs from "fs";
import path from "path";
import chalk from "chalk";
import type { I18nConfig, JsonBlock } from "../core/types.js";
import { jsonBlockFileTrackingKey } from "../core/doc-file-tracking.js";
import { resolveUiGlossaryPaths } from "../core/ui-blocks.js";
import { resolveContentPathEntries } from "../core/resolve-content-paths.js";
import {
  localePathPlaceholders,
  normalizeLocale,
  translationScriptIssue,
} from "../core/locale-utils.js";
import { resolveLocalesForJson } from "../core/ui-languages.js";
import { NestedJsonExtractor } from "../extractors/nested-json-extractor.js";
import { TranslationCache } from "../core/cache.js";
import { Glossary } from "../glossary/glossary.js";
import {
  computeGuidanceFingerprint,
  loadTranslationContextFromConfig,
  translationContextClientOpts,
} from "../glossary/translation-context.js";
import { LlmClient } from "../api/llm-client.js";
import { createFilteredLlmClient } from "./llm-client-factory.js";
import { prepareTranslationModelsForRun } from "./openrouter-catalog-model-filter.js";
import { usageRecorderForCache } from "../core/usage-recorder.js";
import { hashFileContent, translatedOutputIsCurrent, writeAtomicUtf8 } from "./helpers.js";
import type { Segment } from "../core/types.js";
import {
  cachedPlaceholderQualityIssue,
  protectSegmentForTranslation,
  translatePromptFormatToResponseFormat,
  translateSegmentsBatched,
  translationFailureLogDir,
  type DocSegmentTranslation,
  type TranslateRunOptions,
  type TranslateTotals,
} from "./doc-translate.js";
import { llmClientDebugFailedOpts } from "./translation-failure-log.js";
import {
  emptyTranslateTotals,
  mergeTranslateTotals,
  printTranslationRunSummary,
  recordTranslateTotals,
} from "./translate-summary.js";
import {
  bindRunInterruptScope,
  interruptErrorFromSignal,
  isRunInterruptedError,
} from "../utils/run-interrupt.js";
import { t } from "../i18n/index.js";
import {
  getProgressSession,
  phaseResultFromTotals,
  reportFileDone,
  reportFileSkipped,
  reportFileStart,
} from "./progress-display.js";
import { printHeading, printRunHeader, printWarn } from "./format.js";

export function expandJsonBlockOutputPath(
  template: string,
  projectRoot: string,
  locale: string,
  relSourcePath: string
): string {
  const posixRel = relSourcePath.replace(/\\/g, "/");
  const basename = path.posix.basename(posixRel);
  const stem = basename.replace(/\.[^.]+$/, "") || basename;
  const extension = path.posix.extname(basename);
  const relativeToSourceRoot = posixRel;
  const localeVars = localePathPlaceholders(locale);
  const vars: Record<string, string> = {
    ...localeVars,
    stem,
    basename,
    extension,
    relativeToSourceRoot,
  };
  let out = template;
  for (const [key, val] of Object.entries(vars)) {
    out = out.split(`{${key}}`).join(val);
  }
  return path.isAbsolute(out) ? out : path.join(projectRoot, out);
}

function timestamp(): string {
  const d = new Date();
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
}

export async function translateNestedJsonFile(
  config: I18nConfig,
  block: JsonBlock,
  blockIndex: number,
  projectRoot: string,
  locale: string,
  relSourcePath: string,
  opts: TranslateRunOptions & { cache?: TranslationCache }
): Promise<{ skipped: boolean; totals: TranslateTotals }> {
  const totals = emptyTranslateTotals();
  const absSource = path.resolve(projectRoot, relSourcePath);
  const content = fs.readFileSync(absSource, "utf8");
  const fileHash = hashFileContent(content);
  const sourceFileMtime = fs.statSync(absSource).mtime.toISOString();
  const outPath = expandJsonBlockOutputPath(
    block.outputPathTemplate,
    projectRoot,
    locale,
    relSourcePath
  );
  const trackingKey = jsonBlockFileTrackingKey(blockIndex, relSourcePath);
  const cache = opts.cache;
  const glossaryUi = resolveUiGlossaryPaths(config, projectRoot);
  const glossaryUser = config.glossary?.userGlossary
    ? path.join(projectRoot, config.glossary.userGlossary)
    : undefined;
  const glossary = new Glossary(glossaryUi, glossaryUser, [locale], {
    labelCheckSkips: config.glossary?.labelCheckSkips,
    quiet: Boolean(opts.suppressRunHeader),
  });
  const promptContextHash = computeGuidanceFingerprint(
    glossary,
    locale,
    opts.translationContextFingerprint ?? ""
  );

  if (opts.force && cache && !opts.noCache) {
    cache.clearFile(trackingKey, locale);
  }

  const cachedMatches =
    cache && !opts.noCache
      ? cache.fileTrackingMatches(trackingKey, locale, fileHash, promptContextHash)
      : false;
  if (
    !opts.force &&
    !opts.forceUpdate &&
    cache &&
    !opts.noCache &&
    cachedMatches &&
    !opts.checkCache &&
    translatedOutputIsCurrent(outPath, sourceFileMtime)
  ) {
    reportFileSkipped(
      locale,
      relSourcePath,
      opts.verbose,
      opts.verbose
        ? chalk.gray(
            t("{{time}} - {{locale}}  {{path}} (json, unchanged)", {
              time: timestamp(),
              locale,
              path: relSourcePath,
            })
          )
        : undefined
    );
    totals.filesSkipped = 1;
    totals.filesProcessed = 0;
    return { skipped: true, totals };
  }

  const jx = new NestedJsonExtractor();
  const segments = jx.extract(content, relSourcePath, block.keyPolicy);
  const translatableCount = segments.filter((s) => s.translatable).length;
  let segmentsCached = 0;
  reportFileStart(
    {
      locale,
      path: relSourcePath,
      total: segments.length,
      translatable: translatableCount,
    },
    chalk.yellow(
      t(
        "{{locale}} {{path}} (nested-json): {{count}} segments ({{translatableCount}} translatable)",
        {
          plurals: true,
          locale,
          path: relSourcePath,
          count: segments.length,
          translatableCount,
        }
      )
    )
  );

  const translations = new Map<string, DocSegmentTranslation>();
  const placeholderById = new Map<
    string,
    ReturnType<typeof protectSegmentForTranslation>["state"]
  >();
  const toBatch: Segment[] = [];
  const originalContentByHash = new Map<string, string>();
  const segmentIndicesInDoc: number[] = [];
  let client: LlmClient | null = null;
  if (!opts.dryRun) {
    client = await createFilteredLlmClient(config, locale, {
      projectRoot,
      ...llmClientDebugFailedOpts(opts, config.cacheDir),
      ...translationContextClientOpts(opts.translationContextText ?? ""),
      onApiCall: usageRecorderForCache(cache, "translate-json", locale),
    });
  }

  for (let i = 0; i < segments.length; i++) {
    const s = segments[i]!;
    if (!s.translatable) {
      continue;
    }
    if (!opts.force && cache && !opts.noCache) {
      const hit = cache.getSegment(s.hash, locale, relSourcePath, undefined, promptContextHash);
      if (
        hit &&
        translationScriptIssue(hit, locale, s.content) === null &&
        cachedPlaceholderQualityIssue(s.content, hit, { htmlTags: false }) === null
      ) {
        translations.set(s.hash, { text: hit });
        segmentsCached++;
        continue;
      }
    }
    const { text: protectedText, state } = protectSegmentForTranslation(
      s.content,
      glossary,
      locale,
      false
    );
    placeholderById.set(s.id, state);
    originalContentByHash.set(s.hash, s.content);
    toBatch.push({ ...s, content: protectedText });
    segmentIndicesInDoc.push(i);
  }

  const { map, inTok, outTok, cost, segmentValidationFailures, individualSegmentTranslations } =
    await translateSegmentsBatched(
      toBatch,
      placeholderById,
      originalContentByHash,
      locale,
      glossary,
      client,
      opts.dryRun,
      opts.verbose,
      config.batchSize ?? 20,
      config.maxBatchChars ?? 4096,
      "json",
      opts.batchConcurrency ?? config.batchConcurrency ?? 4,
      translatePromptFormatToResponseFormat(opts.promptFormat),
      {
        relativePath: relSourcePath,
        totalSegments: segments.length,
        segmentIndicesInDoc,
      },
      translationFailureLogDir(opts, config.cacheDir),
      undefined,
      { filepath: relSourcePath },
      undefined,
      opts.abortSignal
    );

  for (const [h, tr] of map) {
    translations.set(h, tr);
  }

  totals.inputTokens += inTok;
  totals.outputTokens += outTok;
  totals.costUsd = (totals.costUsd ?? 0) + cost;
  totals.segmentValidationFailures =
    (totals.segmentValidationFailures ?? 0) + segmentValidationFailures;
  totals.individualSegmentTranslations =
    (totals.individualSegmentTranslations ?? 0) + individualSegmentTranslations;
  totals.segmentsCached = segmentsCached;
  totals.segmentsTranslated = translatableCount - segmentsCached;
  totals.filesProcessed = 1;

  const output = jx.reassemble(segments, translations);
  if (!opts.dryRun) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    writeAtomicUtf8(outPath, output);
    if (cache && !opts.noCache) {
      cache.setFileStatus(trackingKey, locale, fileHash, promptContextHash);
      for (const s of segments) {
        if (!s.translatable) {
          continue;
        }
        const entry = translations.get(s.hash);
        if (entry?.modelUsed) {
          cache.setSegment(
            s.hash,
            locale,
            s.content,
            entry.text,
            entry.modelUsed,
            relSourcePath,
            null,
            promptContextHash
          );
        }
      }
    }
    reportFileDone(
      {
        locale,
        path: relSourcePath,
        cached: segmentsCached,
        translated: translatableCount - segmentsCached,
      },
      chalk.green(
        t("   ✓ {{locale}} → {{path}}", {
          locale,
          path: path.relative(projectRoot, outPath),
        })
      )
    );
    totals.filesWritten = 1;
  } else {
    reportFileDone({
      locale,
      path: relSourcePath,
      cached: segmentsCached,
      translated: translatableCount - segmentsCached,
    });
  }

  return { skipped: false, totals };
}

export async function runTranslateJson(
  config: I18nConfig,
  projectRoot: string,
  opts: TranslateRunOptions
): Promise<TranslateTotals> {
  if (!config.features.translateJson) {
    throw new Error(t("Enable features.translateJson in config"));
  }
  await prepareTranslationModelsForRun(config, projectRoot);
  const locales = opts.locales?.length
    ? opts.locales
    : resolveLocalesForJson(config, projectRoot, null);
  const src = normalizeLocale(config.sourceLocale);
  const targets = locales.filter((l) => normalizeLocale(l) !== src);
  if (targets.length === 0) {
    printWarn(t("No target locales for translate-json."));
    return emptyTranslateTotals();
  }

  const { opts: boundOpts, scope: interruptScope } = bindRunInterruptScope(opts);
  opts = boundOpts;

  const cacheDir = path.join(projectRoot, config.cacheDir);
  const cache = opts.noCache ? undefined : new TranslationCache(cacheDir);
  const translationContext = loadTranslationContextFromConfig(config, projectRoot);
  opts = {
    ...opts,
    translationContextText: translationContext.text,
    translationContextFingerprint: translationContext.fingerprint,
  };
  const wallStart = Date.now();
  const sum = emptyTranslateTotals();

  try {
    let jsonSourceFiles = 0;
    for (const block of config.json) {
      jsonSourceFiles += resolveContentPathEntries(block.contentPaths, {
        projectRoot,
        extensions: [".json"],
      }).length;
    }
    if (!opts.suppressRunHeader) {
      printRunHeader({
        command: t("translate-json"),
        dryRun: Boolean(opts.dryRun),
      });
    }
    if (jsonSourceFiles === 0) {
      getProgressSession()?.beginPhase(t("JSON"), {
        id: "json",
        total: 0,
        unit: t("targets"),
      });
      getProgressSession()?.endPhase(
        phaseResultFromTotals(sum, { dryRun: Boolean(opts.dryRun), total: 0 })
      );
    }
    for (let bi = 0; bi < config.json.length; bi++) {
      if (opts.abortSignal?.aborted) {
        throw interruptErrorFromSignal(opts.abortSignal);
      }
      const block = config.json[bi]!;
      const files = resolveContentPathEntries(block.contentPaths, {
        projectRoot,
        extensions: [".json"],
      });
      if (files.length === 0) {
        continue;
      }
      const desc = typeof block.description === "string" ? block.description.trim() : "";
      const phaseTitle = desc ? t("JSON: {{desc}}", { desc }) : t("JSON {{index}}", { index: bi });
      if (!getProgressSession()) {
        printHeading(
          t("JSON {{index}}{{desc}}: {{count}} files", {
            plurals: true,
            index: bi,
            desc: desc ? ` — ${desc}` : "",
            count: files.length,
          })
        );
      }
      getProgressSession()?.beginPhase(phaseTitle, {
        id: `json:${bi}`,
        total: files.length * targets.length,
        unit: t("targets"),
      });
      const blockSum = emptyTranslateTotals();
      for (const locale of targets) {
        for (const rel of files) {
          if (opts.abortSignal?.aborted) {
            throw interruptErrorFromSignal(opts.abortSignal);
          }
          const { skipped, totals } = await translateNestedJsonFile(
            config,
            block,
            bi,
            projectRoot,
            locale,
            rel,
            {
              ...opts,
              cache,
            }
          );
          mergeTranslateTotals(sum, totals, skipped);
          mergeTranslateTotals(blockSum, totals, skipped);
        }
      }
      getProgressSession()?.endPhase(
        phaseResultFromTotals(blockSum, {
          dryRun: Boolean(opts.dryRun),
          total: files.length * targets.length,
        })
      );
    }
    recordTranslateTotals(opts.totalsSink, sum);
    if (!opts.suppressRunSummary) {
      printTranslationRunSummary(opts, sum, Date.now() - wallStart, "success", {
        success: t("JSON translation complete"),
        interrupted: t(
          "JSON translation interrupted; partial summary (tokens and cost reflect API work completed before the interrupt)."
        ),
      });
    }
    return sum;
  } catch (e) {
    if (isRunInterruptedError(e) || opts.abortSignal?.aborted) {
      getProgressSession()?.interruptPhase();
      recordTranslateTotals(opts.totalsSink, sum);
      if (!opts.suppressRunSummary) {
        printTranslationRunSummary(opts, sum, Date.now() - wallStart, "interrupted", {
          success: t("JSON translation complete"),
          interrupted: t(
            "JSON translation interrupted; partial summary (tokens and cost reflect API work completed before the interrupt)."
          ),
        });
      }
      throw isRunInterruptedError(e) ? e : interruptErrorFromSignal(opts.abortSignal!);
    }
    getProgressSession()?.failPhase(e);
    recordTranslateTotals(opts.totalsSink, sum);
    throw e;
  } finally {
    interruptScope.dispose();
    cache?.close();
  }
}
