/**
 * Isolate source text that looks like an internal `{{…}}` marker before masking,
 * then put the author's spelling back after every generated marker is restored.
 *
 * Without this, a documented `{{URL_0}}` inside inline code collides with the
 * URL placeholder of the same spelling and restore rewrites the code span.
 */

const EMPHASIS_KINDS = ["SE", "SU", "IT", "IU", "ST"] as const;

const NUMBERED_PREFIXES = [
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

const RESERVED_INNER_RE = new RegExp(
  `^(?:LIT_)?(?:(?:${NUMBERED_PREFIXES.join("|")})[-_]?\\d+|${EMPHASIS_KINDS.join("|")})$`,
  "i"
);

const BOUNDED_BRACE_RE = /\{\{([^{}\r\n]*)\}\}/g;

export interface QuarantinedBraceLiterals {
  text: string;
  literals: string[];
}

/** True when `inner` (without braces) is an official generated marker spelling. */
export function isReservedBraceLiteralInner(inner: string): boolean {
  return RESERVED_INNER_RE.test(inner.trim());
}

/**
 * Canonical spelling for a generated marker, or null when the token is author-owned.
 * Hyphens, surrounding inner whitespace, and case fold to the restorer's expected form.
 */
export function canonicalGeneratedBraceToken(token: string): string | null {
  const m = /^\{\{\s*([A-Za-z_][A-Za-z0-9_-]*)\s*\}\}$/.exec(token);
  if (!m?.[1] || !isReservedBraceLiteralInner(m[1])) {
    return null;
  }
  const inner = m[1];
  const upper = inner.toUpperCase();
  if ((EMPHASIS_KINDS as readonly string[]).includes(upper)) {
    return `{{${upper}}}`;
  }
  const litEmphasis = /^LIT_(SE|SU|IT|IU|ST)$/i.exec(inner);
  if (litEmphasis?.[1]) {
    return `{{LIT_${litEmphasis[1].toUpperCase()}}}`;
  }
  for (const prefix of NUMBERED_PREFIXES) {
    const re = new RegExp(`^${prefix}[-_]?(\\d+)$`, "i");
    const nm = re.exec(inner);
    if (nm?.[1]) {
      return `{{${prefix}_${nm[1]}}}`;
    }
  }
  return null;
}

/**
 * Rewrite generated aliases (`{{ URL_0 }}`, `{{URL-0}}`, `{{url_0}}`) to the
 * spelling restorers consume. Author interpolations keep their original spelling.
 */
export function canonicalizeGeneratedBraceTokens(text: string): string {
  return text.replace(BOUNDED_BRACE_RE, (token) => canonicalGeneratedBraceToken(token) ?? token);
}

/**
 * Replace reserved-looking source tokens with `{{SRCLIT_N}}` so later maskers
 * cannot reuse those spellings. Already-quarantined `{{SRCLIT_N}}` tokens stay put.
 */
export function quarantineReservedBraceLiterals(
  text: string,
  options?: { includeGlossary?: boolean }
): QuarantinedBraceLiterals {
  const includeGlossary = options?.includeGlossary !== false;
  const literals: string[] = [];
  const next = text.replace(BOUNDED_BRACE_RE, (token, inner: string) => {
    const trimmed = inner.trim();
    if (/^SRCLIT[-_]?\d+$/i.test(trimmed)) {
      return token;
    }
    if (!includeGlossary && /^GLS[-_]?\d+$/i.test(trimmed)) {
      return token;
    }
    if (!isReservedBraceLiteralInner(trimmed)) {
      return token;
    }
    const idx = literals.length;
    literals.push(token);
    return `{{SRCLIT_${idx}}}`;
  });
  return { text: next, literals };
}

/** Expand `{{SRCLIT_N}}` back to the author's original reserved-looking spelling. */
export function restoreReservedBraceLiterals(text: string, literals: readonly string[]): string {
  if (literals.length === 0) {
    return text;
  }
  let out = text;
  for (let i = 0; i < literals.length; i++) {
    out = out.split(`{{SRCLIT_${i}}}`).join(literals[i]!);
  }
  return out;
}
