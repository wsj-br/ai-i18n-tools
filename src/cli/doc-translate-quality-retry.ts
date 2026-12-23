import chalk from "chalk";
import type { DocumentPromptContentType } from "../core/prompt-builder.js";
import type { Segment, SegmentType, TranslationFailureInsert } from "../core/types.js";
import { splitSegmentForQualityRetry } from "../extractors/markdown-quality-split.js";
import { PlaceholderHandler } from "../processors/placeholder-handler.js";
import { restoreGlossaryForcedTerms } from "../processors/glossary-force-placeholders.js";
import {
  canonicalizeGeneratedBraceTokens,
  restoreReservedBraceLiterals,
} from "../processors/reserved-brace-literals.js";
import {
  buildTranslationCheckSnapshot,
  errorsIncludeAstMismatch,
  validateDocTranslatePair,
  validatePlaceholderTranslatePair,
  type TranslationCheckSnapshot,
} from "../processors/validator.js";
import { collectPreRestorePlaceholderErrors } from "../processors/placeholder-integrity.js";
import type { Glossary, LockedUiLabelIssue } from "../glossary/glossary.js";
import type { LlmClient } from "../api/llm-client.js";
import { throwIfAbortSignal } from "../utils/run-interrupt.js";
import { t } from "../i18n/index.js";

type ProtectState = {
  glossaryForceReplacements?: string[];
  sourceLiteralMap?: string[];
} & ReturnType<PlaceholderHandler["protectForTranslation"]>;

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

export type DocQualityLogOutcome =
  "retrying_next_model" | "fatal" | "individual_success" | "glossary_warning";

export type DocQualityLogWriter = (opts: {
  segmentsLabel: string;
  outcome: DocQualityLogOutcome;
  failedModel: string;
  nextModel?: string;
  qualityErrors: string[];
  perSegmentLines: string[];
  systemPrompt: string;
  userContent: string;
  rawAssistantContent: string;
  mode: "failed" | "debug";
  checkSnapshots?: TranslationCheckSnapshot[];
}) => string | undefined;

export type ProtectSegmentFn = (raw: string) => { text: string; state: ProtectState };

export type TranslateOneSegmentQualityRetryParams = {
  client: LlmClient;
  locale: string;
  glossary: Glossary;
  contentType: DocumentPromptContentType;
  models: readonly string[];
  /** Original segment (pre-placeholder source text in `content`). */
  original: Segment;
  /** Protected text sent to the API for the top-level segment (unused when splitDepth > 0). */
  protectedContent: string;
  /** Placeholder state for the top-level segment (unused when splitDepth > 0). */
  protectState: ProtectState | undefined;
  /** Model index to start trying from (0-based). */
  startModelIndex: number;
  splitDepth: number;
  qualityRetrySplit: boolean;
  maxQualityRetrySplitDepth: number;
  protectForTranslation: ProtectSegmentFn;
  segmentHash: string;
  failureFp: string | null;
  recordFailures: (rows: TranslationFailureInsert[]) => Promise<void>;
  buildQualityFailureRows: (
    model: string,
    modelOrder: number | null,
    errors: readonly string[],
    fatal: boolean,
    rejectedText?: string
  ) => TranslationFailureInsert[];
  buildRuntimeFailureRow: (
    model: string | null,
    modelOrder: number | null,
    message: string,
    fatal: boolean
  ) => TranslationFailureInsert;
  modelOrder1Based: (model: string | null) => number | null;
  segLabelSingle: string;
  batchSegIndex?: number;
  docIdx0?: number;
  docLog?: { relativePath: string; totalSegments: number };
  failureLogDirAbs?: string | null;
  writeFailureLog?: DocQualityLogWriter;
  writeDebugLog?: DocQualityLogWriter;
  warnModelSwitch?: (
    failedModel: string,
    nextModel: string,
    detail: string,
    nextModelOrdinal: { index1Based: number; total: number }
  ) => void;
  /**
   * Quality errors from an earlier attempt on this same segment (the batch call).
   * Counts as one identical failure. Ignored for split parts (`splitDepth > 0`).
   */
  priorIdenticalQualityErrors?: readonly string[];
  /** The batch attempt reported an unresolved locked-label miss on this segment. */
  priorGlossaryMiss?: boolean;
  /** Cited labels the previous attempt omitted; injected into the next single-segment prompt. */
  priorLabelIssues?: readonly LockedUiLabelIssue[];
  abortSignal?: AbortSignal;
  /** Drop acknowledged locked-label misses before retry selection. */
  filterLabelIssues?: (
    issues: LockedUiLabelIssue[],
    sourceText: string,
    chosenText: string
  ) => LockedUiLabelIssue[];
  /**
   * After a batch quality miss, the first individual retry stays quiet on the console.
   * Ignored for split parts (`splitDepth > 0`).
   */
  quietFirstAttempt?: boolean;
  /**
   * Called once when that quiet first individual retry fails, before the usual
   * failure logs and later-model retries.
   */
  onFirstAttemptFailed?: () => void;
};

