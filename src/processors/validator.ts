import type { Heading, Root } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";
import type { Node } from "unist";
import { visit } from "unist-util-visit";
import type { Segment } from "../core/types.js";
import { imageAltTranslationErrors } from "../extractors/image-markdown.js";
import { listMarkerIndent } from "../extractors/markdown-segment-split.js";
import { collectPostRestorePlaceholderErrors } from "./placeholder-integrity.js";

export interface ValidationResult {
  valid: boolean;
  warnings: string[];
  errors: string[];
}

/** Markdown parser modules. Imported statically so the SEA bundle includes them. */
type MarkdownParserModules = {
  fromMarkdown: (value: string, options?: Record<string, unknown>) => Root;
  gfm: (options?: unknown) => unknown;
  gfmFromMarkdown: () => unknown[];
};

function loadMarkdownParser(): Promise<MarkdownParserModules> {
  return Promise.resolve({
    fromMarkdown: fromMarkdown as (value: string, options?: Record<string, unknown>) => Root,
    gfm: gfm as (options?: unknown) => unknown,
    gfmFromMarkdown: gfmFromMarkdown as () => unknown[],
  });
}

/** Structural counts derived from mdast (GFM). Used to compare source vs translated segment text. */
export interface MarkdownStructureStats {
  link: number;
  image: number;
  code: number;
  inlineCode: number;
  strong: number;
  emphasis: number;
  list: number;
  listItem: number;
  table: number;
  headingDepths: number[];
}

function emptyStats(): MarkdownStructureStats {
  return {
    link: 0,
    image: 0,
    code: 0,
    inlineCode: 0,
    strong: 0,
    emphasis: 0,
    list: 0,
    listItem: 0,
    table: 0,
    headingDepths: [],
  };
}

/** Dummy parent so mid-list fragments (indent ≥ 2) parse with the same nesting context. */
const DUMMY_LIST_PARENT = "- __ai_i18n_list_parent__\n";
const INDENTED_LIST_START_RE = /^\s{2,3}(?:[-*+]|\d+\.)\s/;

/** True when the first non-empty line is a list marker indented by 2–3 spaces. */
export function fragmentStartsWithIndentedList(md: string): boolean {
  const first = md.split(/\r?\n/).find((l) => l.trim().length > 0) ?? "";
  return INDENTED_LIST_START_RE.test(first);
}

function withDummyListParent(md: string): string {
  return `${DUMMY_LIST_PARENT}${md}`;
}

/** Indent of each list marker, in document order (used to catch hanging-indent drops). */
export function listMarkerIndentSequence(md: string): number[] {
  const out: number[] = [];
  for (const line of md.split(/\r?\n/)) {
    const indent = listMarkerIndent(line);
    if (indent !== null) {
      out.push(indent);
    }
  }
  return out;
}

/**
 * Texts actually fed to mdast for structure compare (dummy parent when the source
 * chunk starts mid-list). Used for logged counts; indent-sequence compare stays on
 * the raw strings so dropped hanging indent is still visible.
 */
export function markdownAstCompareInputs(
  sourceMd: string,
  translatedMd: string
): { source: string; translated: string } {
  if (fragmentStartsWithIndentedList(sourceMd)) {
    return { source: withDummyListParent(sourceMd), translated: withDummyListParent(translatedMd) };
  }
  return { source: sourceMd, translated: translatedMd };
}

export async function collectMarkdownStructure(md: string): Promise<MarkdownStructureStats> {
  const { fromMarkdown, gfm, gfmFromMarkdown } = await loadMarkdownParser();
  const tree = fromMarkdown(md, {
    extensions: [gfm()],
    mdastExtensions: gfmFromMarkdown(),
  });
  const stats = emptyStats();
  visit(tree, (node: Node) => {
    switch (node.type) {
      case "link":
        stats.link++;
        break;
      case "image":
        stats.image++;
        break;
      case "code":
        stats.code++;
        break;
      case "inlineCode":
        stats.inlineCode++;
        break;
      case "strong":
        stats.strong++;
        break;
      case "emphasis":
        stats.emphasis++;
        break;
      case "list":
        stats.list++;
        break;
      case "listItem":
        stats.listItem++;
        break;
      case "table":
        stats.table++;
        break;
      case "heading":
        stats.headingDepths.push((node as Heading).depth);
        break;
      default:
        break;
    }
  });
  return stats;
}

