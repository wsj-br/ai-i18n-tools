import { describe, expect, it } from "vitest";
import {
  catalogPlaceholderHits,
  plainPlaceholderIssues,
  pluralReferenceFormsFromRow,
  translationValuePlaceholderMessages,
} from "../../src/core/ui-placeholder-audit.js";

describe("ui-placeholder-audit", () => {
  it("builds plural reference forms only from a non-empty plural source", () => {
    expect(pluralReferenceFormsFromRow("1 file", "{0} files")).toEqual({
      one: "1 file",
      other: "{0} files",
    });
    expect(pluralReferenceFormsFromRow("1 file", "  ")).toBeUndefined();
    expect(pluralReferenceFormsFromRow("1 file", 3)).toBeUndefined();
  });

  it("skips blank translations and empty plural objects", () => {
    expect(translationValuePlaceholderMessages("Hello {0}", "  ")).toEqual([]);
    expect(translationValuePlaceholderMessages("Hello {0}", { one: "  ", other: "" })).toEqual([]);
    expect(translationValuePlaceholderMessages("Hello {0}", 12)).toEqual([]);
    expect(plainPlaceholderIssues("Hello {0}", "Hallo {0}")).toEqual([]);
  });

  it("walks a catalog and skips malformed rows", () => {
    const hits = catalogPlaceholderHits(
      {
        skip: "nope",
        arr: ["x"],
        noSource: { translated: { de: "Hallo {0}" } },
        noTranslated: { source: "Hello {0}" },
        badTranslated: { source: "Hello {0}", translated: ["x"] },
        ok: { source: "Hello {0}", translated: { de: "Hallo {0}" } },
        bad: { source: "Hello {0}", translated: { de: "Hallo" }, zeroDigit: true },
        plural: {
          source: "1 file",
          pluralSource: "{0} files",
          translated: { de: { one: "1 Datei", other: "Dateien" } },
        },
      },
      ["de"]
    );
    expect(hits.some((hit) => hit.id === "bad")).toBe(true);
    expect(hits.some((hit) => hit.id === "ok")).toBe(false);
  });
});
