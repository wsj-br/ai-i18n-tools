/**
 * Post-protect / post-restore integrity checks for document translation placeholders.
 *
 * Layer A (pre-restore): model output must keep the same multiset of `{{…}}`
 * tokens; structural tokens (`{{HTM_N}}`, `{{ADM_*}}`) must keep their ordered
 * subsequence. Content tokens (`{{ILC_N}}`, `{{URL_N}}`, `{{SE}}`, …) may move with
 * natural word order — restore maps them by id / occurrence.
 * Layer B (post-restore): restored HTML tag kinds must match the source, and any
 * leftover `{{…}}` must already have existed in the unprotected source.
 */

import { extractDocumentBraceTokens } from "../core/document-placeholder-types.js";
import { protectHtmlTags } from "./html-tag-placeholders.js";
import { canonicalGeneratedBraceToken } from "./reserved-brace-literals.js";

/** Leftover JSX-attribute appendix line markers (not `{{IDENT}}` form). */
const JXA_APPENDIX_LEAK_RE = /\|\|\s*JXA\d+:/i;

const EMPHASIS_TOKENS = new Set(["IT", "IU", "SE", "SU", "ST"]);

/** Numbered internal prefixes; hyphen vs underscore are equivalent for sequence compare. */
const NUMBERED_INTERNAL_PREFIXES = [
  "ADM_OPEN",
  "ADM_END",
  "ADM_TCLOSE",
  "CDF",
  "HTM",
  "GLS",
  "MDX",
  "JXA",
  "URL",
  "BLD",
  "ILC",
  "ANC",
  "HDG",
  "SRCLIT",
] as const;

/**
 * Extract `{{…}}` tokens in storage/logical order (not visual bidi order).
 * Returns the full matched token spellings (including braces and any inner whitespace).
 * Includes non-ASCII and spaced glossary wrappers so invented `{{Configuración}}`
 * tokens are rejected after restore.
 */
export function extractIdentTokens(text: string): string[] {
  return extractDocumentBraceTokens(text);
}

/**
 * Normalize a token spelling for sequence comparison:
 * - generated markers: strip inner whitespace, unify `-` vs `_`, uppercase the prefix
 * - emphasis tokens compared case-insensitively as their canonical form
 * - author interpolations keep the exact source spelling, including inner whitespace
 */
export function normalizeIdentTokenForSequence(token: string): string {
  const generated = canonicalGeneratedBraceToken(token);
  if (generated) {
    return generated;
  }
  return token;
}

function sequenceKey(token: string): string {
  return normalizeIdentTokenForSequence(token);
}

function countByToken(tokens: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const t of tokens) {
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return counts;
}

/**
 * Structural tokens whose relative order must stay fixed (open/close nesting).
 * Content placeholders (`{{ILC_N}}`, `{{URL_N}}`, `{{BLD_N}}`, …) restore by id and may
 * move with natural word order as long as each id appears exactly once.
 */
const ORDER_SENSITIVE_PREFIXES = ["HTM", "ADM_OPEN", "ADM_END", "ADM_TCLOSE", "CDF"] as const;

function isOrderSensitiveToken(normalizedToken: string): boolean {
  const m = /^\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}$/.exec(normalizedToken);
  if (!m?.[1]) {
    return false;
  }
  const inner = m[1];
  for (const prefix of ORDER_SENSITIVE_PREFIXES) {
    if (inner === prefix) {
      return true;
    }
    if (new RegExp(`^${prefix}_(\\d+)$`).test(inner)) {
      return true;
    }
  }
  return false;
}

function compareTokenMultisets(expected: string[], actual: string[]): string | null {
  if (expected.length !== actual.length) {
    return `Translation placeholder inventory mismatch: expected ${expected.length} {{…}} token(s), got ${actual.length}`;
  }
  const expectedCounts = countByToken(expected);
  const actualCounts = countByToken(actual);
  for (const [token, expCount] of expectedCounts) {
    const actCount = actualCounts.get(token) ?? 0;
    if (actCount !== expCount) {
      return `Translation placeholder inventory mismatch: expected ${expCount} ${token} token(s), got ${actCount}`;
    }
  }
  for (const [token, actCount] of actualCounts) {
    if (!expectedCounts.has(token)) {
      return `Translation placeholder inventory mismatch: expected 0 ${token} token(s), got ${actCount}`;
    }
  }
  return null;
}