const STRUCT_KEYS = [
  "link",
  "image",
  "code",
  "inlineCode",
  "strong",
  "emphasis",
  "list",
  "listItem",
  "table",
] as const;

/** Compact one-line summary for FAILED/DEBUG translation logs. */
export function formatMarkdownStructureStats(
  stats: MarkdownStructureStats,
  indents?: number[]
): string {
  const indentPart = indents ? ` indents=[${indents.join(",")}]` : "";
  return (
    `list=${stats.list} listItem=${stats.listItem} inlineCode=${stats.inlineCode}` +
    ` strong=${stats.strong} emphasis=${stats.emphasis} link=${stats.link}` +
    ` image=${stats.image} code=${stats.code} table=${stats.table}` +
    ` headings=[${stats.headingDepths.join(",")}]${indentPart}`
  );
}

/** Unprotected source + restored translation + mdast counts the checker used. */
export interface TranslationCheckSnapshot {
  sourceText: string;
  restoredText: string;
  sourceAst: string;
  restoredAst: string;
}

export async function buildTranslationCheckSnapshot(
  sourceText: string,
  restoredText: string
): Promise<TranslationCheckSnapshot> {
  const inputs = markdownAstCompareInputs(sourceText, restoredText);
  const [sourceStats, restoredStats] = await Promise.all([
    collectMarkdownStructure(inputs.source),
    collectMarkdownStructure(inputs.translated),
  ]);
  return {
    sourceText,
    restoredText,
    sourceAst: formatMarkdownStructureStats(sourceStats, listMarkerIndentSequence(sourceText)),
    restoredAst: formatMarkdownStructureStats(
      restoredStats,
      listMarkerIndentSequence(restoredText)
    ),
  };
}

/**
 * Compare mdast structure between two Markdown strings (GFM). Returns human-readable error messages.
 */
export async function compareMarkdownAST(
  sourceMd: string,
  translatedMd: string
): Promise<string[]> {
  const sourceIndents = listMarkerIndentSequence(sourceMd);
  const translatedIndents = listMarkerIndentSequence(translatedMd);
  const indentsMatch = sourceIndents.join(",") === translatedIndents.join(",");

  const inputs = markdownAstCompareInputs(sourceMd, translatedMd);
  const a = await collectMarkdownStructure(inputs.source);
  const b = await collectMarkdownStructure(inputs.translated);
  const errors: string[] = [];
  for (const k of STRUCT_KEYS) {
    if (a[k] !== b[k]) {
      // Isolated mid-list chunks can differ in `list` node count even when
      // markers and indent are preserved; trust the indent sequence instead.
      if (k === "list" && indentsMatch) {
        continue;
      }
      errors.push(`AST mismatch: ${k} ${a[k]} → ${b[k]}`);
    }
  }
  if (!indentsMatch && (sourceIndents.length > 0 || translatedIndents.length > 0)) {
    errors.push(
      `AST mismatch: listMarkerIndent [${sourceIndents.join(",")}] → [${translatedIndents.join(",")}]`
    );
  }
  const aHead = a.headingDepths.join(",");
  const bHead = b.headingDepths.join(",");
  if (aHead !== bHead) {
    errors.push(`Heading depth sequence changed: [${aHead}] → [${bHead}]`);
  }
  return errors;
}

/** True when validation errors include an mdast structure count mismatch. */
export function errorsIncludeAstMismatch(errors: readonly string[]): boolean {
  return errors.some((e) => {
    const clean = e.replace(/\s*\(hash [^)]+\)\s*$/i, "").trim();
    return /^AST mismatch:/.test(clean);
  });
}

function shouldCompareMarkdownStructure(source: Segment): boolean {
  return (
    source.type === "paragraph" ||
    source.type === "heading" ||
    source.type === "admonition" ||
    source.type === "frontmatter-field"
  );
}

function collectImageAltValidationErrors(
  source: Segment,
  translatedAlt: string,
  hash: string,
  segmentIndex?: number
): string[] {
  if (source.type !== "image") {
    return [];
  }
  const loc = segmentIndex !== undefined ? ` at segment ${segmentIndex}` : "";
  return imageAltTranslationErrors(translatedAlt).map((msg) => `${msg}${loc} (hash ${hash})`);
}

