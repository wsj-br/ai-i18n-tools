import fs from "fs";
import path from "path";
import matter from "@11ty/gray-matter";
const matterStringify = matter.stringify;
import chalk from "chalk";
import { t } from "../i18n/index.js";
import { resolveUiGlossaryPaths } from "../core/ui-blocks.js";
import type {
  DocSegmentTranslation,
  DocBlock,
  I18nConfig,
  I18nDocTranslateConfig,
  Segment,
  TranslationFailureInsert,
} from "../core/types.js";
import { segmentSplittingSchema } from "../core/types.js";
import { segmentTranslationText } from "../core/types.js";

export type { DocSegmentTranslation };
import { documentationFileTrackingKey } from "../core/doc-file-tracking.js";
import { BatchTranslationError } from "../core/types.js";
import { matchesDocsOutputStylePreset } from "../core/docs-output-normalize.js";
import {
  timestamp,
  formatElapsedMmSs,
  printTranslationModelSummary,
  localeModelRowsForRun,
  printDetail,
  printHeading,
  printRunHeader,
} from "./format.js";
import { phaseResultFromTotals } from "./progress-display.js";
import {
  mergeTranslateTotals,
  printTranslationRunSummary,
  recordTranslateTotals,
  type TranslateTotalsSink,
} from "./translate-summary.js";
import {
  getProgressSession,
  reportBatchProgress,
  reportFileDone,
  reportFileFail,
  reportFileRetry,
  reportFileSkipped,
  reportFileStart,
  ttyProgressActive,
} from "./progress-display.js";
import { TranslationCache } from "../core/cache.js";
import { MarkdownExtractor } from "../extractors/markdown-extractor.js";
import {
  AstroTemplateExtractor,
  computeImportDepthDelta,
} from "../extractors/astro-template-extractor.js";
import { HtmlTemplateExtractor } from "../extractors/html-template-extractor.js";
import type { MarkdownExtractOptions } from "../extractors/markdown-extractor.js";
import { JsonExtractor } from "../extractors/json-extractor.js";
import { SvgExtractor } from "../extractors/svg-extractor.js";
import { PlaceholderHandler } from "../processors/placeholder-handler.js";
import type { ExpressionProtectionOptions } from "../processors/expression-attribute-protection.js";
import {
  protectGlossaryForcedTerms,
  restoreGlossaryForcedTerms,
} from "../processors/glossary-force-placeholders.js";
import {
  canonicalizeGeneratedBraceTokens,
  quarantineReservedBraceLiterals,
  restoreReservedBraceLiterals,
} from "../processors/reserved-brace-literals.js";
import { splitTranslatableIntoBatches } from "../processors/batch-processor.js";
import {
  Glossary,
  glossaryCacheMissErrors,
  unknownLabelCheckSkipLocales,
  type LockedUiLabelIssue,
} from "../glossary/glossary.js";
import {
  GlossaryWarningCollector,
  glossaryWarningSummaryLines,
  renderGlossaryReviewPrompt,
  type GlossaryReviewItem,
} from "../glossary/glossary-review-report.js";
import {
  filterAcknowledgedLabelIssues,
  findActiveCorrection,
  glossaryReviewOutputNeedsRefresh,
} from "../glossary/glossary-review-service.js";
import {
  glossaryReviewStorePath,
  readGlossaryReviewStore,
  type GlossaryReviewStoreFile,
} from "../glossary/glossary-review-store.js";
import {
  computeGuidanceFingerprint,
  loadTranslationContextFromConfig,
  translationContextClientOpts,
} from "../glossary/translation-context.js";
import { LlmClient } from "../api/llm-client.js";
import {
  dedupeOrderedModelIds,
  normalizeLocale,
  resolveTranslationModelsForLocale,
  translationScriptIssue,
} from "../core/config.js";
import { safeResolveActiveProvider, localeModelsMapForProvider } from "../core/llm-providers.js";
import { createFilteredLlmClient } from "./llm-client-factory.js";
import { prepareTranslationModelsForRun } from "./openrouter-catalog-model-filter.js";
import { usageRecorderForCache } from "../core/usage-recorder.js";
import {
  buildTranslationCheckSnapshot,
  validateDocTranslatePair,
  validatePlaceholderTranslatePair,
  validateTranslation,
  type TranslationCheckSnapshot,
} from "../processors/validator.js";
import {
  collectPostRestorePlaceholderErrors,
  collectPreRestorePlaceholderErrors,
  compareHtmlTagKindSequences,
} from "../processors/placeholder-integrity.js";
import { rewriteHtmlLinks } from "../processors/html-link-rewrite.js";
import {
  applyHtmlMarkerBlocks,
  defaultHreflang,
  defaultLanguageList,
  type HtmlHreflangConfig,
  type HtmlLanguageListConfig,
} from "../processors/html-marker-blocks.js";
import { getTextDirection } from "../runtime/i18next-helpers.js";
import {
  computeFlatLinkRewritePrefixes,
  computePerFileDepthPrefix,
  markdownPathsForFlatLinkRewrite,
  normalizeMarkdownRelPath,
  rewriteDocLinksForFlatOutput,
} from "../processors/flat-link-rewrite.js";
import {
  shouldRewriteFlatMarkdownLinks,
  shouldRewriteFumadocsLinks,
  shouldRewriteNextraLinks,
  shouldRewriteVitepressLinks,
  fumadocsLinkNormalizeContext,
  nextraLinkNormalizeContext,
  vitepressLinkNormalizeContext,
} from "../core/output-paths.js";
import { normalizeFumadocsDocLinks } from "../processors/fumadocs-link-normalize.js";
import { normalizeNextraDocLinks } from "../processors/nextra-link-normalize.js";
import {
  normalizeVitepressDocLinks,
  normalizeVitepressFrontmatterLinks,
} from "../processors/vitepress-link-normalize.js";
import {
  applyMarkdownLanguageListPostProcessing,
  applyMarkdownPostProcessing,
} from "../processors/doc-postprocess.js";
import {
  resolveSvgAssetOutputPath,
  svgAssetCacheFilepath,
  svgTranslationFilepathMetadata,
} from "../core/svg-asset-paths.js";
import {
  ensureDirForFile,
  hashFileContent,
  resolveTranslatedOutputPath,
  translatedOutputIsCurrent,
  writeAtomicUtf8,
} from "./helpers.js";
import {
  llmClientDebugFailedOpts,
  translationFailureLogDir,
  warnTranslationFailureLogPath,
  writeTranslationDebugLog,
  writeTranslationFailureLog,
} from "./translation-failure-log.js";

export { translationFailureLogDir } from "./translation-failure-log.js";
import { collectFilesByExtension } from "./file-utils.js";
import type {
  DocumentBatchResponseFormat,
  DocumentPromptContentType,
} from "../core/prompt-builder.js";
import {
  runMapWithConcurrency,
  AsyncSemaphore,
  AsyncMutex,
  yieldToEventLoop,
} from "../utils/concurrency.js";
import {
  bindRunInterruptScope,
  interruptErrorFromSignal,
  isRunInterruptedError,
  runInterruptedExitCode,
  throwIfAbortSignal,
} from "../utils/run-interrupt.js";
import { FileContentCache } from "./file-content-cache.js";
import { collectNextraMetaFiles, translateNextraMetaFiles } from "./nextra-meta-translate.js";
import { translateNextraDictionary } from "./nextra-dictionary-translate.js";
import {
  bootstrapVitepressThemeCatalog,
  runVitepressThemeShell,
} from "./vitepress-theme-catalog.js";
import { collectFumadocsMetaFiles, translateFumadocsMetaFiles } from "./fumadocs-meta-translate.js";
import { bootstrapFumadocsUiCatalog, runFumadocsUiShell } from "./fumadocs-ui-catalog.js";
import {
  describeEmphasisPlaceholdersPolicy,
  resolveMarkdownEmphasisPlaceholders,
} from "../core/markdown-emphasis-defaults.js";
import {
  collectMalformedAdmonitionRows,
  collectMarkdownIssuesForSegment,
} from "../processors/markdown-source-diagnostics.js";
import type { MarkdownSourceIssueInsert } from "../core/types.js";
import {
  translateOneSegmentWithQualityRetry,
  type DocQualityLogWriter,
} from "./doc-translate-quality-retry.js";

/** Same segment-extraction options as `translate-docs` for one documentation block. */
export function buildMarkdownExtractOpts(doc: DocBlock): MarkdownExtractOptions {
  const langListCfg = doc.docsOutput.postProcessing?.languageListBlock;
  const splitCfg = segmentSplittingSchema.parse(doc.segmentSplitting ?? {});
  return {
    ...(langListCfg ? { languageListBlock: langListCfg } : {}),
    ...(splitCfg.enabled ? { segmentSplitting: splitCfg } : {}),
    translateFrontmatterFields: doc.translateFrontmatterFields,
  };
}

/** Batch segment prompt/response shape for `translate-docs --prompt-format`. */
export type TranslatePromptFormat = "xml" | "json-array" | "json-object";

export function translatePromptFormatToResponseFormat(
  fmt: TranslatePromptFormat | undefined
): DocumentBatchResponseFormat {
  if (fmt === "json-array") {
    return "json-array";
  }
  if (fmt === "json-object") {
    return "json-object";
  }
  if (fmt === "xml") {
    return "xml-tags";
  }
  return "json-array";
}

export interface TranslateRunOptions {
  cwd: string;
  locales: string[];
  dryRun: boolean;
  force: boolean;
  /**
   * Re-run each file even when file hash matches tracking + output exists; segment cache still applies (unlike `force`).
   */
  forceUpdate: boolean;
  /**
   * When true, bypass file-level skip for locales with an expected writing system so cached
   * segments are re-validated (and wrong-script rows retranslated). Independent of `force` /
   * `forceUpdate`. Locales without an enforced script still skip when tracking matches.
   */
  checkCache?: boolean;
  /**
   * Re-translate markdown segments whose cache row is flagged with a glossary label warning.
   * Unflagged rows stay cached. A flagged row whose label check now passes is kept and unflagged.
   */
  recheckGlossaryWarnings?: boolean;
  /** Filled by `runTranslate` so markdown retries can record soft glossary-label accepts. */
  glossaryWarningCollector?: GlossaryWarningCollector;
  /** Project config path; used to load `glossary-review.json`. */
  configPath?: string;
  /** Loaded review decisions for this run. */
  glossaryReviewStore?: GlossaryReviewStoreFile;
  /** When true, the caller prints the project-wide glossary review summary. */
  deferGlossaryReviewSummary?: boolean;
  /** When set, run-level warnings are also copied here for the overall summary. */
  runSummaryWarnings?: string[];
  /** Skip this run's completion summary so the caller can print one overall summary. */
  suppressRunSummary?: boolean;
  /** Latest totals for this run, including interrupt and failure. */
  totalsSink?: TranslateTotalsSink;
  /** Skip the per-workflow provider/model/concurrency banner; `sync` prints one shared header. */
  suppressRunHeader?: boolean;
  /** Skip the per-block translating headline when the caller already printed a block heading. */
  suppressPhaseHeading?: boolean;
  noCache: boolean;
  verbose: boolean;
  pathFilter?: string;
  typeFilter?: "markdown" | "json" | "astro" | "html";
  jsonOnly?: boolean;
  noJson?: boolean;
  /** Path to the active log file (printed in the header block). */
  logPath?: string;
  /**
   * Max parallel target locales (CLI `-j`). Effective default set in `runTranslate` from config (3).
   */
  concurrency?: number;
  /**
   * Max parallel batch API calls per file (CLI `-b`). Effective default set in `runTranslate` from config (4).
   */
  batchConcurrency?: number;
  /** Internal: serialize SQLite cache access when multiple locales run in parallel. */
  cacheMutex?: AsyncMutex;
  /** Which `documentations` block index (namespaces file_tracking keys in the shared cache). */
  documentationBlockIndex?: number;
  /**
   * Batch segment prompt/response shape (`translate-docs --prompt-format`).
   * Default `json-array`; `xml` uses &lt;seg&gt;/&lt;t&gt;; `json-object` matches {@link buildDocumentBatchPrompt} JSON object mode.
   */
  promptFormat?: TranslatePromptFormat;
  /**
   * Set when `translate-docs` / `sync` passes `--emphasis-placeholders` (mask emphasis for all locales unless
   * `docs[].emphasisPlaceholders` overrides).
   */
  emphasisPlaceholdersCli?: boolean;
  /**
   * Set when `translate-docs` / `sync` passes `--no-emphasis-placeholders`.
   */
  noEmphasisPlaceholdersCli?: boolean;
  /**
   * When true, write per-failure debug logs (`*-FAILED-TRANSLATION_*.log`) under cacheDir.
   * Default: off.
   */
  debugFailed?: boolean;
  /**
   * Max concurrent files processed within a single locale.
   * When > 1, files within the same locale are processed in parallel using AsyncSemaphore.
   * Default: 1 (sequential processing).
   */
  fileConcurrency?: number;
  /** When aborted (Ctrl+C), cooperative workers stop claiming new work. */
  abortSignal?: AbortSignal;
  /** Loaded project translation context (system prompt). */
  translationContextText?: string;
  /** Fingerprint of project context files (not locale-specific). */
  translationContextFingerprint?: string;
}

export interface TranslateTotals {
  filesWritten: number;
  filesSkipped: number;
  /** Files that ran translation (not file-level skipped); includes dry-run. */
  filesProcessed?: number;
  inputTokens: number;
  outputTokens: number;
  costUsd?: number;
  /** Translatable segments resolved from SQLite cache (per file or summed in `runTranslate`). */
  segmentsCached?: number;
  /** Translatable segments translated via API (or dry-run) this run. */
  segmentsTranslated?: number;
  /** Segment translations that failed quality validation at least once before success (markdown batch + per-segment retries). */
  segmentValidationFailures?: number;
  /** Count of single-segment API calls (`translateDocumentSegment`), including batch fallbacks and markdown quality retries. */
  individualSegmentTranslations?: number;
  /** Markdown segments recovered via progressive split after AST validation failure. */
  segmentQualitySplitRetries?: number;
}

type ProtectState = ReturnType<PlaceholderHandler["protectForTranslation"]> & {
  glossaryForceReplacements?: string[];
  /** Reserved-looking source tokens isolated before glossary protection. */
  sourceLiteralMap?: string[];
};

function emptyMarkdownProtectShell(): Omit<
  ReturnType<PlaceholderHandler["protectForTranslation"]>,
  "text"
> {
  return {
    htmlTagMap: [],
    openMap: [],
    endMap: [],
    titleCloseMap: [],
    htmlAnchors: [],
    docusaurusHeadingIds: [],
    headingIdSuffixes: [],
    mdxMap: [],
    jsxAttributeMap: [],
    jsxAttributeText: undefined,
    urlMap: [],
    boldCodeMap: [],
    ilcMap: [],
    codeFenceMap: [],
    emphasisProtected: false,
    literalReservedMap: [],
  };
}

/** Glossary forced tokens first, then markdown URL/admonition/(optional) emphasis protection when `useMarkdownPlaceholders`. */
export function protectSegmentForTranslation(
  raw: string,
  glossary: Glossary,
  locale: string,
  useMarkdownPlaceholders: boolean,
  emphasisPlaceholders = false,
  expressionProtection?: ExpressionProtectionOptions
): { text: string; state: ProtectState } {
  const quarantined = quarantineReservedBraceLiterals(raw);
  const g = protectGlossaryForcedTerms(quarantined.text, glossary, locale);
  const glossaryForceReplacements = g.replacements;
  const sourceLiteralMap = quarantined.literals.length > 0 ? quarantined.literals : undefined;

  if (useMarkdownPlaceholders) {
    const ph = new PlaceholderHandler();
    const st = ph.protectForTranslation(g.text, {
      emphasis: emphasisPlaceholders,
      expressionProtection,
    });
    let segmentText = st.text;
    if (st.jsxAttributeText) {
      segmentText = `${segmentText}\n${st.jsxAttributeText}`;
    }
    return {
      text: segmentText,
      state: {
        ...st,
        glossaryForceReplacements:
          glossaryForceReplacements.length > 0 ? glossaryForceReplacements : undefined,
        sourceLiteralMap,
      },
    };
  }

  return {
    text: g.text,
    state: {
      text: g.text,
      ...emptyMarkdownProtectShell(),
      glossaryForceReplacements:
        glossaryForceReplacements.length > 0 ? glossaryForceReplacements : undefined,
      sourceLiteralMap,
    },
  };
}

function restoreSegmentTranslation(
  ph: PlaceholderHandler,
  raw: string,
  st: ProtectState | undefined
): string {
  if (!st) {
    return raw;
  }
  const canonical = canonicalizeGeneratedBraceTokens(raw);
  let out = ph.restoreAfterTranslation(canonical, st, { restoreLiterals: false });
  out = restoreGlossaryForcedTerms(out, st.glossaryForceReplacements ?? []);
  out = restoreReservedBraceLiterals(out, st.literalReservedMap ?? []);
  out = restoreReservedBraceLiterals(out, st.sourceLiteralMap ?? []);
  return out;
}

function documentationExpressionProtection(
  documentation: Pick<DocBlock, "protectAttributes" | "protectKeys">
): ExpressionProtectionOptions {
  return {
    protectAttributes: documentation.protectAttributes,
    protectKeys: documentation.protectKeys,
  };
}

function segmentOriginalContent(s: Segment, originalContentByHash: Map<string, string>): Segment {
  return { ...s, content: originalContentByHash.get(s.hash) ?? s.content };
}

/** Same style as {@link LlmClient} model switch warnings; used when post-restore quality checks fail. */
function warnDocQualityModelSwitch(
  locale: string,
  relativePath: string | undefined,
  failedModel: string,
  nextModel: string,
  detail: string,
  /** Same shape as successful batch lines, e.g. `segments 28–52/155`. */
  segmentsLabel?: string,
  /** 1-based index of `nextModel` in the configured model list, and list length. */
  nextModelOrdinal?: { index1Based: number; total: number }
): void {
  const loc = relativePath != null ? `${locale} ${relativePath}` : locale;
  const seg = segmentsLabel ? `: ${segmentsLabel}` : "";
  const ordinal =
    nextModelOrdinal != null ? ` (${nextModelOrdinal.index1Based}/${nextModelOrdinal.total})` : "";
  const line = t(
    "  Warning: {{loc}}{{seg}}: {{failedModel}} output failed quality check ({{detail}}). Trying {{nextModel}}{{ordinal}}…",
    { loc, seg, failedModel, detail, nextModel, ordinal }
  );
  reportFileRetry(
    {
      locale,
      path: relativePath ?? locale,
      failedModel,
      nextModel,
      detail,
    },
    () => {
      console.warn(chalk.yellow(line));
    },
    line
  );
}

const writeDocTranslationFailureLog = writeTranslationFailureLog;
const writeDocTranslationDebugLog = writeTranslationDebugLog;

/** Elapsed time as `M:SS` (minutes not zero-padded), matching reference translate-docs. */
function formatElapsedFileTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function logTranslateFileComplete(
  locale: string,
  relPath: string,
  outPath: string,
  segmentsCached: number,
  segmentsNew: number,
  elapsedMs: number,
  costUsd: number,
  abortSignal?: AbortSignal
): void {
  throwIfAbortSignal(abortSignal);
  const fileTimeFormatted = formatElapsedFileTime(elapsedMs);
  const fileCostStr = costUsd > 0 ? `$${costUsd.toFixed(4)}` : "$0.0000";
  reportFileDone(
    {
      locale,
      path: relPath,
      cached: segmentsCached,
      translated: segmentsNew,
      elapsedMs,
      costUsd,
    },
    chalk.blue(
      t("{{relPath}} → {{outName}} ({{cached}} cached, {{new}} new) - {{time}} - {{cost}}", {
        relPath,
        outName: path.basename(outPath),
        cached: segmentsCached,
        new: segmentsNew,
        time: fileTimeFormatted,
        cost: fileCostStr,
      })
    )
  );
}

