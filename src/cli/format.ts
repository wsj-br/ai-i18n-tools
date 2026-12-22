/** Shared formatting helpers for CLI log output. */

import chalk from "chalk";
import { normalizeLocale } from "../core/config.js";
import { t } from "../i18n/index.js";

const DECORATIVE_PREFIX = /^(?:✅|❌|⚠️|⚠|🔍|📄|✔️|✔|📊|💾|📌|🚀|🌐|⏭️|⏭|✂️|✂|🧪|📝)\s*/u;

export type CliColorStream = {
  isTTY?: boolean;
};

export type PhaseOutcomeKind =
  | "working"
  | "waiting"
  | "done"
  | "upToDate"
  | "warning"
  | "failed"
  | "interrupted"
  | "preview"
  | "noInput";

export interface PhaseWorkCounts {
  processed?: number;
  skipped?: number;
  failed?: number;
  written?: number;
  checked?: number;
  total?: number;
  unfinished?: number;
}

export interface PhaseResult {
  outcome: PhaseOutcomeKind;
  counts?: PhaseWorkCounts;
  detail?: string;
  dryRun?: boolean;
  unit?: string;
}

/** True when this stream may emit ANSI color. Meaning must still survive without it. */
export function colorEnabled(stream: CliColorStream = process.stdout): boolean {
  const noColor = process.env.NO_COLOR;
  if (noColor !== undefined && noColor !== "") {
    return false;
  }
  if (process.env.TERM === "dumb") {
    return false;
  }
  const force = process.env.FORCE_COLOR;
  if (force === "0") {
    return false;
  }
  if (force !== undefined && force !== "") {
    return true;
  }
  return stream.isTTY === true;
}

function paint(stream: CliColorStream, apply: (text: string) => string, text: string): string {
  return colorEnabled(stream) ? apply(text) : text;
}

/** Bold primary heading. */
export function styleHeading(text: string, stream: CliColorStream = process.stdout): string {
  return paint(stream, (value) => chalk.bold(value), text);
}

/** Essential body text in the terminal foreground. */
export function styleEssential(text: string): string {
  return text;
}

/** Restrained green for successful completion. */
export function styleSuccess(text: string, stream: CliColorStream = process.stdout): string {
  return paint(stream, (value) => chalk.green(value), text);
}

/** Yellow for warnings, retries, interruption, and preview. */
export function styleWarn(text: string, stream: CliColorStream = process.stderr): string {
  return paint(stream, (value) => chalk.yellow(value), text);
}

/** Red for errors and failed outcomes. */
export function styleError(text: string, stream: CliColorStream = process.stderr): string {
  return paint(stream, (value) => chalk.red(value), text);
}

/** Gray for optional metadata only. */
export function styleMuted(text: string, stream: CliColorStream = process.stdout): string {
  return paint(stream, (value) => chalk.gray(value), text);
}

/** Cyan label so a `Label: value` line stays scannable. */
export function styleLabel(text: string, stream: CliColorStream = process.stdout): string {
  return paint(stream, (value) => chalk.cyan(value), text);
}

/** Cyan activity mark for the live TTY spinner. Green stays reserved for completion. */
export function styleSpinner(text: string, stream: CliColorStream = process.stdout): string {
  return paint(stream, (value) => chalk.cyan(value), text);
}

/** Distinct value color beside {@link styleLabel}. 256-color 104 is the blue used for values. */
export function styleValue(text: string, stream: CliColorStream = process.stdout): string {
  return paint(stream, (value) => chalk.ansi256(104)(value), text);
}

/** Drop decorative emoji prefixes so status is carried by the wording. */
export function stripDecorativeLogPrefix(text: string): string {
  const indent = text.match(/^[ \t]*/)?.[0] ?? "";
  let rest = text.slice(indent.length);
  while (DECORATIVE_PREFIX.test(rest)) {
    rest = rest.replace(DECORATIVE_PREFIX, "");
  }
  return `${indent}${rest}`;
}

/** Print a short sentence-case heading. */
export function printHeading(text: string): void {
  console.log(styleHeading(stripDecorativeLogPrefix(text)));
}

/** Print a compact `Label: value` detail line. `indent` is leading spaces, used for nested counts. */
export function printDetail(label: string, value: string, indent = ""): void {
  const trimmed = label.trimEnd();
  const prefix = trimmed.endsWith(":") ? trimmed : `${trimmed}:`;
  console.log(`${indent}${styleLabel(`${prefix} `)}${styleValue(value)}`);
}

/** Print optional metadata in muted text. */
export function printMuted(text: string): void {
  console.log(styleMuted(stripDecorativeLogPrefix(text)));
}

/** Print a warning with a text label rather than a decorative glyph. */
export function printWarn(text: string): void {
  const body = stripDecorativeLogPrefix(text);
  const labeled = /^(warning|warnung|advertencia|avertissement)\b/i.test(body)
    ? body
    : t("Warning: {{text}}", { text: body });
  console.warn(styleWarn(labeled, process.stderr));
}

