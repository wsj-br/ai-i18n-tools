import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "node:url";
import chalk from "chalk";
import { TranslationCache } from "../core/cache.js";
import { GLOSSARY_USER_HEADERS, parseGlossaryCsv } from "../glossary/parse-glossary-csv.js";
import type {
  ApiCallFilters,
  ApiCallOutcome,
  CldrPluralForm,
  GlossaryLabelCheckSkip,
  I18nConfig,
} from "../core/types.js";
import { isPluralStringsEntry } from "../core/types.js";
import {
  isKnownCldrPluralFormKey,
  pluralFormsRequiredForTranslateUi,
  pluralTranslatedLocaleHasContent,
} from "../core/plural-forms.js";
import { USER_EDITED_MODEL } from "../core/user-edited-model.js";
import { normalizeLocale, translationScriptIssue } from "../core/locale-utils.js";
import {
  pluralReferenceFormsFromRow,
  translationValuePlaceholderMessages,
} from "../core/ui-placeholder-audit.js";
import type { UiPlaceholderStyle } from "../core/ui-placeholders.js";
import { computeProjectStats } from "../core/project-stats.js";
import {
  parseUsageDeleteOlderThan,
  parseUsageSince,
  withEstimatedCosts,
  type ProviderPricingTable,
} from "../core/usage-stats.js";
import { writeAtomicUtf8 } from "../cli/helpers.js";
import {
  removeProviderLocaleModel,
  replaceProviderTranslationModels,
  upsertProviderLocaleModels,
} from "../core/apply-translation-models.js";
import { readLabelCheckSkips, writeLabelCheckSkips } from "../core/glossary-label-skips.js";
import { loadI18nConfigFromFile } from "../core/config.js";
import {
  acknowledgeGlossaryReviewIssue,
  attachGlossaryReviewDecision,
  auditGlossaryReview,
  buildGlossaryReviewSnapshot,
  correctGlossaryReviewSegment,
  findActiveCorrection,
  loadProjectGlossary,
  previewGlossaryReviewPrune,
  pruneGlossaryReviewDecisions,
  undoGlossaryReviewDecision,
} from "../glossary/glossary-review-service.js";
import {
  glossaryReviewStorePath,
  readGlossaryReviewStore,
} from "../glossary/glossary-review-store.js";
import {
  GLOSSARY_REVIEW_LLM_FILENAME,
  renderGlossaryReviewLlmReport,
  reviewGlossaryIssuesWithLlm,
  type GlossaryReviewChat,
} from "../glossary/glossary-review-llm.js";
import { createDefaultGlossaryReviewChat } from "../cli/glossary-review.js";
import {
  retranslateGlossaryReviewSegment,
  type GlossaryReviewTranslateSegment,
} from "../glossary/glossary-review-retranslate.js";
import {
  benchmarkCachePath,
  ensureBenchmarkCache,
  ensureModelsDevPricing,
  languagebenchHasIntoChrF,
} from "../core/model-benchmarks.js";
import { bcp47ForLocales } from "../core/model-match.js";
import { resolveActiveProvider, translationModelsForProvider } from "../core/llm-providers.js";
import { missingIntoChrFWarning, suggestProviderModels } from "../core/suggest-provider-models.js";
import { configuredModelRows, selectSuggestRows } from "../cli/suggest-models.js";
import { isRunningInSea, readSeaAsset } from "../core/sea-assets.js";
import { GITHUB_RELEASES_PAGE, type UpdateInfo } from "../core/update-check.js";
import { docBlockFileTrackingKeyToRelPath } from "../core/doc-file-tracking.js";

function csvEscapeCell(s: string): string {
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function trimConfiguredModelIds(list: unknown): string[] | undefined {
  if (!Array.isArray(list)) {
    return undefined;
  }
  return list
    .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
    .map((id) => id.trim());
}

/**
 * `translationModels` from the config file on disk, so the Models tab reflects
 * an Update-config write (or an external edit) without restarting the dashboard.
 */
function liveTranslationModels(configPath: string, config: I18nConfig, provider: string): string[] {
  try {
    const json: unknown = JSON.parse(fs.readFileSync(configPath, "utf8"));
    if (json && typeof json === "object" && !Array.isArray(json)) {
      const providers = (json as Record<string, unknown>).providers;
      if (providers && typeof providers === "object" && !Array.isArray(providers)) {
        const entry = (providers as Record<string, unknown>)[provider];
        if (entry && typeof entry === "object" && !Array.isArray(entry)) {
          const ids = trimConfiguredModelIds((entry as Record<string, unknown>).translationModels);
          return ids ?? [];
        }
      }
    }
  } catch {
    // Fall back to the in-memory config loaded when the dashboard started.
  }
  return translationModelsForProvider(config, provider);
}

function liveLocaleModels(
  configPath: string,
  config: I18nConfig,
  provider: string
): { locale: string; models: string[] }[] {
  const fromEntry = (entry: unknown): { locale: string; models: string[] }[] => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return [];
    }
    const raw = (entry as { localeModels?: unknown }).localeModels;
    if (!Array.isArray(raw)) {
      return [];
    }
    const rows: { locale: string; models: string[] }[] = [];
    for (const item of raw) {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        continue;
      }
      const locale = (item as { locale?: unknown }).locale;
      const models = trimConfiguredModelIds((item as { models?: unknown }).models);
      if (typeof locale !== "string" || !locale.trim() || !models || models.length === 0) {
        continue;
      }
      rows.push({ locale: locale.trim(), models });
    }
    return rows;
  };
  try {
    const json: unknown = JSON.parse(fs.readFileSync(configPath, "utf8"));
    if (json && typeof json === "object" && !Array.isArray(json)) {
      const providers = (json as Record<string, unknown>).providers;
      if (providers && typeof providers === "object" && !Array.isArray(providers)) {
        return fromEntry((providers as Record<string, unknown>)[provider]);
      }
    }
  } catch {
    // Fall back to the in-memory config loaded when the dashboard started.
  }
  return fromEntry(config.providers[provider]);
}

function rememberLocaleModels(
  config: I18nConfig,
  provider: string,
  rows: { locale: string; models: string[] }[]
): void {
  const entry = config.providers[provider];
  if (!entry) {
    return;
  }
  if (rows.length === 0) {
    delete entry.localeModels;
    return;
  }
  entry.localeModels = rows;
}

function optionalNonNegativeQuery(value: unknown): { ok: true; value?: number } | { ok: false } {
  if (value === undefined) {
    return { ok: true };
  }
  if (typeof value !== "string" || value.trim() === "") {
    return { ok: true };
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    return { ok: false };
  }
  return { ok: true, value: n };
}

function serializeGlossaryCsv(headers: string[], rows: string[][]): string {
  const lines = [
    headers.map(csvEscapeCell).join(","),
    ...rows.map((r) => r.map(csvEscapeCell).join(",")),
  ];
  return `${lines.join("\n")}\n`;
}

/** Strip empty plural form strings per locale from GET payloads (disk file unchanged). */
function omitEmptyPluralFormStrings(translated: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [loc, val] of Object.entries(translated)) {
    if (val !== null && typeof val === "object" && !Array.isArray(val)) {
      const bucket: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (typeof v === "string" && v.trim() !== "") {
          bucket[k] = v;
        }
      }
      out[loc] = bucket;
    } else {
      out[loc] = val;
    }
  }
  return out;
}

/** Locales to surface for a plural row: source + targets + any locale key already in `translated`. */
function pluralLocaleUnion(
  translated: Record<string, unknown>,
  sourceLocale: string,
  targetLocales: string[]
): string[] {
  const s = new Set<string>();
  s.add(sourceLocale);
  for (const t of targetLocales) {
    s.add(t);
  }
  for (const k of Object.keys(translated)) {
    s.add(k);
  }
  return [...s].sort((a, b) => a.localeCompare(b));
}

