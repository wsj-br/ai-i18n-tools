/**
 * Offline glossary-review reconciliation: cache flags, current label checks,
 * acknowledgements, and approved corrections. No model calls.
 */

import fs from "fs";
import path from "path";
import { toDocTranslateConfig } from "../core/config.js";
import { TranslationCache } from "../core/cache.js";
import { filterFumadocsDotMarkdownSources } from "../core/fumadocs-dot-source-filter.js";
import { translationScriptIssue } from "../core/locale-utils.js";
import { resolveDocumentationOutputPath } from "../core/output-paths.js";
import { resolveUiGlossaryPaths } from "../core/ui-blocks.js";
import { getDocumentationTargetLocaleCodesForBlock } from "../core/ui-languages.js";
import type { I18nConfig, Segment } from "../core/types.js";
import { MarkdownExtractor } from "../extractors/markdown-extractor.js";
import { AstroTemplateExtractor } from "../extractors/astro-template-extractor.js";
import { validateDocTranslatePair } from "../processors/validator.js";
import { collectFilesByExtension } from "../cli/file-utils.js";
import { loadTranslateIgnore, isIgnored } from "../utils/ignore-parser.js";
import { Glossary, type LockedUiLabelIssue } from "./glossary.js";
import {
  glossaryReviewAckId,
  glossaryReviewFixId,
  glossaryReviewIssueId,
  glossaryReviewStorePath,
  readGlossaryReviewStore,
  removeDecision,
  sourceHashForText,
  upsertDecision,
  writeGlossaryReviewStore,
  type GlossaryReviewAcknowledgement,
  type GlossaryReviewCorrection,
  type GlossaryReviewStoreFile,
  type GlossaryReviewTermExpectation,
} from "./glossary-review-store.js";

export type GlossaryReviewIssueStatus =
  "open" | "acknowledged" | "passing" | "unverifiable" | "needs-review";

export type GlossaryReviewDecisionStatus =
  "active" | "needs-review" | "unmatched" | "suspended" | "pending-output";

export interface GlossaryReviewIssue {
  id: string;
  status: GlossaryReviewIssueStatus;
  locale: string;
  relPath: string;
  sourceHash: string;
  sourceText: string;
  chosenText: string;
  chosenModel: string | null;
  startLine: number | null;
  term: string;
  expectedTranslation: string;
  message: string;
  cacheFlagged: boolean;
  candidates?: Array<{ model: string; text: string }>;
}

export interface GlossaryReviewRunItem {
  locale: string;
  relPath: string;
  sourceText: string;
  chosenModel: string;
  chosenText: string;
  candidates?: Array<{ model: string; text: string }>;
}

export interface GlossaryReviewDecisionView {
  id: string;
  kind: "ack" | "fix";
  status: GlossaryReviewDecisionStatus;
  locale: string;
  relPath: string;
  sourceHash: string;
  sourceText: string;
  currentText: string;
  term?: string;
  expectedTranslation?: string;
  approvedText?: string;
  note?: string;
  reason?: string;
  chosenModel?: string | null;
}

export interface GlossaryReviewCounts {
  openSegments: number;
  openIssues: number;
  acknowledgedIssues: number;
  passingFlags: number;
  unverifiableFlags: number;
  needsReview: number;
  corrections: number;
}

export interface GlossaryReviewSnapshot {
  counts: GlossaryReviewCounts;
  issues: GlossaryReviewIssue[];
  decisions: GlossaryReviewDecisionView[];
  cacheEnabled: boolean;
  glossaryAvailable: boolean;
  storeRevision: number;
}

export interface GlossaryReviewFilters {
  locale?: string;
  path?: string;
  status?: string;
}

export interface GlossaryReviewContext {
  cwd: string;
  config: I18nConfig;
  configPath: string;
  cache: TranslationCache | null;
}

export interface GlossaryReviewAuditFinding {
  id: string;
  kind: "changed-terms" | "unmatched-source" | "unavailable-input" | "pending-output" | "unused";
  locale: string;
  relPath: string;
  detail: string;
}

export interface GlossaryReviewAuditResult {
  complete: boolean;
  findings: GlossaryReviewAuditFinding[];
  missingFiles: string[];
}

interface SourceSegmentRef {
  relPath: string;
  sourceText: string;
  sourceHash: string;
  startLine: number | null;
  kind: "markdown" | "astro";
  blockIndex: number;
}

function posix(relPath: string): string {
  return relPath.replace(/\\/g, "/");
}

function matchesFilter(value: string, filter: string | undefined): boolean {
  if (!filter?.trim()) {
    return true;
  }
  return value.toLowerCase().includes(filter.trim().toLowerCase());
}

export function loadProjectGlossary(config: I18nConfig, cwd: string, locales: string[]): Glossary {
  const glossaryUi = resolveUiGlossaryPaths(config, cwd);
  const glossaryUser = config.glossary?.userGlossary
    ? path.join(cwd, config.glossary.userGlossary)
    : undefined;
  return new Glossary(glossaryUi, glossaryUser, locales, {
    labelCheckSkips: config.glossary?.labelCheckSkips,
    quiet: true,
  });
}

export function glossaryLooksAvailable(config: I18nConfig, cwd: string): boolean {
  const uiPaths = resolveUiGlossaryPaths(config, cwd);
  if (uiPaths.some((item) => fs.existsSync(item))) {
    return true;
  }
  const user = config.glossary?.userGlossary;
  return Boolean(user && fs.existsSync(path.join(cwd, user)));
}

