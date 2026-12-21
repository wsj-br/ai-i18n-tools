import fs from "fs";
import path from "path";
import { t } from "../i18n/index.js";
import type { LockedUiLabelIssue } from "./glossary.js";
import type {
  GlossaryReviewCounts,
  GlossaryReviewIssue,
  GlossaryReviewSnapshot,
} from "./glossary-review-service.js";

/** One model attempt kept while cycling after a locked-label miss. */
export interface GlossaryReviewCandidate {
  model: string;
  text: string;
  issues: LockedUiLabelIssue[];
}

/** A segment written despite a locked UI-label warning. */
export interface GlossaryReviewItem {
  locale: string;
  relPath: string;
  sourceText: string;
  chosenModel: string;
  chosenText: string;
  issues: LockedUiLabelIssue[];
  candidates: GlossaryReviewCandidate[];
}

/** Warnings collected for one translate-docs run. */
export class GlossaryWarningCollector {
  readonly items: GlossaryReviewItem[] = [];

  add(item: GlossaryReviewItem): void {
    this.items.push(item);
  }
}

/** Short lines for the end-of-run summary. Empty when there are no warnings. */
export function glossaryWarningSummaryLines(items: readonly GlossaryReviewItem[]): string[] {
  if (items.length === 0) {
    return [];
  }
  const lines = [t("   Glossary label warnings: {{count}}", { count: items.length })];
  const groups = new Map<string, { locale: string; term: string; count: number }>();
  for (const item of items) {
    for (const issue of item.issues) {
      const key = `${issue.locale}\0${issue.term}`;
      const existing = groups.get(key);
      if (existing) {
        existing.count++;
      } else {
        groups.set(key, { locale: issue.locale, term: issue.term, count: 1 });
      }
    }
  }
  const sorted = [...groups.values()].sort(
    (a, b) => b.count - a.count || a.locale.localeCompare(b.locale) || a.term.localeCompare(b.term)
  );
  for (const group of sorted.slice(0, 20)) {
    lines.push(
      t('   - {{locale}} "{{term}}": {{count}} segment(s)', {
        locale: group.locale,
        term: group.term,
        count: group.count,
      })
    );
  }
  if (sorted.length > 20) {
    lines.push(t("   - … {{count}} more term(s)", { count: sorted.length - 20 }));
  }
  return lines;
}