const LENGTH_RATIO_MAX = 3;
/** Short headings can expand into a full UI phrase (`## Tray` → `## Zone de notification`). */
const LENGTH_RATIO_MAX_SHORT = 5;
const LENGTH_RATIO_SHORT_SOURCE = 25;
const LENGTH_RATIO_GLOSSARY_HINT =
  "If this is a false positive, add the source term and its translation to the glossary.";

/** Glossary row used to waive a length-ratio false positive on a cited label. */
export interface LengthRatioGlossaryHint {
  english: string;
  translation: string;
}

/** Optional glossary context for {@link validateDocTranslatePair}. */
export interface DocTranslatePairOptions {
  glossaryHints?: readonly LengthRatioGlossaryHint[];
}

/**
 * Minimum acceptable translated/source length ratio for a given source length.
 * Returns `null` when the check should be skipped (very short labels).
 * Short English copy compresses heavily in CJK (e.g. "Installation" → "安装").
 */
export function lengthRatioMin(sourceLength: number): number | null {
  const len = Math.max(1, sourceLength);
  if (len <= 5) {
    return null;
  }
  if (len < 25) {
    return 0.08;
  }
  if (len < 50) {
    return 0.12;
  }
  return 0.2;
}

/**
 * Maximum acceptable translated/source length ratio for a given source length.
 * Short source text uses a higher cap so a compact English heading can become a
 * longer locale UI phrase.
 */
export function lengthRatioMax(sourceLength: number): number {
  const len = Math.max(1, sourceLength);
  if (len < LENGTH_RATIO_SHORT_SOURCE) {
    return LENGTH_RATIO_MAX_SHORT;
  }
  return LENGTH_RATIO_MAX;
}

/** True when translated length is within expected bounds relative to source length. */
export function isAcceptableLengthRatio(sourceLength: number, translatedLength: number): boolean {
  const min = lengthRatioMin(sourceLength);
  if (min === null || translatedLength <= 0) {
    return true;
  }
  const ratio = translatedLength / Math.max(1, sourceLength);
  return ratio >= min && ratio <= lengthRatioMax(sourceLength);
}