function filterIgnored(files: string[], cwd: string): string[] {
  const ig = loadTranslateIgnore(".translate-ignore", cwd);
  return files.filter((file) => !isIgnored(ig, path.join(cwd, file), cwd));
}

export function discoverReviewSourceFiles(
  config: I18nConfig,
  cwd: string
): Array<{ relPath: string; kind: "markdown" | "astro"; blockIndex: number }> {
  const out: Array<{ relPath: string; kind: "markdown" | "astro"; blockIndex: number }> = [];
  const seen = new Set<string>();
  for (let bi = 0; bi < config.docs.length; bi++) {
    const block = config.docs[bi]!;
    const view = toDocTranslateConfig(config, block);
    const markdown = filterIgnored(
      filterFumadocsDotMarkdownSources(
        collectFilesByExtension(block.contentPaths, [".md", ".mdx"], cwd),
        view,
        config
      ),
      cwd
    );
    const astro = filterIgnored(collectFilesByExtension(block.contentPaths, [".astro"], cwd), cwd);
    for (const relPath of markdown) {
      const key = `markdown:${posix(relPath)}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ relPath: posix(relPath), kind: "markdown", blockIndex: bi });
      }
    }
    for (const relPath of astro) {
      const key = `astro:${posix(relPath)}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ relPath: posix(relPath), kind: "astro", blockIndex: bi });
      }
    }
  }
  return out;
}

function extractSegments(kind: "markdown" | "astro", content: string, relPath: string): Segment[] {
  if (kind === "astro") {
    return new AstroTemplateExtractor().extract(content, relPath);
  }
  return new MarkdownExtractor().extract(content, relPath);
}

export function collectSourceSegments(
  config: I18nConfig,
  cwd: string
): { segments: SourceSegmentRef[]; complete: boolean; missingFiles: string[] } {
  const files = discoverReviewSourceFiles(config, cwd);
  const segments: SourceSegmentRef[] = [];
  const missingFiles: string[] = [];
  let complete = config.docs.length > 0;
  for (const file of files) {
    const abs = path.join(cwd, file.relPath);
    if (!fs.existsSync(abs)) {
      missingFiles.push(file.relPath);
      complete = false;
      continue;
    }
    let content: string;
    try {
      content = fs.readFileSync(abs, "utf8");
    } catch {
      missingFiles.push(file.relPath);
      complete = false;
      continue;
    }
    for (const segment of extractSegments(file.kind, content, file.relPath)) {
      if (!segment.translatable) {
        continue;
      }
      segments.push({
        relPath: file.relPath,
        sourceText: segment.content,
        sourceHash: segment.hash,
        startLine: segment.startLine ?? null,
        kind: file.kind,
        blockIndex: file.blockIndex,
      });
    }
  }
  return { segments, complete, missingFiles };
}

function lockedExpectations(
  glossary: Glossary,
  source: string,
  locale: string,
  relPath: string
): GlossaryReviewTermExpectation[] {
  return glossary.missingLockedUiLabels(source, "", locale, relPath).map((issue) => ({
    term: issue.term,
    translation: issue.translation,
  }));
}

function expectationsChanged(
  stored: readonly GlossaryReviewTermExpectation[],
  current: readonly GlossaryReviewTermExpectation[]
): boolean {
  if (stored.length !== current.length) {
    return true;
  }
  const currentMap = new Map(
    current.map((item) => [item.term.trim().toLowerCase(), item.translation])
  );
  for (const item of stored) {
    const now = currentMap.get(item.term.trim().toLowerCase());
    if (now === undefined || now !== item.translation) {
      return true;
    }
  }
  return false;
}

function findSourceSegment(
  segments: readonly SourceSegmentRef[],
  relPath: string,
  sourceHash: string
): SourceSegmentRef | undefined {
  return segments.find((item) => item.relPath === posix(relPath) && item.sourceHash === sourceHash);
}

export function acknowledgementMatches(
  ack: GlossaryReviewAcknowledgement,
  args: {
    locale: string;
    relPath: string;
    sourceHash: string;
    chosenText: string;
    term: string;
    expectedTranslation: string;
  }
): boolean {
  return (
    ack.locale.trim().toLowerCase() === args.locale.trim().toLowerCase() &&
    posix(ack.relPath) === posix(args.relPath) &&
    ack.sourceHash === args.sourceHash &&
    ack.chosenText === args.chosenText &&
    ack.term.trim().toLowerCase() === args.term.trim().toLowerCase() &&
    ack.expectedTranslation === args.expectedTranslation
  );
}

export function filterAcknowledgedLabelIssues(
  issues: readonly LockedUiLabelIssue[],
  store: GlossaryReviewStoreFile | undefined,
  args: { locale: string; relPath: string; sourceText: string; chosenText: string }
): LockedUiLabelIssue[] {
  if (!store || store.decisions.length === 0) {
    return [...issues];
  }
  const sourceHash = sourceHashForText(args.sourceText);
  return issues.filter((issue) => {
    return !store.decisions.some(
      (decision) =>
        decision.kind === "ack" &&
        acknowledgementMatches(decision, {
          locale: args.locale,
          relPath: args.relPath,
          sourceHash,
          chosenText: args.chosenText,
          term: issue.term,
          expectedTranslation: issue.translation,
        })
    );
  });
}

