import { describe, expect, it } from "vitest";
import { formatBenchmarkIndex, formatCatalogModelLine } from "../../src/cli/catalog-model-line.js";

describe("formatCatalogModelLine", () => {
  it("places a right-aligned index after the output price", () => {
    const id = "google/gemini-3.1-flash-lite-preview";
    expect(
      formatCatalogModelLine({
        id,
        idWidth: id.length,
        indexLabel: formatBenchmarkIndex(95.9),
        name: " (Google: Gemini 3.1 Flash Lite Preview)",
        rates: { input: "$0.250", output: "$1.500" },
      })
    ).toBe(
      "  google/gemini-3.1-flash-lite-preview   input:   $0.250   output:   $1.500   index:  95.9   (Google: Gemini 3.1 Flash Lite Preview)"
    );
  });

  it("prints an em dash when the model was not ranked", () => {
    expect(
      formatCatalogModelLine({
        id: "llama3.1",
        idWidth: 8,
        indexLabel: formatBenchmarkIndex(undefined),
        name: "",
      })
    ).toBe("  llama3.1   index:     —  ");
  });
});
