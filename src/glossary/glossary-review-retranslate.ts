/**
 * Retranslate one glossary-review document segment with a chosen model and refresh the cache.
 */

import { createUsageRecorder } from "../core/usage-recorder.js";
import { resolveMarkdownEmphasisPlaceholders } from "../core/markdown-emphasis-defaults.js";
import { translationScriptIssue } from "../core/locale-utils.js";
import type { DocumentPromptContentType } from "../core/prompt-builder.js";
import type { Segment } from "../core/types.js";
import { createFilteredLlmClient } from "../cli/llm-client-factory.js";
import { protectSegmentForTranslation } from "../cli/doc-translate.js";
import { PlaceholderHandler } from "../processors/placeholder-handler.js";
import { restoreGlossaryForcedTerms } from "../processors/glossary-force-placeholders.js";
import {
  canonicalizeGeneratedBraceTokens,
  restoreReservedBraceLiterals,
} from "../processors/reserved-brace-literals.js";
import { collectPreRestorePlaceholderErrors } from "../processors/placeholder-integrity.js";
import {
  validateDocTranslatePair,
  validatePlaceholderTranslatePair,
} from "../processors/validator.js";
import {
  buildGlossaryReviewSnapshot,
  collectSourceSegments,
  findActiveCorrection,
  loadProjectGlossary,
  type GlossaryReviewContext,
} from "./glossary-review-service.js";
import { glossaryReviewStorePath, readGlossaryReviewStore } from "./glossary-review-store.js";

export type GlossaryReviewTranslateSegment = (args: {
  content: string;
  locale: string;
  model: string;
  glossaryHints: string[];
  contentType: DocumentPromptContentType;
  relPath: string;
  labelMissHints?: ReadonlyArray<{ term: string; translation: string }>;
}) => Promise<{ content: string; model: string }>;

function restoreSegmentTranslation(
  raw: string,
  state: ReturnType<typeof protectSegmentForTranslation>["state"]
): string {
  const ph = new PlaceholderHandler();
  const canonical = canonicalizeGeneratedBraceTokens(raw);
  let out = ph.restoreAfterTranslation(canonical, state, { restoreLiterals: false });
  out = restoreGlossaryForcedTerms(out, state.glossaryForceReplacements ?? []);
  out = restoreReservedBraceLiterals(out, state.literalReservedMap ?? []);
  out = restoreReservedBraceLiterals(out, state.sourceLiteralMap ?? []);
  return out;
}