export function findActiveCorrection(
  store: GlossaryReviewStoreFile | undefined,
  glossary: Glossary,
  args: { locale: string; relPath: string; sourceText: string }
): GlossaryReviewCorrection | undefined {
  if (!store) {
    return undefined;
  }
  const sourceHash = sourceHashForText(args.sourceText);
  const correction = store.decisions.find(
    (decision): decision is GlossaryReviewCorrection =>
      decision.kind === "fix" &&
      decision.locale.trim().toLowerCase() === args.locale.trim().toLowerCase() &&
      posix(decision.relPath) === posix(args.relPath) &&
      decision.sourceHash === sourceHash
  );
  if (!correction) {
    return undefined;
  }
  const current = lockedExpectations(glossary, args.sourceText, args.locale, args.relPath);
  if (expectationsChanged(correction.termExpectations, current)) {
    return undefined;
  }
  return correction;
}

function outputPathFor(
  config: I18nConfig,
  cwd: string,
  locale: string,
  relPath: string,
  blockIndex: number
): string {
  const block = config.docs[blockIndex] ?? config.docs[0];
  if (!block) {
    return path.join(cwd, relPath);
  }
  const view = toDocTranslateConfig(config, block);
  return resolveDocumentationOutputPath(view, cwd, locale, relPath, "markdown");
}

export function glossaryReviewOutputNeedsRefresh(
  store: GlossaryReviewStoreFile | undefined,
  glossary: Glossary,
  args: {
    locale: string;
    relPath: string;
    fileContent: string;
    outputPath: string;
    kind: "markdown" | "astro";
  }
): boolean {
  if (!store || store.decisions.length === 0) {
    return false;
  }
  const extracted = extractSegments(args.kind, args.fileContent, args.relPath);
  let output = "";
  if (fs.existsSync(args.outputPath)) {
    try {
      output = fs.readFileSync(args.outputPath, "utf8");
    } catch {
      return true;
    }
  }
  for (const segment of extracted) {
    if (!segment.translatable) {
      continue;
    }
    const correction = findActiveCorrection(store, glossary, {
      locale: args.locale,
      relPath: args.relPath,
      sourceText: segment.content,
    });
    if (correction && !output.includes(correction.approvedText)) {
      return true;
    }
  }
  return false;
}

function classifyDecision(
  decision: GlossaryReviewStoreFile["decisions"][number],
  glossary: Glossary | null,
  sourceSegments: readonly SourceSegmentRef[],
  cache: TranslationCache | null,
  cwd: string,
  config: I18nConfig
): GlossaryReviewDecisionView {
  const source = findSourceSegment(sourceSegments, decision.relPath, decision.sourceHash);
  const cacheRow = cache?.getGlossaryReviewRow(decision.sourceHash, decision.locale) ?? null;
  const currentText =
    decision.kind === "fix"
      ? decision.approvedText
      : (cacheRow?.translatedText ?? decision.chosenText);

  if (!source) {
    return {
      id: decision.id,
      kind: decision.kind,
      status: "unmatched",
      locale: decision.locale,
      relPath: decision.relPath,
      sourceHash: decision.sourceHash,
      sourceText: decision.sourceText,
      currentText,
      ...(decision.kind === "ack"
        ? { term: decision.term, expectedTranslation: decision.expectedTranslation }
        : { approvedText: decision.approvedText }),
      ...(decision.note ? { note: decision.note } : {}),
      reason: "Source segment is missing or changed",
    };
  }

  if (!glossary) {
    return {
      id: decision.id,
      kind: decision.kind,
      status: "needs-review",
      locale: decision.locale,
      relPath: decision.relPath,
      sourceHash: decision.sourceHash,
      sourceText: decision.sourceText,
      currentText,
      ...(decision.kind === "ack"
        ? { term: decision.term, expectedTranslation: decision.expectedTranslation }
        : { approvedText: decision.approvedText }),
      ...(decision.note ? { note: decision.note } : {}),
      reason: "Glossary catalogs are unavailable",
    };
  }

  if (decision.kind === "ack") {
    const chosenNow = cacheRow?.translatedText ?? decision.chosenText;
    const issues = glossary.missingLockedUiLabels(
      source.sourceText,
      chosenNow,
      decision.locale,
      decision.relPath
    );
    const stillMissing = issues.find(
      (issue) => issue.term.trim().toLowerCase() === decision.term.trim().toLowerCase()
    );
    if (!stillMissing) {
      return {
        id: decision.id,
        kind: "ack",
        status: "needs-review",
        locale: decision.locale,
        relPath: decision.relPath,
        sourceHash: decision.sourceHash,
        sourceText: decision.sourceText,
        currentText: chosenNow,
        term: decision.term,
        expectedTranslation: decision.expectedTranslation,
        ...(decision.note ? { note: decision.note } : {}),
        reason: "The label check now passes; the acknowledgement can be removed",
      };
    }
    if (
      chosenNow !== decision.chosenText ||
      stillMissing.translation !== decision.expectedTranslation
    ) {
      return {
        id: decision.id,
        kind: "ack",
        status: "needs-review",
        locale: decision.locale,
        relPath: decision.relPath,
        sourceHash: decision.sourceHash,
        sourceText: decision.sourceText,
        currentText: chosenNow,
        term: decision.term,
        expectedTranslation: decision.expectedTranslation,
        ...(decision.note ? { note: decision.note } : {}),
        reason: "Translation or expected wording changed",
      };
    }
    return {
      id: decision.id,
      kind: "ack",
      status: "active",
      locale: decision.locale,
      relPath: decision.relPath,
      sourceHash: decision.sourceHash,
      sourceText: decision.sourceText,
      currentText: chosenNow,
      term: decision.term,
      expectedTranslation: decision.expectedTranslation,
      ...(decision.note ? { note: decision.note } : {}),
    };
  }

  const currentExpectations = lockedExpectations(
    glossary,
    source.sourceText,
    decision.locale,
    decision.relPath
  );
  if (expectationsChanged(decision.termExpectations, currentExpectations)) {
    return {
      id: decision.id,
      kind: "fix",
      status: "suspended",
      locale: decision.locale,
      relPath: decision.relPath,
      sourceHash: decision.sourceHash,
      sourceText: decision.sourceText,
      currentText: cacheRow?.translatedText ?? decision.approvedText,
      approvedText: decision.approvedText,
      ...(decision.note ? { note: decision.note } : {}),
      reason: "A relevant glossary term changed",
    };
  }

  const outPath = outputPathFor(config, cwd, decision.locale, decision.relPath, source.blockIndex);
  let pendingOutput = true;
  if (fs.existsSync(outPath)) {
    try {
      pendingOutput = !fs.readFileSync(outPath, "utf8").includes(decision.approvedText);
    } catch {
      pendingOutput = true;
    }
  }

  return {
    id: decision.id,
    kind: "fix",
    status: pendingOutput ? "pending-output" : "active",
    locale: decision.locale,
    relPath: decision.relPath,
    sourceHash: decision.sourceHash,
    sourceText: decision.sourceText,
    currentText: decision.approvedText,
    approvedText: decision.approvedText,
    ...(decision.note ? { note: decision.note } : {}),
    ...(pendingOutput ? { reason: "Saved correction is not yet in the translated document" } : {}),
  };
}