/**
 * Compare IDENT integrity (logical order).
 *
 * - Same multiset of all `{{IDENT}}` tokens (each id / emphasis type the right number of times).
 * - Structural tokens (`{{HTM_N}}`, `{{ADM_*_N}}`) must keep the same ordered subsequence
 *   (open/close nesting). Content tokens (`{{ILC_N}}`, `{{URL_N}}`, `{{SE}}`, …) may move
 *   with natural word order — restore maps them by id / occurrence, not by absolute position.
 *
 * Returns an error message or null.
 */
export function compareIdentTokenSequences(
  expectedProtectedText: string,
  modelOutput: string
): string | null {
  const expected = extractIdentTokens(expectedProtectedText).map(sequenceKey);
  const actual = extractIdentTokens(modelOutput).map(sequenceKey);

  const multisetErr = compareTokenMultisets(expected, actual);
  if (multisetErr) {
    return multisetErr;
  }

  const expectedStructural = expected.filter(isOrderSensitiveToken);
  const actualStructural = actual.filter(isOrderSensitiveToken);
  for (let i = 0; i < expectedStructural.length; i++) {
    if (expectedStructural[i] !== actualStructural[i]) {
      return `Structural placeholder order mismatch at index ${i} (expected ${expectedStructural[i]}, got ${actualStructural[i]})`;
    }
  }
  return null;
}

/**
 * Build the protected text string that was (or would be) sent to the model for sequence compare.
 */
export function protectedTextForSequenceCompare(state: {
  text: string;
  jsxAttributeText?: string;
}): string {
  if (state.jsxAttributeText) {
    return `${state.text}\n${state.jsxAttributeText}`;
  }
  return state.text;
}

/**
 * Pre-restore check: model output IDENT sequence must match protected source.
 */
export function collectPreRestorePlaceholderErrors(
  protectedState:
    { text: string; jsxAttributeText?: string; jsxAttributeMap?: string[] } | undefined,
  modelOutput: string,
  sourceHash?: string
): string[] {
  if (!protectedState) {
    return [];
  }
  const suffix = sourceHash ? ` (hash ${sourceHash})` : "";
  const errors: string[] = [];
  const expected = protectedTextForSequenceCompare(protectedState);
  const err = compareIdentTokenSequences(expected, modelOutput);
  if (err) {
    errors.push(`${err}${suffix}`);
  }
  const appendixCount = protectedState.jsxAttributeMap?.length ?? 0;
  if (appendixCount > 0 || protectedState.jsxAttributeText) {
    for (const appendixErr of collectJsxAppendixErrors(
      appendixCount || countJsxAppendixEntries(protectedState.jsxAttributeText ?? ""),
      modelOutput
    )) {
      errors.push(`${appendixErr}${suffix}`);
    }
  }
  return errors;
}

const JXA_APPENDIX_ENTRY_RE = /\|\|JXA(\d+):\s*(.*?)\|\|/gs;

function countJsxAppendixEntries(appendixText: string): number {
  const ids = new Set<number>();
  JXA_APPENDIX_ENTRY_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = JXA_APPENDIX_ENTRY_RE.exec(appendixText)) !== null) {
    ids.add(Number.parseInt(match[1]!, 10));
  }
  return ids.size;
}

/**
 * Each JSX appendix id must appear once, with a payload that does not contain `||`.
 */
export function collectJsxAppendixErrors(expectedCount: number, modelOutput: string): string[] {
  if (expectedCount <= 0) {
    return [];
  }
  const seen = new Map<number, number>();
  JXA_APPENDIX_ENTRY_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  const errors: string[] = [];
  while ((match = JXA_APPENDIX_ENTRY_RE.exec(modelOutput)) !== null) {
    const idx = Number.parseInt(match[1]!, 10);
    seen.set(idx, (seen.get(idx) ?? 0) + 1);
    if ((match[2] ?? "").includes("||")) {
      errors.push(`JSX attribute appendix ${idx} payload is malformed`);
    }
  }
  for (let i = 0; i < expectedCount; i++) {
    const count = seen.get(i) ?? 0;
    if (count !== 1) {
      errors.push(`JSX attribute appendix ${i} missing or duplicated`);
    }
  }
  for (const idx of seen.keys()) {
    if (idx < 0 || idx >= expectedCount) {
      errors.push(`JSX attribute appendix ${idx} is not in the source map`);
    }
  }
  return errors;
}

