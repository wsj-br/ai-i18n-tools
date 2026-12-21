import type { CldrPluralForm, Segment } from "./types.js";
import { BatchTranslationError } from "./types.js";
import { pluralCategoryExamplesHint } from "./plural-forms.js";
import { effectiveScriptSubtag, englishScriptName } from "./locale-utils.js";
import {
  PROMPTS,
  type PromptStrings,
  type DocumentPromptStrings,
  type UIPromptStrings,
  type ProofreadUIPromptStrings,
} from "./prompts.js";
import {
  canonicalPlaceholderFamily,
  collectPlaceholderFamilies,
  extractUiPlaceholderTokens,
  type UiPlaceholderStyle,
} from "./ui-placeholders.js";
import {
  buildDocumentCoreRules,
  buildMarkdownExample,
  buildMarkdownPreservation,
  collectDocumentPlaceholderKinds,
} from "./document-placeholder-types.js";
import { sanitizePromptSupplementaryText } from "../glossary/translation-context.js";

export {
  buildDocumentCoreRules,
  buildMarkdownExample,
  buildMarkdownPreservation,
  collectDocumentPlaceholderKinds,
} from "./document-placeholder-types.js";

/**
 * Document translation prompts follow common batch / single-segment patterns for markdown, JSON message
 * bundles, and SVG text. Adjust here when prompt strategy changes.
 *
 * For **JSON** (locale bundle string segments from `.json` sources) and **SVG** text segments, context addenda are
 * appended so batch `<t id="N">` (and JSON batch) responses stay robust outside pure markdown.
 * Single-segment calls use plain segment text in the user message (see {@link buildDocumentSinglePrompt}).
 *
 * Prompt **content** lives in `prompts.ts`; this module handles assembly and parsing only.
 */
export type DocumentPromptContentType = "markdown" | "json" | "svg" | "html";
export type DocumentBatchResponseFormat = "xml-tags" | "json-array" | "json-object";

export type { PromptStrings, DocumentPromptStrings, UIPromptStrings, ProofreadUIPromptStrings };
export { PROMPTS };

// ── Backward-compatible exported constants (derived from JSON) ────────────

/**
 * Extra system-prompt guidance so models do not break CommonMark / GFM structure.
 * Fenced ``` / ~~~ blocks are not sent to the model (`DocumentSplitter` marks them non-translatable).
 * @see docs/OVERVIEW.md (document translation)
 */
export const MARKDOWN_PRESERVATION_RULES: string = PROMPTS.document.markdownPreservation;

/** Appended for JSON locale-bundle segments (batch `<t id="N">` response format). */
export const JSON_SEGMENT_CONTEXT_ADDENDUM: string = PROMPTS.document.jsonSegmentAddendum;

/** Appended for SVG <text>/<tspan>/<title> extracted segments. */
export const SVG_SEGMENT_CONTEXT_ADDENDUM: string = PROMPTS.document.svgSegmentAddendum;

// ── Builder options ───────────────────────────────────────────────────────

/** One cited UI label whose catalog translation was missing from a previous attempt. */
export interface DocumentLabelMissHint {
  term: string;
  translation: string;
}

export interface PromptBuilderOptions {
  sourceLanguageLabel: string;
  targetLanguageLabel: string;
  glossaryHints: string[];
  /** Target BCP-47 locale; when it has an effective script (e.g. `hi-Latn`, bare `hi` → Deva) a script directive is prepended. */
  targetLocale?: string;
  /** Project/feature context from `glossary.contextFiles`. */
  translationContext?: string;
  /** Locked-label misses from a previous attempt; appended to the single-segment prompt. */
  labelMissHints?: readonly DocumentLabelMissHint[];
}

// ── Shared helpers ────────────────────────────────────────────────────────

/**
 * Instance-specific PLACEHOLDERS constraint for plural Step 0 / Pass B user messages.
 * Lists every token in the original developer string, or states noun-only when none.
 */