function fence(text: string): string {
  return text.replace(/```/g, "'''");
}

/**
 * English prompt for a later review of glossary-label warnings.
 * The wording stays in English so a reviewer model sees a stable instruction.
 */
export function renderGlossaryReviewPrompt(items: readonly GlossaryReviewItem[]): string {
  const blocks: string[] = [
    "# Glossary label check review",
    "",
    "You are reviewing translations that failed a locked UI-label check in ai-i18n-tools.",
    "The document was still written. Decide whether each failure is a false positive.",
    "",
    "## How the check works",
    "",
    "- The glossary translation must appear in the translated segment as a case-insensitive substring. German targets also accept the uppercase catalog spelling (`Größe` → `GRÖSSE`, and `ẞ`). Ordinary `ss` is not treated as `ß`.",
    "- The check runs only when the English source cites the term as a UI label: an ATX heading that is the label, a bold or inline-code span whose text is exactly that term (trailing punctuation such as `:` is ignored), or a line that is only that label.",
    "- A longer ATX heading that merely contains the term warns only when that English phrase is still in the paired translated heading. A grammatical paraphrase of the heading is not a miss.",
    "- A duration sample such as `1 day` that is the whole inline-code table cell is a hint, not a citation.",
    "- A longer bold phrase that merely contains the term is not a citation.",
    "- Inline code is restored verbatim. A real UI label left in English inside backticks is a miss; retrying the model usually cannot translate that span.",
    "- Link text can still be a UI label. Backticks around that label freeze the English wording. That is a source markup problem: consider removing the backticks so the label can be translated. Do not treat it as a false positive, and do not say the tab or page name should remain in English.",
    "- The match is literal. Grammatical inflection (for example Ukrainian accusative `цільову мову` instead of nominative `цільова мова`) fails the check even when the translation is correct.",
    "- Capitalization differences do not fail the check.",
    "",
    "## What to return",
    "",
    "For each item, give one verdict: `FALSE_POSITIVE`, `TRUE_POSITIVE`, or `UNSURE`.",
    "Justify the verdict in one or two sentences about grammar or terminology. Do not rewrite the whole document.",
    "",
    "Then give two outputs:",
    "",
    "1. A JSON array of `glossary.labelCheckSkips` entries for the false positives only. Each entry has `term`, `locales` (the item locale), optional `files` (the document path), and optional `note`.",
    "2. For each true positive, the glossary translation or source change that would make the check pass. Do not invent a skip for those.",
    "",
    "```json",
    '{ "labelCheckSkips": [ { "term": "Target language", "locales": ["uk"], "files": ["docs/transform.md"], "note": "Inflected inside a sentence" } ] }',
    "```",
    "",
    `Items: ${items.length}`,
    "",
  ];

  items.forEach((item, index) => {
    const issues = item.issues
      .map((issue) => `- "${issue.term}" should include "${issue.translation}"`)
      .join("\n");
    blocks.push(`## Item ${index + 1}`);
    blocks.push("");
    blocks.push(`- Locale: ${item.locale}`);
    blocks.push(`- Document: ${item.relPath || "(unknown)"}`);
    blocks.push(`- Chosen model: ${item.chosenModel}`);
    blocks.push("- Missing labels:");
    blocks.push(issues || "- (none)");
    blocks.push("");
    blocks.push("### Source");
    blocks.push("");
    blocks.push("```");
    blocks.push(fence(item.sourceText));
    blocks.push("```");
    blocks.push("");
    blocks.push("### Chosen translation");
    blocks.push("");
    blocks.push("```");
    blocks.push(fence(item.chosenText));
    blocks.push("```");
    blocks.push("");
    if (item.candidates.length > 0) {
      blocks.push("### Other model attempts");
      blocks.push("");
      for (const candidate of item.candidates) {
        if (candidate.model === item.chosenModel && candidate.text === item.chosenText) {
          continue;
        }
        const missing = candidate.issues.map((issue) => issue.term).join(", ");
        blocks.push(`#### ${candidate.model}`);
        blocks.push("");
        blocks.push(missing ? `Missing: ${missing}` : "Missing: (none recorded)");
        blocks.push("");
        blocks.push("```");
        blocks.push(fence(candidate.text));
        blocks.push("```");
        blocks.push("");
      }
    }
  });

  return `${blocks.join("\n").replace(/\n{3,}/g, "\n\n")}\n`;
}

export const GLOSSARY_REVIEW_CURRENT_FILENAME = "glossary-review-current.md";

export function glossaryReviewProjectSummaryLines(
  counts: GlossaryReviewCounts,
  newThisRun: number
): string[] {
  if (counts.openSegments === 0 && counts.needsReview === 0) {
    return [];
  }
  const parts = [t("{{count}} open segments", { count: counts.openSegments, plurals: true })];
  if (newThisRun > 0) {
    parts[0] = t("{{open}} open segments ({{newCount}} new this run)", {
      open: counts.openSegments,
      newCount: newThisRun,
    });
  }
  if (counts.needsReview > 0) {
    parts.push(t("{{count}} decisions need review", { count: counts.needsReview, plurals: true }));
  }
  return [`   ${parts.join(" · ")}`];
}

function issueCommands(issue: GlossaryReviewIssue): string[] {
  if (issue.status !== "open" || !issue.term) {
    return [];
  }
  return [
    `- Acknowledge: \`ai-i18n-tools glossary-review ack ${issue.id}\``,
    `- Correct: \`ai-i18n-tools glossary-review fix ${issue.id} --text "…"\``,
  ];
}

