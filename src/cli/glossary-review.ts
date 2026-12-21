/**
 * CLI for glossary-label review: report, acknowledge, correct, undo, audit, prune, and model check.
 */

import fs from "fs";
import path from "path";
import chalk from "chalk";
import type { I18nConfig } from "../core/types.js";
import { TranslationCache } from "../core/cache.js";
import { createUsageRecorder } from "../core/usage-recorder.js";
import { t } from "../i18n/index.js";
import { writeAtomicUtf8 } from "./helpers.js";
import { createFilteredLlmClient } from "./llm-client-factory.js";
import { renderTable } from "../utils/table.js";
import {
  GLOSSARY_REVIEW_LLM_FILENAME,
  renderGlossaryReviewLlmReport,
  reviewGlossaryIssuesWithLlm,
  type GlossaryReviewChat,
  type GlossaryReviewLlmResult,
  type GlossaryReviewLlmReview,
} from "../glossary/glossary-review-llm.js";
import {
  acknowledgeGlossaryReviewIssue,
  attachGlossaryReviewDecision,
  auditGlossaryReview,
  buildGlossaryReviewSnapshot,
  correctGlossaryReviewSegment,
  glossaryReviewNewThisRunCount,
  previewGlossaryReviewPrune,
  pruneGlossaryReviewDecisions,
  undoGlossaryReviewDecision,
  type GlossaryReviewContext,
  type GlossaryReviewFilters,
  type GlossaryReviewIssue,
  type GlossaryReviewRunItem,
} from "../glossary/glossary-review-service.js";
import {
  glossaryReviewProjectSummaryLines,
  renderGlossaryReviewCurrentReport,
  writeGlossaryReviewCurrentReport,
  writeGlossaryReviewSnapshotReport,
} from "../glossary/glossary-review-report.js";

export interface GlossaryReviewCliOptions {
  cwd: string;
  config: I18nConfig;
  configPath: string;
  json?: boolean;
  locale?: string;
  path?: string;
  status?: string;
  snapshot?: boolean;
  dryRun?: boolean;
  note?: string;
  text?: string;
  revision?: number;
  yes?: boolean;
  ids?: string[];
  sourceHash?: string;
  attachPath?: string;
  applyAcks?: boolean;
  applyFixes?: boolean;
  /** When set, review with this model only instead of the configured fallback chain. */
  model?: string;
  chat?: GlossaryReviewChat;
}

function openContext(opts: GlossaryReviewCliOptions): {
  ctx: GlossaryReviewContext;
  cache: TranslationCache | null;
} {
  const cachePath = path.join(opts.cwd, opts.config.cacheDir);
  const cache = fs.existsSync(cachePath) ? new TranslationCache(cachePath) : null;
  return {
    ctx: {
      cwd: opts.cwd,
      config: opts.config,
      configPath: opts.configPath,
      cache,
    },
    cache,
  };
}

function filtersFrom(opts: GlossaryReviewCliOptions): GlossaryReviewFilters {
  return {
    ...(opts.locale ? { locale: opts.locale } : {}),
    ...(opts.path ? { path: opts.path } : {}),
    ...(opts.status ? { status: opts.status } : {}),
  };
}

export function runGlossaryReviewReport(opts: GlossaryReviewCliOptions): number {
  const { ctx, cache } = openContext(opts);
  try {
    const snapshot = buildGlossaryReviewSnapshot(ctx, filtersFrom(opts));
    if (opts.json) {
      console.log(JSON.stringify(snapshot, null, 2));
      return 0;
    }
    const markdown = renderGlossaryReviewCurrentReport(snapshot, {
      cacheEnabled: cache !== null,
      runOnly: cache === null,
    });
    if (!opts.dryRun && cache) {
      const cacheDirAbs = path.join(opts.cwd, opts.config.cacheDir);
      const current = writeGlossaryReviewCurrentReport(cacheDirAbs, markdown);
      console.log(t("Wrote {{path}}", { path: current }));
      if (opts.snapshot) {
        const stamped = writeGlossaryReviewSnapshotReport(cacheDirAbs, markdown);
        console.log(t("Wrote {{path}}", { path: stamped }));
      }
    }
    process.stdout.write(markdown);
    return 0;
  } finally {
    cache?.close();
  }
}