export function glossaryReviewNewThisRunCount(
  snapshot: GlossaryReviewSnapshot,
  runItems: readonly GlossaryReviewRunItem[]
): number {
  const openKeys = new Set(
    snapshot.issues
      .filter((issue) => issue.status === "open")
      .map((issue) => `${issue.sourceHash}|${issue.locale}|${issue.relPath}`)
  );
  const seen = new Set<string>();
  for (const item of runItems) {
    const key = `${sourceHashForText(item.sourceText)}|${item.locale}|${posix(item.relPath)}`;
    if (openKeys.has(key)) {
      seen.add(key);
    }
  }
  return seen.size;
}

export function buildGlossaryReviewSnapshot(
  ctx: GlossaryReviewContext,
  filters: GlossaryReviewFilters = {},
  runItems: readonly GlossaryReviewRunItem[] = []
): GlossaryReviewSnapshot {
  const store = readGlossaryReviewStore(glossaryReviewStorePath(ctx.configPath));
  const locales = [
    ...new Set(
      ctx.config.docs.flatMap((block) =>
        getDocumentationTargetLocaleCodesForBlock(ctx.config, block)
      )
    ),
  ];
  const glossaryAvailable = glossaryLooksAvailable(ctx.config, ctx.cwd);
  const glossary = glossaryAvailable
    ? loadProjectGlossary(
        ctx.config,
        ctx.cwd,
        locales.length > 0 ? locales : ctx.config.targetLocales
      )
    : null;
  const source = collectSourceSegments(ctx.config, ctx.cwd);
  const cacheRows = ctx.cache?.listGlossaryWarningRows() ?? [];
  const issues: GlossaryReviewIssue[] = [];
  const seenIssue = new Set<string>();

  const consider = (args: {
    locale: string;
    relPath: string;
    sourceHash: string;
    sourceText: string;
    chosenText: string;
    chosenModel: string | null;
    startLine: number | null;
    cacheFlagged: boolean;
    candidates?: Array<{ model: string; text: string }>;
  }): void => {
    if (!glossary) {
      const id = glossaryReviewIssueId({
        locale: args.locale,
        relPath: args.relPath,
        sourceHash: args.sourceHash,
        term: "*",
      });
      if (seenIssue.has(id)) {
        return;
      }
      seenIssue.add(id);
      issues.push({
        id,
        status: "unverifiable",
        locale: args.locale,
        relPath: args.relPath,
        sourceHash: args.sourceHash,
        sourceText: args.sourceText,
        chosenText: args.chosenText,
        chosenModel: args.chosenModel,
        startLine: args.startLine,
        term: "",
        expectedTranslation: "",
        message: "Glossary catalogs are unavailable, so the label check cannot be re-run",
        cacheFlagged: args.cacheFlagged,
        ...(args.candidates && args.candidates.length > 0 ? { candidates: args.candidates } : {}),
      });
      return;
    }

    const sourceMatch = findSourceSegment(source.segments, args.relPath, args.sourceHash);
    if (!sourceMatch && args.relPath) {
      const id = glossaryReviewIssueId({
        locale: args.locale,
        relPath: args.relPath,
        sourceHash: args.sourceHash,
        term: "*",
      });
      if (!seenIssue.has(id)) {
        seenIssue.add(id);
        issues.push({
          id,
          status: "unverifiable",
          locale: args.locale,
          relPath: args.relPath,
          sourceHash: args.sourceHash,
          sourceText: args.sourceText,
          chosenText: args.chosenText,
          chosenModel: args.chosenModel,
          startLine: args.startLine,
          term: "",
          expectedTranslation: "",
          message: "Source segment is missing, so the label check cannot be re-run",
          cacheFlagged: args.cacheFlagged,
          ...(args.candidates && args.candidates.length > 0 ? { candidates: args.candidates } : {}),
        });
      }
      return;
    }

    const sourceText = sourceMatch?.sourceText ?? args.sourceText;
    const relPath = sourceMatch?.relPath ?? args.relPath;
    const labelIssues = glossary.missingLockedUiLabels(
      sourceText,
      args.chosenText,
      args.locale,
      relPath
    );
    if (labelIssues.length === 0) {
      if (args.cacheFlagged) {
        const id = glossaryReviewIssueId({
          locale: args.locale,
          relPath,
          sourceHash: args.sourceHash,
          term: "*",
        });
        if (!seenIssue.has(id)) {
          seenIssue.add(id);
          issues.push({
            id,
            status: "passing",
            locale: args.locale,
            relPath,
            sourceHash: args.sourceHash,
            sourceText,
            chosenText: args.chosenText,
            chosenModel: args.chosenModel,
            startLine: sourceMatch?.startLine ?? args.startLine,
            term: "",
            expectedTranslation: "",
            message: "The label check now passes",
            cacheFlagged: true,
            ...(args.candidates && args.candidates.length > 0
              ? { candidates: args.candidates }
              : {}),
          });
        }
      }
      return;
    }

    for (const issue of labelIssues) {
      const id = glossaryReviewIssueId({
        locale: args.locale,
        relPath,
        sourceHash: args.sourceHash,
        term: issue.term,
      });
      if (seenIssue.has(id)) {
        continue;
      }
      seenIssue.add(id);
      const acknowledged = store.decisions.some(
        (decision) =>
          decision.kind === "ack" &&
          acknowledgementMatches(decision, {
            locale: args.locale,
            relPath,
            sourceHash: args.sourceHash,
            chosenText: args.chosenText,
            term: issue.term,
            expectedTranslation: issue.translation,
          })
      );
      issues.push({
        id,
        status: acknowledged ? "acknowledged" : "open",
        locale: args.locale,
        relPath,
        sourceHash: args.sourceHash,
        sourceText,
        chosenText: args.chosenText,
        chosenModel: args.chosenModel,
        startLine: sourceMatch?.startLine ?? args.startLine,
        term: issue.term,
        expectedTranslation: issue.translation,
        message: issue.message,
        cacheFlagged: args.cacheFlagged,
        ...(args.candidates && args.candidates.length > 0 ? { candidates: args.candidates } : {}),
      });
    }
  };

  const runByKey = new Map<string, GlossaryReviewRunItem>();
  for (const item of runItems) {
    runByKey.set(
      `${sourceHashForText(item.sourceText)}|${item.locale}|${posix(item.relPath)}`,
      item
    );
  }

  for (const row of cacheRows) {
    const relPath = posix(row.filepath ?? "");
    const runItem = runByKey.get(`${row.sourceHash}|${row.locale}|${relPath}`);
    const correction = glossary
      ? findActiveCorrection(store, glossary, {
          locale: row.locale,
          relPath,
          sourceText: row.sourceText,
        })
      : undefined;
    consider({
      locale: row.locale,
      relPath,
      sourceHash: row.sourceHash,
      sourceText: row.sourceText,
      chosenText: correction ? correction.approvedText : row.translatedText,
      chosenModel: correction ? "glossary-review" : row.model,
      startLine: row.startLine,
      cacheFlagged: true,
      ...(runItem?.candidates ? { candidates: runItem.candidates } : {}),
    });
  }

  for (const item of runItems) {
    consider({
      locale: item.locale,
      relPath: posix(item.relPath),
      sourceHash: sourceHashForText(item.sourceText),
      sourceText: item.sourceText,
      chosenText: item.chosenText,
      chosenModel: item.chosenModel,
      startLine: null,
      cacheFlagged: false,
      ...(item.candidates ? { candidates: item.candidates } : {}),
    });
  }

  if (glossary) {
    for (const decision of store.decisions) {
      if (decision.kind !== "fix") {
        continue;
      }
      consider({
        locale: decision.locale,
        relPath: decision.relPath,
        sourceHash: decision.sourceHash,
        sourceText: decision.sourceText,
        chosenText: decision.approvedText,
        chosenModel: "glossary-review",
        startLine: null,
        cacheFlagged: false,
      });
    }
  }

  const decisions = store.decisions.map((decision) => {
    const view = classifyDecision(
      decision,
      glossary,
      source.segments,
      ctx.cache,
      ctx.cwd,
      ctx.config
    );
    const cacheRow = ctx.cache?.getGlossaryReviewRow(decision.sourceHash, decision.locale) ?? null;
    return { ...view, chosenModel: cacheRow?.model ?? null };
  });

  const filteredIssues = issues.filter((issue) => {
    if (filters.locale && issue.locale !== filters.locale) {
      return false;
    }
    if (!matchesFilter(issue.relPath, filters.path)) {
      return false;
    }
    if (filters.status && issue.status !== filters.status) {
      return false;
    }
    return true;
  });
  const filteredDecisions = decisions.filter((decision) => {
    if (filters.locale && decision.locale !== filters.locale) {
      return false;
    }
    if (!matchesFilter(decision.relPath, filters.path)) {
      return false;
    }
    if (filters.status === "needs-review") {
      return (
        decision.status === "needs-review" ||
        decision.status === "suspended" ||
        decision.status === "unmatched" ||
        decision.status === "pending-output"
      );
    }
    if (filters.status === "acknowledged") {
      return decision.kind === "ack" && decision.status === "active";
    }
    if (filters.status === "corrections") {
      return decision.kind === "fix";
    }
    return true;
  });

  const openIssues = issues.filter((issue) => issue.status === "open");
  const openSegmentKeys = new Set(
    openIssues.map((issue) => `${issue.sourceHash}|${issue.locale}|${issue.relPath}`)
  );
  const counts: GlossaryReviewCounts = {
    openSegments: openSegmentKeys.size,
    openIssues: openIssues.length,
    acknowledgedIssues: issues.filter((issue) => issue.status === "acknowledged").length,
    passingFlags: issues.filter((issue) => issue.status === "passing").length,
    unverifiableFlags: issues.filter((issue) => issue.status === "unverifiable").length,
    needsReview: decisions.filter(
      (decision) =>
        decision.status === "needs-review" ||
        decision.status === "suspended" ||
        decision.status === "unmatched" ||
        decision.status === "pending-output"
    ).length,
    corrections: decisions.filter(
      (decision) => decision.kind === "fix" && decision.status === "active"
    ).length,
  };

  return {
    counts,
    issues: filteredIssues.sort(
      (a, b) =>
        a.relPath.localeCompare(b.relPath) ||
        a.locale.localeCompare(b.locale) ||
        a.term.localeCompare(b.term)
    ),
    decisions: filteredDecisions,
    cacheEnabled: ctx.cache !== null,
    glossaryAvailable,
    storeRevision: store.revision,
  };
}