/** Current project-wide review report. English so agents can follow a stable prompt. */
export function renderGlossaryReviewCurrentReport(
  snapshot: GlossaryReviewSnapshot,
  opts: { cacheEnabled: boolean; runOnly?: boolean } = { cacheEnabled: true }
): string {
  const open = snapshot.issues.filter((issue) => issue.status === "open");
  const blocks: string[] = [
    "# Glossary review",
    "",
    opts.runOnly || !opts.cacheEnabled
      ? "This report is run-only because the translation cache is disabled."
      : "This is the current project-wide glossary review. Historical `glossary-review-*.md` snapshots are left unchanged.",
    "",
    `- Open segments: ${snapshot.counts.openSegments}`,
    `- Open labels: ${snapshot.counts.openIssues}`,
    `- Acknowledged labels: ${snapshot.counts.acknowledgedIssues}`,
    `- Decisions that need review: ${snapshot.counts.needsReview}`,
    "",
    "An acknowledgement silences one false positive for the exact document, locale, source, translation, and expected term.",
    "A correction stores approved wording for one segment. Neither action creates a `glossary.labelCheckSkips` rule.",
    "Leave uncertain cases open. A passing check resolves automatically.",
    "If you cannot read every target language, run `ai-i18n-tools glossary-review check` to ask a model to classify each open warning. Pass `--model <id>` to review with one model. The check acknowledges model-confirmed false positives and leaves true positives and unsure cases open.",
    "",
  ];
  if (open.length === 0 && snapshot.counts.needsReview === 0) {
    blocks.push("No open glossary-label issues.");
    blocks.push("");
    return `${blocks.join("\n")}\n`;
  }
  open.forEach((issue, index) => {
    blocks.push(`## Open ${index + 1}`);
    blocks.push("");
    blocks.push(`- Id: \`${issue.id}\``);
    blocks.push(`- Locale: ${issue.locale}`);
    blocks.push(`- Document: ${issue.relPath || "(unknown)"}`);
    if (issue.startLine !== null) {
      blocks.push(`- Line: ${issue.startLine}`);
    }
    blocks.push(`- Missing label: "${issue.term}" should include "${issue.expectedTranslation}"`);
    blocks.push("");
    blocks.push("### Source");
    blocks.push("");
    blocks.push("```");
    blocks.push(fence(issue.sourceText));
    blocks.push("```");
    blocks.push("");
    blocks.push("### Current translation");
    blocks.push("");
    blocks.push("```");
    blocks.push(fence(issue.chosenText));
    blocks.push("```");
    blocks.push("");
    if (issue.candidates && issue.candidates.length > 0) {
      blocks.push("### Candidate attempts");
      blocks.push("");
      for (const candidate of issue.candidates) {
        blocks.push(`#### ${candidate.model}`);
        blocks.push("");
        blocks.push("```");
        blocks.push(fence(candidate.text));
        blocks.push("```");
        blocks.push("");
      }
    }
    blocks.push(...issueCommands(issue));
    blocks.push("");
  });
  const needs = snapshot.decisions.filter(
    (decision) =>
      decision.status === "needs-review" ||
      decision.status === "suspended" ||
      decision.status === "unmatched" ||
      decision.status === "pending-output"
  );
  if (needs.length > 0) {
    blocks.push("## Decisions that need review");
    blocks.push("");
    for (const decision of needs) {
      blocks.push(
        `- \`${decision.id}\` ${decision.kind} ${decision.locale} ${decision.relPath}: ${decision.reason ?? decision.status}`
      );
    }
    blocks.push("");
  }
  return `${blocks.join("\n").replace(/\n{3,}/g, "\n\n")}\n`;
}

export function writeGlossaryReviewCurrentReport(cacheDirAbs: string, markdown: string): string {
  fs.mkdirSync(cacheDirAbs, { recursive: true });
  const abs = path.join(cacheDirAbs, GLOSSARY_REVIEW_CURRENT_FILENAME);
  fs.writeFileSync(abs, markdown, "utf8");
  return abs;
}

export function writeGlossaryReviewSnapshotReport(cacheDirAbs: string, markdown: string): string {
  fs.mkdirSync(cacheDirAbs, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const abs = path.join(cacheDirAbs, `glossary-review-${stamp}.md`);
  fs.writeFileSync(abs, markdown, "utf8");
  return abs;
}