export function runGlossaryReviewAck(opts: GlossaryReviewCliOptions): number {
  const ids = opts.ids ?? [];
  if (ids.length === 0) {
    console.error(chalk.red(t("Provide at least one issue id.")));
    return 1;
  }
  const { ctx, cache } = openContext(opts);
  try {
    const snapshot = buildGlossaryReviewSnapshot(ctx);
    for (const issueId of ids) {
      if (!snapshot.issues.some((issue) => issue.id === issueId)) {
        throw new Error(`Unknown or stale issue id: ${issueId}`);
      }
    }
    let expectedRevision = opts.revision;
    for (const issueId of ids) {
      const result = acknowledgeGlossaryReviewIssue(ctx, {
        issueId,
        ...(opts.note ? { note: opts.note } : {}),
        ...(expectedRevision !== undefined ? { expectedRevision } : {}),
        dryRun: Boolean(opts.dryRun),
      });
      expectedRevision = opts.dryRun ? expectedRevision : result.store.revision;
      console.log(
        opts.dryRun
          ? t("Would acknowledge {{id}}", { id: result.decision.id })
          : t("Acknowledged {{id}}", { id: result.decision.id })
      );
    }
    return 0;
  } catch (err) {
    console.error(chalk.red(err instanceof Error ? err.message : String(err)));
    return 1;
  } finally {
    cache?.close();
  }
}

export async function runGlossaryReviewFix(opts: GlossaryReviewCliOptions): Promise<number> {
  const ids = opts.ids ?? [];
  if (ids.length !== 1 || !opts.text) {
    console.error(chalk.red(t("Provide one issue id and --text with the approved translation.")));
    return 1;
  }
  const { ctx, cache } = openContext(opts);
  try {
    const result = await correctGlossaryReviewSegment(ctx, {
      issueId: ids[0],
      approvedText: opts.text,
      ...(opts.note ? { note: opts.note } : {}),
      ...(opts.revision !== undefined ? { expectedRevision: opts.revision } : {}),
      dryRun: Boolean(opts.dryRun),
    });
    console.log(
      opts.dryRun
        ? t("Would save correction {{id}}", { id: result.decision.id })
        : t("Saved correction {{id}}. Run translate-docs or sync to refresh the document.", {
            id: result.decision.id,
          })
    );
    return 0;
  } catch (err) {
    console.error(chalk.red(err instanceof Error ? err.message : String(err)));
    return 1;
  } finally {
    cache?.close();
  }
}

export function runGlossaryReviewUndo(opts: GlossaryReviewCliOptions): number {
  const ids = opts.ids ?? [];
  if (ids.length === 0) {
    console.error(chalk.red(t("Provide at least one decision or issue id.")));
    return 1;
  }
  const { ctx, cache } = openContext(opts);
  try {
    let expectedRevision = opts.revision;
    for (const id of ids) {
      const result = undoGlossaryReviewDecision(ctx, {
        id,
        ...(expectedRevision !== undefined ? { expectedRevision } : {}),
        dryRun: Boolean(opts.dryRun),
      });
      expectedRevision = opts.dryRun ? expectedRevision : result.store.revision;
      console.log(opts.dryRun ? t("Would undo {{id}}", { id }) : t("Undid {{id}}", { id }));
    }
    return 0;
  } catch (err) {
    console.error(chalk.red(err instanceof Error ? err.message : String(err)));
    return 1;
  } finally {
    cache?.close();
  }
}

