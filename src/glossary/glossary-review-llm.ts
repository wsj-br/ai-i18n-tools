/**
 * LLM-assisted review of open glossary-label warnings.
 * The model classifies each issue; it does not write decisions unless the caller applies them.
 */

import { z } from "zod";
import { englishLanguageNameForLocale } from "../core/locale-utils.js";
import type { GlossaryReviewIssue } from "./glossary-review-service.js";

export const GLOSSARY_REVIEW_LLM_BATCH_SIZE = 12;
export const GLOSSARY_REVIEW_LLM_FILENAME = "glossary-review-llm.md";

export type GlossaryReviewLlmVerdict = "FALSE_POSITIVE" | "TRUE_POSITIVE" | "UNSURE";

export interface GlossaryReviewLlmReview {
  id: string;
  verdict: GlossaryReviewLlmVerdict;
  reason: string;
  suggestedText?: string;
  model?: string;
}

export interface GlossaryReviewLlmResult {
  reviews: GlossaryReviewLlmReview[];
  batches: number;
  models: string[];
}

export type GlossaryReviewChat = (args: {
  locale: string;
  system: string;
  user: string;
}) => Promise<{ content: string; model: string }>;

const reviewSchema = z.object({
  id: z.string().min(1),
  verdict: z.enum(["FALSE_POSITIVE", "TRUE_POSITIVE", "UNSURE"]),
  reason: z.string().min(1),
  suggestedText: z.string().optional(),
});

const responseSchema = z.object({
  reviews: z.array(reviewSchema),
});

function fence(text: string): string {
  return text.replace(/```/g, "'''");
}

function languageLabel(locale: string): string {
  return englishLanguageNameForLocale(locale) ?? locale;
}

export function glossaryReviewLlmSystemPrompt(): string {
  return [
    "You review locked UI-label warnings from ai-i18n-tools.",
    "The document was already written. Decide whether each warning is a false positive.",
    "You can read the target language. The user may not.",
    "",
    "How the check works:",
    "- The glossary translation must appear in the translated segment as a case-insensitive substring.",
    "- German targets also accept the uppercase catalog spelling. Ordinary ss is not treated as ß.",
    "- The check runs only when the English source cites the term as a UI label.",
    "- Grammatical inflection can fail the check even when the translation is correct.",
    "- Inline code is restored verbatim from the English source. A UI label wrapped in backticks stays in English in every translation.",
    "- Link text can still be a UI label. Markup such as [`Backup Notifications`](page.md) freezes the English wording because of the backticks, not because the link destination must stay English.",
    "- Do not treat a backtick-wrapped label as a false positive, and do not say a tab or page name should remain in English. Translated pages usually use the catalog wording for that heading.",
    "- When the English label survived because the source wrapped it in backticks, use TRUE_POSITIVE. In the reason, say the source used inline code around a translatable label, so the translation pipeline restored that span unchanged, and the user should consider removing the backticks from the source to allow translation.",
    "- Do not suggest rewriting only the translated inline-code span. That change cannot survive the next translation run.",
    "",
    "Return JSON only, with this shape:",
    '{ "reviews": [ { "id": "<issue id>", "verdict": "FALSE_POSITIVE" | "TRUE_POSITIVE" | "UNSURE", "reason": "<one or two sentences>", "suggestedText": "<full corrected segment when a translation-only edit can fix the warning>" } ] }',
    "Use FALSE_POSITIVE only when the translation is acceptable and the check is too strict, for example a correct grammatical inflection.",
    "Use TRUE_POSITIVE when the catalog wording really is missing and should be restored, including when backticks in the source blocked translation.",
    "Use UNSURE when you cannot tell. Do not invent a skip for a true positive.",
    "For every TRUE_POSITIVE item, you must add a correction suggestion: set suggestedText to the full corrected translated segment. Replace the missing catalog label and keep the rest of the segment intact, including markup, placeholders, and line breaks.",
    "Example: if the current translation is \"Use **Save changes**.\" and the catalog label is \"Speichern\", suggestedText is \"Use **Speichern**.\"",
    "For UNSURE, include suggestedText when you can propose a likely translation-only correction.",
    "Omit suggestedText for FALSE_POSITIVE, and omit it when the source backticks must be removed first because a translation-only edit cannot survive the next run.",
    "Review every item in the batch. Copy each id exactly.",
  ].join("\n");
}

export function renderGlossaryReviewLlmBatchPrompt(issues: readonly GlossaryReviewIssue[]): string {
  const blocks: string[] = [
    `Items: ${issues.length}`,
    "For each item, classify the warning. For every TRUE_POSITIVE, include suggestedText with the full corrected translated segment that restores the missing catalog label.",
    "",
  ];
  issues.forEach((issue, index) => {
    blocks.push(`## Item ${index + 1}`);
    blocks.push("");
    blocks.push(`- Id: ${issue.id}`);
    blocks.push(`- Locale: ${issue.locale} (${languageLabel(issue.locale)})`);
    blocks.push(`- Document: ${issue.relPath || "(unknown)"}`);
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
  });
  return blocks.join("\n");
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("Model response did not contain a JSON object");
  }
  return JSON.parse(candidate.slice(start, end + 1)) as unknown;
}

