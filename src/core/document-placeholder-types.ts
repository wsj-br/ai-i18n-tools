/**
 * Classify `{{…}}` tokens present in protected document text so prompts
 * only advertise types the model will actually see.
 */

/**
 * Single-line, non-nested `{{…}}` spans. Broader than ASCII identifiers so
 * invented glossary wrappers (`{{Configuración}}`, `{{not configured}}`) and
 * source-owned forms (`{{.Config.Image}}`) are visible to classification and
 * integrity checks. Nested object literals do not match.
 */
const DOUBLE_BRACE_SPAN_RE = /\{\{([^{}\r\n]*)\}\}/g;

/**
 * Inner text of a real interpolation / glossary wrapper does not contain HTML
 * tags or inline-code ticks. A span that does is unpaired literal braces, such as
 * a `<code v-pre>{{</code>` opener followed later by a closing-brace code span.
 */
const MARKUP_IN_BRACE_INNER_RE = /[<>`]/;

/** JSX attribute assignment immediately before a `{{…}}` span. */
const JSX_ATTR_ASSIGN_RE = /(?:^|[\s<])[A-Za-z_][A-Za-z0-9_:-]*\s*=\s*$/;

const JXA_APPENDIX_RE = /\|\|\s*JXA\d+:/i;

/**
 * End-exclusive index of a bounded `{{…}}` token starting at `start`, or -1.
 * An unmatched opener stops at a nested `{{`, a backtick, HTML markup, a newline,
 * or a lone `}`, so it cannot swallow a later code span or interpolation.
 */
export function findBoundedBraceTokenEnd(text: string, start: number): number {
  if (text[start] !== "{" || text[start + 1] !== "{") {
    return -1;
  }
  let i = start + 2;
  while (i < text.length - 1) {
    const ch = text[i]!;
    if (ch === "`" || ch === "\n" || ch === "\r" || ch === "{" || ch === "<" || ch === ">") {
      return -1;
    }
    if (ch === "}") {
      if (text[i + 1] === "}") {
        return i + 2;
      }
      return -1;
    }
    i++;
  }
  return -1;
}

/** True when `index` sits inside an unclosed `<…>` tag on the same scan. */
export function isInsideMarkupTag(text: string, index: number): boolean {
  const before = text.slice(0, index);
  return before.lastIndexOf("<") > before.lastIndexOf(">");
}

/**
 * True when `{{inner}}` is a JSX attribute object literal (`style={{whiteSpace: 'nowrap'}}`,
 * `config={{ label: "Hola" }}`, empty `{{}}`, or a spread), not an interpolation token.
 * Invented shorthand such as `style={{Configuración}}` is not skipped.
 * The exemption applies only inside a real tag, so prose such as `value={{ns:key}}` stays a token.
 */
function isJsxAttributeObjectLiteral(text: string, matchIndex: number, inner: string): boolean {
  if (!isInsideMarkupTag(text, matchIndex)) {
    return false;
  }
  const prefix = text.slice(0, matchIndex);
  if (!JSX_ATTR_ASSIGN_RE.test(prefix)) {
    return false;
  }
  const trimmed = inner.trim();
  return trimmed === "" || trimmed.includes(":") || trimmed.includes("...");
}

/**
 * Extract single-line non-nested `{{…}}` tokens in source order.
 * Returns the full matched spellings (including braces and any inner whitespace).
 * Skips JSX attribute object literals so preserved props are not treated as tokens.
 * Skips spans whose inner text contains HTML or backticks, so a literal `{{`
 * is not paired with a later `}}` across restored markup.
 */
export function extractDocumentBraceTokens(text: string): string[] {
  const out: string[] = [];
  DOUBLE_BRACE_SPAN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = DOUBLE_BRACE_SPAN_RE.exec(text)) !== null) {
    const inner = m[1] ?? "";
    if (isJsxAttributeObjectLiteral(text, m.index, inner)) {
      continue;
    }
    if (MARKUP_IN_BRACE_INNER_RE.test(inner)) {
      continue;
    }
    out.push(m[0]!);
  }
  return out;
}

export const EMPHASIS_PLACEHOLDER_KINDS = ["IT", "IU", "SE", "SU", "ST"] as const;
export const STRUCTURAL_PLACEHOLDER_KINDS = [
  "HTM",
  "ADM_OPEN",
  "ADM_END",
  "ADM_TCLOSE",
  "CDF",
] as const;
export const NUMBERED_CONTENT_PLACEHOLDER_KINDS = [
  "URL",
  "ILC",
  "BLD",
  "GLS",
  "MDX",
  "JXA",
  "ANC",
  "HDG",
] as const;