export function runGlossaryReviewAudit(opts: GlossaryReviewCliOptions): number {
  const { ctx, cache } = openContext(opts);
  try {
    const audit = auditGlossaryReview(ctx);
    if (opts.json) {
      console.log(JSON.stringify(audit, null, 2));
      return audit.complete ? 0 : 1;
    }
    console.log(
      audit.complete
        ? t("Glossary review audit completed.")
        : t("Glossary review audit is incomplete.")
    );
    for (const finding of audit.findings) {
      console.log(`- ${finding.kind}: ${finding.relPath} ${finding.locale} ${finding.detail}`);
    }
    return 0;
  } finally {
    cache?.close();
  }
}

export function runGlossaryReviewPrune(opts: GlossaryReviewCliOptions): number {
  const { ctx, cache } = openContext(opts);
  try {
    const preview = previewGlossaryReviewPrune(ctx);
    if (!preview.complete) {
      console.error(chalk.red(preview.reason ?? t("Incomplete audit cannot prune decisions")));
      return 1;
    }
    if (preview.ids.length === 0) {
      console.log(t("No unused glossary-review decisions."));
      return 0;
    }
    console.log(t("Decisions that would be removed:"));
    for (const id of preview.ids) {
      console.log(`- ${id}`);
    }
    if (!opts.yes || opts.dryRun) {
      console.log(t("Re-run with --yes to delete these decisions."));
      return 0;
    }
    pruneGlossaryReviewDecisions(ctx, {
      confirm: true,
      ...(opts.revision !== undefined ? { expectedRevision: opts.revision } : {}),
    });
    console.log(t("Removed {{count}} decisions.", { count: preview.ids.length, plurals: true }));
    return 0;
  } catch (err) {
    console.error(chalk.red(err instanceof Error ? err.message : String(err)));
    return 1;
  } finally {
    cache?.close();
  }
}

export function runGlossaryReviewAttach(opts: GlossaryReviewCliOptions): number {
  const ids = opts.ids ?? [];
  if (ids.length !== 1 || !opts.attachPath || !opts.sourceHash) {
    console.error(
      chalk.red(
        t("Provide one decision id, --path, and --source-hash for the current source segment.")
      )
    );
    return 1;
  }
  const { ctx, cache } = openContext(opts);
  try {
    const result = attachGlossaryReviewDecision(ctx, {
      id: ids[0]!,
      relPath: opts.attachPath,
      sourceHash: opts.sourceHash,
      ...(opts.locale ? { locale: opts.locale } : {}),
      ...(opts.revision !== undefined ? { expectedRevision: opts.revision } : {}),
      dryRun: Boolean(opts.dryRun),
    });
    console.log(
      opts.dryRun
        ? t("Would attach {{id}}", { id: result.decision.id })
        : t("Attached {{id}}", { id: result.decision.id })
    );
    return 0;
  } catch (err) {
    console.error(chalk.red(err instanceof Error ? err.message : String(err)));
    return 1;
  } finally {
    cache?.close();
  }
}

export function collectProjectGlossaryReviewSummary(args: {
  cwd: string;
  config: I18nConfig;
  configPath: string;
  dryRun: boolean;
  runItems?: readonly GlossaryReviewRunItem[];
}): string[] {
  if (args.dryRun) {
    return [];
  }
  const cachePath = path.join(args.cwd, args.config.cacheDir);
  const cache = fs.existsSync(cachePath) ? new TranslationCache(cachePath) : null;
  try {
    const runItems = args.runItems ?? [];
    const snapshot = buildGlossaryReviewSnapshot(
      {
        cwd: args.cwd,
        config: args.config,
        configPath: args.configPath,
        cache,
      },
      {},
      runItems
    );
    const lines = glossaryReviewProjectSummaryLines(
      snapshot.counts,
      glossaryReviewNewThisRunCount(snapshot, runItems)
    );
    if (cache) {
      writeGlossaryReviewCurrentReport(
        path.join(args.cwd, args.config.cacheDir),
        renderGlossaryReviewCurrentReport(snapshot, {
          cacheEnabled: true,
          runOnly: cache === null,
        })
      );
    }
    if (lines.length === 0) {
      return [];
    }
    const warningLines = [...lines];
    if (cache) {
      const reportPath = path.join(args.cwd, args.config.cacheDir, "glossary-review-current.md");
      warningLines.push(t("   Glossary review: {{path}}", { path: reportPath }));
    } else {
      warningLines.push(
        t("   Glossary review is run-only because the translation cache is disabled.")
      );
    }
    warningLines.push(
      t("   Review manually open items with 'glossary-review report' or the dashboard.")
    );
    warningLines.push(
      t("   Ask a model with 'glossary-review check' or 'Ask a model to review' automatically.")
    );
    return warningLines;
  } finally {
    cache?.close();
  }
}