/** Fingerprint for one HTML tag map entry: kind + lowercased tag name (attrs ignored). */
export function htmlTagKindFingerprint(tag: string): string {
  const trimmed = tag.trim();
  if (trimmed.startsWith("<!--")) {
    return "comment";
  }
  const close = /^<\/\s*([A-Za-z][A-Za-z0-9]*)\s*>$/i.exec(trimmed);
  if (close?.[1]) {
    return `close:${close[1].toLowerCase()}`;
  }
  const selfClosing = /^<\s*([A-Za-z][A-Za-z0-9]*)\b[^>]*\/\s*>$/i.exec(trimmed);
  if (selfClosing?.[1]) {
    return `self:${selfClosing[1].toLowerCase()}`;
  }
  const open = /^<\s*([A-Za-z][A-Za-z0-9]*)\b[^>]*>$/i.exec(trimmed);
  if (open?.[1]) {
    return `open:${open[1].toLowerCase()}`;
  }
  return `raw:${trimmed.toLowerCase()}`;
}

/**
 * Compare HTML tag-kind sequences after restore. Returns error or null.
 */
export function compareHtmlTagKindSequences(
  sourceText: string,
  restoredText: string
): string | null {
  const sourceMap = protectHtmlTags(sourceText).htmlTagMap.map(htmlTagKindFingerprint);
  const restoredMap = protectHtmlTags(restoredText).htmlTagMap.map(htmlTagKindFingerprint);
  if (sourceMap.length !== restoredMap.length) {
    return `HTML tag placeholders reused or dropped: expected ${sourceMap.length} HTML tag(s), got ${restoredMap.length}`;
  }
  for (let i = 0; i < sourceMap.length; i++) {
    if (sourceMap[i] !== restoredMap[i]) {
      return `HTML tag placeholders reused or dropped: tag kind mismatch at index ${i} (expected ${sourceMap[i]}, got ${restoredMap[i]})`;
    }
  }
  return null;
}

/**
 * After restore, every `{{…}}` in the output must already exist in the unprotected source.
 * Also flags leftover `||JXA…:` appendix markers.
 */
export function collectUnexpectedIdentErrors(
  unprotectedSource: string,
  restoredText: string
): string[] {
  const errors: string[] = [];
  if (JXA_APPENDIX_LEAK_RE.test(restoredText)) {
    errors.push("Internal translation placeholder leaked in output");
  }

  const sourceTokens = extractIdentTokens(unprotectedSource);
  const restoredTokens = extractIdentTokens(restoredText);
  const sourceCounts = countByToken(sourceTokens);
  const restoredCounts = countByToken(restoredTokens);
  const seenUnexpected = new Set<string>();
  for (const token of restoredTokens) {
    if (sourceCounts.has(token)) {
      continue;
    }
    if (seenUnexpected.has(token)) {
      continue;
    }
    seenUnexpected.add(token);
    // Official leftovers use the legacy leak message so summarizeQualityError stays stable.
    if (isOfficialInternalTokenSpelling(token)) {
      errors.push("Internal translation placeholder leaked in output");
    } else {
      errors.push(`Unexpected {{…}} token in translation: ${token}`);
    }
  }
  for (const [token, expected] of sourceCounts) {
    const actual = restoredCounts.get(token) ?? 0;
    if (actual !== expected) {
      errors.push(`Source {{…}} token count changed: expected ${expected} ${token}, got ${actual}`);
    }
  }
  return errors;
}

function isOfficialInternalTokenSpelling(token: string): boolean {
  const m = /^\{\{\s*([A-Za-z_][A-Za-z0-9_-]*)\s*\}\}$/.exec(token);
  if (!m?.[1]) {
    return false;
  }
  const inner = m[1];
  const upper = inner.toUpperCase();
  if (EMPHASIS_TOKENS.has(upper)) {
    return true;
  }
  for (const prefix of NUMBERED_INTERNAL_PREFIXES) {
    const re = new RegExp(`^${prefix}[-_]?\\d+$`, "i");
    if (re.test(inner)) {
      return true;
    }
  }
  return false;
}

/**
 * Post-restore integrity checks for validateDocTranslatePair.
 */
export function collectPostRestorePlaceholderErrors(
  unprotectedSource: string,
  restoredText: string,
  sourceHash?: string,
  options?: { htmlTags?: boolean }
): string[] {
  const suffix = sourceHash ? ` (hash ${sourceHash})` : "";
  const errors: string[] = [];

  if (options?.htmlTags !== false) {
    const tagErr = compareHtmlTagKindSequences(unprotectedSource, restoredText);
    if (tagErr) {
      errors.push(`${tagErr}${suffix}`);
    }
  }

  for (const e of collectUnexpectedIdentErrors(unprotectedSource, restoredText)) {
    errors.push(`${e}${suffix}`);
  }

  return errors;
}