export function buildPluralPlaceholderConstraint(
  originalLiteral: string,
  style: UiPlaceholderStyle = "default"
): string {
  const tokens = extractUiPlaceholderTokens(originalLiteral, style);
  if (style === "dotnet") {
    if (tokens.length === 0) {
      return (
        "PLACEHOLDERS in the original string: none. These would be .NET composite format items. " +
        "Noun-only inflection: do not insert {0} or any digit. Runtime count only selects the category."
      );
    }
    const listed = tokens.join(", ");
    return (
      "PLACEHOLDERS in the original string are .NET composite format items (a number, optional alignment, optional format, such as {0,-10:C}). " +
      'Copy each listed token character-for-character into EVERY category value, including "one". ' +
      "Copy doubled braces exactly: {{ and }} are literal braces, and {{GLS_N}} is a glossary token. " +
      `Do not add a format item that is not in this list: ${listed}`
    );
  }
  if (tokens.length === 0) {
    return (
      "PLACEHOLDERS in the original string: none. Noun-only inflection: do not insert {{count}}, {{n}}, %d, {0}, {count}, %(count)d, " +
      "or any digit. Runtime count only selects the category; a separate control may already show the number."
    );
  }
  const listed = tokens.join(", ");
  return (
    'PLACEHOLDERS in the original string (copy character-for-character into EVERY category value, including "one"; ' +
    `do not add any other {{…}} / {name} / %d / %(name)s / %{name} / {n} tokens; keep format specs): ${listed}`
  );
}

const PLURAL_FORM_ORDER: readonly CldrPluralForm[] = ["zero", "one", "two", "few", "many", "other"];

const RESTORE_OMITTED_PLACEHOLDER =
  "If a source-language form omitted a listed placeholder, still restore it from this list in every target category value.";

function placeholderSignature(text: string, style: UiPlaceholderStyle): string {
  return [...collectPlaceholderFamilies(text, style).keys()].sort().join("|");
}

/**
 * Pass B placeholder note. When every source form carries the same tokens as
 * the original, repeat the shared inventory. When they differ (a literal
 * number on "one", `{0}` only on "other"), list each form so the model does
 * not copy the plural token onto the singular.
 */
function buildPluralPassBPlaceholderConstraint(
  originalLiteral: string,
  sourceForms: Partial<Record<CldrPluralForm, string>>,
  style: UiPlaceholderStyle = "default"
): string {
  const present = PLURAL_FORM_ORDER.filter((form) => {
    const value = sourceForms[form];
    return typeof value === "string" && value.trim() !== "";
  });
  const signatures = new Set<string>([placeholderSignature(originalLiteral, style)]);
  for (const form of present) {
    signatures.add(placeholderSignature(sourceForms[form]!, style));
  }
  const shared = buildPluralPlaceholderConstraint(originalLiteral, style);
  if (signatures.size <= 1) {
    return `${shared}\n${RESTORE_OMITTED_PLACEHOLDER}`;
  }
  const originalFamilies = collectPlaceholderFamilies(originalLiteral, style);
  const lines = present.map((form) => {
    const text = sourceForms[form]!;
    const extras = extractUiPlaceholderTokens(text, style).filter(
      (token) => !originalFamilies.has(canonicalPlaceholderFamily(token, style))
    );
    if (extras.length === 0) {
      return `- ${form}: no placeholders beyond the original. Keep any literal number that this form already has.`;
    }
    return `- ${form}: also copy ${extras.join(", ")}`;
  });
  return [
    shared,
    RESTORE_OMITTED_PLACEHOLDER,
    'Source forms do not all use the same placeholders. Copy the extra tokens below only into the matching target category. A requested category with no source form (many, few, two, zero) follows "other", including its extra tokens.',
    ...lines,
    "Example of a string whose singular has no count placeholder (literal number) while the plural form has one. Keep that split:",
    '{"one":"Last synced {1} · 1 sample","other":"Last synced {1} · {0} samples"} → {"one":"Última sincronización {1} · 1 muestra","many":"Última sincronización {1} · {0} muestras","other":"Última sincronización {1} · {0} muestras"}',
  ].join("\n");
}

/** Nicer English names than `Intl` for common script codes used in directives. */
const SCRIPT_DIRECTIVE_NAME_OVERRIDES: Record<string, string> = {
  Hans: "Simplified Chinese (Han)",
  Hant: "Traditional Chinese (Han)",
  Hani: "Han (Chinese)",
  Jpan: "Japanese (Kanji, Hiragana, and/or Katakana — never romaji)",
  Kore: "Korean Hangul (never romanized Latin)",
  // Intl.DisplayNames often returns "Bangla"; models and CLDR also know "Bengali".
  Beng: "Bengali (Bangla)",
  // "Mongolian" alone is ambiguous (Mongolia mainly uses Cyrillic); be explicit about the vertical script.
  Mong: "traditional Mongolian vertical script (Mongolian Bichig), NOT Cyrillic",
};

/**
 * System-prompt script directive for a target locale, or `""` when the locale has no script subtag.
 * Latin/Roman targets (`*-Latn`) get the strong romanization rule; other scripts get a generic rule.
 */