export async function createDefaultGlossaryReviewChat(args: {
  cwd: string;
  config: I18nConfig;
  cache: TranslationCache | null;
  /** When set, review with this model only instead of the configured fallback chain. */
  model?: string;
}): Promise<GlossaryReviewChat> {
  const clients = new Map<string, Awaited<ReturnType<typeof createFilteredLlmClient>>>();
  const selected = args.model?.trim();
  return async ({ locale, system, user }) => {
    let client = clients.get(locale);
    if (!client) {
      client = await createFilteredLlmClient(args.config, locale, {
        projectRoot: args.cwd,
        ...(selected ? { models: [selected] } : {}),
        ...(args.cache
          ? { onApiCall: createUsageRecorder(args.cache, "glossary-review-check", locale) }
          : {}),
      });
      clients.set(locale, client);
    }
    const response = await client.chat([
      { role: "system", content: system },
      { role: "user", content: user },
    ]);
    return { content: response.content, model: response.model };
  };
}

function shouldApplyGlossaryReviewAcks(opts: GlossaryReviewCliOptions): boolean {
  return opts.applyAcks !== false;
}

async function applyGlossaryReviewLlmDecisions(
  ctx: GlossaryReviewContext,
  result: GlossaryReviewLlmResult,
  opts: GlossaryReviewCliOptions
): Promise<string[]> {
  const acknowledgedIds: string[] = [];
  if (shouldApplyGlossaryReviewAcks(opts)) {
    for (const review of result.reviews) {
      if (review.verdict !== "FALSE_POSITIVE") {
        continue;
      }
      const ack = acknowledgeGlossaryReviewIssue(ctx, {
        issueId: review.id,
        note: `Model review: ${review.reason}`,
        dryRun: Boolean(opts.dryRun),
      });
      acknowledgedIds.push(review.id);
      if (!opts.json) {
        console.log(
          opts.dryRun
            ? t("Would acknowledge {{id}}", { id: ack.decision.id })
            : t("Acknowledged {{id}}", { id: ack.decision.id })
        );
      }
    }
  }
  if (opts.applyFixes) {
    for (const review of result.reviews) {
      if (review.verdict !== "TRUE_POSITIVE" || !review.suggestedText) {
        continue;
      }
      try {
        const fix = await correctGlossaryReviewSegment(ctx, {
          issueId: review.id,
          approvedText: review.suggestedText,
          note: `Model review: ${review.reason}`,
          dryRun: Boolean(opts.dryRun),
        });
        console.log(
          opts.dryRun
            ? t("Would save correction {{id}}", { id: fix.decision.id })
            : t("Saved correction {{id}}. Run translate-docs or sync to refresh the document.", {
                id: fix.decision.id,
              })
        );
      } catch (err) {
        console.warn(
          chalk.yellow(
            t("Could not apply the suggested correction for {{id}}: {{error}}", {
              id: review.id,
              error: err instanceof Error ? err.message : String(err),
            })
          )
        );
      }
    }
  }
  return acknowledgedIds;
}