export function parseGlossaryReviewLlmResponse(
  raw: string,
  expectedIds: readonly string[]
): GlossaryReviewLlmReview[] {
  const parsed = responseSchema.parse(extractJsonObject(raw));
  const byId = new Map(parsed.reviews.map((review) => [review.id, review]));
  return expectedIds.map((id) => {
    const review = byId.get(id);
    if (!review) {
      return {
        id,
        verdict: "UNSURE" as const,
        reason: "The model did not return a verdict for this issue.",
      };
    }
    return {
      id: review.id,
      verdict: review.verdict,
      reason: review.reason,
      ...(review.verdict !== "FALSE_POSITIVE" && review.suggestedText?.trim()
        ? { suggestedText: review.suggestedText }
        : {}),
    };
  });
}

export function chunkGlossaryReviewIssues(
  issues: readonly GlossaryReviewIssue[],
  batchSize = GLOSSARY_REVIEW_LLM_BATCH_SIZE
): GlossaryReviewIssue[][] {
  const byLocale = new Map<string, GlossaryReviewIssue[]>();
  for (const issue of issues) {
    const list = byLocale.get(issue.locale) ?? [];
    list.push(issue);
    byLocale.set(issue.locale, list);
  }
  const batches: GlossaryReviewIssue[][] = [];
  for (const localeIssues of byLocale.values()) {
    for (let i = 0; i < localeIssues.length; i += batchSize) {
      batches.push(localeIssues.slice(i, i + batchSize));
    }
  }
  return batches;
}

export async function reviewGlossaryIssuesWithLlm(
  issues: readonly GlossaryReviewIssue[],
  chat: GlossaryReviewChat
): Promise<GlossaryReviewLlmResult> {
  const open = issues.filter((issue) => issue.status === "open" && issue.term);
  const batches = chunkGlossaryReviewIssues(open);
  const reviews: GlossaryReviewLlmReview[] = [];
  const models = new Set<string>();
  const system = glossaryReviewLlmSystemPrompt();
  for (const batch of batches) {
    const locale = batch[0]?.locale ?? "unknown";
    const response = await chat({
      locale,
      system,
      user: renderGlossaryReviewLlmBatchPrompt(batch),
    });
    models.add(response.model);
    const expectedIds = batch.map((issue) => issue.id);
    let parsed: GlossaryReviewLlmReview[];
    try {
      parsed = parseGlossaryReviewLlmResponse(response.content, expectedIds);
    } catch (err) {
      const reason =
        err instanceof Error
          ? `The model response could not be read: ${err.message}`
          : "The model response could not be read.";
      parsed = expectedIds.map((id) => ({ id, verdict: "UNSURE" as const, reason }));
    }
    for (const review of parsed) {
      reviews.push({ ...review, model: response.model });
    }
  }
  return { reviews, batches: batches.length, models: [...models] };
}

export function renderGlossaryReviewLlmReport(
  issues: readonly GlossaryReviewIssue[],
  result: GlossaryReviewLlmResult,
  opts: { acknowledgedFalsePositives?: boolean } = {}
): string {
  const byId = new Map(issues.map((issue) => [issue.id, issue]));
  const counts = {
    falsePositive: result.reviews.filter((review) => review.verdict === "FALSE_POSITIVE").length,
    truePositive: result.reviews.filter((review) => review.verdict === "TRUE_POSITIVE").length,
    unsure: result.reviews.filter((review) => review.verdict === "UNSURE").length,
  };
  const blocks: string[] = [
    "# Glossary review — model check",
    "",
    ...(opts.acknowledgedFalsePositives && counts.falsePositive > 0
      ? [
          "A model reviewed the open locked-label warnings.",
          "False positives were acknowledged automatically.",
          "True positives and unsure cases stay open. A suggested correction still has to pass the usual validation.",
        ]
      : [
          "A model reviewed the open locked-label warnings. These verdicts are advice.",
          "Acknowledge a false positive only after you accept the model's reason.",
          "Leave unsure cases open. A suggested correction still has to pass the usual validation.",
        ]),
    "",
    `- Reviewed labels: ${result.reviews.length}`,
    `- False positives: ${counts.falsePositive}`,
    `- True positives: ${counts.truePositive}`,
    `- Unsure: ${counts.unsure}`,
    `- Batches: ${result.batches}`,
    result.models.length > 0 ? `- Models: ${result.models.join(", ")}` : "- Models: (none)",
    "",
  ];
  for (const review of result.reviews) {
    const issue = byId.get(review.id);
    blocks.push(`## ${review.verdict}`);
    blocks.push("");
    blocks.push(`- Id: \`${review.id}\``);
    if (issue) {
      blocks.push(`- Locale: ${issue.locale}`);
      blocks.push(`- Document: ${issue.relPath || "(unknown)"}`);
      blocks.push(`- Missing label: "${issue.term}" should include "${issue.expectedTranslation}"`);
    }
    if (review.model) {
      blocks.push(`- Model: ${review.model}`);
    }
    blocks.push(`- Reason: ${review.reason}`);
    blocks.push("");
    if (issue) {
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
    }
    if (review.verdict === "FALSE_POSITIVE") {
      if (opts.acknowledgedFalsePositives) {
        blocks.push("- Acknowledged automatically as a false positive.");
      } else {
        blocks.push(`- Acknowledge: \`ai-i18n-tools glossary-review ack ${review.id}\``);
      }
    } else if (review.suggestedText) {
      blocks.push("### Suggested correction");
      blocks.push("");
      blocks.push("```");
      blocks.push(fence(review.suggestedText));
      blocks.push("```");
      blocks.push("");
      blocks.push(`- Correct: \`ai-i18n-tools glossary-review fix ${review.id} --text "…"\``);
    }
    blocks.push("");
  }
  return `${blocks.join("\n").replace(/\n{3,}/g, "\n\n")}\n`;
}