export async function validateCorrectionText(args: {
  sourceText: string;
  approvedText: string;
  locale: string;
  relPath: string;
  glossary: Glossary;
  store: GlossaryReviewStoreFile;
}): Promise<{ ok: boolean; errors: string[] }> {
  const sourceHash = sourceHashForText(args.sourceText);
  const segment: Segment = {
    id: sourceHash,
    type: "paragraph",
    content: args.sourceText,
    hash: sourceHash,
    translatable: true,
  };
  const quality = await validateDocTranslatePair(segment, args.approvedText, {
    glossaryHints: args.glossary.findTermHintsInText(args.sourceText, args.locale, {
      skipUiAbbreviations: true,
    }),
  });
  const scriptIssue = translationScriptIssue(args.approvedText, args.locale, args.sourceText);
  const forced = args.glossary.missingForcedTranslations(
    args.sourceText,
    args.approvedText,
    args.locale
  );
  const labels = filterAcknowledgedLabelIssues(
    args.glossary.missingLockedUiLabels(
      args.sourceText,
      args.approvedText,
      args.locale,
      args.relPath
    ),
    args.store,
    {
      locale: args.locale,
      relPath: args.relPath,
      sourceText: args.sourceText,
      chosenText: args.approvedText,
    }
  );
  const errors = [
    ...quality.errors,
    ...(scriptIssue ? [scriptIssue.message] : []),
    ...forced,
    ...labels.map((issue) => issue.message),
  ];
  return { ok: errors.length === 0, errors };
}