function contentTypeForKind(kind: "markdown" | "astro"): DocumentPromptContentType {
  switch (kind) {
    case "markdown":
    case "astro":
      return "markdown";
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

export async function createDefaultGlossaryReviewTranslateSegment(args: {
  cwd: string;
  config: GlossaryReviewContext["config"];
  cache: GlossaryReviewContext["cache"];
}): Promise<GlossaryReviewTranslateSegment> {
  const clients = new Map<string, Awaited<ReturnType<typeof createFilteredLlmClient>>>();
  return async ({
    content,
    locale,
    model,
    glossaryHints,
    contentType,
    relPath,
    labelMissHints,
  }) => {
    const key = `${locale}\0${model}`;
    let client = clients.get(key);
    if (!client) {
      client = await createFilteredLlmClient(args.config, locale, {
        projectRoot: args.cwd,
        models: [model],
        ...(args.cache
          ? { onApiCall: createUsageRecorder(args.cache, "glossary-review-retranslate", locale) }
          : {}),
      });
      clients.set(key, client);
    }
    const result = await client.translateDocumentSegment(content, locale, glossaryHints, {
      contentType,
      docLogContext: { locale, relativePath: relPath },
      ...(labelMissHints && labelMissHints.length > 0 ? { labelMissHints } : {}),
    });
    return { content: result.content, model: result.model };
  };
}

export async function retranslateGlossaryReviewSegment(
  ctx: GlossaryReviewContext,
  args: {
    issueId: string;
    model: string;
    translate?: GlossaryReviewTranslateSegment;
  }
): Promise<{ text: string; model: string; glossaryWarning: boolean }> {
  if (!ctx.cache) {
    throw new Error("The translation cache is required to retranslate a segment.");
  }
  const model = args.model.trim();
  if (!model) {
    throw new Error("model is required");
  }
  const snapshot = buildGlossaryReviewSnapshot(ctx);
  const issue = snapshot.issues.find((item) => item.id === args.issueId);
  if (!issue) {
    throw new Error(`Unknown or stale issue id: ${args.issueId}`);
  }
  const glossary = loadProjectGlossary(ctx.config, ctx.cwd, ctx.config.targetLocales);
  const store = readGlossaryReviewStore(glossaryReviewStorePath(ctx.configPath));
  const correction = findActiveCorrection(store, glossary, {
    locale: issue.locale,
    relPath: issue.relPath,
    sourceText: issue.sourceText,
  });
  if (correction) {
    throw new Error(
      "An approved glossary-review correction applies to this segment. Edit or undo it before retranslating."
    );
  }
  const source = collectSourceSegments(ctx.config, ctx.cwd).segments.find(
    (item) => item.relPath === issue.relPath && item.sourceHash === issue.sourceHash
  );
  if (!source) {
    throw new Error(
      "Source segment is missing or changed; retranslate after the source is restored."
    );
  }
  const block = ctx.config.docs[source.blockIndex];
  if (!block) {
    throw new Error("The document block for this segment is not available.");
  }
  const emphasis = resolveMarkdownEmphasisPlaceholders(issue.locale, block, ctx.config, {});
  const contentType = contentTypeForKind(source.kind);
  const protectedSegment = protectSegmentForTranslation(
    source.sourceText,
    glossary,
    issue.locale,
    true,
    emphasis,
    {
      protectAttributes: block.protectAttributes,
      protectKeys: block.protectKeys,
    }
  );
  const hints = glossary.findTermsInText(protectedSegment.text, issue.locale, {
    skipUiAbbreviations: true,
  });
  const cacheRow = ctx.cache.getGlossaryReviewRow(issue.sourceHash, issue.locale);
  const currentMisses = cacheRow
    ? glossary.missingLockedUiLabels(
        source.sourceText,
        cacheRow.translatedText,
        issue.locale,
        issue.relPath
      )
    : [];
  const translate =
    args.translate ??
    (await createDefaultGlossaryReviewTranslateSegment({
      cwd: ctx.cwd,
      config: ctx.config,
      cache: ctx.cache,
    }));
  const translated = await translate({
    content: protectedSegment.text,
    locale: issue.locale,
    model,
    glossaryHints: hints,
    contentType,
    relPath: issue.relPath,
    ...(currentMisses.length > 0
      ? {
          labelMissHints: currentMisses.map((miss) => ({
            term: miss.term,
            translation: miss.translation,
          })),
        }
      : {}),
  });
  const preRestoreErrors = collectPreRestorePlaceholderErrors(
    protectedSegment.state,
    translated.content,
    issue.sourceHash
  );
  if (preRestoreErrors.length > 0) {
    throw new Error(preRestoreErrors.join("; "));
  }
  const restored = restoreSegmentTranslation(translated.content, protectedSegment.state);
  const segment: Segment = {
    id: issue.sourceHash,
    type: "paragraph",
    content: source.sourceText,
    hash: issue.sourceHash,
    translatable: true,
  };
  const quality =
    contentType === "markdown"
      ? await validateDocTranslatePair(segment, restored, {
          glossaryHints: glossary.findTermHintsInText(source.sourceText, issue.locale, {
            skipUiAbbreviations: true,
          }),
        })
      : validatePlaceholderTranslatePair(segment, restored, {
          htmlTags: contentType === "html",
        });
  const scriptIssue = translationScriptIssue(restored, issue.locale, source.sourceText);
  const forced = glossary.missingForcedTranslations(source.sourceText, restored, issue.locale);
  const errors = [...quality.errors, ...(scriptIssue ? [scriptIssue.message] : []), ...forced];
  if (errors.length > 0) {
    throw new Error(errors.join("; "));
  }
  const labels = glossary.missingLockedUiLabels(
    source.sourceText,
    restored,
    issue.locale,
    issue.relPath
  );
  const glossaryWarning = labels.length > 0;
  ctx.cache.setSegment(
    issue.sourceHash,
    issue.locale,
    source.sourceText,
    restored,
    translated.model || model,
    issue.relPath,
    source.startLine ?? cacheRow?.startLine ?? null,
    undefined,
    glossaryWarning
  );
  return { text: restored, model: translated.model || model, glossaryWarning };
}