export function targetScriptDirective(targetLocale: string | undefined): string {
  if (!targetLocale) {
    return "";
  }
  const script = effectiveScriptSubtag(targetLocale);
  if (!script) {
    return "";
  }
  const localeTag = targetLocale.trim();
  if (script === "Latn") {
    return PROMPTS.script.latinDirective.replace(/\{\{LOCALE\}\}/g, localeTag);
  }
  const name = SCRIPT_DIRECTIVE_NAME_OVERRIDES[script] ?? englishScriptName(script) ?? script;
  const base = PROMPTS.script.genericDirectiveTemplate
    .replace(/\{\{SCRIPT_NAME\}\}/g, name)
    .replace(/\{\{LOCALE\}\}/g, localeTag);
  if (script === "Hans") {
    return `${base}${PROMPTS.script.simplifiedHanClause}`;
  }
  if (script === "Hant") {
    return `${base}${PROMPTS.script.traditionalHanClause}`;
  }
  return base;
}

/** Prefix `block` with the target-locale script directive (and a blank line) when one applies. */
function withScriptDirective(block: string, targetLocale: string | undefined): string {
  const directive = targetScriptDirective(targetLocale);
  return directive ? `${directive}\n\n${block}` : block;
}

function buildGlossaryBlock(hints: string[], preamble?: string): string {
  const filtered = hints.filter((h) => h.trim().length > 0).sort((a, b) => a.localeCompare(b));
  if (filtered.length === 0) return "";
  const prefix = preamble ? `\n\n${preamble}` : "";
  return `${prefix}\n<glossary>\n${filtered.join("\n")}\n</glossary>\n`;
}

