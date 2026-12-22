import { describe, expect, it, vi } from "vitest";
import {
  accumulateTranslateTotals,
  emptyTranslateTotals,
  printOverallTranslationRunSummary,
  printTranslationRunSummary,
  recordTranslateTotals,
} from "../../src/cli/translate-summary.js";
import { formatSegmentCacheHitSuffix } from "../../src/cli/format.js";

describe("formatSegmentCacheHitSuffix", () => {
  it("returns empty string when no segments", () => {
    expect(formatSegmentCacheHitSuffix(undefined, undefined)).toBe("");
    expect(formatSegmentCacheHitSuffix(0, 0)).toBe("");
  });

  it("formats cache hit percentage", () => {
    expect(formatSegmentCacheHitSuffix(85, 15)).toBe(" (85.0% cache hit)");
  });
});

describe("printTranslationRunSummary", () => {
  it("prints segment metrics and token totals", () => {
    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((msg: string) => {
      logs.push(msg);
    });

    printTranslationRunSummary(
      { dryRun: false },
      {
        filesWritten: 3,
        filesSkipped: 1,
        filesProcessed: 3,
        inputTokens: 1000,
        outputTokens: 500,
        costUsd: 0.12,
        segmentsCached: 80,
        segmentsTranslated: 20,
        segmentValidationFailures: 2,
        individualSegmentTranslations: 2,
        segmentQualitySplitRetries: 0,
      },
      90_000,
      "success",
      { success: "Done!", interrupted: "Interrupted" }
    );

    const text = logs.join("\n");
    expect(text).toContain("Done!");
    const summaryIdx = logs.findIndex((line) => line.includes("Summary:"));
    expect(summaryIdx).toBeGreaterThan(1);
    expect(logs[summaryIdx - 1]).toBe("");
    expect(logs[summaryIdx - 2]).toContain("Done!");
    expect(logs[logs.length - 1]).toBe("");
    expect(text).toContain("Summary:");
    expect(text).toContain("Total files processed:");
    expect(text).toContain("Segments from cache:");
    expect(text).toContain("80.0% cache hit");
    expect(text).toContain("Segments translated:");
    expect(text).toContain("Total tokens used:");
    expect(text).toContain("1,500");
    expect(text).toContain("Total cost:");
    expect(text).toContain("0.120000");

    vi.restoreAllMocks();
  });
});

describe("recordTranslateTotals", () => {
  it("stores the latest totals on the sink", () => {
    const sink = {};
    const totals = emptyTranslateTotals();
    totals.filesProcessed = 2;
    recordTranslateTotals(sink, totals);
    expect(sink).toEqual({ current: totals });
  });

  it("ignores a missing sink", () => {
    expect(() => recordTranslateTotals(undefined, emptyTranslateTotals())).not.toThrow();
  });
});

describe("accumulateTranslateTotals", () => {
  it("adds skipped files and usage from every pipeline", () => {
    const target = emptyTranslateTotals();
    accumulateTranslateTotals(target, {
      filesWritten: 1,
      filesSkipped: 2,
      filesProcessed: 1,
      inputTokens: 10,
      outputTokens: 5,
      costUsd: 0.01,
      segmentsCached: 3,
      segmentsTranslated: 4,
    });
    accumulateTranslateTotals(target, {
      filesWritten: 0,
      filesSkipped: 6,
      filesProcessed: 0,
      inputTokens: 0,
      outputTokens: 0,
      costUsd: 0,
      segmentsCached: 0,
      segmentsTranslated: 0,
    });
    expect(target.filesWritten).toBe(1);
    expect(target.filesSkipped).toBe(8);
    expect(target.filesProcessed).toBe(1);
    expect(target.inputTokens).toBe(10);
    expect(target.segmentsTranslated).toBe(4);
  });
});

describe("printOverallTranslationRunSummary", () => {
  it("prints per-pipeline totals, combined cost, and warnings", () => {
    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((msg: string) => {
      logs.push(msg);
    });

    printOverallTranslationRunSummary(
      [
        {
          id: "ui",
          totals: {
            filesWritten: 2,
            filesSkipped: 0,
            filesProcessed: 2,
            inputTokens: 100,
            outputTokens: 50,
            costUsd: 0.02,
            segmentsCached: 10,
            segmentsTranslated: 5,
          },
        },
        {
          id: "json",
          totals: {
            filesWritten: 0,
            filesSkipped: 6,
            filesProcessed: 0,
            inputTokens: 0,
            outputTokens: 0,
            costUsd: 0,
            segmentsCached: 0,
            segmentsTranslated: 0,
          },
        },
      ],
      12_000,
      "success",
      { success: "Sync complete!", interrupted: "Interrupted" },
      ["   36 open segments", "   Glossary review: /tmp/glossary-review-current.md"]
    );

    const text = logs.join("\n");
    expect(text).toContain("Sync complete!");
    expect(text).toContain("Overall summary:");
    const completeIdx = logs.findIndex((line) => line.includes("Sync complete!"));
    expect(logs[completeIdx - 1]).toBe("");
    const summaryIdx = logs.findIndex((line) => line.includes("Overall summary:"));
    expect(logs[summaryIdx - 1]).toBe("");
    const elapsedIdx = logs.findIndex((line) => line.includes("Total elapsed time"));
    const metricIdx = logs.findIndex((line) => line.includes("Metric"));
    const costIdx = logs.findIndex((line) => line.includes("Cost"));
    expect(elapsedIdx).toBeGreaterThan(costIdx);
    expect(metricIdx).toBe(summaryIdx + 2);
    expect(logs[summaryIdx + 1]).toBe("");
    expect(costIdx).toBeGreaterThan(metricIdx);
    expect(logs[costIdx + 1]).toBe("");
    expect(elapsedIdx).toBe(costIdx + 2);
    expect(logs[elapsedIdx - 1]).toBe("");
    expect(logs[elapsedIdx + 1]).toBe("");
    const warningsIdx = logs.findIndex((line) => line.includes("Warnings:"));
    expect(warningsIdx).toBeGreaterThan(elapsedIdx);
    expect(logs[warningsIdx - 1]).toBe("");
    expect(logs[logs.length - 1]).toBe("");
    expect(logs[metricIdx]?.startsWith("  ")).toBe(true);
    expect(logs[costIdx]?.startsWith("  Cost")).toBe(true);
    expect(text).toContain("Metric");
    expect(text).toContain("UI");
    expect(text).toContain("JSON");
    expect(text).toContain("Total");
    expect(text).toContain("Processed");
    expect(text).toContain("Skipped");
    expect(text).toContain("From cache");
    expect(text).toContain(" | ");
    expect(text).toContain("150");
    expect(text).toContain("$0.020");
    expect(text).toMatch(/Cost\s+\|/);
    const costRow = text.split("\n").find((line) => line.includes("Cost"));
    expect(costRow).toBeDefined();
    expect(costRow).toContain("$0.020");
    expect(costRow).toContain("$ -");
    const processedRow = text.split("\n").find((line) => line.includes("Processed"));
    expect(processedRow).toBeDefined();
    expect(processedRow).toContain("-");
    expect(text).toContain("Warnings:");
    expect(text).toContain("36 open segments");
    expect(text).toContain("glossary-review-current.md");

    vi.restoreAllMocks();
  });
});
