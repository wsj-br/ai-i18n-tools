import { t } from "../i18n/index.js";
import { stripAnsi } from "../utils/logger.js";
import { displayWidth } from "../utils/table.js";
import type { TranslateRunOptions, TranslateTotals } from "./doc-translate.js";
import {
  formatElapsedMmSs,
  formatSegmentCacheHitSuffix,
  stripDecorativeLogPrefix,
  styleError,
  styleHeading,
  styleSuccess,
  styleWarn,
} from "./format.js";

export type TranslationSummaryOutcome = "success" | "failure" | "interrupted";

export interface TranslationSummaryTitles {
  success: string;
  interrupted: string;
  failure?: string;
}

export interface TranslationSummaryLabels {
  processed: string;
  skipped: string;
  fromCache: string;
  translated: string;
}

const DEFAULT_LABELS: TranslationSummaryLabels = {
  processed: "Total files processed: {{count}}",
  skipped: "Total files skipped:   {{count}}",
  fromCache: "Segments from cache:   {{count}}{{suffix}}",
  translated: "Segments translated:   {{count}}",
};

export const UI_STRING_SUMMARY_LABELS: TranslationSummaryLabels = {
  processed: "Total locales processed: {{count}}",
  skipped: "Locales skipped:         {{count}}",
  fromCache: "Strings from cache:    {{count}}{{suffix}}",
  translated: "Strings translated:    {{count}}",
};