function requireIssue(snapshot: GlossaryReviewSnapshot, issueId: string): GlossaryReviewIssue {
  const issue = snapshot.issues.find((item) => item.id === issueId);
  if (!issue) {
    throw new Error(`Unknown or stale issue id: ${issueId}`);
  }
  return issue;
}

export function acknowledgeGlossaryReviewIssue(
  ctx: GlossaryReviewContext,
  args: {
    issueId: string;
    note?: string;
    expectedRevision?: number;
    dryRun?: boolean;
  }
): { store: GlossaryReviewStoreFile; decision: GlossaryReviewAcknowledgement } {
  const snapshot = buildGlossaryReviewSnapshot(ctx);
  const issue = requireIssue(snapshot, args.issueId);
  if (issue.status !== "open" && issue.status !== "acknowledged") {
    throw new Error(`Issue ${args.issueId} is ${issue.status} and cannot be acknowledged`);
  }
  if (!issue.term) {
    throw new Error(`Issue ${args.issueId} has no label to acknowledge`);
  }
  const storePath = glossaryReviewStorePath(ctx.configPath);
  const store = readGlossaryReviewStore(storePath);
  const decision: GlossaryReviewAcknowledgement = {
    id: glossaryReviewAckId({
      locale: issue.locale,
      relPath: issue.relPath,
      sourceHash: issue.sourceHash,
      term: issue.term,
    }),
    kind: "ack",
    locale: issue.locale,
    relPath: issue.relPath,
    sourceHash: issue.sourceHash,
    sourceText: issue.sourceText,
    chosenText: issue.chosenText,
    term: issue.term,
    expectedTranslation: issue.expectedTranslation,
    ...(args.note ? { note: args.note } : {}),
    updatedAt: new Date().toISOString(),
  };
  const next = upsertDecision(store, decision);
  if (args.dryRun) {
    return { store: next, decision };
  }
  return {
    store: writeGlossaryReviewStore(storePath, next, args.expectedRevision ?? store.revision),
    decision,
  };
}