/** Print an error with a text label rather than a decorative glyph. */
export function printError(text: string): void {
  const body = stripDecorativeLogPrefix(text);
  const labeled = /^(error|fehler|erreur)\b/i.test(body)
    ? body
    : t("Error: {{text}}", { text: body });
  console.error(styleError(labeled, process.stderr));
}

/** One run header: command, scope, and dry-run mode. */
export function printRunHeader(opts: { command: string; scope?: string; dryRun?: boolean }): void {
  const scope = opts.scope?.trim();
  printHeading(scope ? `${opts.command}  ${scope}` : opts.command);
  if (opts.dryRun) {
    printWarn(t("dry run mode; no changes will be made"));
  }
}

function phaseStateLabel(outcome: PhaseOutcomeKind): string {
  switch (outcome) {
    case "working":
      return t("Working");
    case "waiting":
      return t("Waiting");
    case "done":
      return t("Done");
    case "upToDate":
      return t("Up to date");
    case "warning":
      return t("Warning");
    case "failed":
      return t("Failed");
    case "interrupted":
      return t("Interrupted");
    case "preview":
      return t("Preview");
    case "noInput":
      return t("No input");
    default: {
      const exhaustive: never = outcome;
      return exhaustive;
    }
  }
}

function formatPhaseCounts(counts: PhaseWorkCounts | undefined, unit?: string): string {
  if (!counts) {
    return "";
  }
  const parts: string[] = [];
  const processed = counts.processed ?? 0;
  const skipped = counts.skipped ?? 0;
  const failed = counts.failed ?? 0;
  const written = counts.written;
  const checked = counts.checked;
  const total = counts.total;
  const unfinished = counts.unfinished ?? 0;
  const unitLabel = unit?.trim();

  if (
    checked !== undefined &&
    total !== undefined &&
    total > 0 &&
    processed === 0 &&
    failed === 0
  ) {
    parts.push(
      t("{{checked}} of {{total}} targets checked", {
        checked,
        total,
      })
    );
  } else {
    if (processed > 0) {
      parts.push(t("{{count}} processed", { count: processed }));
    }
    if (skipped > 0) {
      parts.push(t("{{count}} up to date", { count: skipped }));
    }
    if (failed > 0) {
      parts.push(t("{{count}} failed", { count: failed }));
    }
    if (written !== undefined && written > 0) {
      parts.push(t("{{count}} written", { count: written }));
    }
    if (unfinished > 0) {
      parts.push(t("{{count}} unfinished", { count: unfinished }));
    }
    if (parts.length === 0 && total !== undefined && total > 0) {
      parts.push(
        t("{{done}} of {{total}} {{unit}}", {
          done: checked ?? processed + skipped,
          total,
          unit: unitLabel || t("targets"),
        })
      );
    }
  }
  return parts.join(", ");
}

/** Durable or live phase line: state → activity → counts → elapsed time. */
export function formatPhaseLine(opts: {
  outcome: PhaseOutcomeKind;
  title: string;
  counts?: PhaseWorkCounts;
  elapsed?: string;
  detail?: string;
  unit?: string;
}): string {
  const state = phaseStateLabel(opts.outcome);
  const counts = formatPhaseCounts(opts.counts, opts.unit);
  const detail = opts.detail?.trim();
  const body = [opts.title, counts || detail].filter((part) => part && part.length > 0).join(" — ");
  const elapsed = opts.elapsed?.trim();
  return elapsed ? `${state}  ${body} · ${elapsed}` : `${state}  ${body}`;
}

export function stylePhaseLine(
  line: string,
  outcome: PhaseOutcomeKind,
  stream: CliColorStream = process.stdout
): string {
  switch (outcome) {
    case "done":
    case "upToDate":
      return styleSuccess(line, stream);
    case "warning":
    case "waiting":
    case "interrupted":
    case "preview":
      return styleWarn(line, stream);
    case "failed":
      return styleError(line, stream);
    case "working":
    case "noInput":
      return styleEssential(line);
    default: {
      const exhaustive: never = outcome;
      return exhaustive;
    }
  }
}

/** Choose a phase outcome from work counts. */
export function outcomeFromCounts(
  counts: PhaseWorkCounts,
  opts?: { dryRun?: boolean; interrupted?: boolean; failed?: boolean; warnings?: boolean }
): PhaseOutcomeKind {
  if (opts?.interrupted) {
    return "interrupted";
  }
  if (opts?.failed || (counts.failed ?? 0) > 0) {
    return "failed";
  }
  if (opts?.dryRun) {
    return "preview";
  }
  const processed = counts.processed ?? 0;
  const skipped = counts.skipped ?? 0;
  const checked = counts.checked ?? processed + skipped;
  if (processed === 0 && skipped === 0 && checked === 0 && (counts.total ?? 0) === 0) {
    return "noInput";
  }
  if (processed === 0 && skipped > 0 && (counts.failed ?? 0) === 0) {
    return "upToDate";
  }
  if (opts?.warnings) {
    return "warning";
  }
  return "done";
}

/**
 * Total maximum line length (characters) for the `Models (try in order):` header;
 * continuation lines use {@link MODELS_TRY_ORDER_LOG_INDENT}.
 */
export const MODELS_TRY_ORDER_LOG_WIDTH = 100;