export type GlossarySoftAccept = {
  issues: LockedUiLabelIssue[];
  candidates: Array<{ model: string; text: string; issues: LockedUiLabelIssue[] }>;
};

export type TranslateOneSegmentQualityRetryResult = {
  text: string;
  modelUsed: string;
  inTok: number;
  outTok: number;
  cost: number;
  validationFailures: number;
  individualCalls: number;
  qualitySplitRetries: number;
  /** Set when the kept attempt missed only the locked-label check. */
  glossaryWarning?: GlossarySoftAccept;
};

type ModelRetryFailure = {
  ok: false;
  remainingErrors: string[];
  inTok: number;
  outTok: number;
  cost: number;
  validationFailures: number;
  individualCalls: number;
};

type ModelRetrySuccess = TranslateOneSegmentQualityRetryResult & { ok: true };

/** Stop the model list once this many attempts fail with the same quality errors. */
const IDENTICAL_QUALITY_FAILURE_LIMIT = 3;

function qualityFailureSignature(errors: readonly string[]): string {
  return [...errors].sort().join("\0");
}

function isModelRetryFailure(
  result: ModelRetrySuccess | ModelRetryFailure
): result is ModelRetryFailure {
  return result.ok === false;
}

function perSegLine(
  params: TranslateOneSegmentQualityRetryParams,
  ok: boolean,
  errors: string[],
  partLabel?: string
): string {
  const hashLabel = partLabel ? `${params.segmentHash} part ${partLabel}` : params.segmentHash;
  if (params.docLog && params.docIdx0 !== undefined && params.batchSegIndex !== undefined) {
    return `doc #${params.docIdx0 + 1}/${params.docLog.totalSegments} seg id=${params.batchSegIndex} (hash ${hashLabel}): ${ok ? "OK" : errors.join("; ")}`;
  }
  if (params.batchSegIndex !== undefined) {
    return `batch seg id=${params.batchSegIndex} (hash ${hashLabel}): ${ok ? "OK" : errors.join("; ")}`;
  }
  return `(hash ${hashLabel}): ${ok ? "OK" : errors.join("; ")}`;
}