export function emptyTranslateTotals(): TranslateTotals {
  return {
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
}

export function mergeTranslateTotals(
  target: TranslateTotals,
  source: TranslateTotals,
  skipped: boolean,
  opts?: { skipUsage?: boolean }
): void {
  target.filesSkipped += source.filesSkipped ?? 0;
  if (skipped) {
    target.filesProcessed = (target.filesProcessed ?? 0) + (source.filesProcessed ?? 0);
    return;
  }
  target.filesWritten += source.filesWritten;
  target.filesProcessed = (target.filesProcessed ?? 0) + (source.filesProcessed ?? 0);
  if (!opts?.skipUsage) {
    target.inputTokens += source.inputTokens;
    target.outputTokens += source.outputTokens;
    target.costUsd = (target.costUsd ?? 0) + (source.costUsd ?? 0);
  }
  target.segmentsCached = (target.segmentsCached ?? 0) + (source.segmentsCached ?? 0);
  target.segmentsTranslated = (target.segmentsTranslated ?? 0) + (source.segmentsTranslated ?? 0);
  target.segmentValidationFailures =
    (target.segmentValidationFailures ?? 0) + (source.segmentValidationFailures ?? 0);
  target.individualSegmentTranslations =
    (target.individualSegmentTranslations ?? 0) + (source.individualSegmentTranslations ?? 0);
  target.segmentQualitySplitRetries =
    (target.segmentQualitySplitRetries ?? 0) + (source.segmentQualitySplitRetries ?? 0);
}

/** Add every counter, including skipped files and usage. Use for pipeline-level totals. */
export function accumulateTranslateTotals(target: TranslateTotals, source: TranslateTotals): void {
  target.filesWritten += source.filesWritten;
  target.filesSkipped += source.filesSkipped;
  target.filesProcessed = (target.filesProcessed ?? 0) + (source.filesProcessed ?? 0);
  target.inputTokens += source.inputTokens;
  target.outputTokens += source.outputTokens;
  target.costUsd = (target.costUsd ?? 0) + (source.costUsd ?? 0);
  target.segmentsCached = (target.segmentsCached ?? 0) + (source.segmentsCached ?? 0);
  target.segmentsTranslated = (target.segmentsTranslated ?? 0) + (source.segmentsTranslated ?? 0);
  target.segmentValidationFailures =
    (target.segmentValidationFailures ?? 0) + (source.segmentValidationFailures ?? 0);
  target.individualSegmentTranslations =
    (target.individualSegmentTranslations ?? 0) + (source.individualSegmentTranslations ?? 0);
  target.segmentQualitySplitRetries =
    (target.segmentQualitySplitRetries ?? 0) + (source.segmentQualitySplitRetries ?? 0);
}

export type TranslationPipelineId = "ui" | "svg" | "docs" | "json";

export interface TranslationPipelineSummary {
  id: TranslationPipelineId;
  totals: TranslateTotals;
}

/** Lets a caller collect pipeline totals when the per-run summary is suppressed. */
export interface TranslateTotalsSink {
  current?: TranslateTotals;
}

export function recordTranslateTotals(
  sink: TranslateTotalsSink | undefined,
  totals: TranslateTotals
): void {
  if (sink) {
    sink.current = totals;
  }
}

function pipelineTitle(id: TranslationPipelineId): string {
  switch (id) {
    case "ui":
      return t("UI");
    case "svg":
      return t("SVG");
    case "docs":
      return t("Documents");
    case "json":
      return t("JSON");
    default: {
      const exhaustive: never = id;
      return exhaustive;
    }
  }
}

function visWidth(s: string): number {
  return displayWidth(stripAnsi(s));
}

function padVis(s: string, width: number): string {
  return s + " ".repeat(Math.max(0, width - visWidth(s)));
}

/** Pipe table in the same style as `statistics` / `status`. */
function printPipeTable(headers: string[], rows: string[][]): void {
  const widths = headers.map((header, col) =>
    Math.max(visWidth(header), ...rows.map((row) => visWidth(row[col] ?? "")), 1)
  );
  const formatRow = (cells: string[]): string =>
    cells.map((cell, col) => padVis(cell, widths[col]!)).join(" | ");
  const indent = "  ";
  console.log(`${indent}${formatRow(headers.map((header) => styleHeading(header)))}`);
  console.log(`${indent}${widths.map((width) => "-".repeat(width)).join(" | ")}`);
  for (const row of rows) {
    console.log(`${indent}${formatRow(row)}`);
  }
}

function formatCount(count: number | undefined): string {
  const value = count ?? 0;
  return value === 0 ? "-" : String(value);
}

function formatCacheCell(
  segmentsCached: number | undefined,
  segmentsTranslated: number | undefined
): string {
  const cached = segmentsCached ?? 0;
  if (cached === 0) {
    return "-";
  }
  const translated = segmentsTranslated ?? 0;
  const total = cached + translated;
  return `${cached} (${((cached / total) * 100).toFixed(1)}%)`;
}

function formatCostCell(sum: TranslateTotals, opts?: { alwaysAmount?: boolean }): string {
  const cost = sum.costUsd ?? 0;
  if (opts?.alwaysAmount || cost > 0) {
    return `$${cost.toFixed(3)}`;
  }
  return "$ -";
}

function overallSummaryTableRows(
  pipelines: readonly TranslationPipelineSummary[],
  combined: TranslateTotals
): string[][] {
  const cells = (pick: (sum: TranslateTotals) => string): string[] => [
    ...pipelines.map((pipeline) => pick(pipeline.totals)),
    pick(combined),
  ];

  return [
    [t("Processed"), ...cells((sum) => formatCount(sum.filesProcessed))],
    [t("Skipped"), ...cells((sum) => formatCount(sum.filesSkipped))],
    [
      t("From cache"),
      ...cells((sum) => formatCacheCell(sum.segmentsCached, sum.segmentsTranslated)),
    ],
    [t("Translated"), ...cells((sum) => formatCount(sum.segmentsTranslated))],
    [t("Translation failures"), ...cells((sum) => formatCount(sum.segmentValidationFailures))],
    [
      t("Individual translations"),
      ...cells((sum) => formatCount(sum.individualSegmentTranslations)),
    ],
    [t("Quality split retries"), ...cells((sum) => formatCount(sum.segmentQualitySplitRetries))],
    [
      t("Tokens used"),
      ...cells((sum) => {
        const tokens = (sum.inputTokens ?? 0) + (sum.outputTokens ?? 0);
        return tokens === 0 ? "-" : tokens.toLocaleString();
      }),
    ],
    [t("Files written"), ...cells((sum) => formatCount(sum.filesWritten))],
    [
      t("Cost"),
      ...pipelines.map((pipeline) => formatCostCell(pipeline.totals)),
      formatCostCell(combined, { alwaysAmount: true }),
    ],
  ];
}

function printTranslationSummaryMetrics(
  opts: Pick<TranslateRunOptions, "dryRun">,
  sum: TranslateTotals,
  options?: {
    labels?: TranslationSummaryLabels;
    showQualityMetrics?: boolean;
    allFromCacheCostNote?: string;
    extraLines?: readonly string[];
    indent?: string;
    elapsedMs?: number;
  }
): void {
  const labels = options?.labels ?? DEFAULT_LABELS;
  const showQualityMetrics = options?.showQualityMetrics ?? true;
  const indent = options?.indent ?? "   ";

  if (options?.elapsedMs !== undefined) {
    console.log(
      t(`${indent}Total elapsed time:    {{time}}`, { time: formatElapsedMmSs(options.elapsedMs) })
    );
  }
  console.log(t(`${indent}${labels.processed}`, { count: sum.filesProcessed ?? 0 }));
  console.log(t(`${indent}${labels.skipped}`, { count: sum.filesSkipped }));
  console.log(
    t(`${indent}${labels.fromCache}`, {
      count: sum.segmentsCached ?? 0,
      suffix: formatSegmentCacheHitSuffix(sum.segmentsCached, sum.segmentsTranslated),
    })
  );
  console.log(t(`${indent}${labels.translated}`, { count: sum.segmentsTranslated ?? 0 }));
  if (showQualityMetrics) {
    console.log(
      t(`${indent}Segment translation failures: {{count}}`, {
        count: sum.segmentValidationFailures ?? 0,
      })
    );
    console.log(
      t(`${indent}Individual segment translations: {{count}}`, {
        count: sum.individualSegmentTranslations ?? 0,
      })
    );
    console.log(
      t(`${indent}Quality split retries: {{count}}`, {
        count: sum.segmentQualitySplitRetries ?? 0,
      })
    );
  }
  for (const line of options?.extraLines ?? []) {
    console.log(line);
  }
  console.log(
    t(`${indent}Total tokens used:     {{tokens}}`, {
      tokens: (sum.inputTokens + sum.outputTokens).toLocaleString(),
    })
  );
  if (opts.dryRun && (sum.filesWritten ?? 0) === 0 && (sum.filesProcessed ?? 0) > 0) {
    console.log(t(`${indent}Files written:         0 (dry-run)`));
  } else if ((sum.filesWritten ?? 0) > 0) {
    console.log(t(`${indent}Files written:         {{count}}`, { count: sum.filesWritten }));
  }
  const cost = sum.costUsd ?? 0;
  const tokensUsed = (sum.inputTokens ?? 0) + (sum.outputTokens ?? 0);
  const segNew = sum.segmentsTranslated ?? 0;
  if (cost > 0) {
    console.log(t(indent + "Total cost:            ${{amount}}", { amount: cost.toFixed(6) }));
  } else if (tokensUsed > 0 || segNew > 0) {
    console.log(t(`${indent}Total cost:            $0.0000 (cost data not available from API)`));
  } else {
    console.log(
      t(
        options?.allFromCacheCostNote ??
          `${indent}Total cost:            $0.0000 (all segments from cache)`
      )
    );
  }
}

function printRunSummaryWarnings(warningLines: readonly string[] | undefined): void {
  if (!warningLines || warningLines.length === 0) {
    return;
  }
  console.log(styleWarn(t("Warnings:"), process.stdout));
  for (const line of warningLines) {
    console.log(styleWarn(line, process.stdout));
  }
  console.log("");
}

export function printTranslationRunSummary(
  opts: Pick<TranslateRunOptions, "dryRun">,
  sum: TranslateTotals,
  wallElapsedMs: number,
  outcome: TranslationSummaryOutcome,
  titles: TranslationSummaryTitles,
  options?: {
    labels?: TranslationSummaryLabels;
    showQualityMetrics?: boolean;
    allFromCacheCostNote?: string;
    /** Printed after the quality metrics, before token totals. */
    extraLines?: readonly string[];
    /** Printed after the summary metrics, in yellow. */
    warningLines?: readonly string[];
  }
): void {
  if (outcome === "success") {
    console.log(styleSuccess(stripDecorativeLogPrefix(titles.success)));
  } else if (outcome === "interrupted") {
    console.log(styleWarn(stripDecorativeLogPrefix(titles.interrupted), process.stdout));
  } else {
    console.log(
      styleError(stripDecorativeLogPrefix(titles.failure ?? titles.interrupted), process.stdout)
    );
  }

  console.log("");
  console.log(styleHeading(t("Summary:")));
  printTranslationSummaryMetrics(opts, sum, {
    ...options,
    elapsedMs: wallElapsedMs,
  });
  console.log("");
  printRunSummaryWarnings(options?.warningLines);
}

export function printOverallTranslationRunSummary(
  pipelines: readonly TranslationPipelineSummary[],
  wallElapsedMs: number,
  outcome: TranslationSummaryOutcome,
  titles: TranslationSummaryTitles,
  warningLines?: readonly string[]
): void {
  if (pipelines.length === 0 && (!warningLines || warningLines.length === 0)) {
    return;
  }

  console.log("");
  if (outcome === "success") {
    console.log(styleSuccess(stripDecorativeLogPrefix(titles.success)));
  } else if (outcome === "interrupted") {
    console.log(styleWarn(stripDecorativeLogPrefix(titles.interrupted), process.stdout));
  } else {
    console.log(
      styleError(stripDecorativeLogPrefix(titles.failure ?? titles.interrupted), process.stdout)
    );
  }

  console.log("");
  console.log(styleHeading(t("Overall summary:")));
  console.log("");

  if (pipelines.length > 0) {
    const combined = emptyTranslateTotals();
    for (const pipeline of pipelines) {
      accumulateTranslateTotals(combined, pipeline.totals);
    }
    printPipeTable(
      [t("Metric"), ...pipelines.map((pipeline) => pipelineTitle(pipeline.id)), t("Total")],
      overallSummaryTableRows(pipelines, combined)
    );
    console.log("");
  }

  console.log(t("   Total elapsed time:    {{time}}", { time: formatElapsedMmSs(wallElapsedMs) }));
  console.log("");
  printRunSummaryWarnings(warningLines);
}