const EMPHASIS_SET = new Set<string>(EMPHASIS_PLACEHOLDER_KINDS);
const STRUCTURAL_SET = new Set<string>(STRUCTURAL_PLACEHOLDER_KINDS);
const NUMBERED_CONTENT_SET = new Set<string>(NUMBERED_CONTENT_PLACEHOLDER_KINDS);
const NUMBERED_PREFIXES = [...STRUCTURAL_PLACEHOLDER_KINDS, ...NUMBERED_CONTENT_PLACEHOLDER_KINDS];

/** Official internal kinds plus `AUTHOR` (e.g. `{{count}}`) and `JXA_APPENDIX`. */
export type DocumentPlaceholderKind =
  | (typeof EMPHASIS_PLACEHOLDER_KINDS)[number]
  | (typeof STRUCTURAL_PLACEHOLDER_KINDS)[number]
  | (typeof NUMBERED_CONTENT_PLACEHOLDER_KINDS)[number]
  | "AUTHOR"
  | "JXA_APPENDIX";

export function isEmphasisPlaceholderKind(kind: string): boolean {
  return EMPHASIS_SET.has(kind);
}

export function isStructuralPlaceholderKind(kind: string): boolean {
  return STRUCTURAL_SET.has(kind);
}

export function isNumberedContentPlaceholderKind(kind: string): boolean {
  return NUMBERED_CONTENT_SET.has(kind);
}

function classifyIdentInner(inner: string): DocumentPlaceholderKind {
  const upper = inner.toUpperCase();
  if (EMPHASIS_SET.has(upper)) {
    return upper as (typeof EMPHASIS_PLACEHOLDER_KINDS)[number];
  }
  for (const prefix of NUMBERED_PREFIXES) {
    const re = new RegExp(`^${prefix}[-_]?\\d+$`, "i");
    if (re.test(inner)) {
      return prefix;
    }
  }
  return "AUTHOR";
}

/**
 * Union of official / author `{{…}}` kinds (and JXA appendix markers) across `texts`.
 */
export function collectDocumentPlaceholderKinds(
  texts: readonly string[]
): Set<DocumentPlaceholderKind> {
  const kinds = new Set<DocumentPlaceholderKind>();
  for (const text of texts) {
    for (const token of extractDocumentBraceTokens(text)) {
      kinds.add(classifyIdentInner(token.slice(2, -2).trim()));
    }
    if (JXA_APPENDIX_RE.test(text)) {
      kinds.add("JXA");
      kinds.add("JXA_APPENDIX");
    }
  }
  return kinds;
}

function officialKinds(kinds: Set<DocumentPlaceholderKind>): DocumentPlaceholderKind[] {
  return [...kinds].filter((k) => k !== "AUTHOR" && k !== "JXA_APPENDIX");
}

function numberedTokenLabel(kind: string): string {
  return `{{${kind}_N}}`;
}

function emphasisTokenLabel(kind: string): string {
  return `{{${kind}}}`;
}

/**
 * Document `coreRules` mentioning only placeholder types present in this request.
 * When none are present, the model is told not to emit any `{{…}}` tokens.
 */
