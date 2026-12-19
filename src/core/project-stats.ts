import fs from "fs";
import type { TranslationCache } from "./cache.js";
import { parseGlossaryCsv } from "../glossary/parse-glossary-csv.js";
import { normalizeLocale } from "./locale-utils.js";
import { pluralTranslatedLocaleHasContent } from "./plural-forms.js";
import { isPluralStringsEntry } from "./types.js";

export type UiStringsStats = {
  available: boolean;
  totalEntries: number;
  plainTotal: number;
  pluralTotal: number;
  plainByLocale: { locale: string; translated: number; missing: number }[];
  pluralByLocale: { locale: string; complete: number; incomplete: number }[];
  /**
   * Column order for the UI model × locale matrix. Target locales, plus `sourceLocale` when plural
   * groups exist or a model is already recorded for that locale (source-locale plural forms).
   */
  modelLocales: string[];
  byModel: { model: string; count: number }[];
  byModelLocale: { model: string; locale: string; count: number }[];
};

/**
 * Denominator for UI model×locale percentages.
 * `byModelLocale` counts each plain row and each plural group once, so the share is of the whole catalog.
 */
export function uiModelShareDenominator(ui: Pick<UiStringsStats, "totalEntries">): number {
  return ui.totalEntries;
}

export type GlossaryStats = {
  available: boolean;
  totalTerms: number;
  byLocale: { locale: string; count: number }[];
};

export type ProjectStatsPayload = {
  cache: ReturnType<TranslationCache["getDetailedStats"]>;
  uiStrings: UiStringsStats;
  glossary: GlossaryStats;
};

/**
 * Locales for plain-string coverage. The source locale is the `source` text itself, so it is not a
 * coverage row (that row would otherwise show every plain entry as missing).
 */
export function coverageLocales(sourceLocale: string, targetLocales: string[]): string[] {
  const source = normalizeLocale(sourceLocale);
  const seen = new Set<string>();
  const locales: string[] = [];
  for (const locale of targetLocales) {
    const key = normalizeLocale(locale);
    if (key === "" || key === source || seen.has(key)) {
      continue;
    }
    seen.add(key);
    locales.push(locale);
  }
  return locales;
}

/**
 * Locales for plural completeness. `translate-ui` generates cardinal forms for the source locale
 * as well as each target, so the source locale stays in this list.
 */
export function pluralCoverageLocales(sourceLocale: string, targetLocales: string[]): string[] {
  const targets = coverageLocales(sourceLocale, targetLocales);
  const source = normalizeLocale(sourceLocale);
  if (source === "") {
    return targets;
  }
  return [source, ...targets];
}

/**
 * Locales shown in the UI model × locale matrix. Plain coverage omits the source locale, but
 * source-locale plural forms record a model, so that column is included when there are plural
 * groups or an existing model count for the source locale.
 */
export function uiModelMatrixLocales(input: {
  sourceLocale: string;
  plainLocales: string[];
  pluralTotal: number;
  byModelLocale: { locale: string }[];
}): string[] {
  const source = normalizeLocale(input.sourceLocale);
  const plain = input.plainLocales;
  if (source === "" || plain.some((locale) => normalizeLocale(locale) === source)) {
    return plain;
  }
  const hasSourceModels = input.byModelLocale.some((row) => normalizeLocale(row.locale) === source);
  if (input.pluralTotal > 0 || hasSourceModels) {
    return [source, ...plain];
  }
  return plain;
}

function readUserGlossaryRows(glossaryPath: string): string[][] {
  const raw = fs.readFileSync(glossaryPath, "utf8");
  const records = parseGlossaryCsv(glossaryPath, raw);
  return records.map((r) => [
    r["Original language string"] ?? r["en"] ?? "",
    r["locale"] ?? "",
    r["Translation"] ?? r["translation"] ?? "",
    r["Force"] ?? r["force"] ?? "",
  ]);
}

/**
 * Aggregates documentation cache stats, strings.json UI stats, and glossary row counts — same payload as `GET /api/stats`.
 */