async function translateProtectedContent(
  params: TranslateOneSegmentQualityRetryParams,
  originalContent: string,
  protectedContent: string,
  protectState: ProtectState | undefined,
  startModelIndex: number,
  partLabel?: string
): Promise<ModelRetrySuccess | ModelRetryFailure> {
  const {
    client,
    locale,
    glossary,
    contentType,
    models,
    original,
    segmentHash,
    recordFailures,
    buildQualityFailureRows,
    buildRuntimeFailureRow,
    modelOrder1Based,
    segLabelSingle,
    failureLogDirAbs,
    docLog,
    writeFailureLog,
    writeDebugLog,
    warnModelSwitch,
  } = params;

  const hints = glossary.findTermsInText(protectedContent, locale, { skipUiAbbreviations: true });
  const ph = new PlaceholderHandler();
  let startIdx = startModelIndex;
  let remainingErrors: string[] = [];
  let inTok = 0;
  let outTok = 0;
  let cost = 0;
  let validationFailures = 0;
  let individualCalls = 0;
  let attemptsThisCall = 0;
  const quietFirstAttempt = params.quietFirstAttempt === true && params.splitDepth === 0;
  let bestSoft: { text: string; model: string; issues: LockedUiLabelIssue[] } | undefined;
  const softCandidates: Array<{ model: string; text: string; issues: LockedUiLabelIssue[] }> = [];
  let hasGlossaryMiss = params.splitDepth === 0 && params.priorGlossaryMiss === true;
  let pendingLabelMisses: LockedUiLabelIssue[] =
    params.splitDepth === 0 ? [...(params.priorLabelIssues ?? [])] : [];
  const failureCounts = new Map<string, number>();
  if (
    params.splitDepth === 0 &&
    params.priorIdenticalQualityErrors &&
    params.priorIdenticalQualityErrors.length > 0
  ) {
    failureCounts.set(qualityFailureSignature(params.priorIdenticalQualityErrors), 1);
  }

  const softAccept = (): ModelRetrySuccess => ({
    ok: true as const,
    text: bestSoft!.text,
    modelUsed: bestSoft!.model,
    inTok,
    outTok,
    cost,
    validationFailures,
    individualCalls,
    qualitySplitRetries: 0,
    glossaryWarning: { issues: bestSoft!.issues, candidates: softCandidates },
  });

  while (startIdx < models.length) {
    throwIfAbortSignal(params.abortSignal);
    individualCalls++;
    attemptsThisCall++;
    const startModel = models[startIdx] ?? null;
    let single;
    try {
      single = await client.translateDocumentSegment(protectedContent, locale, hints, {
        contentType,
        startModelIndex: startIdx,
        docLogContext: docLog?.relativePath
          ? { locale, relativePath: docLog.relativePath }
          : undefined,
        ...(pendingLabelMisses.length > 0
          ? {
              labelMissHints: pendingLabelMisses.map((issue) => ({
                term: issue.term,
                translation: issue.translation,
              })),
            }
          : {}),
      });
    } catch (err) {
      await recordFailures([
        buildRuntimeFailureRow(startModel, modelOrder1Based(startModel), String(err), true),
      ]);
      throw err;
    }
    throwIfAbortSignal(params.abortSignal);
    inTok += single.usage.inputTokens;
    outTok += single.usage.outputTokens;
    cost += single.cost ?? 0;

    const restored = restoreSegmentTranslation(ph, single.content, protectState);
    const origSeg: Segment = { ...original, content: originalContent };
    const preRestoreErrors = collectPreRestorePlaceholderErrors(
      protectState,
      single.content,
      segmentHash
    );
    const v =
      contentType === "markdown"
        ? await validateDocTranslatePair(origSeg, restored, {
            glossaryHints: glossary.findTermHintsInText(originalContent, locale, {
              skipUiAbbreviations: true,
            }),
          })
        : validatePlaceholderTranslatePair(origSeg, restored, {
            htmlTags: contentType === "html",
          });
    const rawLabelIssues =
      contentType === "markdown"
        ? glossary.missingLockedUiLabels(originalContent, restored, locale, docLog?.relativePath)
        : [];
    const labelIssues = params.filterLabelIssues
      ? params.filterLabelIssues(rawLabelIssues, originalContent, restored)
      : rawLabelIssues;
    const labelErrors = labelIssues.map((issue) => issue.message);
    const hardErrors = [...preRestoreErrors, ...v.errors];
    const allErrors = [...hardErrors, ...labelErrors];
    const softOnly = hardErrors.length === 0 && labelIssues.length > 0;
    const ok = hardErrors.length === 0 && labelIssues.length === 0;
    const nextIdx = models.indexOf(single.model) + 1;
    // Once a label miss is observed, try the remaining models even if a later
    // attempt fixes the label but trips a Markdown or placeholder check.
    hasGlossaryMiss ||= labelIssues.length > 0;
    pendingLabelMisses = labelIssues;
    let repeatedIdentical = false;
    if (!ok && !hasGlossaryMiss) {
      const signature = qualityFailureSignature(allErrors);
      const seen = (failureCounts.get(signature) ?? 0) + 1;
      failureCounts.set(signature, seen);
      repeatedIdentical = seen >= IDENTICAL_QUALITY_FAILURE_LIMIT;
    }
    const modelsExhausted = nextIdx >= models.length;
    const stopRetrying = modelsExhausted || repeatedIdentical;
    const line = perSegLine(params, ok, allErrors, partLabel);
    const logOutcome: DocQualityLogOutcome = ok
      ? "individual_success"
      : softOnly
        ? stopRetrying
          ? "glossary_warning"
          : "retrying_next_model"
        : stopRetrying
          ? "fatal"
          : "retrying_next_model";
    const checkSnapshots =
      failureLogDirAbs && docLog
        ? [await buildTranslationCheckSnapshot(originalContent, restored)]
        : undefined;

    if (failureLogDirAbs && docLog && writeDebugLog) {
      const debugLogPath = writeDebugLog({
        segmentsLabel: segLabelSingle || "(segment range unknown)",
        outcome: logOutcome,
        failedModel: single.model,
        nextModel: stopRetrying ? undefined : models[nextIdx]!,
        qualityErrors: allErrors,
        perSegmentLines: [line],
        systemPrompt: single.debugPrompt?.systemPrompt ?? "",
        userContent: single.debugPrompt?.userContent ?? "",
        rawAssistantContent:
          single.rawAssistantContent ?? "(missing raw response; rebuild ai-i18n-tools)",
        mode: "debug",
        checkSnapshots,
      });
      if (debugLogPath && !(quietFirstAttempt && attemptsThisCall === 1 && ok)) {
        console.warn(chalk.gray(t("  Debug log: {{path}}", { path: debugLogPath })));
      }
    }

    if (ok) {
      return {
        ok: true as const,
        text: restored,
        modelUsed: single.model,
        inTok,
        outTok,
        cost,
        validationFailures,
        individualCalls,
        qualitySplitRetries: 0,
      };
    }

    if (quietFirstAttempt && attemptsThisCall === 1) {
      params.onFirstAttemptFailed?.();
    }

    validationFailures++;
    remainingErrors = allErrors;
    if (softOnly) {
      const candidate = { text: restored, model: single.model, issues: labelIssues };
      softCandidates.push(candidate);
      if (!bestSoft || labelIssues.length < bestSoft.issues.length) {
        bestSoft = candidate;
      }
    }
    await recordFailures(
      buildQualityFailureRows(
        single.model,
        modelOrder1Based(single.model),
        allErrors,
        softOnly ? false : stopRetrying,
        restored
      )
    );

    if (failureLogDirAbs && docLog && writeFailureLog) {
      const failureLogPath = writeFailureLog({
        segmentsLabel: segLabelSingle || "(segment range unknown)",
        outcome: logOutcome,
        failedModel: single.model,
        nextModel: stopRetrying ? undefined : models[nextIdx]!,
        qualityErrors: allErrors,
        perSegmentLines: [line],
        systemPrompt: single.debugPrompt?.systemPrompt ?? "",
        userContent: single.debugPrompt?.userContent ?? "",
        rawAssistantContent:
          single.rawAssistantContent ?? "(missing raw response; rebuild ai-i18n-tools)",
        mode: "failed",
        checkSnapshots,
      });
      if (failureLogPath) {
        console.warn(chalk.gray(t("  Failure log: {{path}}", { path: failureLogPath })));
      }
    }

    if (stopRetrying) {
      if (repeatedIdentical && !modelsExhausted) {
        const loc = docLog?.relativePath ? `${locale} ${docLog.relativePath}` : locale;
        const seg = params.segLabelSingle ? `: ${params.segLabelSingle}` : "";
        console.warn(
          chalk.yellow(
            t(
              "  Warning: {{loc}}{{seg}}: stopping after {{count}} identical quality failures ({{detail}}).",
              {
                loc,
                seg,
                count: String(IDENTICAL_QUALITY_FAILURE_LIMIT),
                detail: allErrors.join("; "),
              }
            )
          )
        );
      }
      if (bestSoft) {
        return softAccept();
      }
      break;
    }

    warnModelSwitch?.(single.model, models[nextIdx]!, allErrors.join("; "), {
      index1Based: nextIdx + 1,
      total: models.length,
    });
    startIdx = nextIdx;
  }

  return {
    ok: false as const,
    remainingErrors,
    inTok,
    outTok,
    cost,
    validationFailures,
    individualCalls,
  };
}