function logFileUnchanged(
  locale: string,
  relPath: string,
  verbose: boolean,
  plainLine: string
): void {
  reportFileSkipped(locale, relPath, verbose, verbose ? plainLine : undefined);
}

function reportCachedFileProgress(
  locale: string,
  relPath: string,
  cached: number,
  total: number
): void {
  getProgressSession()?.fileProgress({ locale, path: relPath, done: cached, total });
}

export function shouldRunMarkdown(
  opts: TranslateRunOptions,
  config: I18nDocTranslateConfig
): boolean {
  if (!config.features.translateDocs) {
    return false;
  }
  if (opts.typeFilter === "json" || opts.typeFilter === "astro" || opts.typeFilter === "html") {
    return false;
  }
  if (opts.jsonOnly) {
    return false;
  }
  return true;
}

export function shouldRunAstro(opts: TranslateRunOptions, config: I18nDocTranslateConfig): boolean {
  if (!config.features.translateDocs) {
    return false;
  }
  if (opts.typeFilter === "json" || opts.typeFilter === "markdown" || opts.typeFilter === "html") {
    return false;
  }
  if (opts.jsonOnly) {
    return false;
  }
  return true;
}

export function shouldRunHtml(opts: TranslateRunOptions, config: I18nDocTranslateConfig): boolean {
  if (!config.features.translateDocs) {
    return false;
  }
  if (opts.typeFilter === "json" || opts.typeFilter === "markdown" || opts.typeFilter === "astro") {
    return false;
  }
  if (opts.jsonOnly) {
    return false;
  }
  return true;
}

export function shouldRunJson(opts: TranslateRunOptions, config: I18nDocTranslateConfig): boolean {
  if (!config.features.translateDocs || !config.doc.docusaurusCatalogDir?.trim()) {
    return false;
  }
  if (opts.noJson) {
    return false;
  }
  if (opts.typeFilter === "markdown" || opts.typeFilter === "html") {
    return false;
  }
  return true;
}

export function matchesPathFilter(relPath: string, filter: string | undefined): boolean {
  if (!filter?.trim()) {
    return true;
  }
  const f = filter.replace(/\\/g, "/");
  const r = relPath.replace(/\\/g, "/");
  return r === f || r.startsWith(f.endsWith("/") ? f : `${f}/`);
}

/**
 * Posix path of a JSON catalog file relative to the project root (`opts.cwd`).
 * JSON file lists use paths relative to `jsonSource`, so this is used with `--path` / `--file`.
 */
export function jsonFileProjectRelativePath(
  projectRoot: string,
  jsonAbsRoot: string,
  jsonRel: string
): string {
  return path.relative(projectRoot, path.join(jsonAbsRoot, jsonRel)).split(path.sep).join("/");
}

/**
 * Normalize CLI `--path` / `--file` to a project-root-relative posix path for {@link matchesPathFilter}.
 * Empty input or a path equal to the project root means no filter (translate everything).
 */
export function normalizePathFilterForProjectRoot(
  projectRoot: string,
  raw: string | undefined
): string | undefined {
  if (raw === undefined) {
    return undefined;
  }
  const trimmed = String(raw).trim();
  if (trimmed === "") {
    return undefined;
  }
  const resolved = path.isAbsolute(trimmed)
    ? path.normalize(trimmed)
    : path.resolve(projectRoot, trimmed);
  const rel = path.relative(projectRoot, resolved);
  if (rel === "" || rel === ".") {
    return undefined;
  }
  const norm = rel.split(path.sep).join("/");
  if (norm.startsWith("../") || norm === "..") {
    throw new Error(
      t("Path filter must be inside the project root ({{projectRoot}}). Got: {{raw}}", {
        projectRoot,
        raw,
      })
    );
  }
  return norm;
}

const DOC_MARKDOWN_EXTENSIONS = [".md", ".mdx"] as const;
const DOC_ASTRO_EXTENSIONS = [".astro"] as const;
const DOC_HTML_EXTENSIONS = [".html", ".htm"] as const;

/**
 * True if `relPosix` (project-relative, forward slashes) is under one of the block's
 * `contentPaths` (file or directory roots).
 */
/** Docs blocks after load; `contentPaths` may look optional under non-strict test compilation. */
type DocsContentPathBlock = { contentPaths?: string[] };

export function isProjectRelUnderBlockContentPath(
  projectRoot: string,
  relPosix: string,
  block: DocsContentPathBlock
): boolean {
  const r = relPosix.replace(/\\/g, "/");
  for (const cp of block.contentPaths ?? []) {
    const rootRel = path
      .relative(projectRoot, path.resolve(projectRoot, cp))
      .split(path.sep)
      .join("/");
    if (rootRel === "" || rootRel === ".") {
      return true;
    }
    if (r === rootRel || r.startsWith(`${rootRel}/`)) {
      return true;
    }
  }
  return false;
}

export function isProjectRelUnderAnyDocumentationContentPath(
  projectRoot: string,
  relPosix: string,
  docs: DocsContentPathBlock[]
): boolean {
  for (const block of docs) {
    if (isProjectRelUnderBlockContentPath(projectRoot, relPosix, block)) {
      return true;
    }
  }
  return false;
}

/**
 * Expand a normalized project-root `--path` / `--file` to concrete `.md` / `.mdx` paths
 * (single file or all markdown files under a directory).
 */
export function expandPathFilterToMarkdownPaths(
  projectRoot: string,
  pathFilter: string | undefined
): string[] {
  if (!pathFilter?.trim()) {
    return [];
  }
  const abs = path.resolve(projectRoot, pathFilter);
  if (!fs.existsSync(abs)) {
    return [];
  }
  const st = fs.statSync(abs);
  if (st.isFile()) {
    const ext = path.extname(abs).toLowerCase();
    if (ext === ".md" || ext === ".mdx") {
      return [path.relative(projectRoot, abs).split(path.sep).join("/")];
    }
    return [];
  }
  if (st.isDirectory()) {
    return collectFilesByExtension([abs], [...DOC_MARKDOWN_EXTENSIONS], projectRoot);
  }
  return [];
}

/**
 * Expand a normalized project-root `--path` / `--file` to concrete `.astro` paths.
 */
export function expandPathFilterToAstroPaths(
  projectRoot: string,
  pathFilter: string | undefined
): string[] {
  if (!pathFilter?.trim()) {
    return [];
  }
  const abs = path.resolve(projectRoot, pathFilter);
  if (!fs.existsSync(abs)) {
    return [];
  }
  const st = fs.statSync(abs);
  if (st.isFile()) {
    if (path.extname(abs).toLowerCase() === ".astro") {
      return [path.relative(projectRoot, abs).split(path.sep).join("/")];
    }
    return [];
  }
  if (st.isDirectory()) {
    return collectFilesByExtension([abs], [...DOC_ASTRO_EXTENSIONS], projectRoot);
  }
  return [];
}

export interface AugmentMarkdownFromPathFilterResult {
  markdown: string[];
  warnings: string[];
}

export interface AugmentAstroFromPathFilterResult {
  astro: string[];
  warnings: string[];
}

/**
 * When the user passes `--path` / `--file`, include matching markdown that normal discovery
 * skipped (outside `contentPaths`, or under this block but filtered e.g. by `.translate-ignore`).
 * Paths outside every `contentPaths` are only attached to `documentations[0]`.
 */
export function augmentMarkdownFilesFromPathFilter(
  projectRoot: string,
  pathFilter: string | undefined,
  documentationBlockIndex: number,
  docs: DocsContentPathBlock[],
  markdownDiscovered: string[]
): AugmentMarkdownFromPathFilterResult {
  const warnings: string[] = [];
  if (!pathFilter?.trim() || docs.length === 0) {
    return { markdown: markdownDiscovered, warnings };
  }

  const block = docs[documentationBlockIndex];
  if (!block) {
    return { markdown: markdownDiscovered, warnings };
  }

  const candidates = expandPathFilterToMarkdownPaths(projectRoot, pathFilter);
  if (candidates.length === 0) {
    return { markdown: markdownDiscovered, warnings };
  }

  const seen = new Set(markdownDiscovered);
  let md = markdownDiscovered;

  for (const rel of candidates) {
    if (seen.has(rel)) {
      continue;
    }
    const abs = path.join(projectRoot, rel);
    if (!fs.existsSync(abs)) {
      continue;
    }

    const underThis = isProjectRelUnderBlockContentPath(projectRoot, rel, block);
    const underAny = isProjectRelUnderAnyDocumentationContentPath(projectRoot, rel, docs);

    if (underThis) {
      if (!md.includes(rel)) {
        md = [...md, rel];
        seen.add(rel);
        warnings.push(
          `${rel}: explicit --path/--file was not in the discovered file set (e.g. outside contentPaths or excluded by .translate-ignore); translating with docs[${documentationBlockIndex}].`
        );
      }
      continue;
    }

    if (underAny) {
      /* Owned by another docs[] block; that iteration handles it (or augments there). */
      continue;
    }

    if (documentationBlockIndex === 0) {
      md = [...md, rel];
      seen.add(rel);
      warnings.push(
        `${rel} is outside every docs[].contentPaths — translating with docs[0] output settings.`
      );
    }
  }

  return { markdown: [...new Set(md)].sort(), warnings };
}

/** Same as {@link augmentMarkdownFilesFromPathFilter} for `.astro` pages. */
export function augmentAstroFilesFromPathFilter(
  projectRoot: string,
  pathFilter: string | undefined,
  documentationBlockIndex: number,
  docs: DocsContentPathBlock[],
  astroDiscovered: string[]
): AugmentAstroFromPathFilterResult {
  const warnings: string[] = [];
  if (!pathFilter?.trim() || docs.length === 0) {
    return { astro: astroDiscovered, warnings };
  }

  const block = docs[documentationBlockIndex];
  if (!block) {
    return { astro: astroDiscovered, warnings };
  }

  const candidates = expandPathFilterToAstroPaths(projectRoot, pathFilter);
  if (candidates.length === 0) {
    return { astro: astroDiscovered, warnings };
  }

  const seen = new Set(astroDiscovered);
  let astro = astroDiscovered;

  for (const rel of candidates) {
    if (seen.has(rel)) {
      continue;
    }
    const abs = path.join(projectRoot, rel);
    if (!fs.existsSync(abs)) {
      continue;
    }

    const underThis = isProjectRelUnderBlockContentPath(projectRoot, rel, block);
    const underAny = isProjectRelUnderAnyDocumentationContentPath(projectRoot, rel, docs);

    if (underThis) {
      if (!astro.includes(rel)) {
        astro = [...astro, rel];
        seen.add(rel);
        warnings.push(
          `${rel}: explicit --path/--file was not in the discovered Astro set; translating with docs[${documentationBlockIndex}].`
        );
      }
      continue;
    }

    if (underAny) {
      continue;
    }

    if (documentationBlockIndex === 0) {
      astro = [...astro, rel];
      seen.add(rel);
      warnings.push(
        `${rel} is outside every docs[].contentPaths — translating Astro with docs[0] output settings.`
      );
    }
  }

  return { astro: [...new Set(astro)].sort(), warnings };
}

/**
 * Expand a normalized project-root `--path` / `--file` to concrete `.html` / `.htm` paths.
 */
export function expandPathFilterToHtmlPaths(
  projectRoot: string,
  pathFilter: string | undefined
): string[] {
  if (!pathFilter?.trim()) {
    return [];
  }
  const abs = path.resolve(projectRoot, pathFilter);
  if (!fs.existsSync(abs)) {
    return [];
  }
  const st = fs.statSync(abs);
  if (st.isFile()) {
    const ext = path.extname(abs).toLowerCase();
    if (ext === ".html" || ext === ".htm") {
      return [path.relative(projectRoot, abs).split(path.sep).join("/")];
    }
    return [];
  }
  if (st.isDirectory()) {
    return collectFilesByExtension([abs], [...DOC_HTML_EXTENSIONS], projectRoot);
  }
  return [];
}

export interface AugmentHtmlFromPathFilterResult {
  html: string[];
  warnings: string[];
}

/**
 * When the user passes `--path` / `--file`, include matching HTML that normal discovery skipped.
 * Paths outside every `contentPaths` are only attached to `documentations[0]`.
 */
export function augmentHtmlFilesFromPathFilter(
  projectRoot: string,
  pathFilter: string | undefined,
  documentationBlockIndex: number,
  docs: DocsContentPathBlock[],
  htmlDiscovered: string[]
): AugmentHtmlFromPathFilterResult {
  const warnings: string[] = [];
  if (!pathFilter?.trim() || docs.length === 0) {
    return { html: htmlDiscovered, warnings };
  }

  const block = docs[documentationBlockIndex];
  if (!block) {
    return { html: htmlDiscovered, warnings };
  }

  const candidates = expandPathFilterToHtmlPaths(projectRoot, pathFilter);
  if (candidates.length === 0) {
    return { html: htmlDiscovered, warnings };
  }

  const seen = new Set(htmlDiscovered);
  let html = htmlDiscovered;

  for (const rel of candidates) {
    if (seen.has(rel)) {
      continue;
    }
    const abs = path.join(projectRoot, rel);
    if (!fs.existsSync(abs)) {
      continue;
    }

    const underThis = isProjectRelUnderBlockContentPath(projectRoot, rel, block);
    const underAny = isProjectRelUnderAnyDocumentationContentPath(projectRoot, rel, docs);

    if (underThis) {
      if (!html.includes(rel)) {
        html = [...html, rel];
        seen.add(rel);
        warnings.push(
          t(
            "{{path}}: explicit --path/--file was not in the discovered HTML set; translating with docs[{{index}}].",
            { path: rel, index: documentationBlockIndex }
          )
        );
      }
      continue;
    }

    if (underAny) {
      continue;
    }

    if (documentationBlockIndex === 0) {
      html = [...html, rel];
      seen.add(rel);
      warnings.push(
        t(
          "{{path}} is outside every docs[].contentPaths — translating HTML with docs[0] output settings.",
          { path: rel }
        )
      );
    }
  }

  return { html: [...new Set(html)].sort(), warnings };
}

async function withCacheMutex<T>(mutex: AsyncMutex | undefined, fn: () => T): Promise<T> {
  if (!mutex) {
    return fn();
  }
  return mutex.runExclusive(async () => fn());
}

/** File-level skip is the default; `--check-cache` re-opens every locale so cached segments can be re-validated. */
function canSkipUnchangedTranslatedFile(_locale: string, checkCache: boolean | undefined): boolean {
  return !checkCache;
}

function docTranslatePairOptions(
  glossary: Glossary,
  locale: string,
  sourceText: string
): { glossaryHints: ReturnType<Glossary["findTermHintsInText"]> } {
  return {
    glossaryHints: glossary.findTermHintsInText(sourceText, locale, {
      skipUiAbbreviations: true,
    }),
  };
}

async function validateTranslatedSegment(
  contentType: DocumentPromptContentType,
  source: Segment,
  restored: string,
  glossary: Glossary,
  locale: string
): Promise<{ ok: boolean; errors: string[] }> {
  if (contentType === "markdown") {
    return validateDocTranslatePair(
      source,
      restored,
      docTranslatePairOptions(glossary, locale, source.content)
    );
  }
  return validatePlaceholderTranslatePair(source, restored, {
    htmlTags: contentType === "html",
  });
}

/** Reject a cached non-markdown segment whose restored placeholders no longer match the source. */
export function cachedPlaceholderQualityIssue(
  source: string,
  cached: string,
  options?: { htmlTags?: boolean }
): string | null {
  const errors = collectPostRestorePlaceholderErrors(source, cached, undefined, options);
  return errors[0] ?? null;
}

/** Add YAML front matter fields to translated markdown (timestamp, source path, locale, models used). */
function addTranslationMetadata(
  content: string,
  sourceFileMtime: string,
  sourceFileHash: string,
  locale: string,
  relativePath: string,
  translationModels: string[]
): string {
  const { data: frontMatter, content: body } = matter(content);
  const base =
    typeof frontMatter === "object" && frontMatter !== null && !Array.isArray(frontMatter)
      ? (frontMatter as Record<string, unknown>)
      : {};
  const fm = { ...base };
  fm.translation_last_updated = new Date().toISOString();
  fm.source_file_mtime = sourceFileMtime;
  fm.source_file_hash = sourceFileHash;
  fm.translation_language = locale;
  fm.source_file_path = relativePath;
  if (translationModels.length > 0) {
    fm.translation_models = translationModels;
  }
  return matterStringify(body, fm);
}