function verdictLabel(verdict: GlossaryReviewLlmReview["verdict"]): string {
  switch (verdict) {
    case "FALSE_POSITIVE":
      return t("False positive");
    case "TRUE_POSITIVE":
      return t("True positive");
    case "UNSURE":
      return t("Unsure");
    default: {
      const exhaustive: never = verdict;
      return exhaustive;
    }
  }
}

function printGlossaryReviewLlmConsoleSummary(
  issues: readonly GlossaryReviewIssue[],
  result: GlossaryReviewLlmResult,
  reportPath: string | null
): void {
  const byId = new Map(issues.map((issue) => [issue.id, issue]));
  const counts = {
    falsePositive: result.reviews.filter((review) => review.verdict === "FALSE_POSITIVE").length,
    truePositive: result.reviews.filter((review) => review.verdict === "TRUE_POSITIVE").length,
    unsure: result.reviews.filter((review) => review.verdict === "UNSURE").length,
  };
  const openSegments = new Set(
    issues.map((issue) => `${issue.locale}\0${issue.relPath}\0${issue.sourceHash}`)
  ).size;

  console.log(t("Glossary review — model check"));
  console.log();
  for (const line of renderTable({
    headers: [t("Summary"), t("Count")],
    rows: [
      [t("Open segments"), String(openSegments)],
      [t("Reviewed labels"), String(result.reviews.length)],
      [t("False positives"), String(counts.falsePositive)],
      [t("True positives"), String(counts.truePositive)],
      [t("Unsure"), String(counts.unsure)],
      [t("Batches"), String(result.batches)],
    ],
    align: ["left", "right"],
  })) {
    console.log(line);
  }
  console.log(
    t("Models: {{models}}", {
      models: result.models.length > 0 ? result.models.join(", ") : t("(none)"),
    })
  );
  console.log();

  const localeRows = new Map<
    string,
    { falsePositive: number; truePositive: number; unsure: number }
  >();
  for (const review of result.reviews) {
    const locale = byId.get(review.id)?.locale ?? t("(unknown)");
    const row = localeRows.get(locale) ?? { falsePositive: 0, truePositive: 0, unsure: 0 };
    switch (review.verdict) {
      case "FALSE_POSITIVE":
        row.falsePositive += 1;
        break;
      case "TRUE_POSITIVE":
        row.truePositive += 1;
        break;
      case "UNSURE":
        row.unsure += 1;
        break;
      default: {
        const exhaustive: never = review.verdict;
        throw new Error(`Unhandled verdict: ${String(exhaustive)}`);
      }
    }
    localeRows.set(locale, row);
  }
  if (localeRows.size > 0) {
    for (const line of renderTable({
      headers: [t("Locale"), t("False positives"), t("True positives"), t("Unsure")],
      rows: [...localeRows.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([locale, row]) => [
          locale,
          String(row.falsePositive),
          String(row.truePositive),
          String(row.unsure),
        ]),
      align: ["left", "right", "right", "right"],
    })) {
      console.log(line);
    }
    console.log();
  }

  const needsAttention = result.reviews.filter((review) => review.verdict !== "FALSE_POSITIVE");
  if (needsAttention.length > 0) {
    console.log(t("Labels that still need a decision:"));
    for (const line of renderTable({
      headers: [t("Verdict"), t("Locale"), t("Document"), t("Term")],
      rows: needsAttention.map((review) => {
        const issue = byId.get(review.id);
        return [
          verdictLabel(review.verdict),
          issue?.locale ?? "",
          issue?.relPath || t("(unknown)"),
          issue?.term ?? "",
        ];
      }),
    })) {
      console.log(line);
    }
    console.log();
  }

  if (reportPath) {
    console.log(
      t("See {{path}} for source text, translations, reasons, and suggested corrections.", {
        path: reportPath,
      })
    );
  } else {
    console.log(
      t("The detailed Markdown report was not written because the translation cache is disabled.")
    );
  }
}