function buildTranslationContextBlock(context: string | undefined, preamble?: string): string {
  const text = sanitizePromptSupplementaryText(context ?? "").trim();
  if (!text) return "";
  const prefix = preamble ? `\n\n${preamble}` : "";
  return `${prefix}\n<translation-context>\n${text}\n</translation-context>\n`;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function unescapeXml(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Native-script UI-label clause for locales whose required script is not Latin. */
export function documentNativeScriptUiLabelClause(targetLocale: string | undefined): string {
  if (!targetLocale) {
    return "";
  }
  const script = effectiveScriptSubtag(targetLocale);
  if (!script || script === "Latn") {
    return "";
  }
  const name = SCRIPT_DIRECTIVE_NAME_OVERRIDES[script] ?? englishScriptName(script) ?? script;
  return PROMPTS.document.nativeScriptUiLabelClause.replace(/\{\{SCRIPT_NAME\}\}/g, name);
}

/** Repair block naming cited labels the previous translation omitted. */
export function formatDocumentLabelMissRetry(
  hints: readonly DocumentLabelMissHint[] | undefined
): string {
  if (!hints || hints.length === 0) {
    return "";
  }
  const lines = hints
    .filter((hint) => hint.term.trim().length > 0 && hint.translation.trim().length > 0)
    .map((hint) => `- "${hint.term}" → "${hint.translation}"`);
  if (lines.length === 0) {
    return "";
  }
  return `\n\n${PROMPTS.document.labelMissRetryPreamble}\n${lines.join("\n")}\n`;
}

/** Shared rules block for document batch/single prompts (all document types). */
function documentCoreRulesBlock(opts: PromptBuilderOptions, texts: readonly string[]): string {
  const kinds = collectDocumentPlaceholderKinds(texts);
  const nativeScriptLabels = documentNativeScriptUiLabelClause(opts.targetLocale);
  const nativeScriptBlock = nativeScriptLabels ? `\n\n${nativeScriptLabels}` : "";
  const block = `Translate from ${opts.sourceLanguageLabel} to ${opts.targetLanguageLabel}.

${PROMPTS.document.terminology}

${buildDocumentCoreRules(kinds)}${nativeScriptBlock}

${buildMarkdownPreservation(kinds)}`;
  return withScriptDirective(block, opts.targetLocale);
}

function contentTypeAddendum(contentType: DocumentPromptContentType): string {
  switch (contentType) {
    case "json":
      return PROMPTS.document.jsonSegmentAddendum;
    case "svg":
      return PROMPTS.document.svgSegmentAddendum;
    case "html":
      return PROMPTS.document.htmlSegmentAddendum;
    case "markdown":
      return "";
    default: {
      const _exhaustive: never = contentType;
      return _exhaustive;
    }
  }
}

// ── Document prompt builders ──────────────────────────────────────────────

export function buildDocumentBatchPrompt(
  segments: Segment[],
  opts: PromptBuilderOptions,
  contentType: DocumentPromptContentType = "markdown",
  responseFormat: DocumentBatchResponseFormat = "xml-tags"
): { systemPrompt: string; userContent: string } {
  const glossary = buildGlossaryBlock(opts.glossaryHints, PROMPTS.document.glossaryPreamble);
  const translationContext = buildTranslationContextBlock(
    opts.translationContext,
    PROMPTS.document.translationContextPreamble
  );
  const addendum = contentTypeAddendum(contentType);
  const segmentTexts = segments.map((s) => s.content);
  const rules = documentCoreRulesBlock(opts, segmentTexts);

  if (responseFormat === "json-array") {
    const userContent = JSON.stringify(segmentTexts, null, 2);
    const systemPrompt = `${rules}${addendum}

${PROMPTS.document.batchJsonArrayInstruction}${glossary}${translationContext}`;
    return { systemPrompt, userContent };
  }

  if (responseFormat === "json-object") {
    const payload: Record<string, string> = {};
    for (let i = 0; i < segments.length; i++) {
      payload[String(i)] = segments[i]?.content ?? "";
    }
    const userContent = JSON.stringify(payload, null, 2);
    const systemPrompt = `${rules}${addendum}

${PROMPTS.document.batchJsonObjectInstruction}${glossary}${translationContext}`;
    return { systemPrompt, userContent };
  }

  const segBlocks = segments
    .map((s, i) => `<seg id="${i}">${escapeXml(s.content)}</seg>`)
    .join("\n");
  const systemPrompt = `${rules}${addendum}

${PROMPTS.document.batchXmlInstruction}${glossary}${translationContext}`;
  const userContent = `<segments>
${segBlocks}
</segments>`;

  return { systemPrompt, userContent };
}

export function buildDocumentSinglePrompt(
  content: string,
  opts: PromptBuilderOptions,
  contentType: DocumentPromptContentType = "markdown"
): { systemPrompt: string; userContent: string } {
  const glossary = buildGlossaryBlock(opts.glossaryHints, PROMPTS.document.glossaryPreamble);
  const translationContext = buildTranslationContextBlock(
    opts.translationContext,
    PROMPTS.document.translationContextPreamble
  );
  const labelMissRetry = formatDocumentLabelMissRetry(opts.labelMissHints);
  const addendum = contentTypeAddendum(contentType);
  const outputHint = PROMPTS.document.singleSegmentOutputInstruction;
  const kinds = collectDocumentPlaceholderKinds([content]);
  const rules = documentCoreRulesBlock(opts, [content]);

  let systemPrompt: string;

  if (contentType === "markdown") {
    const example = buildMarkdownExample(opts.targetLanguageLabel, kinds);
    systemPrompt = `${rules}

${example}

---
${outputHint}${glossary}${translationContext}${labelMissRetry}`;
  } else {
    systemPrompt = `${rules}${addendum}

---
${outputHint}${glossary}${translationContext}${labelMissRetry}`;
  }

  const userContent = content;

  return { systemPrompt, userContent };
}

// ── UI prompt builder ─────────────────────────────────────────────────────

export function buildUIPromptMessages(
  texts: string[],
  opts: {
    sourceLanguageLabel: string;
    targetLanguageLabel: string;
    glossaryHints?: string[];
    /** Target BCP-47 locale; when it has an effective script (e.g. `hi-Latn`, bare `hi` → Deva) a script directive is prepended. */
    targetLocale?: string;
    translationContext?: string;
    placeholderStyle?: UiPlaceholderStyle;
  }
): { systemPrompt: string; userContent: string } {
  const dotnetNote =
    opts.placeholderStyle === "dotnet"
      ? "\n- Placeholders in these strings are .NET composite format items. Keep {0}, {1}, alignment ({0,-10}), and format specifiers ({0:C}) unchanged. {{ and }} are literal braces. A percent sign is literal text, not a printf placeholder. Do not invent {name} items.\n"
      : "";
  const systemBase = PROMPTS.ui.systemPrompt.join("\n") + dotnetNote;
  const jobBlock = PROMPTS.ui.translationJobLines
    .join("\n")
    .replace(/\{\{SOURCE_LANG\}\}/g, opts.sourceLanguageLabel)
    .replace(/\{\{TARGET_LANG\}\}/g, opts.targetLanguageLabel);
  const glossaryBlock = buildGlossaryBlock(opts.glossaryHints ?? [], PROMPTS.ui.glossaryPreamble);
  const translationContext = buildTranslationContextBlock(
    opts.translationContext,
    PROMPTS.ui.translationContextPreamble
  );

  const systemPrompt = withScriptDirective(
    `${systemBase}${jobBlock}${glossaryBlock}${translationContext}`,
    opts.targetLocale
  );
  const userContent = JSON.stringify(texts, null, 2);

  return { systemPrompt, userContent };
}

/** Step 0: fill `translated[sourceLocale]` cardinal forms from the original literal. */
export function buildPluralStep0Prompt(opts: {
  sourceLanguageLabel: string;
  originalLiteral: string;
  requiredForms: CldrPluralForm[];
  zeroDigit: boolean;
  glossaryHints?: string[];
  /** When set, appends an `Intl.PluralRules` sample-count line for this BCP-47 tag. */
  intlPluralLocaleTag?: string;
  /** Source BCP-47 locale; when it has an effective script, a script directive is prepended. */
  sourceLocale?: string;
  translationContext?: string;
  placeholderStyle?: UiPlaceholderStyle;
}): { systemPrompt: string; userContent: string } {
  const glossaryBlock = buildGlossaryBlock(
    opts.glossaryHints ?? [],
    PROMPTS.ui.glossaryPreamblePlural
  );
  const translationContext = buildTranslationContextBlock(
    opts.translationContext,
    PROMPTS.ui.translationContextPreamble
  );
  const formsList = opts.requiredForms.join(", ");
  const zeroNote = opts.zeroDigit
    ? 'For the "zero" category only, prefer the literal digit 0 where a quantity would appear when that matches the language; still copy every listed original placeholder into all other categories. Do not invent {{count}}.'
    : 'For the "zero" category, use natural zero-quantity phrasing for this language; still copy every listed original placeholder (do not invent {{count}}).';
  const intlHint =
    opts.intlPluralLocaleTag !== undefined && opts.intlPluralLocaleTag.trim() !== ""
      ? `\n${pluralCategoryExamplesHint(opts.intlPluralLocaleTag)}\n`
      : "";
  const placeholderConstraint = buildPluralPlaceholderConstraint(
    opts.originalLiteral,
    opts.placeholderStyle
  );

  const userContent = `Language — write every output string in this language: ${opts.sourceLanguageLabel}

Original UI string from source code (context):
${JSON.stringify(opts.originalLiteral)}

${placeholderConstraint}

Generate cardinal plural variants for exactly these categories: ${formsList}.
${zeroNote}
${intlHint}
Reply with ONLY one JSON object whose keys are exactly those category names (strings: zero, one, two, few, many, other as applicable) and whose values are the UI text for ${opts.sourceLanguageLabel}.`;

  return {
    systemPrompt: withScriptDirective(
      PROMPTS.ui.pluralFormsSystemPrompt.join("\n") + glossaryBlock + translationContext,
      opts.sourceLocale
    ),
    userContent,
  };
}

/** Pass B: translate source-locale plural object into target locale forms. */
export function buildPluralPassBPrompt(opts: {
  sourceLanguageLabel: string;
  targetLanguageLabel: string;
  sourceForms: Partial<Record<CldrPluralForm, string>>;
  requiredTargetForms: CldrPluralForm[];
  originalLiteral: string;
  glossaryHints?: string[];
  /** When set, appends an `Intl.PluralRules` sample-count line for the target BCP-47 tag. */
  intlPluralLocaleTag?: string;
  /** Target BCP-47 locale; when it has an effective script (e.g. `hi-Latn`, bare `hi` → Deva) a script directive is prepended. */
  targetLocale?: string;
  translationContext?: string;
  placeholderStyle?: UiPlaceholderStyle;
}): { systemPrompt: string; userContent: string } {
  const glossaryBlock = buildGlossaryBlock(
    opts.glossaryHints ?? [],
    PROMPTS.ui.glossaryPreamblePlural
  );
  const translationContext = buildTranslationContextBlock(
    opts.translationContext,
    PROMPTS.ui.translationContextPreamble
  );
  const intlHint =
    opts.intlPluralLocaleTag !== undefined && opts.intlPluralLocaleTag.trim() !== ""
      ? `\n${pluralCategoryExamplesHint(opts.intlPluralLocaleTag)}\n`
      : "";
  const placeholderConstraint = buildPluralPassBPlaceholderConstraint(
    opts.originalLiteral,
    opts.sourceForms,
    opts.placeholderStyle
  );

  const userContent = `Translate cardinal plural UI strings from ${opts.sourceLanguageLabel} to ${opts.targetLanguageLabel}.

Original developer string (context):
${JSON.stringify(opts.originalLiteral)}

${placeholderConstraint}

Source-language plural strings (JSON object):
${JSON.stringify(opts.sourceForms, null, 2)}

Produce translations for exactly these target categories: ${opts.requiredTargetForms.join(", ")}.
${intlHint}
Reply with ONLY one JSON object whose keys are exactly those category names and whose values are the translated UI strings in ${opts.targetLanguageLabel}.`;

  return {
    systemPrompt: withScriptDirective(
      PROMPTS.ui.pluralFormsSystemPrompt.join("\n") + glossaryBlock + translationContext,
      opts.targetLocale
    ),
    userContent,
  };
}

// ── Proofread-ui prompt ──────────────────────────────────────────────────

export function buildProofreadUIPromptMessages(
  texts: string[],
  opts: {
    languageLabel: string;
    glossaryHints?: string[];
    translationContext?: string;
  }
): { systemPrompt: string; userContent: string } {
  const glossaryBlock = buildGlossaryBlock(
    opts.glossaryHints ?? [],
    PROMPTS.proofreadUI.glossaryPreamble
  );
  const translationContext = buildTranslationContextBlock(
    opts.translationContext,
    PROMPTS.proofreadUI.translationContextPreamble
  );
  const localeLine = `\n\nLocale / language of the strings under review: ${opts.languageLabel}`;
  const systemPrompt =
    PROMPTS.proofreadUI.systemPrompt.join("\n") +
    localeLine +
    glossaryBlock +
    translationContext +
    "\n\n" +
    PROMPTS.proofreadUI.outputContract.trim();

  const userContent = JSON.stringify(texts, null, 2);

  return { systemPrompt, userContent };
}

// ── Response parsing: shared helpers ──────────────────────────────────────

/** Base class for prompt/response parse errors that carry the raw model output. */
export class PromptParseError extends Error {
  constructor(
    message: string,
    public readonly rawResponse: string
  ) {
    super(message);
    this.name = "PromptParseError";
  }
}

export class DocumentBatchJsonParseError extends PromptParseError {
  constructor(message: string, rawResponse: string) {
    super(message, rawResponse);
    this.name = "DocumentBatchJsonParseError";
  }
}

export class UIJsonArrayParseError extends PromptParseError {
  constructor(message: string, rawResponse: string) {
    super(message, rawResponse);
    this.name = "UIJsonArrayParseError";
  }
}

export class PluralFormsParseError extends PromptParseError {
  constructor(message: string, rawResponse: string) {
    super(message, rawResponse);
    this.name = "PluralFormsParseError";
  }
}

export class ProofreadUIJsonParseError extends PromptParseError {
  constructor(message: string, rawResponse: string) {
    super(message, rawResponse);
    this.name = "ProofreadUIJsonParseError";
  }
}

/**
 * A translation came back in the wrong writing system for the target locale's effective script
 * (e.g. Devanagari output for `hi-Latn`, or Arabic for bare `hi` / Devanagari). Carried through
 * the model-fallback loop like a parse failure so the next model gets a chance to honor the
 * script requirement.
 */
export class ScriptValidationError extends PromptParseError {
  /** UI batch index, set by the caller so failure logs can name the string. */
  segmentIndex?: number;
  /** Plural form label, set by the caller so failure logs can name the form. */
  segmentLabel?: string;

  constructor(
    message: string,
    rawResponse: string,
    public readonly offendingChars: string[]
  ) {
    super(message, rawResponse);
    this.name = "ScriptValidationError";
  }
}

/** One slot in a proofread-ui batch response (aligned with input string index). */
export interface ProofreadUISlotResult {
  issues: ProofreadUIIssue[];
}

export interface ProofreadUIIssue {
  severity: "error" | "warning";
  message: string;
  suggestedText?: string;
  /** Set when a model suggestion was dropped because it broke placeholders. */
  suggestionDroppedPlaceholderMismatch?: boolean;
}

function proofreadIssuesFromRow(rec: Record<string, unknown>): ProofreadUIIssue[] {
  const rawIssues = rec["issues"];
  const issues: ProofreadUIIssue[] = [];
  if (!Array.isArray(rawIssues)) {
    return issues;
  }
  for (const item of rawIssues) {
    if (item === null || typeof item !== "object" || Array.isArray(item)) {
      continue;
    }
    const o = item as Record<string, unknown>;
    const sevRaw = o["severity"];
    const msgRaw = o["message"];
    const sugRaw = o["suggestedText"];
    const severity =
      sevRaw === "warning" || sevRaw === "error"
        ? sevRaw
        : sevRaw === "warn"
          ? "warning"
          : "warning";
    const message = typeof msgRaw === "string" ? msgRaw.trim() : "";
    if (!message) {
      continue;
    }
    const suggestedText =
      typeof sugRaw === "string" && sugRaw.trim().length > 0 ? sugRaw : undefined;
    issues.push({ severity, message, suggestedText });
  }
  return issues;
}

function proofreadSlotIndex(rec: Record<string, unknown>): number | undefined {
  const raw = rec["index"];
  if (typeof raw === "number" && Number.isInteger(raw)) {
    return raw;
  }
  if (typeof raw === "string" && /^(0|[1-9]\d*)$/.test(raw.trim())) {
    return Number(raw.trim());
  }
  return undefined;
}

function isProofreadSlotObject(row: unknown): row is Record<string, unknown> {
  return row !== null && typeof row === "object" && !Array.isArray(row);
}

/**
 * Place slots by `"index"` when every returned object has a unique in-range index.
 * Otherwise a short or long array cannot be trusted: positional padding would attach
 * issues to the wrong strings.
 */
function alignProofreadSlots(
  parsed: unknown[],
  expectedLength: number
): { slots: ProofreadUISlotResult[]; reviewed: boolean[]; alignedByIndex: boolean } {
  const slots: ProofreadUISlotResult[] = Array.from({ length: expectedLength }, () => ({
    issues: [],
  }));
  const reviewed: boolean[] = Array.from({ length: expectedLength }, () => false);
  const objects = parsed.filter(isProofreadSlotObject);
  const indexed: Array<{ index: number; issues: ProofreadUIIssue[] }> = [];
  const seen = new Set<number>();
  let indexesUnique = true;
  for (const rec of objects) {
    const index = proofreadSlotIndex(rec);
    if (index === undefined || index < 0 || index >= expectedLength || seen.has(index)) {
      indexesUnique = false;
      break;
    }
    seen.add(index);
    indexed.push({ index, issues: proofreadIssuesFromRow(rec) });
  }
  const alignedByIndex = objects.length > 0 && objects.length === parsed.length && indexesUnique;
  if (!alignedByIndex) {
    return { slots, reviewed, alignedByIndex: false };
  }
  for (const row of indexed) {
    slots[row.index] = { issues: row.issues };
    reviewed[row.index] = true;
  }
  return { slots, reviewed, alignedByIndex: true };
}

/**
 * Parse JSON array from model: `[ { "index": 0, "issues": [...] }, ... ]` with length `expectedLength`.
 * A short or long array is applied only when every object has a unique in-range `index`.
 * Otherwise no slot is treated as reviewed (callers must not pad by position).
 */
export function parseProofreadUIBatchResponse(
  content: string,
  expectedLength: number
): { slots: ProofreadUISlotResult[]; lengthWarning: string | null; reviewed: boolean[] } {
  const cleaned = cleanJsonResponse(content);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    throw new ProofreadUIJsonParseError(
      `proofread-ui batch: invalid JSON (${e instanceof Error ? e.message : String(e)})`,
      content
    );
  }
  if (!Array.isArray(parsed)) {
    throw new ProofreadUIJsonParseError(
      "proofread-ui batch: response is not a JSON array",
      content
    );
  }

  if (parsed.length !== expectedLength) {
    const aligned = alignProofreadSlots(parsed, expectedLength);
    if (aligned.alignedByIndex) {
      return {
        slots: aligned.slots,
        reviewed: aligned.reviewed,
        lengthWarning: `proofread-ui batch: expected ${expectedLength} slot objects, got ${parsed.length} (applied by index; missing slots were not reviewed)`,
      };
    }
    return {
      slots: Array.from({ length: expectedLength }, () => ({ issues: [] })),
      reviewed: Array.from({ length: expectedLength }, () => false),
      lengthWarning: `proofread-ui batch: expected ${expectedLength} slot objects, got ${parsed.length} (response could not be aligned; no strings from this batch were reviewed)`,
    };
  }

  const aligned = alignProofreadSlots(parsed, expectedLength);
  if (aligned.alignedByIndex && aligned.reviewed.every(Boolean)) {
    return { slots: aligned.slots, reviewed: aligned.reviewed, lengthWarning: null };
  }

  const slots: ProofreadUISlotResult[] = [];
  const reviewed: boolean[] = [];
  let lengthWarning: string | null = null;
  for (let i = 0; i < expectedLength; i++) {
    const row = parsed[i];
    if (!isProofreadSlotObject(row)) {
      lengthWarning =
        lengthWarning ??
        `proofread-ui batch: slot ${i} is not a JSON object (that string was not reviewed)`;
      slots.push({ issues: [] });
      reviewed.push(false);
      continue;
    }
    slots.push({ issues: proofreadIssuesFromRow(row) });
    reviewed.push(true);
  }
  return { slots, reviewed, lengthWarning };
}

function cleanJsonResponse(content: string): string {
  return content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

// ── XML batch parser ──────────────────────────────────────────────────────

export function parseBatchTranslationResponse(
  response: string,
  segmentCount: number,
  rawResponse: string
): Map<number, string> {
  const regex = /<t\s+id="(\d+)"[^>]*>\s*([\s\S]*?)\s*<\/t>/g;
  const byIndex = new Map<number, string>();
  let match;

  while ((match = regex.exec(response)) !== null) {
    const id = parseInt(match[1], 10);
    const rawContent = match[2].trim();
    byIndex.set(id, unescapeXml(rawContent));
  }

  if (byIndex.size !== segmentCount) {
    throw new BatchTranslationError(segmentCount, byIndex.size, rawResponse);
  }

  for (let i = 0; i < segmentCount; i++) {
    if (byIndex.get(i) === undefined) {
      throw new BatchTranslationError(segmentCount, byIndex.size, rawResponse);
    }
  }

  return byIndex;
}

// ── JSON batch parsers (unified) ──────────────────────────────────────────

export function parseBatchJsonArrayResponse(
  content: string,
  expectedLength: number
): Map<number, string> {
  const cleaned = cleanJsonResponse(content);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    throw new DocumentBatchJsonParseError(
      `Document batch (json-array): invalid JSON (${e instanceof Error ? e.message : String(e)})`,
      content
    );
  }
  if (!Array.isArray(parsed)) {
    throw new DocumentBatchJsonParseError(
      "Document batch (json-array): response is not a JSON array",
      content
    );
  }
  if (parsed.length !== expectedLength) {
    throw new BatchTranslationError(expectedLength, parsed.length, content);
  }
  const out = new Map<number, string>();
  for (let i = 0; i < expectedLength; i++) {
    out.set(i, String(parsed[i]));
  }
  return out;
}

export function parseBatchJsonObjectResponse(
  content: string,
  expectedLength: number
): Map<number, string> {
  const cleaned = cleanJsonResponse(content);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    throw new DocumentBatchJsonParseError(
      `Document batch (json-object): invalid JSON (${e instanceof Error ? e.message : String(e)})`,
      content
    );
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new DocumentBatchJsonParseError(
      "Document batch (json-object): response is not a JSON object",
      content
    );
  }
  const record = parsed as Record<string, unknown>;
  const out = new Map<number, string>();
  for (let i = 0; i < expectedLength; i++) {
    const key = String(i);
    if (!(key in record)) {
      throw new BatchTranslationError(expectedLength, out.size, content);
    }
    out.set(i, String(record[key]));
  }
  return out;
}