/** Unique non-empty model ids from segment translations, sorted for stable front matter. */
function collectTranslationModelsFromSegments(
  segments: Segment[],
  translations: Map<string, DocSegmentTranslation>
): string[] {
  const set = new Set<string>();
  for (const s of segments) {
    if (!s.translatable) {
      continue;
    }
    const m = translations.get(s.hash)?.modelUsed?.trim();
    if (m) {
      set.add(m);
    }
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

/** 1-based segment range label for translate-docs logs (indices are 0-based in the full segment list). */
function segRangeLabel(indices0: number[], totalSegments: number): string {
  if (indices0.length === 0) {
    return "";
  }
  const sorted = [...indices0].sort((a, b) => a - b);
  const a = sorted[0]! + 1;
  const b = sorted[sorted.length - 1]! + 1;
  if (a === b) {
    return `segment ${a}/${totalSegments}`;
  }
  return `segments ${a}–${b}/${totalSegments}`;
}

type FailureTracker = {
  clearSegmentFailures: (sourceHash: string, locale: string) => Promise<void>;
  addSegmentFailures: (rows: TranslationFailureInsert[]) => Promise<void>;
};

function modelOrder1Based(models: readonly string[], model: string | null): number | null {
  if (!model) {
    return null;
  }
  const idx = models.indexOf(model);
  return idx >= 0 ? idx + 1 : null;
}

function summarizeQualityError(errorMessage: string): string {
  const astMatch = /^AST mismatch:\s*([A-Za-z][A-Za-z0-9_-]*)\b/.exec(errorMessage);
  if (astMatch?.[1]) {
    return astMatch[1];
  }
  if (errorMessage.startsWith("Heading depth sequence changed")) {
    return "headingDepth";
  }
  if (errorMessage.startsWith("Unusual length ratio")) {
    return "lengthRatio";
  }
  if (errorMessage.startsWith("Code block modified")) {
    return "codeBlock";
  }
  if (errorMessage.startsWith("Front matter structure changed")) {
    return "frontmatter";
  }
  if (errorMessage.startsWith("Internal translation placeholder leaked")) {
    return "placeholderLeak";
  }
  if (errorMessage.startsWith("Translation placeholder inventory mismatch")) {
    return "placeholderInventory";
  }
  if (errorMessage.startsWith("Structural placeholder order mismatch")) {
    return "placeholderStructure";
  }
  if (errorMessage.startsWith("HTML tag placeholders reused or dropped")) {
    return "placeholderTagMap";
  }
  if (errorMessage.startsWith("Unexpected {{…}} token in translation")) {
    return "placeholderInvented";
  }
  if (errorMessage.startsWith("Glossary label missing:")) {
    return "glossaryLabel";
  }
  return "validation";
}

function buildQualityFailureRows(
  sourceHash: string,
  locale: string,
  model: string,
  modelOrder: number | null,
  errors: readonly string[],
  fatal: boolean,
  filepath: string | null,
  sourceText: string,
  rejectedText?: string
): TranslationFailureInsert[] {
  return errors.map((errorMessage) => {
    const cleanMessage = sanitizeFailureMessage(errorMessage);
    return {
      sourceHash,
      locale,
      model,
      modelOrder,
      qualityError: summarizeQualityError(errorMessage),
      errorMessage: cleanMessage,
      fatal,
      filepath,
      sourceText,
      rejectedText: rejectedText ?? null,
    };
  });
}

function sanitizeFailureMessage(errorMessage: string): string {
  return errorMessage.replace(/\s*\(hash [^)]+\)\s*$/i, "").trim();
}

function buildRuntimeFailureRow(
  sourceHash: string,
  locale: string,
  model: string | null,
  modelOrder: number | null,
  message: string,
  fatal: boolean,
  filepath: string | null,
  sourceText: string
): TranslationFailureInsert {
  return {
    sourceHash,
    locale,
    model,
    modelOrder,
    qualityError: "runtime",
    errorMessage: sanitizeFailureMessage(message),
    fatal,
    filepath,
    sourceText,
  };
}

export async function translateSegmentsBatched(
  batchable: Segment[],
  placeholderById: Map<string, ProtectState>,
  /** Pre-placeholder source per segment hash. Required whenever batch content is the protected text. */
  originalContentByHash: Map<string, string>,
  locale: string,
  glossary: Glossary,
  client: LlmClient | null,
  dryRun: boolean,
  verbose: boolean,
  batchSize: number,
  maxBatchChars: number,
  contentType: DocumentPromptContentType,
  batchConcurrency: number,
  /** OpenRouter batch: XML &lt;seg&gt;/&lt;t&gt; vs JSON array/object (see `--prompt-format`). */
  batchResponseFormat: DocumentBatchResponseFormat,
  docLog?: {
    relativePath: string;
    totalSegments: number;
    /** For each entry in `batchable`, index into the full extracted segment list (0-based). */
    segmentIndicesInDoc: number[];
  },
  /** Absolute `cacheDir` path; writes `*-FAILED-TRANSLATION-*.log` on markdown quality failures. */
  failureLogDirAbs?: string | null,
  failureTracker?: FailureTracker,
  /** Cwd-relative source path stored on failure rows for dashboard UI when cache has no segment yet. */
  failureDocMeta?: { filepath: string },
  /** Progressive split-on-AST-failure (markdown only). */
  qualityRetryOpts?: {
    qualityRetrySplit: boolean;
    maxQualityRetrySplitDepth: number;
    emphasisPlaceholders: boolean;
    expressionProtection?: ExpressionProtectionOptions;
    cachedGlossaryMisses?: ReadonlySet<string>;
    onGlossaryWarning?: (item: GlossaryReviewItem) => void;
    filterLabelIssues?: (
      issues: LockedUiLabelIssue[],
      sourceText: string,
      chosenText: string
    ) => LockedUiLabelIssue[];
  },
  abortSignal?: AbortSignal
): Promise<{
  map: Map<string, DocSegmentTranslation>;
  inTok: number;
  outTok: number;
  cost: number;
  segmentValidationFailures: number;
  individualSegmentTranslations: number;
  segmentQualitySplitRetries: number;
}> {
  const out = new Map<string, DocSegmentTranslation>();
  let inTok = 0;
  let outTok = 0;
  let cost = 0;
  let segmentValidationFailures = 0;
  let individualSegmentTranslations = 0;
  let segmentQualitySplitRetries = 0;

  const batches = splitTranslatableIntoBatches(batchable, { batchSize, maxBatchChars });
  if (batches.length === 0) {
    return {
      map: out,
      inTok,
      outTok,
      cost,
      segmentValidationFailures: 0,
      individualSegmentTranslations: 0,
      segmentQualitySplitRetries: 0,
    };
  }

  const batchDocIndices: number[][] = [];
  if (docLog && docLog.segmentIndicesInDoc.length === batchable.length) {
    let off = 0;
    for (const b of batches) {
      batchDocIndices.push(docLog.segmentIndicesInDoc.slice(off, off + b.length));
      off += b.length;
    }
  }

  const apiConc = Math.max(1, Math.floor(batchConcurrency));
  const sem =
    !dryRun && client && batches.length > 0 && apiConc > 1 ? new AsyncSemaphore(apiConc) : null;

  type BatchProcessResult = {
    partial: Map<string, DocSegmentTranslation>;
    inTok: number;
    outTok: number;
    cost: number;
    segmentValidationFailures: number;
    individualSegmentTranslations: number;
    segmentQualitySplitRetries: number;
  };

  const processBatch = async (bi: number): Promise<BatchProcessResult> => {
    throwIfAbortSignal(abortSignal);
    const partial = new Map<string, DocSegmentTranslation>();
    let localIn = 0;
    let localOut = 0;
    let localCost = 0;
    let localSegmentValidationFailures = 0;
    let localIndividualSegmentTranslations = 0;
    const batch = batches[bi]!;
    const hintText = batch.map((s) => s.content).join("\n");
    const hints = glossary.findTermsInText(hintText, locale, { skipUiAbbreviations: true });
    const markdownQuality = contentType === "markdown";
    const models = client?.getConfiguredModels() ?? [];
    const failureFp = failureDocMeta?.filepath ?? null;
    const recordFailures = async (rows: TranslationFailureInsert[]) => {
      if (!failureTracker || rows.length === 0) {
        return;
      }
      await failureTracker.addSegmentFailures(rows);
    };

    if (dryRun || !client) {
      if (verbose) {
        console.log(
          chalk.yellow(
            t("  {{ts}} - [dry-run] batch {{index}}/{{total}} ({{count}} segments)", {
              ts: timestamp(),
              index: bi + 1,
              total: batches.length,
              count: batch.length,
            })
          )
        );
      }
      for (const s of batch) {
        partial.set(s.hash, { text: s.content });
      }
      if (docLog) {
        getProgressSession()?.fileProgressAdd(locale, docLog.relativePath, batch.length);
      }
      return {
        partial,
        inTok: localIn,
        outTok: localOut,
        cost: localCost,
        segmentValidationFailures: localSegmentValidationFailures,
        individualSegmentTranslations: localIndividualSegmentTranslations,
        segmentQualitySplitRetries: 0,
      };
    }

    const logBatchSuccess = (res: { usage: { totalTokens: number }; model: string }) => {
      if (docLog && batchDocIndices[bi]) {
        const idxs = batchDocIndices[bi]!;
        const n = batch.length;
        const totalTok = res.usage.totalTokens;
        const range = segRangeLabel(idxs, docLog.totalSegments);
        const batchSummary =
          n === 1
            ? t(
                "{{loc}} {{path}}: {{range}} ({{n}} segment in batch, {{tok}} tokens, model: {{model}})",
                {
                  loc: locale,
                  path: docLog.relativePath,
                  range,
                  n,
                  tok: totalTok,
                  model: res.model,
                }
              )
            : t(
                "{{loc}} {{path}}: {{range}} ({{n}} segments in batch, {{tok}} tokens, model: {{model}})",
                {
                  loc: locale,
                  path: docLog.relativePath,
                  range,
                  n,
                  tok: totalTok,
                  model: res.model,
                }
              );
        reportBatchProgress(locale, docLog.relativePath, n, res.model, chalk.green(batchSummary));
      }
    };

    const writeQualityFailureLog: DocQualityLogWriter | undefined =
      failureLogDirAbs && docLog
        ? (opts) =>
            writeDocTranslationFailureLog({
              cacheDirAbs: failureLogDirAbs,
              relativePath: docLog.relativePath,
              locale,
              segmentsLabel: opts.segmentsLabel,
              outcome: opts.outcome === "individual_success" ? "fatal" : opts.outcome,
              failedModel: opts.failedModel,
              nextModel: opts.nextModel,
              qualityErrors: opts.qualityErrors,
              perSegmentLines: opts.perSegmentLines,
              systemPrompt: opts.systemPrompt,
              userContent: opts.userContent,
              rawAssistantContent: opts.rawAssistantContent,
              checkSnapshots: opts.checkSnapshots,
            })
        : undefined;

    const writeQualityDebugLog: DocQualityLogWriter | undefined =
      failureLogDirAbs && docLog
        ? (opts) =>
            writeDocTranslationDebugLog({
              cacheDirAbs: failureLogDirAbs,
              relativePath: docLog.relativePath,
              locale,
              segmentsLabel: opts.segmentsLabel,
              outcome: opts.outcome,
              failedModel: opts.failedModel,
              nextModel: opts.nextModel,
              qualityErrors: opts.qualityErrors,
              perSegmentLines: opts.perSegmentLines,
              systemPrompt: opts.systemPrompt,
              userContent: opts.userContent,
              rawAssistantContent: opts.rawAssistantContent,
              checkSnapshots: opts.checkSnapshots,
            })
        : undefined;

    let localSegmentQualitySplitRetries = 0;

    const retrySegmentWithQuality = async (args: {
      segment: Segment;
      protectState: ProtectState | undefined;
      original: Segment;
      startModelIndex: number;
      batchSegIndex: number;
      docIdx0: number | undefined;
      priorQualityErrors?: readonly string[];
      priorGlossaryMiss?: boolean;
      priorLabelIssues?: readonly LockedUiLabelIssue[];
      quietFirstAttempt?: boolean;
      onFirstAttemptFailed?: () => void;
    }): Promise<DocSegmentTranslation> => {
      const segLabelSingle =
        docLog && args.docIdx0 !== undefined
          ? segRangeLabel([args.docIdx0], docLog.totalSegments)
          : "";
      const protectForPart = (raw: string) =>
        protectSegmentForTranslation(
          raw,
          glossary,
          locale,
          contentType === "markdown" || contentType === "html",
          qualityRetryOpts?.emphasisPlaceholders ?? false,
          qualityRetryOpts?.expressionProtection
        );
      const result = await translateOneSegmentWithQualityRetry({
        client,
        locale,
        glossary,
        contentType,
        models,
        original: args.original,
        protectedContent: args.segment.content,
        protectState: args.protectState,
        startModelIndex: args.startModelIndex,
        splitDepth: 0,
        qualityRetrySplit: markdownQuality && (qualityRetryOpts?.qualityRetrySplit ?? true),
        maxQualityRetrySplitDepth: qualityRetryOpts?.maxQualityRetrySplitDepth ?? 3,
        protectForTranslation: protectForPart,
        abortSignal,
        segmentHash: args.segment.hash,
        failureFp,
        recordFailures,
        buildQualityFailureRows: (model, modelOrder, errors, fatal, rejectedText) =>
          buildQualityFailureRows(
            args.segment.hash,
            locale,
            model,
            modelOrder,
            errors,
            fatal,
            failureFp,
            args.original.content,
            rejectedText
          ),
        buildRuntimeFailureRow: (model, modelOrder, message, fatal) =>
          buildRuntimeFailureRow(
            args.segment.hash,
            locale,
            model,
            modelOrder,
            message,
            fatal,
            failureFp,
            args.original.content
          ),
        modelOrder1Based: (model) => modelOrder1Based(models, model),
        segLabelSingle,
        batchSegIndex: args.batchSegIndex,
        docIdx0: args.docIdx0,
        docLog,
        failureLogDirAbs,
        writeFailureLog: writeQualityFailureLog,
        writeDebugLog: writeQualityDebugLog,
        warnModelSwitch: (failedModel, nextModel, detail, ord) =>
          warnDocQualityModelSwitch(
            locale,
            docLog?.relativePath,
            failedModel,
            nextModel,
            detail,
            segLabelSingle || undefined,
            ord
          ),
        priorIdenticalQualityErrors: args.priorQualityErrors,
        priorGlossaryMiss:
          args.priorGlossaryMiss || qualityRetryOpts?.cachedGlossaryMisses?.has(args.segment.hash),
        ...(args.priorLabelIssues && args.priorLabelIssues.length > 0
          ? { priorLabelIssues: args.priorLabelIssues }
          : {}),
        ...(qualityRetryOpts?.filterLabelIssues
          ? { filterLabelIssues: qualityRetryOpts.filterLabelIssues }
          : {}),
        ...(args.quietFirstAttempt ? { quietFirstAttempt: true } : {}),
        ...(args.onFirstAttemptFailed ? { onFirstAttemptFailed: args.onFirstAttemptFailed } : {}),
      });
      localIn += result.inTok;
      localOut += result.outTok;
      localCost += result.cost;
      localSegmentValidationFailures += result.validationFailures;
      localIndividualSegmentTranslations += result.individualCalls;
      localSegmentQualitySplitRetries += result.qualitySplitRetries;
      if (result.glossaryWarning) {
        qualityRetryOpts?.onGlossaryWarning?.({
          locale,
          relPath: docLog?.relativePath ?? failureDocMeta?.filepath ?? "",
          sourceText: args.original.content,
          chosenModel: result.modelUsed,
          chosenText: result.text,
          issues: result.glossaryWarning.issues,
          candidates: result.glossaryWarning.candidates,
        });
      }
      return {
        text: result.text,
        modelUsed: result.modelUsed,
        ...(result.glossaryWarning ? { glossaryWarning: true } : {}),
      };
    };

    const ph = new PlaceholderHandler();

    try {
      const res = await client.translateDocumentBatch(batch, locale, hints, {
        contentType,
        responseFormat: batchResponseFormat,
        docLogContext: docLog ? { relativePath: docLog.relativePath } : undefined,
      });
      throwIfAbortSignal(abortSignal);
      localIn += res.usage.inputTokens;
      localOut += res.usage.outputTokens;
      localCost += res.cost ?? 0;
      const nextStart = models.indexOf(res.model) + 1;

      const qualityErrors: string[] = [];
      const perSegmentLines: string[] = [];
      const failedCheckSnapshots: TranslationCheckSnapshot[] = [];
      const failedSegments: Array<{
        index: number;
        segment: Segment;
        state: ProtectState | undefined;
        original: Segment;
        errors: string[];
        hasGlossaryMiss: boolean;
        labelIssues: LockedUiLabelIssue[];
        docIdx0: number | undefined;
      }> = [];
      for (let i = 0; i < batch.length; i++) {
        const s = batch[i]!;
        const raw = res.translations.get(i);
        if (raw === undefined) {
          throw new Error(`Missing translation for batch index ${i}`);
        }
        const st = placeholderById.get(s.id);
        const restored = restoreSegmentTranslation(ph, raw, st);
        const origSeg = segmentOriginalContent(s, originalContentByHash);
        const preRestoreErrors = collectPreRestorePlaceholderErrors(st, raw, s.hash);
        const v = await validateTranslatedSegment(contentType, origSeg, restored, glossary, locale);
        const rawLabelIssues = markdownQuality
          ? glossary.missingLockedUiLabels(origSeg.content, restored, locale, docLog?.relativePath)
          : [];
        const labelIssues = qualityRetryOpts?.filterLabelIssues
          ? qualityRetryOpts.filterLabelIssues(rawLabelIssues, origSeg.content, restored)
          : rawLabelIssues;
        const labelErrors = labelIssues.map((issue) => issue.message);
        const allErrors = [...preRestoreErrors, ...v.errors, ...labelErrors];
        const hasGlossaryMiss =
          labelIssues.length > 0 || qualityRetryOpts?.cachedGlossaryMisses?.has(s.hash) === true;
        const ok = preRestoreErrors.length === 0 && v.ok && labelIssues.length === 0;
        const docIdx0 = batchDocIndices[bi]?.[i];
        const label =
          docLog && docIdx0 !== undefined
            ? `doc #${docIdx0 + 1}/${docLog.totalSegments} seg id=${i} (hash ${s.hash})`
            : `batch seg id=${i} (hash ${s.hash})`;
        perSegmentLines.push(`${label}: ${ok ? "OK" : allErrors.join("; ")}`);
        if (ok) {
          partial.set(s.hash, { text: restored, modelUsed: res.model });
        } else {
          localSegmentValidationFailures++;
          qualityErrors.push(...allErrors);
          await recordFailures(
            buildQualityFailureRows(
              s.hash,
              locale,
              res.model,
              modelOrder1Based(models, res.model),
              allErrors,
              !hasGlossaryMiss && nextStart >= models.length,
              failureFp,
              origSeg.content,
              restored
            )
          );
          failedSegments.push({
            index: i,
            segment: s,
            state: st,
            original: origSeg,
            errors: allErrors,
            hasGlossaryMiss,
            labelIssues,
            docIdx0,
          });
          if (failureLogDirAbs && docLog) {
            failedCheckSnapshots.push(
              await buildTranslationCheckSnapshot(origSeg.content, restored)
            );
          }
        }
      }

      if (failedSegments.length === 0) {
        logBatchSuccess(res);
      } else {
        throwIfAbortSignal(abortSignal);
        const segLabel =
          docLog && batchDocIndices[bi] && batchDocIndices[bi]!.length > 0
            ? segRangeLabel(batchDocIndices[bi]!, docLog.totalSegments)
            : "";
        const batchRetryIndex =
          nextStart >= models.length ? 0 : Math.max(0, models.indexOf(res.model));
        const retryGroups = new Map<number, typeof failedSegments>();
        for (const failed of failedSegments) {
          // A model that failed the batch can still translate an isolated glossary miss.
          const startModelIndex = failed.hasGlossaryMiss ? 0 : batchRetryIndex;
          const group = retryGroups.get(startModelIndex);
          if (group) {
            group.push(failed);
          } else {
            retryGroups.set(startModelIndex, [failed]);
          }
        }
        const firstRetryIndex = retryGroups.keys().next().value ?? batchRetryIndex;
        const firstRetryModel = models[firstRetryIndex];

        let failureLogPath: string | undefined;
        if (failureLogDirAbs && docLog) {
          failureLogPath = writeDocTranslationFailureLog({
            cacheDirAbs: failureLogDirAbs,
            relativePath: docLog.relativePath,
            locale,
            segmentsLabel: segLabel || "(segment range unknown)",
            outcome: firstRetryModel ? "retrying_next_model" : "fatal",
            failedModel: res.model,
            nextModel: firstRetryModel,
            qualityErrors,
            perSegmentLines,
            systemPrompt: res.debugPrompt?.systemPrompt ?? "",
            userContent: res.debugPrompt?.userContent ?? "",
            rawAssistantContent:
              res.rawAssistantContent ?? "(missing raw response; rebuild ai-i18n-tools)",
            checkSnapshots: failedCheckSnapshots,
          });
        }

        const okCount = batch.length - failedSegments.length;
        const failedCount = failedSegments.length;
        const baseLoc = docLog?.relativePath ? `${locale} ${docLog.relativePath}` : locale;
        let batchRetryFailureLogged = false;
        const logBatchRetryFailure = () => {
          if (batchRetryFailureLogged) {
            return;
          }
          batchRetryFailureLogged = true;
          if (firstRetryModel) {
            warnDocQualityModelSwitch(
              locale,
              docLog?.relativePath,
              res.model,
              firstRetryModel,
              qualityErrors.join("; "),
              segLabel || undefined,
              { index1Based: firstRetryIndex + 1, total: models.length }
            );
          }
          warnTranslationFailureLogPath(failureLogPath);
          console.warn(
            chalk.yellow(
              t(
                "  Warning: {{loc}}: batch validation complete — {{ok}}/{{count}} segments OK, {{failed}} failed.",
                {
                  plurals: true,
                  loc: baseLoc,
                  ok: okCount,
                  count: batch.length,
                  failed: failedCount,
                }
              )
            )
          );
          for (const [startModelIndex, group] of retryGroups) {
            const failedSegDetail = group
              .map((f) =>
                docLog && f.docIdx0 !== undefined
                  ? `doc #${f.docIdx0 + 1}/${docLog.totalSegments} seg id=${f.index} (hash ${f.segment.hash})`
                  : `batch seg id=${f.index} (hash ${f.segment.hash})`
              )
              .join("; ");
            console.warn(
              chalk.magenta(
                t(
                  "  🔄 {{loc}}: retrying {{count}} failed segments individually — {{detail}}. Trying {{model}}{{ordinal}}…",
                  {
                    plurals: true,
                    loc: baseLoc,
                    count: group.length,
                    detail: failedSegDetail,
                    model: models[startModelIndex] ?? "?",
                    ordinal: ` (${startModelIndex + 1}/${models.length})`,
                  }
                )
              )
            );
          }
        };
        for (const [startModelIndex, group] of retryGroups) {
          for (const failed of group) {
            throwIfAbortSignal(abortSignal);
            try {
              const translated = await retrySegmentWithQuality({
                segment: failed.segment,
                protectState: failed.state,
                original: failed.original,
                startModelIndex,
                batchSegIndex: failed.index,
                docIdx0: failed.docIdx0,
                priorQualityErrors: failed.errors,
                priorGlossaryMiss: failed.hasGlossaryMiss,
                priorLabelIssues: failed.labelIssues,
                quietFirstAttempt: true,
                onFirstAttemptFailed: logBatchRetryFailure,
              });
              partial.set(failed.segment.hash, translated);
            } catch (retryError) {
              if (!isRunInterruptedError(retryError)) {
                logBatchRetryFailure();
              }
              throw retryError;
            }
          }
        }
      }
    } catch (e) {
      if (isRunInterruptedError(e)) {
        throw e;
      }
      if (e instanceof BatchTranslationError && client) {
        const failLine = t(
          "Warning: {{loc}} {{path}}: batch failed (expected {{expected}} translated segments, got {{received}}); falling back to single-segment API calls",
          {
            loc: locale,
            path: docLog?.relativePath ?? "?",
            expected: e.expected,
            received: e.received,
          }
        );
        reportFileFail(
          {
            locale,
            path: docLog?.relativePath ?? "?",
            detail: failLine,
          },
          verbose
            ? () => {
                console.warn(chalk.yellow(failLine));
              }
            : undefined
        );
        for (let si = 0; si < batch.length; si++) {
          throwIfAbortSignal(abortSignal);
          const s = batch[si]!;
          const st = placeholderById.get(s.id);
          const origSeg = segmentOriginalContent(s, originalContentByHash);
          const docIdx0 = batchDocIndices[bi]?.[si];
          const translated = await retrySegmentWithQuality({
            segment: s,
            protectState: st,
            original: origSeg,
            startModelIndex: 0,
            batchSegIndex: si,
            docIdx0,
          });
          partial.set(s.hash, translated);
        }
      } else {
        throw e;
      }
    }
    return {
      partial,
      inTok: localIn,
      outTok: localOut,
      cost: localCost,
      segmentValidationFailures: localSegmentValidationFailures,
      individualSegmentTranslations: localIndividualSegmentTranslations,
      segmentQualitySplitRetries: localSegmentQualitySplitRetries,
    };
  };

  if (sem) {
    const batchIndices = batches.map((_, bi) => bi);
    const results = await runMapWithConcurrency(
      batchIndices,
      batchConcurrency,
      (bi) => processBatch(bi),
      abortSignal
    );
    for (const r of results) {
      inTok += r.inTok;
      outTok += r.outTok;
      cost += r.cost;
      segmentValidationFailures += r.segmentValidationFailures;
      individualSegmentTranslations += r.individualSegmentTranslations;
      segmentQualitySplitRetries += r.segmentQualitySplitRetries;
      for (const [h, t] of r.partial) {
        out.set(h, t);
      }
    }
  } else {
    for (let bi = 0; bi < batches.length; bi++) {
      throwIfAbortSignal(abortSignal);
      const r = await processBatch(bi);
      inTok += r.inTok;
      outTok += r.outTok;
      cost += r.cost;
      segmentValidationFailures += r.segmentValidationFailures;
      individualSegmentTranslations += r.individualSegmentTranslations;
      segmentQualitySplitRetries += r.segmentQualitySplitRetries;
      for (const [h, t] of r.partial) {
        out.set(h, t);
      }
    }
  }

  return {
    map: out,
    inTok,
    outTok,
    cost,
    segmentValidationFailures,
    individualSegmentTranslations,
    segmentQualitySplitRetries,
  };
}

/**
 * Locale-independent: read source, extract segments (same options as translation), then refresh
 * `markdown_source_issues` and stderr warnings. Call once per markdown file before parallel
 * per-locale work so diagnostics are not repeated for every locale.
 */
export async function scanAndRecordMarkdownSourceIssuesForTranslate(
  absSource: string,
  relPath: string,
  config: I18nDocTranslateConfig,
  cache: TranslationCache,
  opts: TranslateRunOptions
): Promise<void> {
  if (config.doc.warnMarkdownSourceIssues === false || opts.noCache || opts.dryRun) {
    return;
  }
  const content = fs.readFileSync(absSource, "utf8");
  const blockIdx = opts.documentationBlockIndex ?? 0;
  const fileTrackingKey = documentationFileTrackingKey(blockIdx, relPath);
  const md = new MarkdownExtractor();
  const mdExtractOpts = buildMarkdownExtractOpts(config.doc);
  const segments = md.extract(content, relPath, mdExtractOpts);
  const markdownIssueRows: MarkdownSourceIssueInsert[] = [];
  for (const s of segments) {
    markdownIssueRows.push(...collectMarkdownIssuesForSegment(s, fileTrackingKey));
  }
  markdownIssueRows.push(...collectMalformedAdmonitionRows(content, fileTrackingKey));
  await withCacheMutex(opts.cacheMutex, () =>
    cache.replaceMarkdownIssuesForFilepath(fileTrackingKey, markdownIssueRows)
  );
  if (markdownIssueRows.length > 0) {
    for (const row of markdownIssueRows) {
      const ln = row.startLine ?? "?";
      console.warn(
        chalk.yellow(
          `${t("  Warning: Markdown source {{path}}:{{line}} [{{code}}] {{detail}}", {
            path: relPath,
            line: ln,
            code: row.issueCode,
            detail: row.detail,
          })}\n`
        )
      );
    }
  }
}

function promptContextHashFor(
  glossary: Glossary,
  locale: string,
  opts: TranslateRunOptions
): string {
  return computeGuidanceFingerprint(glossary, locale, opts.translationContextFingerprint ?? "");
}

function reviewStoreMtimeMs(opts: TranslateRunOptions): number | null {
  if (!opts.configPath) {
    return null;
  }
  const storePath = glossaryReviewStorePath(opts.configPath);
  if (!fs.existsSync(storePath)) {
    return null;
  }
  try {
    return fs.statSync(storePath).mtimeMs;
  } catch {
    return null;
  }
}

function glossaryReviewFileSkipAllowed(
  opts: TranslateRunOptions,
  glossary: Glossary,
  locale: string,
  relPath: string,
  content: string,
  outPath: string,
  kind: "markdown" | "astro"
): boolean {
  const storeMtime = reviewStoreMtimeMs(opts);
  if (storeMtime !== null && fs.existsSync(outPath)) {
    try {
      if (storeMtime > fs.statSync(outPath).mtimeMs) {
        return false;
      }
    } catch {
      return false;
    }
  }
  if (!opts.glossaryReviewStore) {
    return true;
  }
  return !glossaryReviewOutputNeedsRefresh(opts.glossaryReviewStore, glossary, {
    locale,
    relPath,
    fileContent: content,
    outputPath: outPath,
    kind,
  });
}

function filterReviewLabels(
  opts: TranslateRunOptions,
  issues: LockedUiLabelIssue[],
  args: { locale: string; relPath: string; sourceText: string; chosenText: string }
): LockedUiLabelIssue[] {
  return filterAcknowledgedLabelIssues(issues, opts.glossaryReviewStore, args);
}

/** Unchanged-file skip is allowed when every forced term in the source is already in the output. */
function forcedGlossaryOutputIsCurrent(
  glossary: Glossary,
  locale: string,
  source: string,
  outPath: string
): boolean {
  if (!glossary.sourceHasForcedTerm(source, locale)) {
    return true;
  }
  if (!fs.existsSync(outPath)) {
    return false;
  }
  const output = fs.readFileSync(outPath, "utf8");
  return glossary.missingForcedTranslations(source, output, locale).length === 0;
}

export async function translateMarkdownFile(
  absSource: string,
  relPath: string,
  locale: string,
  config: I18nDocTranslateConfig,
  cache: TranslationCache | null,
  client: LlmClient | null,
  glossary: Glossary,
  opts: TranslateRunOptions,
  hitKeys: Set<string>,
  translatedMarkdownRelPaths: ReadonlySet<string>,
  fileContentCache?: FileContentCache
): Promise<{ skipped: boolean; totals: TranslateTotals }> {
  const totals: TranslateTotals = {
    filesWritten: 0,
    filesSkipped: 0,
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
  };

  // Use file content cache if provided, otherwise fall back to direct reads
  const fileData = fileContentCache
    ? fileContentCache.readFile(absSource)
    : {
        content: fs.readFileSync(absSource, "utf8"),
        hash: hashFileContent(fs.readFileSync(absSource, "utf8")),
        mtime: fs.statSync(absSource).mtime.toISOString(),
      };
  const content = fileData.content;
  const fileHash = fileData.hash;
  const sourceFileMtime = fileData.mtime;
  const promptContextHash = promptContextHashFor(glossary, locale, opts);
  /** Cwd-relative posix path for `translations.filepath` metadata (aligned with JSON/SVG). */
  const translationFilepathMeta = relPath.split(path.sep).join("/");
  const outPath = resolveTranslatedOutputPath(config, opts.cwd, locale, relPath, "markdown");
  const blockIdx = opts.documentationBlockIndex ?? 0;
  const fileTrackingKey = documentationFileTrackingKey(blockIdx, relPath);

  if (opts.force && cache && !opts.noCache) {
    await withCacheMutex(opts.cacheMutex, () => cache.clearFile(fileTrackingKey, locale));
    if (opts.verbose) {
      console.log(
        chalk.yellow(
          t("  🔄 Force mode: cleared file tracking for {{path}} ({{locale}})", {
            path: relPath,
            locale,
          })
        )
      );
    }
  }

  const fileTrackingMatches =
    cache && !opts.noCache
      ? await withCacheMutex(opts.cacheMutex, () =>
          cache.fileTrackingMatches(fileTrackingKey, locale, fileHash, promptContextHash)
        )
      : false;

  if (
    !opts.force &&
    !opts.forceUpdate &&
    !opts.recheckGlossaryWarnings &&
    cache &&
    !opts.noCache &&
    canSkipUnchangedTranslatedFile(locale, opts.checkCache) &&
    fileTrackingMatches &&
    translatedOutputIsCurrent(outPath, sourceFileMtime) &&
    forcedGlossaryOutputIsCurrent(glossary, locale, content, outPath) &&
    glossaryReviewFileSkipAllowed(opts, glossary, locale, relPath, content, outPath, "markdown")
  ) {
    logFileUnchanged(
      locale,
      relPath,
      opts.verbose,
      chalk.gray(
        t("{{ts}} - {{locale}}  {{path}} (unchanged)", {
          ts: timestamp(),
          locale,
          path: relPath,
        })
      )
    );
    totals.filesSkipped = 1;
    totals.filesProcessed = 0;
    return { skipped: true, totals };
  }

  const fileStartTime = Date.now();
  const md = new MarkdownExtractor();
  const mdExtractOpts = buildMarkdownExtractOpts(config.doc);
  const segments = md.extract(content, relPath, mdExtractOpts);

  const translatableCount = segments.filter((s) => s.translatable).length;
  reportFileStart(
    { locale, path: relPath, total: segments.length, translatable: translatableCount },
    chalk.yellow(
      t("{{locale}} {{path}}: {{count}} segments ({{translatable}} translatable)", {
        plurals: true,
        locale,
        path: relPath,
        count: segments.length,
        translatable: translatableCount,
      })
    )
  );
  const translations = new Map<string, DocSegmentTranslation>();
  const placeholderById = new Map<string, ProtectState>();
  const originalContentByHash = new Map<string, string>();
  const toBatch: Segment[] = [];
  const segmentIndicesInDoc: number[] = [];
  const clearedFailureHashes = new Set<string>();
  const failureTracker: FailureTracker | undefined =
    !opts.dryRun && cache && !opts.noCache
      ? {
          clearSegmentFailures: async (sourceHash: string, targetLocale: string) => {
            await withCacheMutex(opts.cacheMutex, () =>
              cache.clearSegmentFailures(sourceHash, targetLocale)
            );
          },
          addSegmentFailures: async (rows: TranslationFailureInsert[]) => {
            await withCacheMutex(opts.cacheMutex, () => cache.addSegmentFailures(rows));
          },
        }
      : undefined;
  const emphasisOn = resolveMarkdownEmphasisPlaceholders(locale, config.doc, config, opts);

  let segmentsCached = 0;

  // Collect translatable segment hashes for batch cache lookup
  const translatableSegments: { s: Segment; docIdx: number }[] = [];
  for (let docIdx = 0; docIdx < segments.length; docIdx++) {
    const s = segments[docIdx]!;
    if (s.translatable) {
      translatableSegments.push({ s, docIdx });
    }
  }

  // Batch cache lookup: fetch all cached segments in one query
  let batchCacheHits:
    Map<string, { text: string; model: string | null; glossaryWarning: boolean }> | undefined;
  if (!opts.force && cache && !opts.noCache && translatableSegments.length > 0) {
    const hashes = translatableSegments.map(({ s }) => s.hash);
    batchCacheHits = await withCacheMutex(opts.cacheMutex, () =>
      cache.getSegmentsBatch(hashes, locale, promptContextHash)
    );
  }

  const cachedGlossaryMisses = new Set<string>();
  // Process segments: use batch cache results and validate
  for (const { s, docIdx } of translatableSegments) {
    const correction = findActiveCorrection(opts.glossaryReviewStore, glossary, {
      locale,
      relPath,
      sourceText: s.content,
    });
    if (correction) {
      translations.set(s.hash, {
        text: correction.approvedText,
        modelUsed: "glossary-review",
      });
      segmentsCached++;
      continue;
    }
    const cached = batchCacheHits?.get(s.hash);
    if (cached) {
      const quality = await validateDocTranslatePair(
        s,
        cached.text,
        docTranslatePairOptions(glossary, locale, s.content)
      );
      const scriptIssue = translationScriptIssue(cached.text, locale, s.content);
      const checkLockedLabels = !(cached.glossaryWarning && !opts.recheckGlossaryWarnings);
      const glossaryErrors = glossaryCacheMissErrors(
        glossary,
        locale,
        s.content,
        cached.text,
        cached.model,
        checkLockedLabels,
        relPath,
        (issues) => {
          const unresolved = filterReviewLabels(opts, issues, {
            locale,
            relPath,
            sourceText: s.content,
            chosenText: cached.text,
          });
          if (unresolved.length > 0) {
            cachedGlossaryMisses.add(s.hash);
          }
          return unresolved;
        }
      );
      if (
        cached.glossaryWarning &&
        opts.recheckGlossaryWarnings &&
        glossaryErrors.length === 0 &&
        quality.ok &&
        !scriptIssue &&
        cache
      ) {
        await withCacheMutex(opts.cacheMutex, () => cache.clearGlossaryWarning(s.hash, locale));
      }
      if (quality.ok && !scriptIssue && glossaryErrors.length === 0) {
        const modelUsed = cached.model?.trim();
        translations.set(s.hash, {
          text: cached.text,
          ...(modelUsed ? { modelUsed } : {}),
          ...(cached.glossaryWarning && !opts.recheckGlossaryWarnings
            ? { glossaryWarning: true }
            : {}),
        });
        hitKeys.add(`${s.hash}|${locale}`);
        segmentsCached++;
        if (failureTracker) {
          await failureTracker.clearSegmentFailures(s.hash, locale);
        }
        continue;
      } else if (opts.verbose) {
        console.warn(
          chalk.yellow(
            t(
              "  Warning: {{path}} ({{locale}}): cache rejected for segment (hash {{hash}}): {{errors}}",
              {
                path: relPath,
                locale,
                hash: s.hash,
                errors: [
                  ...quality.errors,
                  ...glossaryErrors,
                  ...(scriptIssue ? [scriptIssue.message] : []),
                ].join("; "),
              }
            )
          )
        );
      }
    }

    // Cache miss or validation failed: prepare for translation
    if (failureTracker && !clearedFailureHashes.has(s.hash)) {
      await failureTracker.clearSegmentFailures(s.hash, locale);
      clearedFailureHashes.add(s.hash);
    }
    originalContentByHash.set(s.hash, s.content);
    const { text: protectedText, state: st } = protectSegmentForTranslation(
      s.content,
      glossary,
      locale,
      true,
      emphasisOn,
      documentationExpressionProtection(config.doc)
    );
    placeholderById.set(s.id, st);
    toBatch.push({ ...s, content: protectedText });
    segmentIndicesInDoc.push(docIdx);
  }

  reportCachedFileProgress(locale, relPath, segmentsCached, translatableCount);

  const batchSize = config.batchSize ?? 20;
  const maxBatchChars = config.maxBatchChars ?? 4096;
  const batchConcurrency = opts.batchConcurrency ?? config.batchConcurrency ?? 4;
  const splitCfg = segmentSplittingSchema.parse(config.doc.segmentSplitting ?? {});

  const {
    map,
    inTok,
    outTok,
    cost,
    segmentValidationFailures: segValFail,
    individualSegmentTranslations: indivSeg,
    segmentQualitySplitRetries: qualitySplitRetries,
  } = await translateSegmentsBatched(
    toBatch,
    placeholderById,
    originalContentByHash,
    locale,
    glossary,
    client,
    opts.dryRun,
    opts.verbose,
    batchSize,
    maxBatchChars,
    "markdown",
    batchConcurrency,
    translatePromptFormatToResponseFormat(opts.promptFormat),
    {
      relativePath: relPath,
      totalSegments: segments.length,
      segmentIndicesInDoc,
    },
    translationFailureLogDir(opts, config.cacheDir),
    failureTracker,
    { filepath: translationFilepathMeta },
    {
      qualityRetrySplit: splitCfg.qualityRetrySplit,
      maxQualityRetrySplitDepth: splitCfg.maxQualityRetrySplitDepth,
      emphasisPlaceholders: emphasisOn,
      expressionProtection: documentationExpressionProtection(config.doc),
      cachedGlossaryMisses,
      onGlossaryWarning: (item) => opts.glossaryWarningCollector?.add(item),
      filterLabelIssues: (issues, sourceText, chosenText) =>
        filterReviewLabels(opts, issues, { locale, relPath, sourceText, chosenText }),
    },
    opts.abortSignal
  );

  for (const [h, t] of map) {
    translations.set(h, t);
  }
  totals.inputTokens += inTok;
  totals.outputTokens += outTok;
  totals.costUsd = (totals.costUsd ?? 0) + cost;
  totals.segmentValidationFailures = (totals.segmentValidationFailures ?? 0) + segValFail;
  totals.individualSegmentTranslations = (totals.individualSegmentTranslations ?? 0) + indivSeg;
  totals.segmentQualitySplitRetries =
    (totals.segmentQualitySplitRetries ?? 0) + qualitySplitRetries;

  for (const s of segments) {
    if (s.translatable && translations.has(s.hash)) {
      hitKeys.add(`${s.hash}|${locale}`);
    }
  }

  const merged: Segment[] = segments.map((s) => ({
    ...s,
    content: s.translatable
      ? (segmentTranslationText(translations.get(s.hash)) ?? s.content)
      : s.content,
  }));

  const v = await validateTranslation(segments, merged);
  if (!opts.dryRun && (!v.valid || v.warnings.length > 0)) {
    const parts = [...v.errors, ...v.warnings];
    console.warn(chalk.yellow(`  Warning: ${relPath} (${locale}): ${parts.join("; ")}`));
  }

  let output = md.reassemble(segments, translations);

  if (shouldRewriteFlatMarkdownLinks(config)) {
    const mo = config.doc.docsOutput;
    const docsRoot = mo.linkRewriteDocsRoot?.trim() || ".";
    const { i18nPrefix } = computeFlatLinkRewritePrefixes(opts.cwd, docsRoot, config.doc.outputDir);
    const depthPrefix = computePerFileDepthPrefix(opts.cwd, config, locale, relPath);
    const parsed = matter(output);
    const newBody = rewriteDocLinksForFlatOutput(parsed.content, locale, i18nPrefix, depthPrefix, {
      cwd: opts.cwd,
      config,
      currentSourceRelPath: normalizeMarkdownRelPath(relPath),
      translatedMarkdownRelPaths,
    });
    output = matterStringify(newBody, parsed.data);
  } else if (shouldRewriteVitepressLinks(config)) {
    const parsed = matter(output);
    const vpCtx = vitepressLinkNormalizeContext(
      config,
      normalizeMarkdownRelPath(relPath),
      locale,
      opts.cwd
    );
    parsed.content = normalizeVitepressDocLinks(parsed.content, vpCtx);
    normalizeVitepressFrontmatterLinks(parsed.data as Record<string, unknown>, vpCtx);
    output = matterStringify(parsed.content, parsed.data);
  } else if (shouldRewriteNextraLinks(config)) {
    const parsed = matter(output);
    const newBody = normalizeNextraDocLinks(
      parsed.content,
      nextraLinkNormalizeContext(config, normalizeMarkdownRelPath(relPath))
    );
    output = matterStringify(newBody, parsed.data);
  } else if (shouldRewriteFumadocsLinks(config)) {
    const parsed = matter(output);
    const newBody = normalizeFumadocsDocLinks(
      parsed.content,
      fumadocsLinkNormalizeContext(config, normalizeMarkdownRelPath(relPath))
    );
    output = matterStringify(newBody, parsed.data);
  }

  const moPost = config.doc.docsOutput.postProcessing;
  if (moPost && (moPost.languageListBlock || (moPost.regexAdjustments?.length ?? 0) > 0)) {
    const absSource = path.join(opts.cwd, relPath);
    const docStem = path.parse(relPath).name;
    output = applyMarkdownPostProcessing(output, {
      config,
      cwd: opts.cwd,
      relPath,
      locale,
      absSource,
      absTranslated: outPath,
      verbose: opts.verbose,
      docStem,
    });
  }

  if (config.doc.addFrontmatter !== false && !opts.dryRun) {
    const translationModels = collectTranslationModelsFromSegments(segments, translations);
    output = addTranslationMetadata(
      output,
      sourceFileMtime,
      fileHash,
      locale,
      relPath,
      translationModels
    );
  }

  if (!opts.dryRun) {
    throwIfAbortSignal(opts.abortSignal);
    writeAtomicUtf8(outPath, output);
    if (cache && !opts.noCache) {
      await withCacheMutex(opts.cacheMutex, () => {
        cache.setFileStatus(fileTrackingKey, locale, fileHash, promptContextHash);
        for (const s of segments) {
          if (!s.translatable) {
            continue;
          }
          const entry = translations.get(s.hash);
          if (entry === undefined || entry.modelUsed === undefined) {
            continue;
          }
          cache.setSegment(
            s.hash,
            locale,
            s.content,
            entry.text,
            entry.modelUsed,
            translationFilepathMeta,
            s.startLine ?? null,
            promptContextHash,
            entry.glossaryWarning === true
          );
        }
      });
    }
    totals.filesWritten = 1;
  } else {
    totals.filesWritten = 0;
  }

  const segmentsNew = translatableCount - segmentsCached;
  totals.segmentsCached = segmentsCached;
  totals.segmentsTranslated = segmentsNew;
  totals.filesProcessed = 1;
  logTranslateFileComplete(
    locale,
    relPath,
    outPath,
    segmentsCached,
    segmentsNew,
    Date.now() - fileStartTime,
    totals.costUsd ?? 0,
    opts.abortSignal
  );

  return { skipped: false, totals };
}

export async function translateAstroFile(
  absSource: string,
  relPath: string,
  locale: string,
  config: I18nDocTranslateConfig,
  cache: TranslationCache | null,
  client: LlmClient | null,
  glossary: Glossary,
  opts: TranslateRunOptions,
  hitKeys: Set<string>,
  fileContentCache?: FileContentCache
): Promise<{ skipped: boolean; totals: TranslateTotals }> {
  const totals: TranslateTotals = {
    filesWritten: 0,
    filesSkipped: 0,
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
  };

  const fileData = fileContentCache
    ? fileContentCache.readFile(absSource)
    : {
        content: fs.readFileSync(absSource, "utf8"),
        hash: hashFileContent(fs.readFileSync(absSource, "utf8")),
        mtime: fs.statSync(absSource).mtime.toISOString(),
      };
  const content = fileData.content;
  const fileHash = fileData.hash;
  const sourceFileMtime = fileData.mtime;
  const promptContextHash = promptContextHashFor(glossary, locale, opts);
  const translationFilepathMeta = relPath.split(path.sep).join("/");
  const outPath = resolveTranslatedOutputPath(config, opts.cwd, locale, relPath, "markdown");
  const outRelPosix = path.relative(opts.cwd, outPath).split(path.sep).join("/");
  const blockIdx = opts.documentationBlockIndex ?? 0;
  const fileTrackingKey = documentationFileTrackingKey(blockIdx, relPath);

  if (opts.force && cache && !opts.noCache) {
    await withCacheMutex(opts.cacheMutex, () => cache.clearFile(fileTrackingKey, locale));
    if (opts.verbose) {
      console.log(
        chalk.yellow(
          t("  🔄 Force mode: cleared file tracking for {{path}} ({{locale}})", {
            path: relPath,
            locale,
          })
        )
      );
    }
  }

  const fileTrackingMatches =
    cache && !opts.noCache
      ? await withCacheMutex(opts.cacheMutex, () =>
          cache.fileTrackingMatches(fileTrackingKey, locale, fileHash, promptContextHash)
        )
      : false;

  if (
    !opts.force &&
    !opts.forceUpdate &&
    !opts.recheckGlossaryWarnings &&
    cache &&
    !opts.noCache &&
    canSkipUnchangedTranslatedFile(locale, opts.checkCache) &&
    fileTrackingMatches &&
    translatedOutputIsCurrent(outPath, sourceFileMtime) &&
    forcedGlossaryOutputIsCurrent(glossary, locale, content, outPath) &&
    glossaryReviewFileSkipAllowed(opts, glossary, locale, relPath, content, outPath, "astro")
  ) {
    logFileUnchanged(
      locale,
      relPath,
      opts.verbose,
      chalk.gray(
        t("{{ts}} - {{locale}}  {{path}} (unchanged)", {
          ts: timestamp(),
          locale,
          path: relPath,
        })
      )
    );
    totals.filesSkipped = 1;
    totals.filesProcessed = 0;
    return { skipped: true, totals };
  }

  const fileStartTime = Date.now();
  const expressionProtection = documentationExpressionProtection(config.doc);
  const astro = new AstroTemplateExtractor();
  astro.setExtractOptions(expressionProtection);
  const segments = astro.extract(content, relPath);
  astro.setReassembleContext({
    importDepthDelta: computeImportDepthDelta(relPath, outRelPosix),
  });

  const translatableCount = segments.filter((s) => s.translatable).length;
  reportFileStart(
    { locale, path: relPath, total: segments.length, translatable: translatableCount },
    chalk.yellow(
      t("{{locale}} {{path}}: {{count}} segments ({{translatable}} translatable) [astro]", {
        plurals: true,
        locale,
        path: relPath,
        count: segments.length,
        translatable: translatableCount,
      })
    )
  );

  const translations = new Map<string, DocSegmentTranslation>();
  const placeholderById = new Map<string, ProtectState>();
  const originalContentByHash = new Map<string, string>();
  const toBatch: Segment[] = [];
  const segmentIndicesInDoc: number[] = [];
  const clearedFailureHashes = new Set<string>();
  const failureTracker: FailureTracker | undefined =
    !opts.dryRun && cache && !opts.noCache
      ? {
          clearSegmentFailures: async (sourceHash: string, targetLocale: string) => {
            await withCacheMutex(opts.cacheMutex, () =>
              cache.clearSegmentFailures(sourceHash, targetLocale)
            );
          },
          addSegmentFailures: async (rows: TranslationFailureInsert[]) => {
            await withCacheMutex(opts.cacheMutex, () => cache.addSegmentFailures(rows));
          },
        }
      : undefined;

  let segmentsCached = 0;
  const translatableSegments: { s: Segment; docIdx: number }[] = [];
  for (let docIdx = 0; docIdx < segments.length; docIdx++) {
    const s = segments[docIdx]!;
    if (s.translatable) {
      translatableSegments.push({ s, docIdx });
    }
  }

  let batchCacheHits:
    Map<string, { text: string; model: string | null; glossaryWarning: boolean }> | undefined;
  if (!opts.force && cache && !opts.noCache && translatableSegments.length > 0) {
    const hashes = translatableSegments.map(({ s }) => s.hash);
    batchCacheHits = await withCacheMutex(opts.cacheMutex, () =>
      cache.getSegmentsBatch(hashes, locale, promptContextHash)
    );
  }

  const cachedGlossaryMisses = new Set<string>();
  for (const { s, docIdx } of translatableSegments) {
    const correction = findActiveCorrection(opts.glossaryReviewStore, glossary, {
      locale,
      relPath,
      sourceText: s.content,
    });
    if (correction) {
      translations.set(s.hash, {
        text: correction.approvedText,
        modelUsed: "glossary-review",
      });
      segmentsCached++;
      continue;
    }
    const cached = batchCacheHits?.get(s.hash);
    if (cached) {
      const quality = await validateDocTranslatePair(
        s,
        cached.text,
        docTranslatePairOptions(glossary, locale, s.content)
      );
      const scriptIssue = translationScriptIssue(cached.text, locale, s.content);
      const checkLockedLabels = !(cached.glossaryWarning && !opts.recheckGlossaryWarnings);
      const glossaryErrors = glossaryCacheMissErrors(
        glossary,
        locale,
        s.content,
        cached.text,
        cached.model,
        checkLockedLabels,
        relPath,
        (issues) => {
          const unresolved = filterReviewLabels(opts, issues, {
            locale,
            relPath,
            sourceText: s.content,
            chosenText: cached.text,
          });
          if (unresolved.length > 0) {
            cachedGlossaryMisses.add(s.hash);
          }
          return unresolved;
        }
      );
      if (
        cached.glossaryWarning &&
        opts.recheckGlossaryWarnings &&
        glossaryErrors.length === 0 &&
        quality.ok &&
        !scriptIssue &&
        cache
      ) {
        await withCacheMutex(opts.cacheMutex, () => cache.clearGlossaryWarning(s.hash, locale));
      }
      if (quality.ok && !scriptIssue && glossaryErrors.length === 0) {
        const modelUsed = cached.model?.trim();
        translations.set(s.hash, {
          text: cached.text,
          ...(modelUsed ? { modelUsed } : {}),
          ...(cached.glossaryWarning && !opts.recheckGlossaryWarnings
            ? { glossaryWarning: true }
            : {}),
        });
        hitKeys.add(`${s.hash}|${locale}`);
        segmentsCached++;
        if (failureTracker) {
          await failureTracker.clearSegmentFailures(s.hash, locale);
        }
        continue;
      } else if (opts.verbose) {
        console.warn(
          chalk.yellow(
            t(
              "  Warning: {{path}} ({{locale}}): cache rejected for segment (hash {{hash}}): {{errors}}",
              {
                path: relPath,
                locale,
                hash: s.hash,
                errors: [
                  ...quality.errors,
                  ...glossaryErrors,
                  ...(scriptIssue ? [scriptIssue.message] : []),
                ].join("; "),
              }
            )
          )
        );
      }
    }

    if (failureTracker && !clearedFailureHashes.has(s.hash)) {
      await failureTracker.clearSegmentFailures(s.hash, locale);
      clearedFailureHashes.add(s.hash);
    }
    originalContentByHash.set(s.hash, s.content);
    const { text: protectedText, state: st } = protectSegmentForTranslation(
      s.content,
      glossary,
      locale,
      true,
      false,
      expressionProtection
    );
    placeholderById.set(s.id, st);
    toBatch.push({ ...s, content: protectedText });
    segmentIndicesInDoc.push(docIdx);
  }

  reportCachedFileProgress(locale, relPath, segmentsCached, translatableCount);

  const batchSize = config.batchSize ?? 20;
  const maxBatchChars = config.maxBatchChars ?? 4096;
  const batchConcurrency = opts.batchConcurrency ?? config.batchConcurrency ?? 4;
  const splitCfg = segmentSplittingSchema.parse(config.doc.segmentSplitting ?? {});

  const {
    map,
    inTok,
    outTok,
    cost,
    segmentValidationFailures: segValFail,
    individualSegmentTranslations: indivSeg,
    segmentQualitySplitRetries: qualitySplitRetries,
  } = await translateSegmentsBatched(
    toBatch,
    placeholderById,
    originalContentByHash,
    locale,
    glossary,
    client,
    opts.dryRun,
    opts.verbose,
    batchSize,
    maxBatchChars,
    "markdown",
    batchConcurrency,
    translatePromptFormatToResponseFormat(opts.promptFormat),
    {
      relativePath: relPath,
      totalSegments: segments.length,
      segmentIndicesInDoc,
    },
    translationFailureLogDir(opts, config.cacheDir),
    failureTracker,
    { filepath: translationFilepathMeta },
    {
      qualityRetrySplit: splitCfg.qualityRetrySplit,
      maxQualityRetrySplitDepth: splitCfg.maxQualityRetrySplitDepth,
      emphasisPlaceholders: false,
      expressionProtection,
      cachedGlossaryMisses,
      onGlossaryWarning: (item) => opts.glossaryWarningCollector?.add(item),
    },
    opts.abortSignal
  );

  for (const [h, t] of map) {
    translations.set(h, t);
  }
  totals.inputTokens += inTok;
  totals.outputTokens += outTok;
  totals.costUsd = (totals.costUsd ?? 0) + cost;
  totals.segmentValidationFailures = (totals.segmentValidationFailures ?? 0) + segValFail;
  totals.individualSegmentTranslations = (totals.individualSegmentTranslations ?? 0) + indivSeg;
  totals.segmentQualitySplitRetries =
    (totals.segmentQualitySplitRetries ?? 0) + qualitySplitRetries;

  for (const s of segments) {
    if (s.translatable && translations.has(s.hash)) {
      hitKeys.add(`${s.hash}|${locale}`);
    }
  }

  const merged: Segment[] = segments.map((s) => ({
    ...s,
    content: s.translatable
      ? (segmentTranslationText(translations.get(s.hash)) ?? s.content)
      : s.content,
  }));

  const v = await validateTranslation(segments, merged);
  if (!opts.dryRun && (!v.valid || v.warnings.length > 0)) {
    const parts = [...v.errors, ...v.warnings];
    console.warn(chalk.yellow(`  Warning: ${relPath} (${locale}): ${parts.join("; ")}`));
  }

  let output = astro.reassemble(segments, translations);

  const moPost = config.doc.docsOutput.postProcessing;
  if (moPost && (moPost.regexAdjustments?.length ?? 0) > 0) {
    const docStem = path.parse(relPath).name;
    output = applyMarkdownPostProcessing(output, {
      config,
      cwd: opts.cwd,
      relPath,
      locale,
      absSource,
      absTranslated: outPath,
      verbose: opts.verbose,
      docStem,
    });
  }

  if (config.doc.addFrontmatter !== false && !opts.dryRun) {
    const translationModels = collectTranslationModelsFromSegments(segments, translations);
    output = addTranslationMetadata(
      output,
      sourceFileMtime,
      fileHash,
      locale,
      relPath,
      translationModels
    );
  }

  if (!opts.dryRun) {
    throwIfAbortSignal(opts.abortSignal);
    writeAtomicUtf8(outPath, output);
    if (cache && !opts.noCache) {
      await withCacheMutex(opts.cacheMutex, () => {
        cache.setFileStatus(fileTrackingKey, locale, fileHash, promptContextHash);
        for (const s of segments) {
          if (!s.translatable) {
            continue;
          }
          const entry = translations.get(s.hash);
          if (entry === undefined || entry.modelUsed === undefined) {
            continue;
          }
          cache.setSegment(
            s.hash,
            locale,
            s.content,
            entry.text,
            entry.modelUsed,
            translationFilepathMeta,
            s.startLine ?? null,
            promptContextHash,
            entry.glossaryWarning === true
          );
        }
      });
    }
    totals.filesWritten = 1;
  } else {
    totals.filesWritten = 0;
  }

  const segmentsNew = translatableCount - segmentsCached;
  totals.segmentsCached = segmentsCached;
  totals.segmentsTranslated = segmentsNew;
  totals.filesProcessed = 1;
  logTranslateFileComplete(
    locale,
    relPath,
    outPath,
    segmentsCached,
    segmentsNew,
    Date.now() - fileStartTime,
    totals.costUsd ?? 0,
    opts.abortSignal
  );

  return { skipped: false, totals };
}

function htmlMarkerConfig(config: I18nDocTranslateConfig): {
  languageList: HtmlLanguageListConfig;
  hreflang: HtmlHreflangConfig;
} {
  const html = config.doc.docsOutput.html;
  return {
    languageList: { ...defaultLanguageList(), ...html?.languageList },
    hreflang: { ...defaultHreflang(), ...html?.hreflang },
  };
}

/** Mix language-list, hreflang, and asset config into the file-tracking hash, not the segment key. */
function htmlFileTrackingHash(content: string, config: I18nDocTranslateConfig): string {
  const extra = JSON.stringify({
    sourceLocale: config.sourceLocale,
    targetLocales: [...config.targetLocales].sort(),
    html: config.doc.docsOutput.html ?? null,
    localizedAssets: config.doc.docsOutput.localizedAssets ?? null,
    style: config.doc.docsOutput.style ?? null,
  });
  return hashFileContent(`${content}\n${extra}`);
}

export async function translateHtmlFile(
  absSource: string,
  relPath: string,
  locale: string,
  config: I18nDocTranslateConfig,
  cache: TranslationCache | null,
  client: LlmClient | null,
  glossary: Glossary,
  opts: TranslateRunOptions,
  hitKeys: Set<string>,
  translatedHtmlRelPaths: ReadonlySet<string>,
  fileContentCache?: FileContentCache
): Promise<{ skipped: boolean; totals: TranslateTotals }> {
  const totals: TranslateTotals = {
    filesWritten: 0,
    filesSkipped: 0,
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
  };

  const fileData = fileContentCache
    ? fileContentCache.readFile(absSource)
    : {
        content: fs.readFileSync(absSource, "utf8"),
        hash: hashFileContent(fs.readFileSync(absSource, "utf8")),
        mtime: fs.statSync(absSource).mtime.toISOString(),
      };
  const content = fileData.content;
  const fileHash = htmlFileTrackingHash(content, config);
  const sourceFileMtime = fileData.mtime;
  const promptContextHash = promptContextHashFor(glossary, locale, opts);
  const translationFilepathMeta = relPath.split(path.sep).join("/");
  const outPath = resolveTranslatedOutputPath(config, opts.cwd, locale, relPath, "html");
  const blockIdx = opts.documentationBlockIndex ?? 0;
  const fileTrackingKey = documentationFileTrackingKey(blockIdx, relPath);

  if (opts.force && cache && !opts.noCache) {
    await withCacheMutex(opts.cacheMutex, () => cache.clearFile(fileTrackingKey, locale));
  }

  const fileTrackingMatches =
    cache && !opts.noCache
      ? await withCacheMutex(opts.cacheMutex, () =>
          cache.fileTrackingMatches(fileTrackingKey, locale, fileHash, promptContextHash)
        )
      : false;

  if (
    !opts.force &&
    !opts.forceUpdate &&
    !opts.recheckGlossaryWarnings &&
    cache &&
    !opts.noCache &&
    canSkipUnchangedTranslatedFile(locale, opts.checkCache) &&
    fileTrackingMatches &&
    translatedOutputIsCurrent(outPath, sourceFileMtime) &&
    forcedGlossaryOutputIsCurrent(glossary, locale, content, outPath)
  ) {
    logFileUnchanged(
      locale,
      relPath,
      opts.verbose,
      chalk.gray(
        t("{{ts}} - {{locale}}  {{path}} (unchanged)", {
          ts: timestamp(),
          locale,
          path: relPath,
        })
      )
    );
    totals.filesSkipped = 1;
    totals.filesProcessed = 0;
    return { skipped: true, totals };
  }

  const fileStartTime = Date.now();
  const expressionProtection = documentationExpressionProtection(config.doc);
  const html = new HtmlTemplateExtractor();
  const segments = html.extract(content, relPath);
  for (const warning of html.charsetWarnings) {
    console.warn(
      chalk.yellow(
        t("Warning: {{path}}: HTML charset is not utf-8 ({{detail}})", {
          path: relPath,
          detail: warning,
        })
      )
    );
  }
  html.setReassembleContext({ locale, dir: getTextDirection(locale) });

  const translatableCount = segments.filter((s) => s.translatable).length;
  reportFileStart(
    { locale, path: relPath, total: segments.length, translatable: translatableCount },
    chalk.yellow(
      t("{{locale}} {{path}}: {{count}} segments ({{translatable}} translatable) [html]", {
        plurals: true,
        locale,
        path: relPath,
        count: segments.length,
        translatable: translatableCount,
      })
    )
  );

  const translations = new Map<string, DocSegmentTranslation>();
  const placeholderById = new Map<string, ProtectState>();
  const originalContentByHash = new Map<string, string>();
  const toBatch: Segment[] = [];
  const segmentIndicesInDoc: number[] = [];
  const clearedFailureHashes = new Set<string>();
  const failureTracker: FailureTracker | undefined =
    !opts.dryRun && cache && !opts.noCache
      ? {
          clearSegmentFailures: async (sourceHash: string, targetLocale: string) => {
            await withCacheMutex(opts.cacheMutex, () =>
              cache.clearSegmentFailures(sourceHash, targetLocale)
            );
          },
          addSegmentFailures: async (rows: TranslationFailureInsert[]) => {
            await withCacheMutex(opts.cacheMutex, () => cache.addSegmentFailures(rows));
          },
        }
      : undefined;

  let segmentsCached = 0;
  const translatableSegments: { s: Segment; docIdx: number }[] = [];
  for (let docIdx = 0; docIdx < segments.length; docIdx++) {
    const s = segments[docIdx]!;
    if (s.translatable) {
      translatableSegments.push({ s, docIdx });
    }
  }

  let batchCacheHits:
    Map<string, { text: string; model: string | null; glossaryWarning: boolean }> | undefined;
  if (!opts.force && cache && !opts.noCache && translatableSegments.length > 0) {
    const hashes = translatableSegments.map(({ s }) => s.hash);
    batchCacheHits = await withCacheMutex(opts.cacheMutex, () =>
      cache.getSegmentsBatch(hashes, locale, promptContextHash)
    );
  }

  for (const { s, docIdx } of translatableSegments) {
    const cached = batchCacheHits?.get(s.hash);
    if (cached) {
      const quality = await validateDocTranslatePair(
        s,
        cached.text,
        docTranslatePairOptions(glossary, locale, s.content)
      );
      const scriptIssue = translationScriptIssue(cached.text, locale, s.content);
      const tagIssue = compareHtmlTagKindSequences(s.content, cached.text);
      const glossaryErrors = glossaryCacheMissErrors(
        glossary,
        locale,
        s.content,
        cached.text,
        cached.model,
        false
      );
      if (quality.ok && !scriptIssue && !tagIssue && glossaryErrors.length === 0) {
        const modelUsed = cached.model?.trim();
        translations.set(s.hash, {
          text: cached.text,
          ...(modelUsed ? { modelUsed } : {}),
        });
        hitKeys.add(`${s.hash}|${locale}`);
        segmentsCached++;
        if (failureTracker) {
          await failureTracker.clearSegmentFailures(s.hash, locale);
        }
        continue;
      } else if (opts.verbose) {
        console.warn(
          chalk.yellow(
            t(
              "  Warning: {{path}} ({{locale}}): cache rejected for segment (hash {{hash}}): {{errors}}",
              {
                path: relPath,
                locale,
                hash: s.hash,
                errors: [
                  ...quality.errors,
                  ...glossaryErrors,
                  ...(scriptIssue ? [scriptIssue.message] : []),
                  ...(tagIssue ? [tagIssue] : []),
                ].join("; "),
              }
            )
          )
        );
      }
    }

    if (failureTracker && !clearedFailureHashes.has(s.hash)) {
      await failureTracker.clearSegmentFailures(s.hash, locale);
      clearedFailureHashes.add(s.hash);
    }
    originalContentByHash.set(s.hash, s.content);
    const { text: protectedText, state: st } = protectSegmentForTranslation(
      s.content,
      glossary,
      locale,
      true,
      false,
      expressionProtection
    );
    placeholderById.set(s.id, st);
    toBatch.push({ ...s, content: protectedText });
    segmentIndicesInDoc.push(docIdx);
  }

  reportCachedFileProgress(locale, relPath, segmentsCached, translatableCount);

  const batchSize = config.batchSize ?? 20;
  const maxBatchChars = config.maxBatchChars ?? 4096;
  const batchConcurrency = opts.batchConcurrency ?? config.batchConcurrency ?? 4;
  const splitCfg = segmentSplittingSchema.parse(config.doc.segmentSplitting ?? {});

  const {
    map,
    inTok,
    outTok,
    cost,
    segmentValidationFailures: segValFail,
    individualSegmentTranslations: indivSeg,
    segmentQualitySplitRetries: qualitySplitRetries,
  } = await translateSegmentsBatched(
    toBatch,
    placeholderById,
    originalContentByHash,
    locale,
    glossary,
    client,
    opts.dryRun,
    opts.verbose,
    batchSize,
    maxBatchChars,
    "html",
    batchConcurrency,
    translatePromptFormatToResponseFormat(opts.promptFormat),
    {
      relativePath: relPath,
      totalSegments: segments.length,
      segmentIndicesInDoc,
    },
    translationFailureLogDir(opts, config.cacheDir),
    failureTracker,
    { filepath: translationFilepathMeta },
    {
      qualityRetrySplit: splitCfg.qualityRetrySplit,
      maxQualityRetrySplitDepth: splitCfg.maxQualityRetrySplitDepth,
      emphasisPlaceholders: false,
      expressionProtection,
      onGlossaryWarning: (item) => opts.glossaryWarningCollector?.add(item),
      filterLabelIssues: (issues, sourceText, chosenText) =>
        filterReviewLabels(opts, issues, { locale, relPath, sourceText, chosenText }),
    },
    opts.abortSignal
  );

  for (const [h, translated] of map) {
    translations.set(h, translated);
  }
  totals.inputTokens += inTok;
  totals.outputTokens += outTok;
  totals.costUsd = (totals.costUsd ?? 0) + cost;
  totals.segmentValidationFailures = (totals.segmentValidationFailures ?? 0) + segValFail;
  totals.individualSegmentTranslations = (totals.individualSegmentTranslations ?? 0) + indivSeg;
  totals.segmentQualitySplitRetries =
    (totals.segmentQualitySplitRetries ?? 0) + qualitySplitRetries;

  for (const s of segments) {
    if (s.translatable && translations.has(s.hash)) {
      hitKeys.add(`${s.hash}|${locale}`);
    }
  }

  let output = html.reassemble(segments, translations);
  const assets = config.doc.docsOutput.localizedAssets;
  output = rewriteHtmlLinks(output, {
    cwd: opts.cwd,
    config,
    locale,
    sourceRelPath: relPath,
    translatedHtmlRelPaths,
    ...(assets ? { localizedAssets: assets } : {}),
  });
  const availableLocales = new Set([config.sourceLocale, ...config.targetLocales]);
  output = applyHtmlMarkerBlocks(output, {
    cwd: opts.cwd,
    config,
    locale,
    sourceRelPath: relPath,
    absCurrentFile: outPath,
    availableLocales,
    ...htmlMarkerConfig(config),
    verbose: opts.verbose,
  });

  if (!opts.dryRun) {
    throwIfAbortSignal(opts.abortSignal);
    writeAtomicUtf8(outPath, output);
    if (cache && !opts.noCache) {
      await withCacheMutex(opts.cacheMutex, () => {
        cache.setFileStatus(fileTrackingKey, locale, fileHash, promptContextHash);
        for (const s of segments) {
          if (!s.translatable) {
            continue;
          }
          const entry = translations.get(s.hash);
          if (entry === undefined || entry.modelUsed === undefined) {
            continue;
          }
          cache.setSegment(
            s.hash,
            locale,
            s.content,
            entry.text,
            entry.modelUsed,
            translationFilepathMeta,
            s.startLine ?? null,
            promptContextHash,
            entry.glossaryWarning === true
          );
        }
      });
    }
    totals.filesWritten = 1;
  }

  const segmentsNew = translatableCount - segmentsCached;
  totals.segmentsCached = segmentsCached;
  totals.segmentsTranslated = segmentsNew;
  totals.filesProcessed = 1;
  logTranslateFileComplete(
    locale,
    relPath,
    outPath,
    segmentsCached,
    segmentsNew,
    Date.now() - fileStartTime,
    totals.costUsd ?? 0,
    opts.abortSignal
  );

  return { skipped: false, totals };
}

export function rewriteSourceHtmlMarkerBlocks(
  config: I18nDocTranslateConfig,
  opts: TranslateRunOptions,
  htmlFiles: string[]
): number {
  if (opts.dryRun || !shouldRunHtml(opts, config)) {
    return 0;
  }
  const availableLocales = new Set([config.sourceLocale, ...config.targetLocales]);
  const markers = htmlMarkerConfig(config);
  let rewritten = 0;
  for (const relPath of htmlFiles) {
    if (!matchesPathFilter(relPath, opts.pathFilter)) {
      continue;
    }
    const absSource = path.join(opts.cwd, relPath);
    const input = fs.readFileSync(absSource, "utf8");
    const output = applyHtmlMarkerBlocks(input, {
      cwd: opts.cwd,
      config,
      locale: config.sourceLocale,
      sourceRelPath: relPath,
      absCurrentFile: absSource,
      availableLocales,
      ...markers,
      verbose: opts.verbose,
    });
    if (output === input) {
      continue;
    }
    writeAtomicUtf8(absSource, output);
    rewritten++;
    console.log(chalk.green(t("{{path}}: Source language lists refreshed", { path: relPath })));
  }
  return rewritten;
}

export async function translateJsonFile(
  absSource: string,
  relPath: string,
  locale: string,
  config: I18nDocTranslateConfig,
  cache: TranslationCache | null,
  client: LlmClient | null,
  glossary: Glossary,
  opts: TranslateRunOptions,
  hitKeys: Set<string>,
  fileContentCache?: FileContentCache
): Promise<{ skipped: boolean; totals: TranslateTotals }> {
  const totals: TranslateTotals = {
    filesWritten: 0,
    filesSkipped: 0,
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
  };

  // Use file content cache if provided, otherwise fall back to direct reads
  const fileData = fileContentCache
    ? fileContentCache.readFile(absSource)
    : {
        content: fs.readFileSync(absSource, "utf8"),
        hash: hashFileContent(fs.readFileSync(absSource, "utf8")),
        mtime: fs.statSync(absSource).mtime.toISOString(),
      };
  const content = fileData.content;
  const fileHash = fileData.hash;
  const sourceFileMtime = fileData.mtime;
  const promptContextHash = promptContextHashFor(glossary, locale, opts);
  /** Cwd-relative path for cache/UI and `file_tracking` (must match `resolveDocTrackingKeyToAbs` under project root). */
  const relPathFromCwd = path.relative(opts.cwd, absSource).split(path.sep).join("/");
  const outPath = resolveTranslatedOutputPath(config, opts.cwd, locale, relPath, "json");
  const blockIdx = opts.documentationBlockIndex ?? 0;
  /** Use cwd-relative path so cleanup resolves the same path as the real JSON source (json-root-only `relPath` would resolve to the wrong directory). */
  const fileTrackingKey = documentationFileTrackingKey(blockIdx, relPathFromCwd);

  if (opts.force && cache && !opts.noCache) {
    await withCacheMutex(opts.cacheMutex, () => cache.clearFile(fileTrackingKey, locale));
    if (opts.verbose) {
      console.log(
        chalk.yellow(
          t("  🔄 Force mode: cleared file tracking for {{path}} ({{locale}})", {
            path: relPath,
            locale,
          })
        )
      );
    }
  }

  const fileTrackingMatchesJson =
    cache && !opts.noCache
      ? await withCacheMutex(opts.cacheMutex, () =>
          cache.fileTrackingMatches(fileTrackingKey, locale, fileHash, promptContextHash)
        )
      : false;

  if (
    !opts.force &&
    !opts.forceUpdate &&
    !opts.recheckGlossaryWarnings &&
    cache &&
    !opts.noCache &&
    canSkipUnchangedTranslatedFile(locale, opts.checkCache) &&
    fileTrackingMatchesJson &&
    translatedOutputIsCurrent(outPath, sourceFileMtime) &&
    forcedGlossaryOutputIsCurrent(glossary, locale, content, outPath)
  ) {
    logFileUnchanged(
      locale,
      relPath,
      opts.verbose,
      chalk.gray(
        t("{{ts}} - {{locale}}  {{path}} (json, unchanged)", {
          ts: timestamp(),
          locale,
          path: relPath,
        })
      )
    );
    totals.filesSkipped = 1;
    totals.filesProcessed = 0;
    return { skipped: true, totals };
  }

  const fileStartTime = Date.now();
  const jx = new JsonExtractor();
  const segments = jx.extract(content, relPath);
  const translatableCount = segments.filter((s) => s.translatable).length;
  reportFileStart(
    { locale, path: relPath, total: segments.length, translatable: translatableCount },
    chalk.yellow(
      t("{{locale}} {{path}} (json): {{count}} segments ({{translatable}} translatable)", {
        plurals: true,
        locale,
        path: relPath,
        count: segments.length,
        translatable: translatableCount,
      })
    )
  );
  const translations = new Map<string, DocSegmentTranslation>();
  const placeholderByIdJson = new Map<string, ProtectState>();
  const toBatch: Segment[] = [];
  const segmentIndicesInDoc: number[] = [];
  const clearedFailureHashes = new Set<string>();
  const failureTracker: FailureTracker | undefined =
    !opts.dryRun && cache && !opts.noCache
      ? {
          clearSegmentFailures: async (sourceHash: string, targetLocale: string) => {
            await withCacheMutex(opts.cacheMutex, () =>
              cache.clearSegmentFailures(sourceHash, targetLocale)
            );
          },
          addSegmentFailures: async (rows: TranslationFailureInsert[]) => {
            await withCacheMutex(opts.cacheMutex, () => cache.addSegmentFailures(rows));
          },
        }
      : undefined;
  let segmentsCached = 0;
  const originalContentByHashJson = new Map<string, string>();

  for (let docIdx = 0; docIdx < segments.length; docIdx++) {
    const s = segments[docIdx]!;
    if (!s.translatable) {
      continue;
    }
    if (!opts.force && cache && !opts.noCache) {
      const hit = await withCacheMutex(opts.cacheMutex, () =>
        cache.getSegmentDetails(s.hash, locale, relPathFromCwd, undefined, promptContextHash)
      );
      const glossaryErrors = hit
        ? glossaryCacheMissErrors(glossary, locale, s.content, hit.text, hit.model, false)
        : [];
      if (
        hit &&
        translationScriptIssue(hit.text, locale, s.content) === null &&
        glossaryErrors.length === 0 &&
        cachedPlaceholderQualityIssue(s.content, hit.text, { htmlTags: false }) === null
      ) {
        translations.set(s.hash, { text: hit.text });
        hitKeys.add(`${s.hash}|${locale}`);
        segmentsCached++;
        if (failureTracker) {
          await failureTracker.clearSegmentFailures(s.hash, locale);
        }
        continue;
      }
    }
    if (failureTracker && !clearedFailureHashes.has(s.hash)) {
      await failureTracker.clearSegmentFailures(s.hash, locale);
      clearedFailureHashes.add(s.hash);
    }
    const { text: protectedText, state: st } = protectSegmentForTranslation(
      s.content,
      glossary,
      locale,
      false
    );
    placeholderByIdJson.set(s.id, st);
    originalContentByHashJson.set(s.hash, s.content);
    toBatch.push({ ...s, content: protectedText });
    segmentIndicesInDoc.push(docIdx);
  }

  reportCachedFileProgress(locale, relPath, segmentsCached, translatableCount);

  const batchSize = config.batchSize ?? 20;
  const maxBatchChars = config.maxBatchChars ?? 4096;
  const batchConcurrencyJson = opts.batchConcurrency ?? config.batchConcurrency ?? 4;

  const {
    map,
    inTok,
    outTok,
    cost,
    segmentValidationFailures: segValFailJson,
    individualSegmentTranslations: indivSegJson,
  } = await translateSegmentsBatched(
    toBatch,
    placeholderByIdJson,
    originalContentByHashJson,
    locale,
    glossary,
    client,
    opts.dryRun,
    opts.verbose,
    batchSize,
    maxBatchChars,
    "json",
    batchConcurrencyJson,
    translatePromptFormatToResponseFormat(opts.promptFormat),
    {
      relativePath: relPath,
      totalSegments: segments.length,
      segmentIndicesInDoc,
    },
    translationFailureLogDir(opts, config.cacheDir),
    failureTracker,
    { filepath: relPathFromCwd },
    undefined,
    opts.abortSignal
  );

  for (const [h, t] of map) {
    translations.set(h, t);
  }
  totals.inputTokens += inTok;
  totals.outputTokens += outTok;
  totals.costUsd = (totals.costUsd ?? 0) + cost;
  totals.segmentValidationFailures = (totals.segmentValidationFailures ?? 0) + segValFailJson;
  totals.individualSegmentTranslations = (totals.individualSegmentTranslations ?? 0) + indivSegJson;

  for (const s of segments) {
    if (s.translatable && translations.has(s.hash)) {
      hitKeys.add(`${s.hash}|${locale}`);
    }
  }

  const output = jx.reassemble(segments, translations);

  if (!opts.dryRun) {
    throwIfAbortSignal(opts.abortSignal);
    writeAtomicUtf8(outPath, output);
    if (cache && !opts.noCache) {
      await withCacheMutex(opts.cacheMutex, () => {
        cache.setFileStatus(fileTrackingKey, locale, fileHash, promptContextHash);
        for (const s of segments) {
          if (!s.translatable) {
            continue;
          }
          const entry = translations.get(s.hash);
          if (entry === undefined || entry.modelUsed === undefined) {
            continue;
          }
          cache.setSegment(
            s.hash,
            locale,
            s.content,
            entry.text,
            entry.modelUsed,
            relPathFromCwd,
            null,
            promptContextHash,
            entry.glossaryWarning === true
          );
        }
      });
    }
    totals.filesWritten = 1;
  }

  const segmentsNew = translatableCount - segmentsCached;
  totals.segmentsCached = segmentsCached;
  totals.segmentsTranslated = segmentsNew;
  totals.filesProcessed = 1;
  logTranslateFileComplete(
    locale,
    relPath,
    outPath,
    segmentsCached,
    segmentsNew,
    Date.now() - fileStartTime,
    totals.costUsd ?? 0,
    opts.abortSignal
  );

  return { skipped: false, totals };
}

/** Translate one SVG asset (`translate-svg`); uses `config.svg` for paths and optional `svg.forceLowercase`. */
export async function translateSvgAssetFile(
  absSource: string,
  relPathFromCwd: string,
  relPathFromSourceRoot: string,
  locale: string,
  config: I18nConfig,
  cache: TranslationCache | null,
  client: LlmClient | null,
  glossary: Glossary,
  opts: TranslateRunOptions,
  hitKeys: Set<string>
): Promise<{ skipped: boolean; totals: TranslateTotals }> {
  const totals: TranslateTotals = {
    filesWritten: 0,
    filesSkipped: 0,
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
  };

  const cacheKey = svgAssetCacheFilepath(relPathFromCwd);
  const translationSvgFilepathMeta = svgTranslationFilepathMetadata(relPathFromCwd);
  const outPath = resolveSvgAssetOutputPath(
    config,
    opts.cwd,
    locale,
    relPathFromCwd,
    relPathFromSourceRoot
  );
  const forceLc = config.svg?.forceLowercase ?? false;
  const content = fs.readFileSync(absSource, "utf8");
  const fileHash = hashFileContent(content);
  const sourceFileMtime = fs.statSync(absSource).mtime.toISOString();
  const promptContextHash = promptContextHashFor(glossary, locale, opts);

  if (opts.force && cache && !opts.noCache) {
    await withCacheMutex(opts.cacheMutex, () => cache.clearFile(cacheKey, locale));
    if (opts.verbose) {
      console.log(
        chalk.yellow(
          t("  🔄 Force mode: cleared file tracking for {{path}} ({{locale}})", {
            path: relPathFromCwd,
            locale,
          })
        )
      );
    }
  }

  const fileTrackingMatchesSvg =
    cache && !opts.noCache
      ? await withCacheMutex(opts.cacheMutex, () =>
          cache.fileTrackingMatches(cacheKey, locale, fileHash, promptContextHash)
        )
      : false;

  if (
    !opts.force &&
    !opts.forceUpdate &&
    !opts.recheckGlossaryWarnings &&
    cache &&
    !opts.noCache &&
    canSkipUnchangedTranslatedFile(locale, opts.checkCache) &&
    fileTrackingMatchesSvg &&
    translatedOutputIsCurrent(outPath, sourceFileMtime) &&
    forcedGlossaryOutputIsCurrent(glossary, locale, content, outPath)
  ) {
    logFileUnchanged(
      locale,
      relPathFromCwd,
      opts.verbose,
      chalk.gray(
        t("{{ts}} - {{locale}}  {{path}} (svg, unchanged)", {
          ts: timestamp(),
          locale,
          path: relPathFromCwd,
        })
      )
    );
    totals.filesSkipped = 1;
    totals.filesProcessed = 0;
    return { skipped: true, totals };
  }

  const fileStartTime = Date.now();

  if (normalizeLocale(locale) === normalizeLocale(config.sourceLocale)) {
    if (!opts.dryRun) {
      ensureDirForFile(outPath);
      fs.copyFileSync(absSource, outPath);
      if (cache && !opts.noCache) {
        await withCacheMutex(opts.cacheMutex, () => {
          cache.setFileStatus(cacheKey, locale, fileHash, promptContextHash);
        });
      }
      totals.filesWritten = 1;
    }
    totals.filesProcessed = 1;
    logTranslateFileComplete(
      locale,
      relPathFromCwd,
      outPath,
      0,
      0,
      Date.now() - fileStartTime,
      0,
      opts.abortSignal
    );
    return { skipped: false, totals };
  }

  const sx = new SvgExtractor({ forceLowercase: forceLc });
  const segments = sx.extract(content, relPathFromCwd);
  const translatableCount = segments.filter((s) => s.translatable).length;
  reportFileStart(
    { locale, path: relPathFromCwd, total: segments.length, translatable: translatableCount },
    chalk.yellow(
      t("{{locale}} {{path}} (svg): {{count}} segments ({{translatable}} translatable)", {
        plurals: true,
        locale,
        path: relPathFromCwd,
        count: segments.length,
        translatable: translatableCount,
      })
    )
  );
  const translations = new Map<string, DocSegmentTranslation>();
  const placeholderByIdSvg = new Map<string, ProtectState>();
  const toBatch: Segment[] = [];
  const segmentIndicesInDoc: number[] = [];
  const clearedFailureHashes = new Set<string>();
  const failureTracker: FailureTracker | undefined =
    !opts.dryRun && cache && !opts.noCache
      ? {
          clearSegmentFailures: async (sourceHash: string, targetLocale: string) => {
            await withCacheMutex(opts.cacheMutex, () =>
              cache.clearSegmentFailures(sourceHash, targetLocale)
            );
          },
          addSegmentFailures: async (rows: TranslationFailureInsert[]) => {
            await withCacheMutex(opts.cacheMutex, () => cache.addSegmentFailures(rows));
          },
        }
      : undefined;
  let segmentsCached = 0;
  const originalContentByHashSvg = new Map<string, string>();

  for (let docIdx = 0; docIdx < segments.length; docIdx++) {
    const s = segments[docIdx]!;
    if (!s.translatable) {
      continue;
    }
    if (!opts.force && cache && !opts.noCache) {
      const hit = await withCacheMutex(opts.cacheMutex, () =>
        cache.getSegmentDetails(
          s.hash,
          locale,
          translationSvgFilepathMeta,
          undefined,
          promptContextHash
        )
      );
      const glossaryErrors = hit
        ? glossaryCacheMissErrors(glossary, locale, s.content, hit.text, hit.model, false)
        : [];
      if (
        hit &&
        translationScriptIssue(hit.text, locale, s.content) === null &&
        glossaryErrors.length === 0 &&
        cachedPlaceholderQualityIssue(s.content, hit.text, { htmlTags: false }) === null
      ) {
        let translatedText = hit.text;
        if (forceLc) {
          translatedText = translatedText.toLowerCase();
        }
        translations.set(s.hash, { text: translatedText });
        hitKeys.add(`${s.hash}|${locale}`);
        segmentsCached++;
        if (failureTracker) {
          await failureTracker.clearSegmentFailures(s.hash, locale);
        }
        continue;
      }
    }
    if (failureTracker && !clearedFailureHashes.has(s.hash)) {
      await failureTracker.clearSegmentFailures(s.hash, locale);
      clearedFailureHashes.add(s.hash);
    }
    const { text: protectedText, state: st } = protectSegmentForTranslation(
      s.content,
      glossary,
      locale,
      false
    );
    placeholderByIdSvg.set(s.id, st);
    originalContentByHashSvg.set(s.hash, s.content);
    toBatch.push({ ...s, content: protectedText });
    segmentIndicesInDoc.push(docIdx);
  }

  reportCachedFileProgress(locale, relPathFromCwd, segmentsCached, translatableCount);

  const batchSize = config.batchSize ?? 20;
  const maxBatchChars = config.maxBatchChars ?? 4096;
  const batchConcurrencySvg = opts.batchConcurrency ?? config.batchConcurrency ?? 4;

  const {
    map,
    inTok,
    outTok,
    cost,
    segmentValidationFailures: segValFailSvg,
    individualSegmentTranslations: indivSegSvg,
  } = await translateSegmentsBatched(
    toBatch,
    placeholderByIdSvg,
    originalContentByHashSvg,
    locale,
    glossary,
    client,
    opts.dryRun,
    opts.verbose,
    batchSize,
    maxBatchChars,
    "svg",
    batchConcurrencySvg,
    translatePromptFormatToResponseFormat(opts.promptFormat),
    {
      relativePath: relPathFromCwd,
      totalSegments: segments.length,
      segmentIndicesInDoc,
    },
    translationFailureLogDir(opts, config.cacheDir),
    failureTracker,
    { filepath: translationSvgFilepathMeta },
    undefined,
    opts.abortSignal
  );

  for (const [h, t] of map) {
    translations.set(h, t);
  }
  totals.inputTokens += inTok;
  totals.outputTokens += outTok;
  totals.costUsd = (totals.costUsd ?? 0) + cost;
  totals.segmentValidationFailures = (totals.segmentValidationFailures ?? 0) + segValFailSvg;
  totals.individualSegmentTranslations = (totals.individualSegmentTranslations ?? 0) + indivSegSvg;

  for (const s of segments) {
    if (s.translatable && translations.has(s.hash)) {
      hitKeys.add(`${s.hash}|${locale}`);
    }
  }

  const output = sx.reassemble(segments, translations);

  if (!opts.dryRun) {
    throwIfAbortSignal(opts.abortSignal);
    writeAtomicUtf8(outPath, output);
    if (cache && !opts.noCache) {
      await withCacheMutex(opts.cacheMutex, () => {
        cache.setFileStatus(cacheKey, locale, fileHash, promptContextHash);
        for (const s of segments) {
          if (!s.translatable) {
            continue;
          }
          const entry = translations.get(s.hash);
          if (entry === undefined || entry.modelUsed === undefined) {
            continue;
          }
          cache.setSegment(
            s.hash,
            locale,
            s.content,
            entry.text,
            entry.modelUsed,
            translationSvgFilepathMeta,
            null,
            promptContextHash,
            entry.glossaryWarning === true
          );
        }
      });
    }
    totals.filesWritten = 1;
  }

  const segmentsNew = translatableCount - segmentsCached;
  totals.segmentsCached = segmentsCached;
  totals.segmentsTranslated = segmentsNew;
  totals.filesProcessed = 1;
  logTranslateFileComplete(
    locale,
    relPathFromCwd,
    outPath,
    segmentsCached,
    segmentsNew,
    Date.now() - fileStartTime,
    totals.costUsd ?? 0,
    opts.abortSignal
  );

  return { skipped: false, totals };
}

export function rewriteSourceMarkdownLanguageListBlocks(
  config: I18nDocTranslateConfig,
  opts: TranslateRunOptions,
  markdownFiles: string[]
): number {
  const langCfg = config.doc.docsOutput.postProcessing?.languageListBlock;
  if (!langCfg || opts.dryRun || !shouldRunMarkdown(opts, config)) {
    return 0;
  }

  let rewritten = 0;
  for (const relPath of markdownFiles) {
    if (!matchesPathFilter(relPath, opts.pathFilter)) {
      continue;
    }

    const absSource = path.join(opts.cwd, relPath);
    const input = fs.readFileSync(absSource, "utf8");
    const docStem = path.parse(relPath).name;
    const output = applyMarkdownLanguageListPostProcessing(input, {
      config,
      cwd: opts.cwd,
      relPath,
      absCurrentFile: absSource,
      verbose: opts.verbose,
      docStem,
      missingBlockTarget: "source document",
    });

    if (output === input) {
      continue;
    }

    writeAtomicUtf8(absSource, output);
    rewritten++;
    console.log(chalk.green(t("{{path}}: Source language lists refreshed", { path: relPath })));
  }

  return rewritten;
}

function accumulateFileTotals(
  target: TranslateTotals,
  skipped: boolean,
  totals: TranslateTotals,
  opts?: { skipUsage?: boolean }
): void {
  mergeTranslateTotals(target, totals, skipped, opts);
}

function writeGlossaryReviewFile(opts: TranslateRunOptions, cacheDir: string): void {
  const items = opts.glossaryWarningCollector?.items ?? [];
  if (items.length === 0 || opts.dryRun) {
    return;
  }
  const dir = path.join(opts.cwd, cacheDir);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const abs = path.join(dir, `glossary-review-${stamp}.md`);
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(abs, renderGlossaryReviewPrompt(items), "utf8");
    console.warn(chalk.yellow(t("   Glossary review prompt: {{path}}", { path: abs })));
  } catch (err) {
    console.warn(
      chalk.yellow(
        t("   Could not write glossary review prompt: {{error}}", {
          error: err instanceof Error ? err.message : String(err),
        })
      )
    );
  }
}