/** Indent for wrapped continuation lines (4 spaces). */
export const MODELS_TRY_ORDER_LOG_INDENT = "    ";

/**
 * Breaks a comma-separated list at `", "` boundaries so each line’s content fits the given widths.
 * Used for plain text before applying terminal colors.
 */
export function wrapCommaSeparatedListForWidth(
  text: string,
  firstLineContentMax: number,
  continuationContentMax: number
): string[] {
  const safeFirst = Math.max(1, firstLineContentMax);
  const safeCont = Math.max(1, continuationContentMax);
  if (text.length === 0) {
    return [];
  }
  const lines: string[] = [];
  let remaining = text;
  let max = safeFirst;

  while (remaining.length > 0) {
    if (remaining.length <= max) {
      lines.push(remaining);
      break;
    }
    const cut = remaining.lastIndexOf(", ", max);
    if (cut === -1) {
      lines.push(remaining.slice(0, max));
      remaining = remaining.slice(max);
    } else {
      lines.push(remaining.slice(0, cut));
      remaining = remaining.slice(cut + 2).replace(/^\s*/, "");
    }
    max = safeCont;
  }
  return lines;
}

function printLabeledModelList(label: string, models: readonly string[]): void {
  if (models.length === 0) {
    return;
  }
  const modelsPrefix = `${label} `;
  const parts = wrapCommaSeparatedListForWidth(
    models.join(", "),
    MODELS_TRY_ORDER_LOG_WIDTH - modelsPrefix.length,
    MODELS_TRY_ORDER_LOG_WIDTH - MODELS_TRY_ORDER_LOG_INDENT.length
  );
  const out = parts
    .map((p, i) =>
      i === 0
        ? styleLabel(modelsPrefix) + styleValue(p)
        : MODELS_TRY_ORDER_LOG_INDENT + styleValue(p)
    )
    .join("\n");
  console.log(out);
}

export interface LocaleModelRow {
  locale: string;
  models: readonly string[];
}

export interface PrintTranslationModelSummaryOptions {
  /** Resolved fallback chain for this run (first line). */
  resolvedModels: readonly string[];
  provider?: string;
  /** UI-only tier from config; omitted when empty or not applicable. */
  uiModels?: readonly string[];
  /** Per-locale overrides for locales in this run. */
  localeModels?: readonly LocaleModelRow[];
}

/** Locale model rows from config that apply to the given target locales. */
export function localeModelRowsForRun(
  localeMap: ReadonlyMap<string, readonly string[]>,
  locales: readonly string[]
): LocaleModelRow[] {
  const localeSet = new Set(locales.map((loc) => normalizeLocale(loc)));
  const rows: LocaleModelRow[] = [];
  for (const [locale, models] of localeMap) {
    if (localeSet.has(locale) && models.length > 0) {
      rows.push({ locale, models });
    }
  }
  return rows;
}

/**
 * Prints the resolved model fallback chain, then optional `uiModels` and per-locale `localeModels`
 * tiers from config (when provided).
 */
export function printTranslationModelSummary(opts: PrintTranslationModelSummaryOptions): void {
  printModelsTryInOrder(opts.resolvedModels, opts.provider);
  const uiModels = opts.uiModels ?? [];
  if (uiModels.length > 0) {
    printLabeledModelList(t("UI models (try in order):"), uiModels);
  }
  for (const row of opts.localeModels ?? []) {
    if (row.models.length > 0) {
      printLabeledModelList(t("Locale models ({{locale}}):", { locale: row.locale }), row.models);
    }
  }
}

/**
 * Prints the “Models (try in order):” block with wrapping at
 * {@link MODELS_TRY_ORDER_LOG_WIDTH}. When `provider` is given, a `Provider: <name>` line is printed
 * first so the output makes clear which LLM provider the listed models belong to.
 */
export function printModelsTryInOrder(models: readonly string[], provider?: string): void {
  if (models.length === 0) {
    return;
  }
  const providerName = provider?.trim();
  if (providerName) {
    printDetail(t("Provider:"), providerName);
  }
  printLabeledModelList(t("Models (try in order):"), models);
}

/** Returns current time as HH:MM:SS. */
export function timestamp(): string {
  return new Date().toTimeString().slice(0, 8);
}

/** Format elapsed milliseconds as MM:SS (minutes and seconds, zero-padded). */
export function formatElapsedMmSs(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const totalSeconds = Math.floor(safe / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Suffix for summary lines: cache hit rate as a percentage of
 * (segments from cache + segments newly translated).
 * Returns empty string when there are no segments.
 */
export function formatSegmentCacheHitSuffix(
  segmentsCached: number | undefined,
  segmentsTranslated: number | undefined
): string {
  const cached = segmentsCached ?? 0;
  const translated = segmentsTranslated ?? 0;
  const total = cached + translated;
  if (total === 0) {
    return "";
  }
  const pct = (cached / total) * 100;
  return ` (${pct.toFixed(1)}% cache hit)`;
}

/** Format elapsed milliseconds as HH:MM:SS. */
export function formatElapsedHhMmSs(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const totalSeconds = Math.floor(safe / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}