export async function correctGlossaryReviewSegment(
  ctx: GlossaryReviewContext,
  args: {
    issueId?: string;
    locale?: string;
    relPath?: string;
    sourceHash?: string;
    approvedText: string;
    note?: string;
    expectedRevision?: number;
    dryRun?: boolean;
  }
): Promise<{
  store: GlossaryReviewStoreFile;
  decision: GlossaryReviewCorrection;
  errors: string[];
}> {
  const snapshot = buildGlossaryReviewSnapshot(ctx);
  let locale = args.locale;
  let relPath = args.relPath;
  let sourceHash = args.sourceHash;
  if (args.issueId) {
    const issue = snapshot.issues.find((item) => item.id === args.issueId);
    if (issue) {
      locale = issue.locale;
      relPath = issue.relPath;
      sourceHash = issue.sourceHash;
    } else {
      const existing = readGlossaryReviewStore(
        glossaryReviewStorePath(ctx.configPath)
      ).decisions.find((item) => item.id === args.issueId && item.kind === "fix");
      if (!existing || existing.kind !== "fix") {
        throw new Error(`Unknown or stale issue id: ${args.issueId}`);
      }
      locale = existing.locale;
      relPath = existing.relPath;
      sourceHash = existing.sourceHash;
    }
  }
  if (!locale || !relPath || !sourceHash) {
    throw new Error("Correction requires an issue id or locale, path, and source hash");
  }
  const source = collectSourceSegments(ctx.config, ctx.cwd).segments.find(
    (item) => item.relPath === posix(relPath!) && item.sourceHash === sourceHash
  );
  if (!source) {
    throw new Error(
      "Source segment is missing or changed; attach the correction explicitly after review"
    );
  }
  const sourceText = source.sourceText;
  const locales = ctx.config.targetLocales;
  const glossary = loadProjectGlossary(ctx.config, ctx.cwd, locales);
  const storePath = glossaryReviewStorePath(ctx.configPath);
  const store = readGlossaryReviewStore(storePath);
  const validation = await validateCorrectionText({
    sourceText,
    approvedText: args.approvedText,
    locale,
    relPath,
    glossary,
    store,
  });
  if (!validation.ok) {
    throw new Error(validation.errors.join("; "));
  }
  const decision: GlossaryReviewCorrection = {
    id: glossaryReviewFixId({ locale, relPath, sourceHash }),
    kind: "fix",
    locale,
    relPath: posix(relPath),
    sourceHash,
    sourceText,
    approvedText: args.approvedText,
    termExpectations: lockedExpectations(glossary, sourceText, locale, relPath),
    ...(args.note ? { note: args.note } : {}),
    updatedAt: new Date().toISOString(),
  };
  const next = upsertDecision(store, decision);
  if (args.dryRun) {
    return { store: next, decision, errors: [] };
  }
  const written = writeGlossaryReviewStore(
    storePath,
    next,
    args.expectedRevision ?? store.revision
  );
  return { store: written, decision, errors: [] };
}

export function attachGlossaryReviewDecision(
  ctx: GlossaryReviewContext,
  args: {
    id: string;
    relPath: string;
    locale?: string;
    sourceHash: string;
    expectedRevision?: number;
    dryRun?: boolean;
  }
): { store: GlossaryReviewStoreFile; decision: GlossaryReviewStoreFile["decisions"][number] } {
  const storePath = glossaryReviewStorePath(ctx.configPath);
  const store = readGlossaryReviewStore(storePath);
  const decision = store.decisions.find((item) => item.id === args.id);
  if (!decision) {
    throw new Error(`Unknown or stale id: ${args.id}`);
  }
  const locale = args.locale ?? decision.locale;
  const source = collectSourceSegments(ctx.config, ctx.cwd).segments.find(
    (item) => item.relPath === posix(args.relPath) && item.sourceHash === args.sourceHash
  );
  if (!source) {
    throw new Error(
      "Target source segment is missing; attach only after reviewing the current source"
    );
  }
  const nextDecision =
    decision.kind === "ack"
      ? {
          ...decision,
          id: glossaryReviewAckId({
            locale,
            relPath: posix(args.relPath),
            sourceHash: args.sourceHash,
            term: decision.term,
          }),
          locale,
          relPath: posix(args.relPath),
          sourceHash: args.sourceHash,
          sourceText: source.sourceText,
          updatedAt: new Date().toISOString(),
        }
      : {
          ...decision,
          id: glossaryReviewFixId({
            locale,
            relPath: posix(args.relPath),
            sourceHash: args.sourceHash,
          }),
          locale,
          relPath: posix(args.relPath),
          sourceHash: args.sourceHash,
          sourceText: source.sourceText,
          updatedAt: new Date().toISOString(),
        };
  const withoutOld = removeDecision(store, decision.id).store;
  const next = upsertDecision(withoutOld, nextDecision);
  if (args.dryRun) {
    return { store: next, decision: nextDecision };
  }
  return {
    store: writeGlossaryReviewStore(storePath, next, args.expectedRevision ?? store.revision),
    decision: nextDecision,
  };
}