function warnRun(opts: TranslateRunOptions, message: string): void {
  console.warn(chalk.yellow(message));
  opts.runSummaryWarnings?.push(message);
}

function printTranslateDocsRunSummary(
  opts: TranslateRunOptions,
  sum: TranslateTotals,
  wallElapsedMs: number,
  outcome: "success" | "failure" | "interrupted",
  cacheDir?: string
): void {
  recordTranslateTotals(opts.totalsSink, sum);
  if (!opts.suppressRunSummary) {
    printTranslationRunSummary(
      opts,
      sum,
      wallElapsedMs,
      outcome,
      {
        success: t("Translation complete"),
        interrupted: t(
          "Translation interrupted; partial summary (tokens and cost reflect API work completed before the interrupt)."
        ),
        failure: t(
          "Translation failed; partial summary (tokens and cost reflect API work completed before the error)."
        ),
      },
      {
        extraLines: opts.deferGlossaryReviewSummary
          ? []
          : glossaryWarningSummaryLines(opts.glossaryWarningCollector?.items ?? []),
      }
    );
  }
  if (cacheDir && !opts.deferGlossaryReviewSummary) {
    writeGlossaryReviewFile(opts, cacheDir);
  }
}

/** Run translate for all enabled kinds and locales. */
export async function runTranslate(
  config: I18nDocTranslateConfig,
  opts: TranslateRunOptions,
  files: {
    markdown: string[];
    /** Every markdown path in the docs block. Flat links resolve against this, not the `--file` subset. */
    markdownForLinkRewrite?: string[];
    json: string[];
    astro: string[];
    html?: string[];
  },
  jsonAbsRoot: string
): Promise<TranslateTotals> {
  const callerOwnsInterrupt = Boolean(opts.abortSignal);
  const { opts: boundOpts, scope: interruptScope } = bindRunInterruptScope(opts);
  opts = boundOpts;

  const sum: TranslateTotals = {
    filesWritten: 0,
    filesSkipped: 0,
    filesProcessed: 0,
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    segmentsCached: 0,
    segmentsTranslated: 0,
    segmentValidationFailures: 0,
    individualSegmentTranslations: 0,
    segmentQualitySplitRetries: 0,
  };
  const liveSum: TranslateTotals = {
    filesWritten: 0,
    filesSkipped: 0,
    filesProcessed: 0,
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    segmentsCached: 0,
    segmentsTranslated: 0,
    segmentValidationFailures: 0,
    individualSegmentTranslations: 0,
    segmentQualitySplitRetries: 0,
  };
  const liveSumMutex = new AsyncMutex();

  const cache: TranslationCache | null = opts.noCache
    ? null
    : new TranslationCache(path.join(opts.cwd, config.cacheDir));

  const needsApi = !opts.dryRun && config.features.translateDocs;

  const glossaryUi = resolveUiGlossaryPaths(config, opts.cwd);
  const glossaryUser = config.glossary?.userGlossary
    ? path.join(opts.cwd, config.glossary.userGlossary)
    : undefined;
  const hitKeys = new Set<string>();
  const markdownHitKeys = new Set<string>();
  const translatedMarkdownRelPaths = markdownPathsForFlatLinkRewrite(
    files.markdownForLinkRewrite ?? files.markdown
  );

  const locales = opts.locales.map((l) => normalizeLocale(l));
  const glossary = new Glossary(glossaryUi, glossaryUser, locales, {
    labelCheckSkips: config.glossary?.labelCheckSkips,
    quiet: Boolean(opts.suppressRunHeader),
  });
  opts.glossaryWarningCollector = new GlossaryWarningCollector();
  if (opts.configPath) {
    try {
      opts.glossaryReviewStore = readGlossaryReviewStore(glossaryReviewStorePath(opts.configPath));
    } catch (err) {
      warnRun(
        opts,
        t("Warning: Could not read glossary-review.json: {{error}}", {
          error: err instanceof Error ? err.message : String(err),
        })
      );
    }
  }
  const unknownSkipLocales = unknownLabelCheckSkipLocales(config.glossary?.labelCheckSkips, [
    ...config.targetLocales,
    ...(config.doc.targetLocales ?? []),
  ]);
  if (unknownSkipLocales.length > 0) {
    warnRun(
      opts,
      t("Warning: glossary.labelCheckSkips lists {{count}} unknown locales: {{locales}}", {
        plurals: true,
        count: unknownSkipLocales.length,
        locales: unknownSkipLocales.join(", "),
      })
    );
  }
  const translationContext = loadTranslationContextFromConfig(config, opts.cwd);
  if (translationContext.truncated) {
    warnRun(
      opts,
      t(
        "Warning: Translation context truncated to {{max}} characters ({{count}} files). Shorten glossary.contextFiles or raise glossary.contextMaxChars.",
        {
          plurals: true,
          max: config.glossary?.contextMaxChars ?? 12_000,
          count: translationContext.loadedPaths.length,
        }
      )
    );
  }

  const htmlFiles = files.html ?? [];
  const scheduledMarkdown = shouldRunMarkdown(opts, config)
    ? files.markdown.filter((rel) => matchesPathFilter(rel, opts.pathFilter))
    : [];
  const scheduledJson = shouldRunJson(opts, config)
    ? files.json.filter((rel) =>
        matchesPathFilter(jsonFileProjectRelativePath(opts.cwd, jsonAbsRoot, rel), opts.pathFilter)
      )
    : [];
  const scheduledAstro = shouldRunAstro(opts, config)
    ? files.astro.filter((rel) => matchesPathFilter(rel, opts.pathFilter))
    : [];
  const scheduledHtml = shouldRunHtml(opts, config)
    ? htmlFiles.filter((rel) => matchesPathFilter(rel, opts.pathFilter))
    : [];
  const nextraMetaRelPaths =
    matchesDocsOutputStylePreset(config.doc.docsOutput, "nextra") && config.features.translateDocs
      ? collectNextraMetaFiles(opts.cwd, config)
      : [];
  const fumadocsMetaRelPaths =
    matchesDocsOutputStylePreset(config.doc.docsOutput, "fumadocs") && config.features.translateDocs
      ? collectFumadocsMetaFiles(opts.cwd, config)
      : [];
  const vitepressBootstrap =
    config.doc.docsOutput.vitepressThemeCatalog && config.features.translateDocs
      ? bootstrapVitepressThemeCatalog(config, opts.cwd, {
          force: opts.force,
          dryRun: opts.dryRun,
          verbose: opts.verbose,
        })
      : null;
  const fumadocsUiBootstrap =
    config.doc.docsOutput.fumadocsUiCatalog && config.features.translateDocs
      ? bootstrapFumadocsUiCatalog(config, opts.cwd, {
          force: opts.force,
          dryRun: opts.dryRun,
          verbose: opts.verbose,
        })
      : null;
  const catalogSourceCount =
    nextraMetaRelPaths.length +
    fumadocsMetaRelPaths.length +
    (vitepressBootstrap ? 1 : 0) +
    (fumadocsUiBootstrap ? 1 : 0) +
    (config.doc.nextraDictionaryPath?.trim() ? 1 : 0);
  const totalFileCount =
    scheduledMarkdown.length + scheduledJson.length + scheduledAstro.length + scheduledHtml.length;
  const scheduledJobs = (totalFileCount + catalogSourceCount) * locales.length;
  await prepareTranslationModelsForRun(config, opts.cwd);
  const displayModels = dedupeOrderedModelIds(
    ...locales.map((loc) => resolveTranslationModelsForLocale(config, loc))
  );
  const provider = safeResolveActiveProvider(config);

  const docDescription = config.doc.description?.trim();
  const phaseTitle =
    docDescription && docDescription.length > 0
      ? t("Docs: {{desc}}", { desc: docDescription })
      : t("Docs");
  const translatingHeadline = `${phaseTitle}: ${t("{{count}} files", {
    plurals: true,
    count: totalFileCount + catalogSourceCount,
  })} ${t("to {{count}} locales", { plurals: true, count: locales.length })}`;

  if (!opts.suppressPhaseHeading && !getProgressSession()) {
    printHeading(translatingHeadline);
  }
  if (!opts.suppressRunHeader) {
    printRunHeader({
      command: t("translate-docs"),
      scope: docDescription,
      dryRun: Boolean(opts.dryRun),
    });
    printTranslationModelSummary({
      resolvedModels: displayModels,
      provider,
      localeModels:
        provider !== undefined
          ? localeModelRowsForRun(localeModelsMapForProvider(config, provider), locales)
          : undefined,
    });
    printDetail(t("Glossary terms:"), `${glossary.size}`);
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
  if (!opts.suppressRunHeader) {
    printDetail(t("Output:"), path.resolve(opts.cwd, config.doc.outputDir));
  }
  if (!opts.suppressRunHeader && opts.logPath) {
    printDetail(t("Output log:"), opts.logPath);
  }
  console.log("");

  const localeConcurrency = Math.max(1, Math.floor(opts.concurrency ?? config.concurrency ?? 3));
  const batchConcurrencyEffective = Math.max(
    1,
    Math.floor(opts.batchConcurrency ?? config.batchConcurrency ?? 4)
  );
  const fileConcurrencyEffective = Math.max(
    1,
    Math.floor(opts.fileConcurrency ?? config.fileConcurrency ?? 1)
  );

  if (!opts.suppressRunHeader) {
    printDetail(t("Locale concurrency:"), `${localeConcurrency}`);
    printDetail(t("File concurrency per locale:"), `${fileConcurrencyEffective}`);
    printDetail(t("Parallel API calls per file:"), `${batchConcurrencyEffective}`);
    printDetail(t("Batch prompt format:"), `${opts.promptFormat ?? "json-array"}`);
    printDetail(
      t("Markdown emphasis placeholders:"),
      describeEmphasisPlaceholdersPolicy(config.doc, opts)
    );
    console.log("");
  }

  getProgressSession()?.beginPhase(phaseTitle, {
    id: `docs:${opts.documentationBlockIndex ?? 0}`,
    total: scheduledJobs,
    unit: t("targets"),
  });

  const wallStart = Date.now();
  const localeTimes: Array<{ locale: string; elapsedMs: number }> = [];

  const cacheMutex = cache && locales.length > 1 ? new AsyncMutex() : undefined;
  const fileContentCache = new FileContentCache();
  const runOpts: TranslateRunOptions = {
    ...opts,
    batchConcurrency: batchConcurrencyEffective,
    fileConcurrency: fileConcurrencyEffective,
    cacheMutex,
    translationContextText: translationContext.text,
    translationContextFingerprint: translationContext.fingerprint,
  };

  const recordFileTotals = async (
    partial: TranslateTotals,
    skipped: boolean,
    totals: TranslateTotals
  ): Promise<void> => {
    accumulateFileTotals(partial, skipped, totals);
    await liveSumMutex.runExclusive(async () => {
      accumulateFileTotals(liveSum, skipped, totals, { skipUsage: true });
    });
  };

  if (shouldRunMarkdown(opts, config) && cache && !opts.noCache && !opts.dryRun) {
    for (const rel of files.markdown) {
      if (!matchesPathFilter(rel, opts.pathFilter)) {
        continue;
      }
      const abs = path.join(opts.cwd, rel);
      await scanAndRecordMarkdownSourceIssuesForTranslate(abs, rel, config, cache, runOpts);
    }
  }

  const processLocale = async (locale: string) => {
    const markdownHitKeysLocal = new Set<string>();
    const partial: TranslateTotals = {
      filesWritten: 0,
      filesSkipped: 0,
      filesProcessed: 0,
      inputTokens: 0,
      outputTokens: 0,
      costUsd: 0,
      segmentsCached: 0,
      segmentsTranslated: 0,
      segmentValidationFailures: 0,
      individualSegmentTranslations: 0,
      segmentQualitySplitRetries: 0,
    };
    const localeStart = Date.now();
    let error: unknown;

    try {
      throwIfAbortSignal(runOpts.abortSignal);

      let client: LlmClient | null = null;
      if (needsApi) {
        client = await createFilteredLlmClient(config, locale, {
          projectRoot: opts.cwd,
          ...llmClientDebugFailedOpts(runOpts, config.cacheDir),
          ...translationContextClientOpts(translationContext.text),
          onApiUsage: (usage, cost) => {
            liveSum.inputTokens += usage.inputTokens;
            liveSum.outputTokens += usage.outputTokens;
            if (typeof cost === "number") {
              liveSum.costUsd = (liveSum.costUsd ?? 0) + cost;
            }
          },
          onApiCall: usageRecorderForCache(cache, "translate-docs", locale),
        });
      }

      if (shouldRunMarkdown(opts, config)) {
        const markdownFilesToProcess = files.markdown.filter((rel) =>
          matchesPathFilter(rel, opts.pathFilter)
        );

        const processMarkdownFile = async (rel: string) => {
          const abs = path.join(opts.cwd, rel);
          const { skipped, totals } = await translateMarkdownFile(
            abs,
            rel,
            locale,
            config,
            cache,
            client,
            glossary,
            runOpts,
            markdownHitKeysLocal,
            translatedMarkdownRelPaths,
            fileContentCache
          );
          return { skipped, totals };
        };

        if (fileConcurrencyEffective > 1) {
          const results = await runMapWithConcurrency(
            markdownFilesToProcess,
            fileConcurrencyEffective,
            processMarkdownFile,
            runOpts.abortSignal
          );
          for (const { skipped, totals } of results) {
            await recordFileTotals(partial, skipped, totals);
          }
        } else {
          for (const rel of markdownFilesToProcess) {
            throwIfAbortSignal(runOpts.abortSignal);
            const { skipped, totals } = await processMarkdownFile(rel);
            await recordFileTotals(partial, skipped, totals);
            await yieldToEventLoop();
          }
        }
      }

      if (shouldRunJson(opts, config)) {
        const jsonFilesToProcess = files.json.filter((rel) => {
          const jsonRelFromProjectRoot = jsonFileProjectRelativePath(opts.cwd, jsonAbsRoot, rel);
          return matchesPathFilter(jsonRelFromProjectRoot, opts.pathFilter);
        });

        const processJsonFile = async (rel: string) => {
          const abs = path.join(jsonAbsRoot, rel);
          const { skipped, totals } = await translateJsonFile(
            abs,
            rel,
            locale,
            config,
            cache,
            client,
            glossary,
            runOpts,
            hitKeys,
            fileContentCache
          );
          return { skipped, totals };
        };

        if (fileConcurrencyEffective > 1) {
          const results = await runMapWithConcurrency(
            jsonFilesToProcess,
            fileConcurrencyEffective,
            processJsonFile,
            runOpts.abortSignal
          );
          for (const { skipped, totals } of results) {
            await recordFileTotals(partial, skipped, totals);
          }
        } else {
          for (const rel of jsonFilesToProcess) {
            throwIfAbortSignal(runOpts.abortSignal);
            const { skipped, totals } = await processJsonFile(rel);
            await recordFileTotals(partial, skipped, totals);
            await yieldToEventLoop();
          }
        }
      }

      if (shouldRunHtml(opts, config)) {
        const htmlFilesToProcess = htmlFiles.filter((rel) =>
          matchesPathFilter(rel, opts.pathFilter)
        );
        const translatedHtmlRelPaths = new Set(htmlFilesToProcess);

        const processHtmlFile = async (rel: string) => {
          const abs = path.join(opts.cwd, rel);
          const { skipped, totals } = await translateHtmlFile(
            abs,
            rel,
            locale,
            config,
            cache,
            client,
            glossary,
            runOpts,
            hitKeys,
            translatedHtmlRelPaths,
            fileContentCache
          );
          return { skipped, totals };
        };

        if (fileConcurrencyEffective > 1) {
          const results = await runMapWithConcurrency(
            htmlFilesToProcess,
            fileConcurrencyEffective,
            processHtmlFile,
            runOpts.abortSignal
          );
          for (const { skipped, totals } of results) {
            await recordFileTotals(partial, skipped, totals);
          }
        } else {
          for (const rel of htmlFilesToProcess) {
            throwIfAbortSignal(runOpts.abortSignal);
            const { skipped, totals } = await processHtmlFile(rel);
            await recordFileTotals(partial, skipped, totals);
            await yieldToEventLoop();
          }
        }
      }

      if (shouldRunAstro(opts, config)) {
        const astroFilesToProcess = files.astro.filter((rel) =>
          matchesPathFilter(rel, opts.pathFilter)
        );

        const processAstroFile = async (rel: string) => {
          const abs = path.join(opts.cwd, rel);
          const { skipped, totals } = await translateAstroFile(
            abs,
            rel,
            locale,
            config,
            cache,
            client,
            glossary,
            runOpts,
            hitKeys,
            fileContentCache
          );
          return { skipped, totals };
        };

        if (fileConcurrencyEffective > 1) {
          const results = await runMapWithConcurrency(
            astroFilesToProcess,
            fileConcurrencyEffective,
            processAstroFile,
            runOpts.abortSignal
          );
          for (const { skipped, totals } of results) {
            await recordFileTotals(partial, skipped, totals);
          }
        } else {
          for (const rel of astroFilesToProcess) {
            throwIfAbortSignal(runOpts.abortSignal);
            const { skipped, totals } = await processAstroFile(rel);
            await recordFileTotals(partial, skipped, totals);
            await yieldToEventLoop();
          }
        }
      }

      if (config.features.translateDocs) {
        if (nextraMetaRelPaths.length > 0) {
          const metaTotals = await translateNextraMetaFiles(
            config,
            locale,
            opts.cwd,
            nextraMetaRelPaths,
            cache,
            client,
            glossary,
            runOpts,
            hitKeys
          );
          accumulateFileTotals(partial, false, metaTotals);
          await liveSumMutex.runExclusive(async () => {
            accumulateFileTotals(liveSum, false, metaTotals, { skipUsage: true });
          });
        }

        if (config.doc.nextraDictionaryPath?.trim()) {
          const dictTotals = await translateNextraDictionary(
            config,
            locale,
            opts.cwd,
            cache,
            client,
            glossary,
            runOpts,
            hitKeys
          );
          accumulateFileTotals(partial, false, dictTotals);
          await liveSumMutex.runExclusive(async () => {
            accumulateFileTotals(liveSum, false, dictTotals, { skipUsage: true });
          });
        }

        if (vitepressBootstrap) {
          const themeTotals = await runVitepressThemeShell(
            config,
            locale,
            opts.cwd,
            cache,
            client,
            glossary,
            runOpts,
            hitKeys,
            vitepressBootstrap
          );
          accumulateFileTotals(partial, false, themeTotals);
          await liveSumMutex.runExclusive(async () => {
            accumulateFileTotals(liveSum, false, themeTotals, { skipUsage: true });
          });
        }

        if (fumadocsMetaRelPaths.length > 0) {
          const metaTotals = await translateFumadocsMetaFiles(
            config,
            locale,
            opts.cwd,
            fumadocsMetaRelPaths,
            cache,
            client,
            glossary,
            runOpts,
            hitKeys
          );
          accumulateFileTotals(partial, false, metaTotals);
          await liveSumMutex.runExclusive(async () => {
            accumulateFileTotals(liveSum, false, metaTotals, { skipUsage: true });
          });
        }

        if (fumadocsUiBootstrap) {
          const uiTotals = await runFumadocsUiShell(
            config,
            locale,
            opts.cwd,
            cache,
            client,
            glossary,
            runOpts,
            hitKeys,
            fumadocsUiBootstrap
          );
          accumulateFileTotals(partial, false, uiTotals);
          await liveSumMutex.runExclusive(async () => {
            accumulateFileTotals(liveSum, false, uiTotals, { skipUsage: true });
          });
        }
      }

      // Batch update last_hit_at for all cached segments in this locale
      if (cache && !opts.noCache && markdownHitKeysLocal.size > 0) {
        await withCacheMutex(opts.cacheMutex, () =>
          cache.batchUpdateLastHitAt(Array.from(markdownHitKeysLocal))
        );
      }
    } catch (e) {
      if (isRunInterruptedError(e)) {
        throw e;
      }
      error = e;
    }

    const localeElapsed = Date.now() - localeStart;
    if (localeElapsed > 0 && !ttyProgressActive()) {
      console.log(
        chalk.gray(
          t("   [{{locale}}] Time: {{time}}", { locale, time: formatElapsedMmSs(localeElapsed) })
        )
      );
    }

    return { locale, partial, markdownHitKeysLocal, localeElapsed, error };
  };

  let interruptedExitCode: number | null = null;
  try {
    const localeResults = await runMapWithConcurrency(
      locales,
      localeConcurrency,
      async (locale) => processLocale(locale),
      runOpts.abortSignal
    );

    const localeFailures = localeResults.filter((r) => r.error !== undefined);

    for (const r of localeResults) {
      sum.filesWritten += r.partial.filesWritten;
      sum.filesSkipped += r.partial.filesSkipped;
      sum.filesProcessed = (sum.filesProcessed ?? 0) + (r.partial.filesProcessed ?? 0);
      sum.inputTokens += r.partial.inputTokens;
      sum.outputTokens += r.partial.outputTokens;
      sum.costUsd = (sum.costUsd ?? 0) + (r.partial.costUsd ?? 0);
      sum.segmentsCached = (sum.segmentsCached ?? 0) + (r.partial.segmentsCached ?? 0);
      sum.segmentsTranslated = (sum.segmentsTranslated ?? 0) + (r.partial.segmentsTranslated ?? 0);
      sum.segmentValidationFailures =
        (sum.segmentValidationFailures ?? 0) + (r.partial.segmentValidationFailures ?? 0);
      sum.individualSegmentTranslations =
        (sum.individualSegmentTranslations ?? 0) + (r.partial.individualSegmentTranslations ?? 0);
      sum.segmentQualitySplitRetries =
        (sum.segmentQualitySplitRetries ?? 0) + (r.partial.segmentQualitySplitRetries ?? 0);
      localeTimes.push({
        locale: r.locale,
        elapsedMs: r.localeElapsed,
      });
      for (const k of r.markdownHitKeysLocal) {
        markdownHitKeys.add(k);
      }
    }

    const wallElapsedFailure = Date.now() - wallStart;
    if (localeFailures.length > 0) {
      if (localeFailures.length > 1) {
        console.log(
          chalk.yellow(
            `\n${t("Locales that failed before completion: {{locales}}", {
              locales: localeFailures.map((f) => f.locale).join(", "),
            })}\n`
          )
        );
      }
      getProgressSession()?.failPhase(localeFailures[0]!.error);
      printTranslateDocsRunSummary(opts, sum, wallElapsedFailure, "failure", config.cacheDir);
      throw localeFailures[0]!.error;
    }

    if (cache) {
      const markdownScopeRel = shouldRunMarkdown(opts, config)
        ? files.markdown.filter((r) => matchesPathFilter(r, opts.pathFilter))
        : null;
      const jsonScopeRel = shouldRunJson(opts, config)
        ? files.json
            .filter((r) =>
              matchesPathFilter(
                jsonFileProjectRelativePath(opts.cwd, jsonAbsRoot, r),
                opts.pathFilter
              )
            )
            .map((r) =>
              path.relative(opts.cwd, path.join(jsonAbsRoot, r)).split(path.sep).join("/")
            )
        : null;
      if (markdownScopeRel && markdownScopeRel.length > 0 && markdownHitKeys.size > 0) {
        cache.resetLastHitAtForUnhitMarkdownInScope(markdownHitKeys, markdownScopeRel);
      }
      if (jsonScopeRel && jsonScopeRel.length > 0 && hitKeys.size > 0) {
        cache.resetLastHitAtForUnhitJsonInScope(hitKeys, jsonScopeRel);
      }
    }

    rewriteSourceMarkdownLanguageListBlocks(config, runOpts, files.markdown);
    rewriteSourceHtmlMarkerBlocks(config, runOpts, htmlFiles);

    throwIfAbortSignal(runOpts.abortSignal);

    const wallElapsed = Date.now() - wallStart;

    getProgressSession()?.endPhase(
      phaseResultFromTotals(
        // A rejected attempt is not a failed target if the docs phase completed.
        // The overall translation summary still includes the attempt count.
        {
          filesProcessed: sum.filesProcessed,
          filesSkipped: sum.filesSkipped,
          filesWritten: sum.filesWritten,
        },
        {
          dryRun: Boolean(opts.dryRun),
          total: scheduledJobs,
          warnings: (sum.segmentValidationFailures ?? 0) > 0,
        }
      )
    );
    printTranslateDocsRunSummary(opts, sum, wallElapsed, "success", config.cacheDir);

    return sum;
  } catch (e) {
    if (isRunInterruptedError(e) || runOpts.abortSignal?.aborted) {
      getProgressSession()?.interruptPhase();
      printTranslateDocsRunSummary(
        opts,
        liveSum,
        Date.now() - wallStart,
        "interrupted",
        config.cacheDir
      );
      if (callerOwnsInterrupt) {
        throw isRunInterruptedError(e) ? e : interruptErrorFromSignal(runOpts.abortSignal!);
      }
      // Defer the exit until after `finally` has closed the cache. Calling `process.exit()` here
      // would terminate the process before `finally` runs, skipping `cache.close()` (the WAL
      // checkpoint + `db.close()` that unlinks the `-wal` / `-shm` sidecars) and leaving them behind.
      interruptedExitCode = runInterruptedExitCode(e, runOpts.abortSignal);
      return liveSum;
    }
    getProgressSession()?.failPhase(e);
    throw e;
  } finally {
    interruptScope.dispose();
    cache?.close();
    if (interruptedExitCode !== null) {
      process.exit(interruptedExitCode);
    }
  }
}