function visibleGlossaryLabel(sourceText: string): string {
  const trimmed = sourceText.trim();
  const heading = /^(#{1,6})[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/.exec(trimmed);
  const raw = heading?.[2] ?? trimmed;
  const bold = /^\*\*(.+)\*\*$/.exec(raw);
  return (bold?.[1] ?? raw).trim();
}

/**
 * True when a short source label matches a glossary term and the translation
 * contains that term's catalog wording. Used to accept a length-ratio false positive.
 */
export function glossaryWaivesLengthRatio(
  sourceText: string,
  translatedText: string,
  hints: readonly LengthRatioGlossaryHint[] | undefined
): boolean {
  if (!hints || hints.length === 0) {
    return false;
  }
  const label = visibleGlossaryLabel(sourceText).toLowerCase();
  if (!label) {
    return false;
  }
  const translatedLower = translatedText.toLowerCase();
  return hints.some((hint) => {
    const english = hint.english.trim().toLowerCase();
    const translation = hint.translation.trim();
    if (!english || !translation || english !== label) {
      return false;
    }
    return translatedLower.includes(translation.toLowerCase());
  });
}

function lengthRatioError(
  sourceLength: number,
  translatedLength: number,
  hash: string,
  segmentIndex?: number
): string | null {
  if (!isAcceptableLengthRatio(sourceLength, translatedLength)) {
    const ratio = translatedLength / Math.max(1, sourceLength);
    const loc = segmentIndex !== undefined ? ` at segment ${segmentIndex}` : "";
    return `Unusual length ratio (${ratio.toFixed(2)})${loc}. ${LENGTH_RATIO_GLOSSARY_HINT} (hash ${hash})`;
  }
  return null;
}

/**
 * Compare translated segments to source: count, code-block integrity, mdast structure, length ratio.
 */
export async function validateTranslation(
  sourceSegments: Segment[],
  translatedSegments: Segment[]
): Promise<ValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (sourceSegments.length !== translatedSegments.length) {
    errors.push(`Segment count mismatch: ${sourceSegments.length} vs ${translatedSegments.length}`);
    return { valid: false, warnings, errors };
  }

  for (let i = 0; i < sourceSegments.length; i++) {
    const source = sourceSegments[i];
    const translated = translatedSegments[i];
    if (!source || !translated) {
      continue;
    }

    if (source.type === "code" && source.content !== translated.content) {
      errors.push(`Code block modified at segment ${i} (hash ${source.hash})`);
    }

    errors.push(...collectImageAltValidationErrors(source, translated.content, source.hash, i));

    if (shouldCompareMarkdownStructure(source)) {
      const astErrors = await compareMarkdownAST(source.content, translated.content);
      for (const msg of astErrors) {
        warnings.push(`${msg} at segment ${i} (hash ${source.hash})`);
      }
    }

    if (source.translatable && translated.content.length > 0) {
      const ratioErr = lengthRatioError(
        source.content.length,
        translated.content.length,
        source.hash,
        i
      );
      if (ratioErr) {
        warnings.push(ratioErr);
      }
    }

    if (source.type === "frontmatter") {
      if (
        source.content.startsWith("__I18N_FM_SHELL__") ||
        translated.content.startsWith("__I18N_FM_SHELL__")
      ) {
        if (source.content !== translated.content) {
          errors.push(`Front matter shell modified at segment ${i} (hash ${source.hash})`);
        }
      } else {
        const sourceFmKeys = source.content.match(/^[a-z_]+:/gm) || [];
        const translatedFmKeys = translated.content.match(/^[a-z_]+:/gm) || [];
        if (sourceFmKeys.length !== translatedFmKeys.length) {
          errors.push(`Front matter structure changed at segment ${i} (hash ${source.hash})`);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    warnings,
    errors,
  };
}

/**
 * Strict checks for markdown doc translation after placeholder restore: mdast structure matches source,
 * length ratio, frontmatter keys, HTML tag-kind sequence, and no unexpected leftover `{{...}}` markers.
 */
export async function validateDocTranslatePair(
  source: Segment,
  translatedText: string,
  options?: DocTranslatePairOptions
): Promise<{
  ok: boolean;
  errors: string[];
}> {
  const errors: string[] = [];

  if (source.type === "code" && source.content !== translatedText) {
    errors.push(`Code block modified (hash ${source.hash})`);
  }

  errors.push(...collectImageAltValidationErrors(source, translatedText, source.hash));

  if (shouldCompareMarkdownStructure(source)) {
    const astErrors = await compareMarkdownAST(source.content, translatedText);
    errors.push(...astErrors.map((e) => `${e} (hash ${source.hash})`));
  }

  if (source.translatable && translatedText.length > 0) {
    const ratioErr = lengthRatioError(source.content.length, translatedText.length, source.hash);
    if (
      ratioErr &&
      !glossaryWaivesLengthRatio(source.content, translatedText, options?.glossaryHints)
    ) {
      errors.push(ratioErr);
    }
  }

  if (source.type === "frontmatter") {
    if (source.content.startsWith("__I18N_FM_SHELL__")) {
      if (source.content !== translatedText) {
        errors.push(`Front matter shell modified (hash ${source.hash})`);
      }
    } else {
      const sourceFmKeys = source.content.match(/^[a-z_]+:/gm) || [];
      const translatedFmKeys = translatedText.match(/^[a-z_]+:/gm) || [];
      if (sourceFmKeys.length !== translatedFmKeys.length) {
        errors.push(`Front matter structure changed (hash ${source.hash})`);
      }
    }
  }

  errors.push(...collectPostRestorePlaceholderErrors(source.content, translatedText, source.hash));

  return { ok: errors.length === 0, errors };
}

/**
 * Placeholder checks for HTML, JSON, SVG, and catalog segments.
 * Markdown AST, length ratio, and frontmatter rules stay on {@link validateDocTranslatePair}.
 */
export function validatePlaceholderTranslatePair(
  source: Segment,
  translatedText: string,
  options?: { htmlTags?: boolean }
): { ok: boolean; errors: string[] } {
  const errors = collectPostRestorePlaceholderErrors(
    source.content,
    translatedText,
    source.hash,
    options
  );
  return { ok: errors.length === 0, errors };
}