export async function runGlossaryReviewCheck(opts: GlossaryReviewCliOptions): Promise<number> {
  const { ctx, cache } = openContext(opts);
  try {
    const snapshot = buildGlossaryReviewSnapshot(ctx, {
      ...filtersFrom(opts),
      status: "open",
    });
    const open = snapshot.issues.filter((issue) => issue.status === "open" && issue.term);
    if (open.length === 0) {
      console.log(t("No open glossary-label issues to check."));
      return 0;
    }
    if (opts.dryRun) {
      console.log(
        t("Would ask a model to review {{count}} open glossary-label warnings.", {
          count: open.length,
          plurals: true,
        })
      );
      return 0;
    }
    const selectedModel = opts.model?.trim();
    console.log(
      selectedModel
        ? t("Asking {{model}} to review {{count}} open glossary-label warnings…", {
            model: selectedModel,
            count: open.length,
            plurals: true,
          })
        : t("Asking a model to review {{count}} open glossary-label warnings…", {
            count: open.length,
            plurals: true,
          })
    );
    const chat =
      opts.chat ??
      (await createDefaultGlossaryReviewChat({
        cwd: opts.cwd,
        config: opts.config,
        cache,
        ...(selectedModel ? { model: selectedModel } : {}),
      }));
    const result = await reviewGlossaryIssuesWithLlm(open, chat);
    const applyAcks = shouldApplyGlossaryReviewAcks(opts);
    const acknowledgedIds = await applyGlossaryReviewLlmDecisions(ctx, result, opts);
    const markdown = renderGlossaryReviewLlmReport(open, result, {
      acknowledgedFalsePositives: applyAcks && acknowledgedIds.length > 0,
    });
    let reportPath: string | null = null;
    if (cache) {
      const cacheDirAbs = path.join(opts.cwd, opts.config.cacheDir);
      reportPath = path.join(cacheDirAbs, GLOSSARY_REVIEW_LLM_FILENAME);
      writeAtomicUtf8(reportPath, markdown);
      console.log(t("Wrote {{path}}", { path: reportPath }));
      const current = buildGlossaryReviewSnapshot(ctx);
      writeGlossaryReviewCurrentReport(
        cacheDirAbs,
        renderGlossaryReviewCurrentReport(current, { cacheEnabled: true })
      );
    }
    if (opts.json) {
      console.log(JSON.stringify({ ...result, issues: open, acknowledgedIds }, null, 2));
      return 0;
    }
    printGlossaryReviewLlmConsoleSummary(open, result, reportPath);
    if (applyAcks && acknowledgedIds.length > 0) {
      console.log(
        t("Acknowledged {{count}} model-confirmed false positives.", {
          count: acknowledgedIds.length,
          plurals: true,
        })
      );
    } else if (!applyAcks) {
      console.log(
        t(
          "False positives were left open. Omit --no-apply-acks to acknowledge model-confirmed false positives."
        )
      );
    }
    if (!opts.applyFixes) {
      const suggested = result.reviews.filter(
        (review) => review.verdict === "TRUE_POSITIVE" && review.suggestedText
      ).length;
      if (suggested > 0) {
        console.log(
          t(
            "Suggested corrections were not saved. Re-run with --apply-fixes to save validated suggested corrections."
          )
        );
      }
    }
    return 0;
  } catch (err) {
    console.error(chalk.red(err instanceof Error ? err.message : String(err)));
    return 1;
  } finally {
    cache?.close();
  }
}

export function printProjectGlossaryReviewSummary(args: {
  cwd: string;
  config: I18nConfig;
  configPath: string;
  dryRun: boolean;
  runItems?: readonly GlossaryReviewRunItem[];
}): void {
  for (const line of collectProjectGlossaryReviewSummary(args)) {
    console.warn(chalk.yellow(line));
  }
}