export function computeProjectStats(input: {
  cache: TranslationCache;
  stringsPath: string | null;
  glossaryPath: string | null;
  sourceLocale: string;
  targetLocales: string[];
}): ProjectStatsPayload {
  const cache = input.cache.getDetailedStats();
  const plainLocales = coverageLocales(input.sourceLocale, input.targetLocales);
  const pluralLocales = pluralCoverageLocales(input.sourceLocale, input.targetLocales);
  const { stringsPath, glossaryPath } = input;

  let uiStrings: UiStringsStats;
  if (stringsPath && fs.existsSync(stringsPath)) {
    const doc = JSON.parse(fs.readFileSync(stringsPath, "utf8")) as Record<
      string,
      Record<string, unknown>
    >;
    let plainTotal = 0;
    let pluralTotal = 0;
    for (const row of Object.values(doc)) {
      if (isPluralStringsEntry(row)) {
        pluralTotal++;
      } else {
        plainTotal++;
      }
    }
    const totalEntries = plainTotal + pluralTotal;

    const plainByLocale = plainLocales.map((locale) => {
      let translated = 0;
      for (const row of Object.values(doc)) {
        if (isPluralStringsEntry(row)) {
          continue;
        }
        const tr = (row.translated as Record<string, unknown> | undefined)?.[locale];
        if (typeof tr === "string" && tr.trim() !== "") {
          translated++;
        }
      }
      return {
        locale,
        translated,
        missing: plainTotal - translated,
      };
    });

    const pluralByLocale = pluralLocales.map((locale) => {
      let complete = 0;
      for (const row of Object.values(doc)) {
        if (!isPluralStringsEntry(row)) {
          continue;
        }
        const tr = (row.translated as Record<string, unknown> | undefined)?.[locale];
        if (pluralTranslatedLocaleHasContent(tr as Record<string, unknown> | undefined, locale)) {
          complete++;
        }
      }
      return {
        locale,
        complete,
        incomplete: pluralTotal - complete,
      };
    });

    const modelCounts = new Map<string, number>();
    const modelLocaleCounts = new Map<string, number>();
    const sourceKey = normalizeLocale(input.sourceLocale);
    for (const row of Object.values(doc)) {
      const models = row.models as Record<string, string> | undefined;
      if (models) {
        for (const [locale, model] of Object.entries(models)) {
          const m = model?.trim() ? model.trim() : "(unknown)";
          modelCounts.set(m, (modelCounts.get(m) ?? 0) + 1);
          const localeKey =
            sourceKey !== "" && normalizeLocale(locale) === sourceKey ? sourceKey : locale;
          const mlKey = `${m}\0${localeKey}`;
          modelLocaleCounts.set(mlKey, (modelLocaleCounts.get(mlKey) ?? 0) + 1);
        }
      }
    }
    const byModel = [...modelCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([model, count]) => ({ model, count }));

    const byModelLocale = [...modelLocaleCounts.entries()].map(([key, count]) => {
      const [model, locale] = key.split("\0");
      return { model, locale, count };
    });

    uiStrings = {
      available: true,
      totalEntries,
      plainTotal,
      pluralTotal,
      plainByLocale,
      pluralByLocale,
      modelLocales: uiModelMatrixLocales({
        sourceLocale: input.sourceLocale,
        plainLocales: plainByLocale.map((row) => row.locale),
        pluralTotal,
        byModelLocale,
      }),
      byModel,
      byModelLocale,
    };
  } else {
    uiStrings = {
      available: false,
      totalEntries: 0,
      plainTotal: 0,
      pluralTotal: 0,
      plainByLocale: [],
      pluralByLocale: [],
      modelLocales: [],
      byModel: [],
      byModelLocale: [],
    };
  }

  let glossary: GlossaryStats;
  if (glossaryPath && fs.existsSync(glossaryPath)) {
    const rows = readUserGlossaryRows(glossaryPath);
    const byLoc = new Map<string, number>();
    for (const row of rows) {
      const loc = row[1]?.trim() ? row[1].trim() : "(unknown)";
      byLoc.set(loc, (byLoc.get(loc) ?? 0) + 1);
    }
    const byLocale = [...byLoc.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([locale, count]) => ({ locale, count }));
    glossary = { available: true, totalTerms: rows.length, byLocale };
  } else {
    glossary = { available: false, totalTerms: 0, byLocale: [] };
  }

  return { cache, uiStrings, glossary };
}