export function buildDocumentCoreRules(kinds: Set<DocumentPlaceholderKind>): string {
  const official = officialKinds(kinds);
  const numbered = official.filter((k) => !isEmphasisPlaceholderKind(k));
  const emphasis = official.filter((k) => isEmphasisPlaceholderKind(k));
  const structural = official.filter((k) => isStructuralPlaceholderKind(k));
  const contentNumbered = official.filter((k) => isNumberedContentPlaceholderKind(k));

  const parts: string[] = [
    "Rules: Keep headers (###), variables, URLs, line breaks, markdown formatting, placeholders {{X}} unchanged.",
  ];

  if (official.length === 0) {
    parts.push(
      "This input has no internal {{…}} placeholders. Do not emit any {{…}} tokens; glossary target words are plain text, not wrapped in {{…}}."
    );
    if (kinds.has("AUTHOR")) {
      parts.push(
        "Copy each author interpolation ({{name}} style) character-for-character; do not invent new {{…}} tokens."
      );
    }
  } else {
    const preserveList = [
      ...numbered.map(numberedTokenLabel),
      ...emphasis.map(emphasisTokenLabel),
    ].join(", ");
    const numberedNote = numbered.length
      ? " (for numbered tokens, N is any non-negative integer; copy the full token character-for-character)"
      : "";
    parts.push(`Preserve exactly (do not translate or alter): ${preserveList}${numberedNote}.`);
    parts.push(
      "Copy each placeholder character-for-character; do not change underscores, hyphens, or digits inside {{...}} tokens."
    );
    parts.push(
      "Use every {{…}} token from the input exactly once; do not reuse, drop, or renumber tokens."
    );
    if (structural.length > 0) {
      parts.push(
        `Keep structural tokens (${structural.map(numberedTokenLabel).join(", ")}) in the same relative order.`
      );
    }
    if (contentNumbered.length > 0 || emphasis.length > 0) {
      const contentBits: string[] = [];
      if (contentNumbered.length > 0) {
        contentBits.push(
          `Content tokens (${contentNumbered.map(numberedTokenLabel).join(", ")}, and similar)`
        );
      }
      if (emphasis.length > 0) {
        contentBits.push(`emphasis markers ${emphasis.map(emphasisTokenLabel).join(", ")}`);
      }
      parts.push(
        `${contentBits.join(" and ")} may move with natural word order, but each id / type’s count must still match.`
      );
    }
    parts.push(
      "Do not invent new {{…}} tokens; glossary target words are plain text, not wrapped in {{…}}."
    );
    if (structural.length > 0) {
      parts.push(
        "Keep structural-token order even when the target language is written right-to-left (placeholders are markup, not prose)."
      );
    }
  }

  if (kinds.has("JXA") || kinds.has("JXA_APPENDIX")) {
    parts.push(
      "Some segments end with appendix lines `||JXA_N: …||` (one or more): preserve each marker’s index N and closing `||`; translate only the human-readable text between the colon and the closing `||`."
    );
  }
  parts.push("YAML front matter is not translated (omitted from segments).");
  if (kinds.has("ADM_OPEN")) {
    parts.push(
      "Admonition lines only mask the directive prefix (for example `:::note `); translate any title text that appears after {{ADM_OPEN_N}} on the same line."
    );
  }
  parts.push(
    "If a <glossary> block appears below, use each suggested target wording when the source cites that term as a UI label: a heading that is the label, a bold or inline-code span whose text is that label, or a line that is only that label. A longer heading that merely contains the term is prose: translate it grammatically, and do not leave the English label in that heading. Change only capitalization so the label fits the sentence. Title case inside a sentence is ordinary prose: translate it grammatically, and you may inflect and reorder (for example a Hindi oblique form). Do not copy the dictionary form into a sentence when grammar requires a different form. Inline code is restored verbatim, so a real UI label inside backticks stays in the source language unless the source markup is changed. Do not add **bold** or *italic* the source does not have. If a <translation-context> block appears, use it to choose accurate product meaning and register; it does not override glossary mappings or forced terms. Maintain coherence for all other phrasing."
  );
  return parts.join(" ");
}

/**
 * Markdown-structure prompt: mention `{{ILC_N}}` / `{{BLD_N}}` only when those tokens are present.
 */
export function buildMarkdownPreservation(kinds: Set<DocumentPlaceholderKind>): string {
  const head =
    "Markdown structure: Preserve heading levels (#\u2013######), list markers and indentation, blockquotes (>), horizontal rules, and meaningful line breaks.";
  const tokenBits: string[] = [];
  if (kinds.has("CDF")) {
    tokenBits.push("Fenced code blocks are sent as {{CDF_N}}");
  }
  if (kinds.has("ILC")) {
    tokenBits.push("Inline `` `code` `` is sent as {{ILC_N}}");
  }
  if (kinds.has("BLD")) {
    tokenBits.push("bold+code **`code`** as {{BLD_N}}");
  }
  const tokenClause =
    tokenBits.length > 0 ? ` ${tokenBits.join("; ")} \u2014 copy those tokens exactly.` : "";
  const rest =
    " Keep **bold** and *italic* intact with balanced delimiters. Every **bold** span in the source must have a corresponding **bold** span in the translation \u2014 even when the bolded word translates to a short conjunction, particle, suffix, or single word in the target language; never remove bold to simplify the sentence. Do not add **bold** or *italic* the source does not have. In [visible text](url), ![alt](path), and HTML like <img \u2026> / <a \u2026>, translate only the visible link text or alt; keep URLs, paths, angle-bracket links, and attribute names unchanged. Preserve GFM pipe tables (| cells |).";
  return `${head}${tokenClause}${rest}`;
}

/**
 * Single-segment markdown example. Only include a `{{…}}` token that appears in this request.
 */
export function buildMarkdownExample(
  targetLang: string,
  kinds: Set<DocumentPlaceholderKind>
): string {
  let bodyInput: string;
  let bodyOutput: string;
  if (kinds.has("HTM")) {
    bodyInput = "Body line with `CODE` and {{HTM_0}}.";
    bodyOutput = "[Translated body line with `CODE` and {{HTM_0}}.]";
  } else if (kinds.has("ILC")) {
    bodyInput = "Body line with {{ILC_0}}.";
    bodyOutput = "[Translated body line with {{ILC_0}}.]";
  } else {
    bodyInput = "Body line with `CODE`.";
    bodyOutput = "[Translated body line with `CODE`.]";
  }
  return `Example (same structure in ${targetLang}):
Input:
### Section title
${bodyInput}

Output:
### [Translated section title]
${bodyOutput}`;
}