// ── UI JSON array parser ──────────────────────────────────────────────────

export function parseUIJsonArrayResponse(content: string, expectedLength: number): string[] {
  const cleaned = cleanJsonResponse(content);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    throw new UIJsonArrayParseError(
      `UI batch: invalid JSON (${e instanceof Error ? e.message : String(e)})`,
      content
    );
  }
  if (!Array.isArray(parsed)) {
    throw new UIJsonArrayParseError("UI batch: response is not a JSON array", content);
  }
  if (parsed.length !== expectedLength) {
    throw new UIJsonArrayParseError(
      `UI batch: expected ${expectedLength} strings, got ${parsed.length}`,
      content
    );
  }
  return parsed.map((x) => String(x));
}

/** Parse JSON object `{ one: "…", other: "…" }` for cardinal plural batches. */
export function parsePluralFormsJsonResponse(
  content: string,
  requiredForms: CldrPluralForm[]
): Record<CldrPluralForm, string> {
  const cleaned = cleanJsonResponse(content);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    throw new PluralFormsParseError(
      `Plural forms: invalid JSON (${e instanceof Error ? e.message : String(e)})`,
      content
    );
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new PluralFormsParseError("Plural forms: response is not a JSON object", content);
  }
  const record = parsed as Record<string, unknown>;
  const out = {} as Record<CldrPluralForm, string>;
  for (const f of requiredForms) {
    const v = record[f];
    if (v === undefined || typeof v !== "string") {
      throw new PluralFormsParseError(`Plural forms: missing or invalid key "${f}"`, content);
    }
    out[f] = v;
  }
  return out;
}
