/**
 * Cardinal plurals for the tool's own UI.
 *
 * `translate-ui` writes each plural group into the flat bundle as `<hash>_original`
 * (the English source) plus `<hash>_<form>` for every CLDR category that locale needs.
 * Plain strings stay keyed by the English source. This module resolves a
 * `{ plurals: true, count }` call from those suffixed keys without i18next.
 */

const UI_PLURAL_FORMS = ["zero", "one", "two", "few", "many", "other"] as const;

export type UiPluralForm = (typeof UI_PLURAL_FORMS)[number];

export type UiPluralForms = Partial<Record<UiPluralForm, string>>;

/** Values accepted by the self-i18n `t()`. `plurals` and `zeroDigit` are tooling flags. */
export type UiMessageVars = Record<string, string | number | boolean | undefined>;

const ORIGINAL_KEY = /^([0-9a-f]{8})_original$/;
const PLACEHOLDER = /\{\{\s*([\w.]+)\s*\}\}/g;

function isUiPluralForm(value: string): value is UiPluralForm {
  return (UI_PLURAL_FORMS as readonly string[]).includes(value);
}

/** English source → CLDR forms, read from a flat locale bundle. */
export function indexUiPluralForms(bundle: Record<string, string>): Map<string, UiPluralForms> {
  const index = new Map<string, UiPluralForms>();
  for (const [key, source] of Object.entries(bundle)) {
    const match = ORIGINAL_KEY.exec(key);
    if (!match || source.length === 0) {
      continue;
    }
    const id = match[1]!;
    const forms: UiPluralForms = {};
    for (const form of UI_PLURAL_FORMS) {
      const text = bundle[`${id}_${form}`];
      if (typeof text === "string" && text.length > 0) {
        forms[form] = text;
      }
    }
    index.set(source, forms);
  }
  return index;
}

function finiteNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return undefined;
}

function placeholderNames(message: string): string[] {
  const names: string[] = [];
  for (const match of message.matchAll(PLACEHOLDER)) {
    const name = match[1];
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/**
 * Number that selects the plural form. `count` wins, then `n`. A message with
 * one other placeholder copies that number, matching `wrapT`.
 */
export function pluralAxisCount(source: string, vars: UiMessageVars): number {
  const fromCount = finiteNumber(vars.count);
  if (fromCount !== undefined) {
    return fromCount;
  }
  const fromN = finiteNumber(vars.n);
  if (fromN !== undefined) {
    return fromN;
  }
  const names = placeholderNames(source);
  if (names.length === 1) {
    const only = names[0]!;
    if (only !== "count" && only !== "n") {
      const injected = finiteNumber(vars[only]);
      if (injected !== undefined) {
        return injected;
      }
    }
  }
  return 0;
}

/** CLDR category for `count` in `locale`. Unknown categories become `other`. */
export function selectUiPluralForm(locale: string, count: number): UiPluralForm {
  const n = Number.isFinite(count) ? count : 0;
  let rules: Intl.PluralRules;
  try {
    rules = new Intl.PluralRules(locale);
  } catch {
    rules = new Intl.PluralRules("en");
  }
  const selected = rules.select(n);
  return isUiPluralForm(selected) ? selected : "other";
}

/**
 * Plural text for `source`, or the source itself when this bundle has no forms.
 * A missing category uses `other`.
 */
export function resolveUiPluralText(
  source: string,
  vars: UiMessageVars,
  locale: string,
  formsBySource: Map<string, UiPluralForms>
): string {
  const forms = formsBySource.get(source) ?? formsBySource.get(source.trim());
  if (!forms) {
    return source;
  }
  const form = selectUiPluralForm(locale, pluralAxisCount(source, vars));
  return forms[form] ?? forms.other ?? source;
}