/** Merge PATCH `translated` for plain (string per locale) vs plural (nested forms per locale). */
function mergeUiStringsTranslated(
  prevEntry: Record<string, unknown>,
  prevTranslated: Record<string, unknown>,
  patch: Record<string, unknown> | undefined
): Record<string, unknown> {
  if (patch === undefined) {
    return prevTranslated;
  }
  if (isPluralStringsEntry(prevEntry)) {
    const next: Record<string, unknown> = { ...prevTranslated };
    for (const [loc, val] of Object.entries(patch)) {
      if (typeof val === "string") {
        throw new Error(
          `Locale "${loc}": plural entries require an object of CLDR forms (one, other, …), not a plain string.`
        );
      }
      if (val !== null && typeof val === "object" && !Array.isArray(val)) {
        const prevLocRaw = next[loc];
        const prevLoc =
          prevLocRaw !== undefined &&
          typeof prevLocRaw === "object" &&
          prevLocRaw !== null &&
          !Array.isArray(prevLocRaw)
            ? (prevLocRaw as Record<string, unknown>)
            : {};
        const merged: Record<string, string> = {};
        for (const [k, v] of Object.entries(prevLoc)) {
          if (typeof v === "string") {
            merged[k] = v;
          }
        }
        for (const [formKey, formVal] of Object.entries(val as Record<string, unknown>)) {
          if (!isKnownCldrPluralFormKey(formKey)) {
            throw new Error(
              `Unknown plural form key "${formKey}" (expected a CLDR cardinal category).`
            );
          }
          if (typeof formVal !== "string") {
            throw new Error(`Locale "${loc}" form "${formKey}" must be a string.`);
          }
          if (formVal === "") {
            delete merged[formKey];
          } else {
            merged[formKey] = formVal;
          }
        }
        next[loc] = merged;
      }
    }
    return next;
  }
  const next: Record<string, unknown> = { ...prevTranslated };
  for (const [loc, val] of Object.entries(patch)) {
    if (typeof val !== "string") {
      throw new Error(`Locale "${loc}": plain entries require a string translation.`);
    }
    next[loc] = val;
  }
  return next;
}

/** Persist `strings.json` row preserving `plural` / `zeroDigit` / `locations`. */
function serializeStringsJsonRow(
  prev: Record<string, unknown>,
  next: {
    source: string;
    translated: Record<string, unknown>;
    models: Record<string, string>;
  }
): Record<string, unknown> {
  const row: Record<string, unknown> = {
    source: next.source,
    translated: next.translated,
    ...(Array.isArray(prev.locations) && prev.locations.length > 0
      ? { locations: prev.locations }
      : {}),
    ...(Object.keys(next.models).length > 0 ? { models: next.models } : {}),
  };
  if (isPluralStringsEntry(prev)) {
    row.plural = true;
    if (typeof prev.zeroDigit === "boolean") {
      row.zeroDigit = prev.zeroDigit;
    }
  }
  return row;
}

export interface TranslationDashboardOptions {
  cwd: string;
  /** Resolved absolute or cwd-relative path to strings.json. Used when `uiCatalogs` is omitted. */
  stringsJsonPath?: string | null;
  /** UI catalogs shown in the dashboard. The first catalog is the default. */
  uiCatalogs?: Array<{
    id: string;
    label: string;
    stringsJsonPath: string;
    placeholderStyle?: UiPlaceholderStyle;
  }>;
  /** Resolved path to glossary-user.csv (workspace C). */
  glossaryUserPath?: string | null;
  /** BCP-47 locale for source / original strings (from config `sourceLocale`). */
  sourceLocale: string;
  targetLocales: string[];
  /**
   * `documentation.docusaurusCatalogDir` (cwd-relative). Used to print full paths for JSON segments
   * that were stored relative to this root (e.g. `code.json` → `docs-site/i18n/en/code.json`).
   */
  docusaurusCatalogDir?: string | null;
  /** Optional hook invoked by `POST /api/shutdown` to stop the dashboard server. */
  onShutdown?: () => void;
  /**
   * Resolved self-localization payload for the dashboard's OWN UI (separate from the project's
   * translation data). Served by `GET /api/ui-i18n`; the frontend uses it to localize labels and to
   * set the document `dir`. When omitted, the dashboard UI renders in English (the source locale).
   */
  uiI18n?: {
    locale: string;
    dir: "ltr" | "rtl";
    bundle: Record<string, string>;
  };
  /** Optional `providers.<name>.pricing` used to estimate cost for rows stored without `cost_usd`. */
  providerPricing?: ProviderPricingTable;
  /**
   * Loaded config, project root, and config file path. Required for the Models tab
   * (`GET/POST /api/model-suggestions`). Usage cost also reads models.dev from `cacheDir`.
   */
  suggestion?: {
    config: I18nConfig;
    projectRoot: string;
    configPath: string;
    activeProvider: string;
    providerNames: string[];
  };
  /** Project config file. Used to read and write `glossary.labelCheckSkips`. */
  configPath?: string;
  /** Installed ai-i18n-tools version, served by `GET /api/version` for the footer. */
  toolVersion?: string;
  /** Newer release or `null`, served by `GET /api/update` for the header notice. Must not reject. */
  checkForUpdate?: () => Promise<UpdateInfo | null>;
  /** Test hook: replace the configured model used by glossary-review check. */
  glossaryReviewChat?: GlossaryReviewChat;
  /** Test hook: replace the model call used by glossary-review retranslate. */
  glossaryReviewTranslateSegment?: GlossaryReviewTranslateSegment;
}

function parseUsageFiltersFromQuery(query: Record<string, unknown>): ApiCallFilters {
  const str = (key: string): string | undefined => {
    const v = query[key];
    return typeof v === "string" && v.trim() ? v.trim() : undefined;
  };
  const sinceRaw = str("since");
  const outcomeRaw = str("outcome");
  const outcome: ApiCallOutcome | undefined =
    outcomeRaw === "accepted" || outcomeRaw === "discarded" ? outcomeRaw : undefined;
  return {
    ...(sinceRaw ? { since: parseUsageSince(sinceRaw) } : {}),
    provider: str("provider"),
    model: str("model"),
    operation: str("operation"),
    locale: str("locale"),
    outcome,
  };
}

/** Normalize cache filepath for console log-links (JSON rows may omit docusaurusCatalogDir prefix). */
export function resolveSegmentLogFilepath(
  filepath: string,
  docusaurusCatalogDir: string | null | undefined
): string {
  if (!filepath || !docusaurusCatalogDir?.trim()) return String(filepath);
  const fp = String(filepath).replace(/\\/g, "/").replace(/^\/+/, "");
  const js = docusaurusCatalogDir.trim().replace(/\\/g, "/").replace(/\/$/, "");
  if (fp === js || fp.startsWith(`${js}/`)) return fp;
  if (!fp.toLowerCase().endsWith(".json")) return fp;
  return `${js}/${fp}`;
}

/**
 * Express app: workspace A (cache) + B (strings.json) + C (glossary CSV).
 */