function throwQualityFatal(params: TranslateOneSegmentQualityRetryParams, errors: string[]): never {
  const loc = params.docLog?.relativePath ?? "?";
  throw new Error(
    t("Doc translation quality failed ({{locale}}, {{loc}}): {{detail}}", {
      locale: params.locale,
      loc,
      detail: `${params.segLabelSingle ? `${params.segLabelSingle}: ` : ""}${errors.join("; ")}`,
    })
  );
}

/**
 * Translate one markdown segment with model cycling and progressive split-on-AST-failure fallback.
 */
export async function translateOneSegmentWithQualityRetry(
  params: TranslateOneSegmentQualityRetryParams
): Promise<TranslateOneSegmentQualityRetryResult> {
  const {
    original,
    protectedContent,
    protectState,
    startModelIndex,
    splitDepth,
    qualityRetrySplit,
    maxQualityRetrySplitDepth,
    protectForTranslation,
    docLog,
    segLabelSingle,
    locale,
    glossary,
  } = params;

  const direct = await translateProtectedContent(
    params,
    original.content,
    protectedContent,
    protectState,
    startModelIndex
  );

  if (!isModelRetryFailure(direct)) {
    const { ok: _ok, ...result } = direct;
    return result;
  }

  const { remainingErrors } = direct;
  const splittable =
    qualityRetrySplit &&
    errorsIncludeAstMismatch(remainingErrors) &&
    splitSegmentForQualityRetry(
      original.content,
      original.type as SegmentType,
      splitDepth,
      maxQualityRetrySplitDepth
    ) !== null;

  if (!splittable) {
    throwQualityFatal(params, remainingErrors);
  }

  const parts = splitSegmentForQualityRetry(
    original.content,
    original.type as SegmentType,
    splitDepth,
    maxQualityRetrySplitDepth
  );
  if (!parts || parts.length <= 1) {
    throwQualityFatal(params, remainingErrors);
  }

  const baseLoc = docLog?.relativePath ? `${locale} ${docLog.relativePath}` : locale;
  console.warn(
    chalk.magenta(
      t(
        "  {{loc}}: splitting segment into {{count}} parts after model exhaustion (depth {{depth}}/{{maxDepth}}) — {{label}}",
        {
          plurals: true,
          loc: baseLoc,
          count: parts.length,
          depth: splitDepth + 1,
          maxDepth: maxQualityRetrySplitDepth,
          label: segLabelSingle || `hash ${params.segmentHash}`,
        }
      )
    )
  );

  const translatedParts: string[] = [];
  const modelsUsed = new Set<string>();
  let inTok = direct.inTok;
  let outTok = direct.outTok;
  let cost = direct.cost;
  let validationFailures = direct.validationFailures;
  let individualCalls = direct.individualCalls;
  let qualitySplitRetries = 1;

  for (let pi = 0; pi < parts.length; pi++) {
    throwIfAbortSignal(params.abortSignal);
    const partContent = parts[pi]!;
    const { text: partProtected, state: partState } = protectForTranslation(partContent);
    const partOriginal: Segment = {
      ...original,
      content: partContent,
    };
    const partResult = await translateOneSegmentWithQualityRetry({
      ...params,
      original: partOriginal,
      protectedContent: partProtected,
      protectState: partState,
      startModelIndex: 0,
      splitDepth: splitDepth + 1,
    });
    inTok += partResult.inTok;
    outTok += partResult.outTok;
    cost += partResult.cost;
    validationFailures += partResult.validationFailures;
    individualCalls += partResult.individualCalls;
    qualitySplitRetries += partResult.qualitySplitRetries;
    for (const m of partResult.modelUsed.split(",")) {
      const t = m.trim();
      if (t) {
        modelsUsed.add(t);
      }
    }
    translatedParts.push(partResult.text);
  }

  const joined = translatedParts.join("\n");
  const joinedValidation = await validateDocTranslatePair(original, joined, {
    glossaryHints: glossary.findTermHintsInText(original.content, locale, {
      skipUiAbbreviations: true,
    }),
  });
  if (!joinedValidation.ok) {
    throwQualityFatal(params, [`joined sub-parts: ${joinedValidation.errors.join("; ")}`]);
  }

  const modelUsed = [...modelsUsed].sort((a, b) => a.localeCompare(b)).join(",");
  return {
    text: joined,
    modelUsed,
    inTok,
    outTok,
    cost,
    validationFailures,
    individualCalls,
    qualitySplitRetries,
  };
}