export function undoGlossaryReviewDecision(
  ctx: GlossaryReviewContext,
  args: { id: string; expectedRevision?: number; dryRun?: boolean }
): { store: GlossaryReviewStoreFile; removed: boolean } {
  const storePath = glossaryReviewStorePath(ctx.configPath);
  const store = readGlossaryReviewStore(storePath);
  const snapshot = buildGlossaryReviewSnapshot(ctx);
  const known =
    store.decisions.some((item) => item.id === args.id) ||
    snapshot.issues.some((item) => item.id === args.id);
  if (!known) {
    throw new Error(`Unknown or stale id: ${args.id}`);
  }
  const decisionId =
    store.decisions.find((item) => item.id === args.id)?.id ??
    store.decisions.find((item) => {
      const issue = snapshot.issues.find((row) => row.id === args.id);
      if (!issue) {
        return false;
      }
      if (item.kind === "ack") {
        return (
          item.locale === issue.locale &&
          item.relPath === issue.relPath &&
          item.sourceHash === issue.sourceHash &&
          item.term === issue.term
        );
      }
      return (
        item.locale === issue.locale &&
        item.relPath === issue.relPath &&
        item.sourceHash === issue.sourceHash
      );
    })?.id;
  if (!decisionId) {
    throw new Error(`No saved decision for id: ${args.id}`);
  }
  const next = removeDecision(store, decisionId);
  if (args.dryRun) {
    return { store: next.store, removed: next.removed };
  }
  return {
    store: writeGlossaryReviewStore(storePath, next.store, args.expectedRevision ?? store.revision),
    removed: next.removed,
  };
}

export function auditGlossaryReview(ctx: GlossaryReviewContext): GlossaryReviewAuditResult {
  const store = readGlossaryReviewStore(glossaryReviewStorePath(ctx.configPath));
  const source = collectSourceSegments(ctx.config, ctx.cwd);
  const glossaryAvailable = glossaryLooksAvailable(ctx.config, ctx.cwd);
  const glossary = glossaryAvailable
    ? loadProjectGlossary(ctx.config, ctx.cwd, ctx.config.targetLocales)
    : null;
  const findings: GlossaryReviewAuditFinding[] = [];
  if (!source.complete) {
    for (const missing of source.missingFiles) {
      findings.push({
        id: missing,
        kind: "unavailable-input",
        locale: "",
        relPath: missing,
        detail: "Source file could not be read",
      });
    }
  }
  if (!glossary) {
    findings.push({
      id: "glossary",
      kind: "unavailable-input",
      locale: "",
      relPath: "",
      detail: "Glossary catalogs are unavailable",
    });
  }
  for (const decision of store.decisions) {
    const abs = path.join(ctx.cwd, decision.relPath);
    if (!fs.existsSync(abs)) {
      findings.push({
        id: decision.id,
        kind: "unavailable-input",
        locale: decision.locale,
        relPath: decision.relPath,
        detail: "Source file could not be read",
      });
      source.complete = false;
    }
  }
  const snapshot = buildGlossaryReviewSnapshot(ctx);
  for (const decision of snapshot.decisions) {
    if (decision.status === "unmatched") {
      findings.push({
        id: decision.id,
        kind: "unmatched-source",
        locale: decision.locale,
        relPath: decision.relPath,
        detail: decision.reason ?? "Source segment is missing or changed",
      });
    } else if (decision.status === "suspended") {
      findings.push({
        id: decision.id,
        kind: "changed-terms",
        locale: decision.locale,
        relPath: decision.relPath,
        detail: decision.reason ?? "A relevant glossary term changed",
      });
    } else if (decision.status === "pending-output") {
      findings.push({
        id: decision.id,
        kind: "pending-output",
        locale: decision.locale,
        relPath: decision.relPath,
        detail: decision.reason ?? "Saved correction is not yet in the translated document",
      });
    } else if (source.complete && glossary && decision.status === "active") {
      const match = findSourceSegment(source.segments, decision.relPath, decision.sourceHash);
      if (!match) {
        findings.push({
          id: decision.id,
          kind: "unused",
          locale: decision.locale,
          relPath: decision.relPath,
          detail: "Decision does not match any current source segment",
        });
      }
    }
  }
  return {
    complete: source.complete && glossaryAvailable,
    findings,
    missingFiles: source.missingFiles,
  };
}

export function previewGlossaryReviewPrune(ctx: GlossaryReviewContext): {
  complete: boolean;
  ids: string[];
  reason?: string;
} {
  const audit = auditGlossaryReview(ctx);
  if (!audit.complete) {
    return {
      complete: false,
      ids: [],
      reason: "Only a complete scan can mark a decision unused",
    };
  }
  const ids = audit.findings
    .filter((item) => item.kind === "unused" || item.kind === "unmatched-source")
    .map((item) => item.id);
  return { complete: true, ids };
}

export function pruneGlossaryReviewDecisions(
  ctx: GlossaryReviewContext,
  args: { confirm: boolean; expectedRevision?: number; dryRun?: boolean }
): { store: GlossaryReviewStoreFile; ids: string[] } {
  const preview = previewGlossaryReviewPrune(ctx);
  if (!preview.complete) {
    throw new Error(preview.reason ?? "Incomplete audit cannot prune decisions");
  }
  if (!args.confirm && !args.dryRun) {
    throw new Error("Prune requires --yes after reviewing the preview");
  }
  const storePath = glossaryReviewStorePath(ctx.configPath);
  const store = readGlossaryReviewStore(storePath);
  const next = {
    ...store,
    decisions: store.decisions.filter((item) => !preview.ids.includes(item.id)),
  };
  if (args.dryRun || !args.confirm) {
    return { store: next, ids: preview.ids };
  }
  return {
    store: writeGlossaryReviewStore(storePath, next, args.expectedRevision ?? store.revision),
    ids: preview.ids,
  };
}

export { glossaryReviewAckId, glossaryReviewFixId, glossaryReviewIssueId, glossaryReviewStorePath };
