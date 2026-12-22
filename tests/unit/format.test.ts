import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MODELS_TRY_ORDER_LOG_INDENT,
  MODELS_TRY_ORDER_LOG_WIDTH,
  colorEnabled,
  formatPhaseLine,
  localeModelRowsForRun,
  outcomeFromCounts,
  printDetail,
  printError,
  printHeading,
  printWarn,
  stripDecorativeLogPrefix,
  wrapCommaSeparatedListForWidth,
} from "../../src/cli/format.js";
import { stripAnsi } from "../../src/utils/logger.js";

describe("wrapCommaSeparatedListForWidth", () => {
  it("wraps at comma boundaries within width budgets", () => {
    // Mirrors the production first-line budget: total width minus the localized prefix length
    // (English `"Models (try in order): "` is 23 chars).
    const prefixLength = "Models (try in order): ".length;
    const models = [
      "google/gemini-2.5-flash",
      "meta-llama/llama-3.3-70b-instruct",
      "openai/gpt-4o-mini",
      "google/gemma-4-26b-a4b-it",
      "~anthropic/claude-haiku-latest",
      "z-ai/glm-5.2",
      "google/gemini-3.5-flash",
      "~anthropic/claude-sonnet-latest",
    ];
    const joined = models.join(", ");
    const parts = wrapCommaSeparatedListForWidth(
      joined,
      MODELS_TRY_ORDER_LOG_WIDTH - prefixLength,
      MODELS_TRY_ORDER_LOG_WIDTH - MODELS_TRY_ORDER_LOG_INDENT.length
    );
    expect(parts.length).toBeGreaterThanOrEqual(2);
    const firstMax = MODELS_TRY_ORDER_LOG_WIDTH - prefixLength;
    const contMax = MODELS_TRY_ORDER_LOG_WIDTH - MODELS_TRY_ORDER_LOG_INDENT.length;
    parts.forEach((p, i) => {
      expect(p.length).toBeLessThanOrEqual(i === 0 ? firstMax : contMax);
    });
    expect(parts.join(", ")).toBe(joined);
  });

  it("returns a single line when content fits", () => {
    const t = "a, b";
    const parts = wrapCommaSeparatedListForWidth(t, 80, 80);
    expect(parts).toEqual([t]);
  });
});

describe("localeModelRowsForRun", () => {
  it("returns only locales in the run that have configured models", () => {
    const map = new Map<string, string[]>([
      ["zh-Hans", ["a", "b"]],
      ["de", ["c"]],
      ["fr", []],
    ]);
    const rows = localeModelRowsForRun(map, ["zh-Hans", "de", "es"]);
    expect(rows).toEqual([
      { locale: "zh-Hans", models: ["a", "b"] },
      { locale: "de", models: ["c"] },
    ]);
  });
});

describe("human CLI log style", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("strips decorative emoji prefixes and keeps indent", () => {
    expect(stripDecorativeLogPrefix("✅ Extracted 3 strings")).toBe("Extracted 3 strings");
    expect(stripDecorativeLogPrefix("  ⚠️  path missing")).toBe("  path missing");
    expect(stripDecorativeLogPrefix("📊 Cache statistics")).toBe("Cache statistics");
  });

  it("indents a detail line when asked", () => {
    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((msg?: unknown) => {
      logs.push(stripAnsi(String(msg ?? "")));
    });
    printDetail("Stale rows:", "162", "  ");
    expect(logs[0]).toBe("  Stale rows: 162");
  });

  it("prints sentence-case headings without decorative prefixes", () => {
    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((msg?: unknown) => {
      logs.push(String(msg ?? ""));
    });
    printHeading("🌐 Translating 2 files");
    expect(stripAnsi(logs[0] ?? "")).toBe("Translating 2 files");
    expect(logs[0]).not.toContain("___");
  });

  it("labels warnings and errors with text rather than glyphs", () => {
    const warnings: string[] = [];
    const errors: string[] = [];
    vi.spyOn(console, "warn").mockImplementation((msg?: unknown) => {
      warnings.push(stripAnsi(String(msg ?? "")));
    });
    vi.spyOn(console, "error").mockImplementation((msg?: unknown) => {
      errors.push(stripAnsi(String(msg ?? "")));
    });
    printWarn("⚠️  glossary truncated");
    printError("❌ extract failed");
    expect(warnings[0]).toBe("Warning: glossary truncated");
    expect(errors[0]).toBe("Error: extract failed");
  });

  it("keeps phase wording readable without color", () => {
    expect(
      formatPhaseLine({
        outcome: "upToDate",
        title: "Docs: README",
        counts: { checked: 9, total: 9, processed: 0, skipped: 9 },
        elapsed: "00:01",
      })
    ).toBe("Up to date  Docs: README — 9 of 9 targets checked · 00:01");
    expect(
      formatPhaseLine({
        outcome: "done",
        title: "Docs: Website",
        counts: { processed: 18, skipped: 702 },
        elapsed: "00:07",
      })
    ).toBe("Done  Docs: Website — 18 processed, 702 up to date · 00:07");
    expect(outcomeFromCounts({ processed: 0, skipped: 9, total: 9 })).toBe("upToDate");
  });

  it("honours nonempty NO_COLOR and TERM=dumb", () => {
    const previousNoColor = process.env.NO_COLOR;
    const previousTerm = process.env.TERM;
    try {
      process.env.NO_COLOR = "1";
      expect(colorEnabled({ isTTY: true })).toBe(false);
      delete process.env.NO_COLOR;
      process.env.TERM = "dumb";
      expect(colorEnabled({ isTTY: true })).toBe(false);
    } finally {
      if (previousNoColor === undefined) {
        delete process.env.NO_COLOR;
      } else {
        process.env.NO_COLOR = previousNoColor;
      }
      if (previousTerm === undefined) {
        delete process.env.TERM;
      } else {
        process.env.TERM = previousTerm;
      }
    }
  });
});