export function createTranslationDashboardApp(
  cache: TranslationCache,
  opts: TranslationDashboardOptions
): express.Application {
  const app = express();
  app.use(express.json({ limit: "10mb" }));

  // --- Workspace A: document segment cache ---
  app.get("/api/translations", (req, res) => {
    try {
      const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
      const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize as string, 10) || 50));
      const offset = (page - 1) * pageSize;

      const { rows, total } = cache.listTranslations({
        filename: req.query.filename as string | undefined,
        locale: req.query.locale as string | undefined,
        model: req.query.model as string | undefined,
        source_hash: req.query.source_hash as string | undefined,
        source_text: req.query.source_text as string | undefined,
        translated_text: req.query.translated_text as string | undefined,
        last_hit_at_null: req.query.last_hit_at_null === "true",
        last_hit_at_not_null: req.query.last_hit_at_not_null === "true",
        limit: pageSize,
        offset,
      });

      const review = loadReviewAnnotationContext();
      const annotated = rows.map((row) => {
        if (!review || !row.filepath || !row.source_text) {
          return row;
        }
        try {
          const correction = findActiveCorrection(review.store, review.glossary, {
            locale: row.locale,
            relPath: String(row.filepath),
            sourceText: String(row.source_text),
          });
          return correction
            ? {
                ...row,
                glossaryReviewCorrection: {
                  id: correction.id,
                  approvedText: correction.approvedText,
                },
              }
            : row;
        } catch {
          return row;
        }
      });

      res.json({ rows: annotated, total, page, pageSize });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.patch("/api/translations", (req, res) => {
    try {
      const { source_hash, locale, translated_text, confirm_script_issue } = req.body as Record<
        string,
        unknown
      >;
      if (!source_hash || !locale || translated_text === undefined) {
        res.status(400).json({ error: "Missing source_hash, locale, or translated_text" });
        return;
      }
      const hash = String(source_hash);
      const loc = String(locale);
      const text = String(translated_text);
      const sourceText = cache.getTranslationSourceText(hash, loc);
      if (sourceText !== null) {
        const scriptIssue = translationScriptIssue(text, loc, sourceText);
        if (scriptIssue && confirm_script_issue !== true) {
          res.status(409).json({
            error: scriptIssue.message,
            code: "script_issue",
            confirmRequired: true,
          });
          return;
        }
      }
      const review = loadReviewAnnotationContext();
      const sourceTextForReview = cache.getTranslationSourceText(hash, loc);
      const reviewRow = cache.getGlossaryReviewRow(hash, loc);
      if (review && sourceTextForReview && reviewRow?.filepath) {
        try {
          const correction = findActiveCorrection(review.store, review.glossary, {
            locale: loc,
            relPath: reviewRow.filepath,
            sourceText: sourceTextForReview,
          });
          if (correction) {
            res.status(409).json({
              error:
                "An approved glossary-review correction applies to this segment. Edit or undo it on the Glossary Review tab.",
              glossaryReviewCorrectionId: correction.id,
            });
            return;
          }
        } catch {
          // Keep ordinary cache edits available when the review store cannot be read.
        }
      }
      cache.updateTranslation(hash, loc, text);
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.delete("/api/translations/:sourceHash/:locale", (req, res) => {
    try {
      const sourceHash = decodeURIComponent(req.params.sourceHash);
      const locale = decodeURIComponent(req.params.locale);
      cache.deleteTranslation(sourceHash, locale);
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.delete("/api/translations/by-filters", (req, res) => {
    try {
      const filters = {
        filename: req.query.filename as string | undefined,
        locale: req.query.locale as string | undefined,
        model: req.query.model as string | undefined,
        source_hash: req.query.source_hash as string | undefined,
        source_text: req.query.source_text as string | undefined,
        translated_text: req.query.translated_text as string | undefined,
        last_hit_at_null: req.query.last_hit_at_null === "true",
        last_hit_at_not_null: req.query.last_hit_at_not_null === "true",
      };
      const deleted = cache.deleteByFilters(filters);
      res.json({ ok: true, deleted });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.delete("/api/translations/by-filepath", (req, res) => {
    try {
      const filepath = req.query.filepath as string;
      if (!filepath) {
        res.status(400).json({ error: "Missing filepath query parameter" });
        return;
      }
      const deleted = cache.deleteTranslationsByFilepath(filepath);
      res.json({ ok: true, deleted });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.get("/api/locales", (_req, res) => {
    try {
      res.json({ locales: cache.getUniqueLocales(), sourceLocale: opts.sourceLocale });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.get("/api/models", (_req, res) => {
    try {
      res.json({ models: cache.getUniqueModels() });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.get("/api/failure-quality-errors", (_req, res) => {
    try {
      res.json({ qualityErrors: cache.getUniqueFailureQualityErrors() });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.get("/api/translation-failures", (req, res) => {
    try {
      const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
      const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize as string, 10) || 50));
      const offset = (page - 1) * pageSize;
      const sortRaw = (req.query.sort as string | undefined) ?? "failures_desc";
      const sort =
        sortRaw === "filepath_line_asc" || sortRaw === "failures_desc" ? sortRaw : "failures_desc";
      const fatalRaw = req.query.fatal as string | undefined;
      const fatal = fatalRaw === "true" ? true : undefined;

      const { rows, total } = cache.listTranslationFailures({
        filename: req.query.filename as string | undefined,
        locale: req.query.locale as string | undefined,
        model: req.query.model as string | undefined,
        source_hash: req.query.source_hash as string | undefined,
        source_text: req.query.source_text as string | undefined,
        quality_error: req.query.quality_error as string | undefined,
        error_message: req.query.error_message as string | undefined,
        fatal,
        sort,
        limit: pageSize,
        offset,
      });
      res.json({ rows, total, page, pageSize, sort });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.get("/api/translation-failures/summary", (req, res) => {
    try {
      const fatalRaw = req.query.fatal as string | undefined;
      const fatal = fatalRaw === "true" ? true : undefined;
      const summary = cache.getTranslationFailureSummary({
        filename: req.query.filename as string | undefined,
        locale: req.query.locale as string | undefined,
        model: req.query.model as string | undefined,
        source_hash: req.query.source_hash as string | undefined,
        source_text: req.query.source_text as string | undefined,
        quality_error: req.query.quality_error as string | undefined,
        error_message: req.query.error_message as string | undefined,
        fatal,
      });
      res.json(summary);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.get("/api/markdown-source-issue-codes", (_req, res) => {
    try {
      res.json({ issueCodes: cache.getUniqueMarkdownSourceIssueCodes() });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.get("/api/markdown-source-issues", (req, res) => {
    try {
      const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
      const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize as string, 10) || 50));
      const offset = (page - 1) * pageSize;
      const sortRaw = (req.query.sort as string | undefined) ?? "filepath_line_asc";
      const sort =
        sortRaw === "filepath_line_asc" || sortRaw === "scanned_desc"
          ? sortRaw
          : "filepath_line_asc";

      const { rows, total } = cache.listMarkdownSourceIssues({
        filename: req.query.filename as string | undefined,
        issue_code: req.query.issue_code as string | undefined,
        source_hash: req.query.source_hash as string | undefined,
        sort,
        limit: pageSize,
        offset,
      });
      res.json({ rows, total, page, pageSize, sort });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.get("/api/markdown-source-issues/summary", (req, res) => {
    try {
      const summary = cache.getMarkdownSourceIssueSummary({
        filename: req.query.filename as string | undefined,
        issue_code: req.query.issue_code as string | undefined,
        source_hash: req.query.source_hash as string | undefined,
      });
      res.json(summary);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.get("/api/filepaths", (_req, res) => {
    try {
      res.json({ filepaths: cache.getUniqueFilepaths() });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.post("/api/log-links", (req, res) => {
    try {
      const { filepath, start_line, locale } = req.body as Record<string, unknown>;
      if (!filepath || !locale) {
        res.status(400).json({ error: "Missing filepath or locale" });
        return;
      }
      const resolved = resolveSegmentLogFilepath(String(filepath), opts.docusaurusCatalogDir);
      const displayPath = docBlockFileTrackingKeyToRelPath(resolved);
      const lineSuffix = start_line != null ? `:${start_line}` : ":1";
      console.log(`[dashboard] link: ` + chalk.cyan(`${displayPath}${lineSuffix}`));
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.post("/api/ui-log-links", (req, res) => {
    try {
      const body = req.body as {
        locations?: Array<{ filepath?: string; file?: string; line?: number }>;
        locale?: string;
      };
      const locs = body.locations ?? [];
      for (const loc of locs) {
        const filepath = loc.filepath ?? loc.file;
        if (!filepath) continue;
        const line = loc.line != null ? loc.line : 1;
        console.log(`[dashboard] link:  ` + chalk.cyan(`${String(filepath)}:${line}`));
      }
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  // --- Workspace B: strings.json ---
  const dashboardCatalogs = (): Array<{
    id: string;
    label: string;
    stringsJsonPath: string;
    placeholderStyle?: UiPlaceholderStyle;
  }> => {
    if (opts.uiCatalogs && opts.uiCatalogs.length > 0) {
      return opts.uiCatalogs;
    }
    if (opts.stringsJsonPath) {
      return [{ id: "0", label: "UI strings", stringsJsonPath: opts.stringsJsonPath }];
    }
    return [];
  };
  const absCatalogPath = (catalogPath: string): string =>
    path.isAbsolute(catalogPath) ? catalogPath : path.join(opts.cwd, catalogPath);
  const catalogIdFrom = (req: {
    query: { catalog?: unknown };
    body?: unknown;
  }): string | undefined => {
    const queryId = req.query.catalog;
    if (typeof queryId === "string" && queryId.trim()) {
      return queryId.trim();
    }
    if (req.body && typeof req.body === "object" && "catalog" in req.body) {
      const bodyId = (req.body as { catalog?: unknown }).catalog;
      if (typeof bodyId === "string" && bodyId.trim()) {
        return bodyId.trim();
      }
    }
    return undefined;
  };
  const catalogFor = (req: {
    query: { catalog?: unknown };
    body?: unknown;
  }): { path: string | null; placeholderStyle: UiPlaceholderStyle } => {
    const catalogs = dashboardCatalogs();
    const id = catalogIdFrom(req);
    const chosen = id ? catalogs.find((catalog) => catalog.id === id) : catalogs[0];
    return {
      path: chosen ? absCatalogPath(chosen.stringsJsonPath) : null,
      placeholderStyle: chosen?.placeholderStyle ?? "default",
    };
  };
  const stringsPathFor = (req: { query: { catalog?: unknown }; body?: unknown }): string | null =>
    catalogFor(req).path;

  app.get("/api/ui-catalogs", (_req, res) => {
    res.json({
      catalogs: dashboardCatalogs().map((catalog) => ({
        id: catalog.id,
        label: catalog.label,
        path: absCatalogPath(catalog.stringsJsonPath),
      })),
    });
  });

  const uiPluralLocaleList = [...new Set([opts.sourceLocale, ...opts.targetLocales])];
  const requiredPluralFormsByLocale = Object.fromEntries(
    uiPluralLocaleList.map((loc) => [loc, pluralFormsRequiredForTranslateUi(loc)])
  );

  app.get("/api/ui-strings/meta", (req, res) => {
    const stringsPath = stringsPathFor(req);
    res.json({
      path: stringsPath,
      targetLocales: opts.targetLocales,
      available: Boolean(stringsPath && fs.existsSync(stringsPath)),
      sourceLocale: opts.sourceLocale,
      pluralLocales: uiPluralLocaleList,
      requiredPluralFormsByLocale,
    });
  });

  app.get("/api/ui-strings", (req, res) => {
    try {
      const catalog = catalogFor(req);
      const stringsPath = catalog.path;
      if (!stringsPath || !fs.existsSync(stringsPath)) {
        res.status(404).json({ error: "strings.json not configured or missing" });
        return;
      }
      const doc = JSON.parse(fs.readFileSync(stringsPath, "utf8")) as Record<
        string,
        Record<string, unknown>
      >;
      const entries = Object.entries(doc).map(([id, row]) => {
        const translatedRaw = (row.translated as Record<string, unknown> | undefined) ?? {};
        const source = String(row.source ?? "");
        const placeholderIssuesByLocale: Record<string, string[]> = {};
        for (const [loc, value] of Object.entries(translatedRaw)) {
          const messages = translationValuePlaceholderMessages(
            source,
            value,
            catalog.placeholderStyle,
            row.zeroDigit === true,
            pluralReferenceFormsFromRow(source, row.pluralSource)
          );
          if (messages.length > 0) {
            placeholderIssuesByLocale[loc] = messages;
          }
        }
        const base = {
          id,
          source,
          translated: translatedRaw,
          models: (row.models as Record<string, string> | undefined) ?? {},
          locations: (row.locations as Array<{ file: string; line: number }> | undefined) ?? [],
          placeholderIssuesByLocale,
        };
        if (isPluralStringsEntry(row)) {
          const locKeys = pluralLocaleUnion(translatedRaw, opts.sourceLocale, opts.targetLocales);
          const completenessByLocale: Record<string, boolean> = {};
          const requiredFormsByLocale: Record<string, CldrPluralForm[]> = {};
          for (const loc of locKeys) {
            completenessByLocale[loc] = pluralTranslatedLocaleHasContent(
              translatedRaw[loc] as Record<string, unknown> | undefined,
              loc
            );
            requiredFormsByLocale[loc] = pluralFormsRequiredForTranslateUi(loc);
          }
          return {
            ...base,
            translated: omitEmptyPluralFormStrings(translatedRaw),
            plural: true,
            ...(typeof row.zeroDigit === "boolean" ? { zeroDigit: row.zeroDigit } : {}),
            completenessByLocale,
            requiredFormsByLocale,
          };
        }
        return base;
      });
      res.json({ entries });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.patch("/api/ui-strings/:id", (req, res) => {
    try {
      const catalog = catalogFor(req);
      const stringsPath = catalog.path;
      if (!stringsPath || !fs.existsSync(stringsPath)) {
        res.status(404).json({ error: "strings.json not available" });
        return;
      }
      const id = decodeURIComponent(req.params.id);
      const bodyRaw = req.body as Record<string, unknown>;
      if (Object.prototype.hasOwnProperty.call(bodyRaw, "zeroDigit")) {
        res.status(400).json({ error: "zeroDigit is read-only" });
        return;
      }
      const body = bodyRaw as { source?: string; translated?: Record<string, unknown> };
      const doc = JSON.parse(fs.readFileSync(stringsPath, "utf8")) as Record<
        string,
        Record<string, unknown>
      >;
      const prev = doc[id];
      if (!prev) {
        res.status(404).json({ error: "Unknown id" });
        return;
      }
      let nextTranslated: Record<string, unknown>;
      try {
        nextTranslated = mergeUiStringsTranslated(
          prev,
          (prev.translated as Record<string, unknown> | undefined) ?? {},
          body.translated
        );
      } catch (e) {
        res.status(400).json({ error: String(e) });
        return;
      }
      const nextModels: Record<string, string> =
        prev.models && typeof prev.models === "object"
          ? { ...(prev.models as Record<string, string>) }
          : {};
      if (body.translated !== undefined) {
        if (bodyRaw.confirm_placeholder_issue !== true) {
          const source =
            body.source !== undefined ? String(body.source) : String(prev.source ?? "");
          for (const [loc, value] of Object.entries(body.translated)) {
            const messages = translationValuePlaceholderMessages(
              source,
              value,
              catalog.placeholderStyle,
              prev.zeroDigit === true,
              pluralReferenceFormsFromRow(source, prev.pluralSource)
            );
            if (messages.length > 0) {
              res.status(409).json({
                error: messages.join("; "),
                code: "placeholder_issue",
                locale: loc,
                confirmRequired: true,
              });
              return;
            }
          }
        }
        for (const loc of Object.keys(body.translated)) {
          nextModels[loc] = USER_EDITED_MODEL;
        }
      }
      doc[id] = serializeStringsJsonRow(prev, {
        source: body.source !== undefined ? String(body.source) : String(prev.source ?? ""),
        translated: nextTranslated,
        models: nextModels,
      });
      writeAtomicUtf8(stringsPath, `${JSON.stringify(doc, null, 2)}\n`);
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.delete("/api/ui-strings/:id", (req, res) => {
    try {
      const stringsPath = stringsPathFor(req);
      if (!stringsPath || !fs.existsSync(stringsPath)) {
        res.status(404).json({ error: "strings.json not available" });
        return;
      }
      const id = decodeURIComponent(req.params.id);
      const body = req.body as { locale?: string };
      const locale = body.locale;
      if (!locale || typeof locale !== "string") {
        res.status(400).json({ error: "Missing locale" });
        return;
      }
      const doc = JSON.parse(fs.readFileSync(stringsPath, "utf8")) as Record<
        string,
        Record<string, unknown>
      >;
      const prev = doc[id];
      if (!prev) {
        res.status(404).json({ error: "Unknown id" });
        return;
      }
      const tr = (prev.translated as Record<string, unknown> | undefined) ?? {};
      if (!Object.prototype.hasOwnProperty.call(tr, locale)) {
        res.status(404).json({ error: "No translation for this locale" });
        return;
      }
      const nextTr = { ...tr };
      delete nextTr[locale];
      const nextModels: Record<string, string> =
        prev.models && typeof prev.models === "object"
          ? { ...(prev.models as Record<string, string>) }
          : {};
      delete nextModels[locale];
      doc[id] = serializeStringsJsonRow(prev, {
        source: String(prev.source ?? ""),
        translated: nextTr,
        models: nextModels,
      });
      writeAtomicUtf8(stringsPath, `${JSON.stringify(doc, null, 2)}\n`);
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.post("/api/ui-strings/delete-rows", (req, res) => {
    try {
      const stringsPath = stringsPathFor(req);
      if (!stringsPath || !fs.existsSync(stringsPath)) {
        res.status(404).json({ error: "strings.json not available" });
        return;
      }
      const body = req.body as { rows?: Array<{ id?: string; locale?: string }> };
      const rows = body.rows;
      if (!Array.isArray(rows) || rows.length === 0) {
        res.status(400).json({ error: "Missing or empty rows" });
        return;
      }
      const doc = JSON.parse(fs.readFileSync(stringsPath, "utf8")) as Record<
        string,
        Record<string, unknown>
      >;
      let deleted = 0;
      const seen = new Set<string>();
      for (const r of rows) {
        const rowId = r.id != null ? String(r.id) : "";
        const loc = r.locale != null ? String(r.locale) : "";
        if (!rowId || !loc) continue;
        const key = `${rowId}\0${loc}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const prev = doc[rowId];
        const tr = (prev?.translated as Record<string, unknown> | undefined) ?? {};
        if (!prev || !Object.prototype.hasOwnProperty.call(tr, loc)) continue;
        const nextTr = { ...tr };
        delete nextTr[loc];
        const nextModels: Record<string, string> =
          prev.models && typeof prev.models === "object"
            ? { ...(prev.models as Record<string, string>) }
            : {};
        delete nextModels[loc];
        doc[rowId] = serializeStringsJsonRow(prev, {
          source: String(prev.source ?? ""),
          translated: nextTr,
          models: nextModels,
        });
        deleted++;
      }
      writeAtomicUtf8(stringsPath, `${JSON.stringify(doc, null, 2)}\n`);
      res.json({ ok: true, deleted });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  // --- Workspace C: glossary-user.csv ---
  const glossaryPath = opts.glossaryUserPath
    ? path.isAbsolute(opts.glossaryUserPath)
      ? opts.glossaryUserPath
      : path.join(opts.cwd, opts.glossaryUserPath)
    : null;

  app.get("/api/glossary-user/meta", (_req, res) => {
    res.json({
      path: glossaryPath,
      headers: [...GLOSSARY_USER_HEADERS],
      available: Boolean(glossaryPath),
      targetLocales: opts.targetLocales,
      sourceLocale: opts.sourceLocale,
    });
  });

  app.get("/api/glossary-user", (_req, res) => {
    try {
      if (!glossaryPath || !fs.existsSync(glossaryPath)) {
        res.json({ headers: [...GLOSSARY_USER_HEADERS], rows: [] });
        return;
      }
      const raw = fs.readFileSync(glossaryPath, "utf8");
      const records = parseGlossaryCsv(glossaryPath, raw);
      const rows = records.map((r, rowIndex) => ({
        rowIndex,
        "Original language string": r["Original language string"] ?? r["en"] ?? "",
        locale: r["locale"] ?? "",
        Translation: r["Translation"] ?? r["translation"] ?? "",
        force: r["Force"] ?? r["force"] ?? "",
        Context: r["Context"] ?? r["context"] ?? r["Notes"] ?? r["notes"] ?? "",
      }));
      res.json({
        headers: [...GLOSSARY_USER_HEADERS],
        rows,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.post("/api/glossary-user", (req, res) => {
    try {
      if (!glossaryPath) {
        res.status(400).json({ error: "glossary user path not configured" });
        return;
      }
      const { original, locale, translation, force, context } = req.body as Record<string, string>;
      if (!original?.trim() || !locale?.trim() || translation === undefined) {
        res.status(400).json({ error: "Missing original, locale, or translation" });
        return;
      }
      const headers = [...GLOSSARY_USER_HEADERS];
      let rows: string[][] = [];
      if (fs.existsSync(glossaryPath)) {
        const raw = fs.readFileSync(glossaryPath, "utf8");
        const records = parseGlossaryCsv(glossaryPath, raw);
        rows = records.map((r) => [
          r["Original language string"] ?? r["en"] ?? "",
          r["locale"] ?? "",
          r["Translation"] ?? r["translation"] ?? "",
          r["Force"] ?? r["force"] ?? "",
          r["Context"] ?? r["context"] ?? r["Notes"] ?? r["notes"] ?? "",
        ]);
      }
      rows.push([
        original.trim(),
        locale.trim(),
        String(translation),
        force?.trim() ?? "",
        context?.trim() ?? "",
      ]);
      writeAtomicUtf8(glossaryPath, serializeGlossaryCsv(headers, rows));
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  function readGlossaryRows(): string[][] {
    if (!glossaryPath || !fs.existsSync(glossaryPath)) {
      return [];
    }
    const raw = fs.readFileSync(glossaryPath, "utf8");
    const records = parseGlossaryCsv(glossaryPath, raw);
    return records.map((r) => [
      r["Original language string"] ?? r["en"] ?? "",
      r["locale"] ?? "",
      r["Translation"] ?? r["translation"] ?? "",
      r["Force"] ?? r["force"] ?? "",
      r["Context"] ?? r["context"] ?? r["Notes"] ?? r["notes"] ?? "",
    ]);
  }

  app.patch("/api/glossary-user/:index", (req, res) => {
    try {
      if (!glossaryPath) {
        res.status(400).json({ error: "glossary user path not configured" });
        return;
      }
      const index = parseInt(req.params.index, 10);
      if (Number.isNaN(index) || index < 0) {
        res.status(400).json({ error: "Invalid row index" });
        return;
      }
      const { original, locale, translation, force, context } = req.body as Record<string, string>;
      if (original === undefined || locale === undefined || translation === undefined) {
        res.status(400).json({ error: "Missing original, locale, or translation" });
        return;
      }
      const headers = [...GLOSSARY_USER_HEADERS];
      const rows = readGlossaryRows();
      if (index >= rows.length) {
        res.status(404).json({ error: "Row index out of range" });
        return;
      }
      const prev = rows[index]!;
      rows[index] = [
        String(original).trim(),
        String(locale).trim(),
        String(translation),
        force !== undefined ? String(force).trim() : (prev[3] ?? ""),
        context !== undefined ? String(context) : (prev[4] ?? ""),
      ];
      writeAtomicUtf8(glossaryPath, serializeGlossaryCsv(headers, rows));
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.delete("/api/glossary-user/:index", (req, res) => {
    try {
      if (!glossaryPath) {
        res.status(400).json({ error: "glossary user path not configured" });
        return;
      }
      const index = parseInt(req.params.index, 10);
      if (Number.isNaN(index) || index < 0) {
        res.status(400).json({ error: "Invalid row index" });
        return;
      }
      const headers = [...GLOSSARY_USER_HEADERS];
      const rows = readGlossaryRows();
      if (index >= rows.length) {
        res.status(404).json({ error: "Row index out of range" });
        return;
      }
      rows.splice(index, 1);
      writeAtomicUtf8(glossaryPath, serializeGlossaryCsv(headers, rows));
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  const labelSkipConfigPath = opts.configPath ?? opts.suggestion?.configPath;

  function requireLabelSkipConfig(res: express.Response): string | undefined {
    if (!labelSkipConfigPath) {
      res.status(503).json({ error: "Config path is not available for this dashboard." });
      return undefined;
    }
    return labelSkipConfigPath;
  }

  function parseLabelSkipBody(body: unknown): GlossaryLabelCheckSkip | undefined {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return undefined;
    }
    const rec = body as Record<string, unknown>;
    const term = typeof rec.term === "string" ? rec.term.trim() : "";
    if (!term) {
      return undefined;
    }
    const locales = Array.isArray(rec.locales)
      ? rec.locales.filter(
          (locale): locale is string => typeof locale === "string" && locale.trim().length > 0
        )
      : typeof rec.locales === "string" && rec.locales.trim()
        ? rec.locales
            .split(",")
            .map((locale) => locale.trim())
            .filter((locale) => locale.length > 0)
        : ["*"];
    const files = Array.isArray(rec.files)
      ? rec.files.filter(
          (file): file is string => typeof file === "string" && file.trim().length > 0
        )
      : typeof rec.files === "string" && rec.files.trim()
        ? rec.files
            .split(",")
            .map((file) => file.trim())
            .filter((file) => file.length > 0)
        : undefined;
    const note = typeof rec.note === "string" && rec.note.trim() ? rec.note.trim() : undefined;
    return {
      term,
      locales: locales.length > 0 ? locales : ["*"],
      ...(files && files.length > 0 ? { files } : {}),
      ...(note ? { note } : {}),
    };
  }

  app.get("/api/glossary-label-skips", (_req, res) => {
    const configPath = requireLabelSkipConfig(res);
    if (!configPath) {
      return;
    }
    try {
      res.json({ skips: readLabelCheckSkips(configPath), configPath });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(400).json({ error: msg });
    }
  });

  app.post("/api/glossary-label-skips", (req, res) => {
    const configPath = requireLabelSkipConfig(res);
    if (!configPath) {
      return;
    }
    const entry = parseLabelSkipBody(req.body);
    if (!entry) {
      res.status(400).json({ error: "term is required" });
      return;
    }
    try {
      const skips = readLabelCheckSkips(configPath);
      skips.push(entry);
      const backupPath = writeLabelCheckSkips(configPath, skips);
      res.json({ ok: true, skips, backupPath });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(400).json({ error: msg });
    }
  });

  app.patch("/api/glossary-label-skips/:index", (req, res) => {
    const configPath = requireLabelSkipConfig(res);
    if (!configPath) {
      return;
    }
    const index = parseInt(req.params.index, 10);
    const entry = parseLabelSkipBody(req.body);
    if (!entry || Number.isNaN(index) || index < 0) {
      res.status(400).json({ error: "Invalid skip index or term" });
      return;
    }
    try {
      const skips = readLabelCheckSkips(configPath);
      if (index >= skips.length) {
        res.status(404).json({ error: "Skip index out of range" });
        return;
      }
      skips[index] = entry;
      const backupPath = writeLabelCheckSkips(configPath, skips);
      res.json({ ok: true, skips, backupPath });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(400).json({ error: msg });
    }
  });

  app.delete("/api/glossary-label-skips/:index", (req, res) => {
    const configPath = requireLabelSkipConfig(res);
    if (!configPath) {
      return;
    }
    const index = parseInt(req.params.index, 10);
    if (Number.isNaN(index) || index < 0) {
      res.status(400).json({ error: "Invalid skip index" });
      return;
    }
    try {
      const skips = readLabelCheckSkips(configPath);
      if (index >= skips.length) {
        res.status(404).json({ error: "Skip index out of range" });
        return;
      }
      skips.splice(index, 1);
      const backupPath = writeLabelCheckSkips(configPath, skips);
      res.json({ ok: true, skips, backupPath });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(400).json({ error: msg });
    }
  });

  app.get("/api/stats", (req, res) => {
    try {
      const stringsPath = stringsPathFor(req);
      const {
        cache: cacheStats,
        uiStrings,
        glossary,
      } = computeProjectStats({
        cache,
        stringsPath,
        glossaryPath,
        sourceLocale: opts.sourceLocale,
        targetLocales: opts.targetLocales,
      });
      res.json({ cache: cacheStats, uiStrings, glossary });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.get("/api/model-suggestions", async (req, res) => {
    const suggestion = opts.suggestion;
    if (!suggestion) {
      res.status(503).json({ error: "Model suggestions are not configured for this dashboard." });
      return;
    }
    const providerRaw = req.query.provider;
    const provider =
      typeof providerRaw === "string" && providerRaw.trim()
        ? providerRaw.trim()
        : suggestion.activeProvider;
    if (!suggestion.providerNames.includes(provider)) {
      res.status(400).json({ error: `Unknown provider "${provider}".` });
      return;
    }
    const priorityRaw = req.query.priority;
    const priority = priorityRaw === "price" ? "price" : "quality";
    const servingList = req.query.list === "cache" ? "cache" : "catalog";
    const maxPrice = optionalNonNegativeQuery(req.query.maxPrice);
    if (!maxPrice.ok) {
      res.status(400).json({ error: "--max-price must be a number >= 0." });
      return;
    }
    const maxOutput = optionalNonNegativeQuery(req.query.maxOutput);
    if (!maxOutput.ok) {
      res.status(400).json({ error: "--max-output must be a number >= 0." });
      return;
    }
    const minDelta = optionalNonNegativeQuery(req.query.minDelta);
    if (!minDelta.ok) {
      res.status(400).json({ error: "--min-delta must be a number >= 0." });
      return;
    }
    const localeRaw = req.query.locale;
    const locale = typeof localeRaw === "string" ? localeRaw.trim() : "";
    if (localeRaw !== undefined && !locale) {
      res.status(400).json({ error: "locale must be a BCP-47 tag." });
      return;
    }
    try {
      const result = await suggestProviderModels({
        config: suggestion.config,
        projectRoot: suggestion.projectRoot,
        provider,
        profile: priority,
        servingList,
        ...(locale ? { locales: [locale] } : {}),
      });
      const ranking = locale
        ? result.localeRankings?.find((row) => row.locale === locale)
        : undefined;
      const ranked = ranking ? ranking.models : result.models;
      const models = selectSuggestRows(ranked, {
        ...(maxPrice.value !== undefined ? { maxPrice: maxPrice.value } : {}),
        ...(maxOutput.value !== undefined ? { maxOutput: maxOutput.value } : {}),
        ...(minDelta.value !== undefined ? { minDelta: minDelta.value } : {}),
      });
      const translationModels = liveTranslationModels(
        suggestion.configPath,
        suggestion.config,
        provider
      );
      const localeModels = liveLocaleModels(suggestion.configPath, suggestion.config, provider);
      const configuredIds = locale
        ? (localeModels.find((row) => normalizeLocale(row.locale) === normalizeLocale(locale))
            ?.models ?? [])
        : translationModels;
      res.json({
        ...result,
        models,
        translationModels,
        localeModels,
        targetLocales: opts.targetLocales,
        ...(locale
          ? {
              locale,
              intoCodes: ranking?.codes ?? [],
              intoChrF: ranking?.intoChrF === true,
            }
          : {}),
        configuredModels: configuredModelRows(ranked, configuredIds),
        providers: suggestion.providerNames,
        activeProvider: suggestion.activeProvider,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(err);
      res.status(500).json({ error: msg });
    }
  });

  app.post("/api/model-suggestions/apply", (req, res) => {
    const suggestion = opts.suggestion;
    if (!suggestion) {
      res.status(503).json({ error: "Model suggestions are not configured for this dashboard." });
      return;
    }
    const body = (req.body ?? {}) as { provider?: unknown; models?: unknown };
    const provider = typeof body.provider === "string" ? body.provider.trim() : "";
    if (!provider || !suggestion.providerNames.includes(provider)) {
      res.status(400).json({ error: `Unknown provider "${provider}".` });
      return;
    }
    if (!Array.isArray(body.models) || body.models.some((id) => typeof id !== "string")) {
      res.status(400).json({ error: "models must be an array of model ids." });
      return;
    }
    try {
      const translationModels = body.models.map((id) => String(id).trim());
      const backupPath = replaceProviderTranslationModels(
        suggestion.configPath,
        provider,
        translationModels
      );
      const entry = suggestion.config.providers[provider];
      if (entry) {
        entry.translationModels = translationModels;
      }
      res.json({
        ok: true,
        provider,
        backupPath,
        translationModels,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(400).json({ error: msg });
    }
  });

  app.post("/api/model-suggestions/apply-locale", async (req, res) => {
    const suggestion = opts.suggestion;
    if (!suggestion) {
      res.status(503).json({ error: "Model suggestions are not configured for this dashboard." });
      return;
    }
    const body = (req.body ?? {}) as { provider?: unknown; locale?: unknown; models?: unknown };
    const provider = typeof body.provider === "string" ? body.provider.trim() : "";
    if (!provider || !suggestion.providerNames.includes(provider)) {
      res.status(400).json({ error: `Unknown provider "${provider}".` });
      return;
    }
    const locale = typeof body.locale === "string" ? body.locale.trim() : "";
    if (!locale) {
      res.status(400).json({ error: "locale must be a BCP-47 tag." });
      return;
    }
    if (!Array.isArray(body.models) || body.models.some((id) => typeof id !== "string")) {
      res.status(400).json({ error: "models must be an array of model ids." });
      return;
    }
    try {
      const cachePath = benchmarkCachePath(suggestion.projectRoot, suggestion.config.cacheDir);
      const benchmarks = await ensureBenchmarkCache(cachePath);
      const codes = bcp47ForLocales([locale]);
      if (!languagebenchHasIntoChrF(benchmarks.languagebench.models, codes)) {
        res.status(400).json({ error: missingIntoChrFWarning(locale, codes) });
        return;
      }
      const models = body.models.map((id) => String(id).trim());
      const backupPath = upsertProviderLocaleModels(suggestion.configPath, provider, [
        { locale, models },
      ]);
      rememberLocaleModels(
        suggestion.config,
        provider,
        liveLocaleModels(suggestion.configPath, suggestion.config, provider)
      );
      res.json({ ok: true, provider, locale, backupPath, models });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(400).json({ error: msg });
    }
  });

  app.post("/api/model-suggestions/remove-locale", (req, res) => {
    const suggestion = opts.suggestion;
    if (!suggestion) {
      res.status(503).json({ error: "Model suggestions are not configured for this dashboard." });
      return;
    }
    const body = (req.body ?? {}) as { provider?: unknown; locale?: unknown };
    const provider = typeof body.provider === "string" ? body.provider.trim() : "";
    if (!provider || !suggestion.providerNames.includes(provider)) {
      res.status(400).json({ error: `Unknown provider "${provider}".` });
      return;
    }
    const locale = typeof body.locale === "string" ? body.locale.trim() : "";
    if (!locale) {
      res.status(400).json({ error: "locale must be a BCP-47 tag." });
      return;
    }
    try {
      const backupPath = removeProviderLocaleModel(suggestion.configPath, provider, locale);
      rememberLocaleModels(
        suggestion.config,
        provider,
        liveLocaleModels(suggestion.configPath, suggestion.config, provider)
      );
      res.json({ ok: true, provider, locale, backupPath });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(400).json({ error: msg });
    }
  });

  app.get("/api/usage", async (req, res) => {
    try {
      const filters = parseUsageFiltersFromQuery(req.query as Record<string, unknown>);
      const pricing = opts.providerPricing ?? {};
      let modelsDev: Awaited<ReturnType<typeof ensureModelsDevPricing>> | undefined;
      if (opts.suggestion) {
        const resolved = benchmarkCachePath(
          opts.suggestion.projectRoot,
          opts.suggestion.config.cacheDir
        );
        try {
          modelsDev = await ensureModelsDevPricing(resolved);
        } catch (e) {
          console.error(e);
          modelsDev = undefined;
        }
      }
      const stats = withEstimatedCosts(cache.getApiCallStats(filters), pricing, modelsDev);
      res.json(stats);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.startsWith("Invalid since") || msg.startsWith("Empty since")) {
        res.status(400).json({ error: msg });
        return;
      }
      console.error(err);
      res.status(500).json({ error: msg });
    }
  });

  app.get("/api/usage/filter-options", (_req, res) => {
    try {
      res.json(cache.getApiCallFilterOptions());
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  app.post("/api/usage/clear", (req, res) => {
    try {
      const body = (req.body ?? {}) as { olderThan?: unknown; dryRun?: unknown };
      const dryRun = body.dryRun === true;
      const olderRaw = body.olderThan;
      if (olderRaw === undefined || olderRaw === null || olderRaw === "" || olderRaw === "all") {
        const result = cache.clearUsage(dryRun);
        res.json({
          ok: true,
          removed: result.removedCalls + result.removedTotals,
          removedCalls: result.removedCalls,
          removedTotals: result.removedTotals,
          dryRun,
        });
        return;
      }
      let preset: ReturnType<typeof parseUsageDeleteOlderThan>;
      try {
        preset = parseUsageDeleteOlderThan(String(olderRaw));
      } catch (e) {
        res.status(400).json({
          error: e instanceof Error ? e.message : String(e),
        });
        return;
      }
      const result =
        preset === "all" ? cache.clearUsage(dryRun) : cache.deleteUsageOlderThan(preset, dryRun);
      res.json({
        ok: true,
        removed: result.removedCalls + result.removedTotals,
        removedCalls: result.removedCalls,
        removedTotals: result.removedTotals,
        dryRun,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: String(err) });
    }
  });

  function loadReviewAnnotationContext():
    | {
        store: ReturnType<typeof readGlossaryReviewStore>;
        glossary: ReturnType<typeof loadProjectGlossary>;
      }
    | undefined {
    const reviewConfig = dashboardReviewConfig();
    const reviewConfigPath = opts.configPath ?? opts.suggestion?.configPath;
    if (!reviewConfig || !reviewConfigPath) {
      return undefined;
    }
    try {
      return {
        store: readGlossaryReviewStore(glossaryReviewStorePath(reviewConfigPath)),
        glossary: loadProjectGlossary(reviewConfig, opts.cwd, opts.targetLocales),
      };
    } catch {
      return undefined;
    }
  }

  function dashboardReviewConfig(): I18nConfig | null {
    if (opts.suggestion?.config) {
      return opts.suggestion.config;
    }
    const configPath = opts.configPath ?? opts.suggestion?.configPath;
    if (!configPath) {
      return null;
    }
    try {
      return loadI18nConfigFromFile(configPath, opts.cwd);
    } catch {
      return null;
    }
  }

  function requireGlossaryReview(
    res: express.Response
  ): { cwd: string; config: I18nConfig; configPath: string; cache: TranslationCache } | undefined {
    const config = dashboardReviewConfig();
    const configPath = opts.configPath ?? opts.suggestion?.configPath;
    if (!config || !configPath) {
      res.status(503).json({ error: "Config is not available for glossary review." });
      return undefined;
    }
    return { cwd: opts.cwd, config, configPath, cache };
  }

  app.get("/api/glossary-review", (req, res) => {
    const ctx = requireGlossaryReview(res);
    if (!ctx) {
      return;
    }
    try {
      const snapshot = buildGlossaryReviewSnapshot(ctx, {
        ...(typeof req.query.locale === "string" ? { locale: req.query.locale } : {}),
        ...(typeof req.query.path === "string" ? { path: req.query.path } : {}),
        ...(typeof req.query.status === "string" ? { status: req.query.status } : {}),
      });
      let translationModels: string[] = [];
      try {
        const provider = opts.suggestion?.activeProvider ?? resolveActiveProvider(ctx.config);
        translationModels = liveTranslationModels(ctx.configPath, ctx.config, provider);
      } catch {
        translationModels = [];
      }
      res.json({
        ...snapshot,
        translationModels,
        defaultModel: translationModels[0] ?? null,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/glossary-review/ack", (req, res) => {
    const ctx = requireGlossaryReview(res);
    if (!ctx) {
      return;
    }
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.filter((id: unknown): id is string => typeof id === "string")
      : typeof req.body?.id === "string"
        ? [req.body.id]
        : [];
    if (ids.length === 0) {
      res.status(400).json({ error: "id is required" });
      return;
    }
    try {
      const snapshot = buildGlossaryReviewSnapshot(ctx);
      for (const id of ids) {
        if (!snapshot.issues.some((issue) => issue.id === id)) {
          res.status(409).json({ error: `Unknown or stale issue id: ${id}` });
          return;
        }
      }
      let revision =
        typeof req.body?.revision === "number" ? req.body.revision : snapshot.storeRevision;
      const decisions = [];
      for (const id of ids) {
        const result = acknowledgeGlossaryReviewIssue(ctx, {
          issueId: id,
          ...(typeof req.body?.note === "string" ? { note: req.body.note } : {}),
          expectedRevision: revision,
          dryRun: req.body?.dryRun === true,
        });
        revision = result.store.revision;
        decisions.push(result.decision);
      }
      res.json({ ok: true, decisions, revision });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/glossary-review/fix", async (req, res) => {
    const ctx = requireGlossaryReview(res);
    if (!ctx) {
      return;
    }
    if (typeof req.body?.id !== "string" || typeof req.body?.text !== "string") {
      res.status(400).json({ error: "id and text are required" });
      return;
    }
    try {
      const result = await correctGlossaryReviewSegment(ctx, {
        issueId: req.body.id,
        approvedText: req.body.text,
        ...(typeof req.body?.note === "string" ? { note: req.body.note } : {}),
        ...(typeof req.body?.revision === "number" ? { expectedRevision: req.body.revision } : {}),
        dryRun: req.body?.dryRun === true,
      });
      res.json({ ok: true, decision: result.decision, revision: result.store.revision });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/glossary-review/undo", (req, res) => {
    const ctx = requireGlossaryReview(res);
    if (!ctx) {
      return;
    }
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.filter((id: unknown): id is string => typeof id === "string")
      : typeof req.body?.id === "string"
        ? [req.body.id]
        : [];
    if (ids.length === 0) {
      res.status(400).json({ error: "id is required" });
      return;
    }
    try {
      let revision = typeof req.body?.revision === "number" ? req.body.revision : undefined;
      for (const id of ids) {
        const result = undoGlossaryReviewDecision(ctx, {
          id,
          ...(revision !== undefined ? { expectedRevision: revision } : {}),
          dryRun: req.body?.dryRun === true,
        });
        revision = result.store.revision;
      }
      res.json({ ok: true, revision });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/glossary-review/attach", (req, res) => {
    const ctx = requireGlossaryReview(res);
    if (!ctx) {
      return;
    }
    if (
      typeof req.body?.id !== "string" ||
      typeof req.body?.path !== "string" ||
      typeof req.body?.sourceHash !== "string"
    ) {
      res.status(400).json({ error: "id, path, and sourceHash are required" });
      return;
    }
    try {
      const result = attachGlossaryReviewDecision(ctx, {
        id: req.body.id,
        relPath: req.body.path,
        sourceHash: req.body.sourceHash,
        ...(typeof req.body?.locale === "string" ? { locale: req.body.locale } : {}),
        ...(typeof req.body?.revision === "number" ? { expectedRevision: req.body.revision } : {}),
        dryRun: req.body?.dryRun === true,
      });
      res.json({ ok: true, decision: result.decision, revision: result.store.revision });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get("/api/glossary-review/audit", (_req, res) => {
    const ctx = requireGlossaryReview(res);
    if (!ctx) {
      return;
    }
    try {
      res.json(auditGlossaryReview(ctx));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/glossary-review/check", async (req, res) => {
    const ctx = requireGlossaryReview(res);
    if (!ctx) {
      return;
    }
    try {
      const snapshot = buildGlossaryReviewSnapshot(ctx, {
        ...(typeof req.body?.locale === "string" && req.body.locale.trim()
          ? { locale: req.body.locale.trim() }
          : {}),
        ...(typeof req.body?.path === "string" && req.body.path.trim()
          ? { path: req.body.path.trim() }
          : {}),
        status: "open",
      });
      const open = snapshot.issues.filter((issue) => issue.status === "open" && issue.term);
      if (open.length === 0) {
        res.json({ ok: true, reviews: [], batches: 0, models: [], issues: [] });
        return;
      }
      if (req.body?.dryRun === true) {
        res.json({ ok: true, dryRun: true, count: open.length, issues: open });
        return;
      }
      const model =
        typeof req.body?.model === "string" && req.body.model.trim() ? req.body.model.trim() : "";
      const chat =
        opts.glossaryReviewChat ??
        (await createDefaultGlossaryReviewChat({
          cwd: ctx.cwd,
          config: ctx.config,
          cache: ctx.cache,
          ...(model ? { model } : {}),
        }));
      const result = await reviewGlossaryIssuesWithLlm(open, chat);
      const markdown = renderGlossaryReviewLlmReport(open, result);
      const reportPath = path.join(ctx.cwd, ctx.config.cacheDir, GLOSSARY_REVIEW_LLM_FILENAME);
      writeAtomicUtf8(reportPath, markdown);
      res.json({
        ok: true,
        ...result,
        issues: open,
        reportPath,
        storeRevision: snapshot.storeRevision,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/glossary-review/retranslate", async (req, res) => {
    const ctx = requireGlossaryReview(res);
    if (!ctx) {
      return;
    }
    if (typeof req.body?.id !== "string" || typeof req.body?.model !== "string") {
      res.status(400).json({ error: "id and model are required" });
      return;
    }
    try {
      const result = await retranslateGlossaryReviewSegment(ctx, {
        issueId: req.body.id,
        model: req.body.model,
        ...(opts.glossaryReviewTranslateSegment
          ? { translate: opts.glossaryReviewTranslateSegment }
          : {}),
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/glossary-review/prune", (req, res) => {
    const ctx = requireGlossaryReview(res);
    if (!ctx) {
      return;
    }
    try {
      const preview = previewGlossaryReviewPrune(ctx);
      if (req.body?.confirm !== true) {
        res.json({ preview: true, ...preview });
        return;
      }
      const result = pruneGlossaryReviewDecisions(ctx, {
        confirm: true,
        ...(typeof req.body?.revision === "number" ? { expectedRevision: req.body.revision } : {}),
      });
      res.json({ ok: true, ids: result.ids, revision: result.store.revision });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  /** Absolute project folder the dashboard was started from (config directory / project root). */
  app.get("/api/project", (_req, res) => {
    res.json({ cwd: path.resolve(opts.cwd) });
  });

  app.get("/api/version", (_req, res) => {
    res.json({ version: opts.toolVersion ?? "" });
  });

  app.get("/api/update", async (_req, res) => {
    const update = opts.checkForUpdate ? await opts.checkForUpdate() : null;
    res.json({
      current: update?.current ?? opts.toolVersion ?? "",
      latest: update?.latest ?? null,
      releasesUrl: GITHUB_RELEASES_PAGE,
    });
  });

  /** Self-localization payload for the dashboard's own UI (locale, layout direction, flat bundle). */
  app.get("/api/ui-i18n", (_req, res) => {
    res.json(opts.uiI18n ?? { locale: "en-GB", dir: "ltr", bundle: {} });
  });

  app.post("/api/shutdown", (_req, res) => {
    res.json({ ok: true });
    if (opts.onShutdown) {
      // Defer so the 200 response flushes before the process exits.
      setTimeout(opts.onShutdown, 50);
    }
  });

  return app;
}

export function resolveDashboardAppStaticDir(): string {
  return path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dashboard-app");
}

/** Serve dashboard files from the SEA blob, or from `staticDir` under Node. */
export function createDashboardStaticMiddleware(staticDir: string): express.RequestHandler {
  if (!isRunningInSea()) {
    return express.static(staticDir);
  }
  return (req, res, next) => {
    const raw = (req.path || "/").split("?")[0] ?? "/";
    const decoded = decodeURIComponent(raw);
    const rel = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
    if (rel.includes("..")) {
      next();
      return;
    }
    const asset = readSeaAsset(`dashboard-app/${rel}`);
    if (!asset) {
      next();
      return;
    }
    res.type(path.extname(rel) || ".html");
    res.send(asset);
  };
}
