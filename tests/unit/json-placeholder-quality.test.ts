import { describe, expect, it, vi } from "vitest";
import type { LlmClient } from "../../src/api/llm-client.js";
import {
  cachedPlaceholderQualityIssue,
  protectSegmentForTranslation,
  translateSegmentsBatched,
} from "../../src/cli/doc-translate.js";
import type { Segment } from "../../src/core/types.js";
import { Glossary } from "../../src/glossary/glossary.js";
import { computeSegmentHash } from "../../src/utils/hash.js";

function jsonSegment(content: string): Segment {
  return {
    id: "json-0",
    type: "json",
    content,
    hash: computeSegmentHash(content),
    translatable: true,
  };
}

describe("JSON placeholder quality checks", () => {
  it("rejects a fresh batch translation that drops an author token", async () => {
    const source = "Selected {{count}} items";
    const segment = jsonSegment(source);
    const glossary = new Glossary(undefined, undefined, ["es"]);
    const { text: protectedText, state } = protectSegmentForTranslation(
      source,
      glossary,
      "es",
      false
    );
    const client = {
      getConfiguredModels: () => ["m"],
      translateDocumentBatch: vi.fn(async () => ({
        translations: new Map([[0, "Seleccionados elementos"]]),
        model: "m",
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
        cost: 0,
      })),
      translateDocumentSegment: vi.fn(async () => ({
        content: "Seleccionados elementos",
        model: "m",
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
        cost: 0,
        debugPrompt: { systemPrompt: "", userContent: "" },
        rawAssistantContent: "",
      })),
    } as unknown as LlmClient;

    await expect(
      translateSegmentsBatched(
        [{ ...segment, content: protectedText }],
        new Map([[segment.id, state]]),
        new Map([[segment.hash, source]]),
        "es",
        glossary,
        client,
        false,
        false,
        20,
        4096,
        "json",
        1,
        "json-array"
      )
    ).rejects.toThrow(/quality failed|placeholder|count/i);
  });

  it("reuses a valid cached JSON translation and rejects a corrupted cache row", () => {
    const source = "Selected {{count}} items";
    expect(cachedPlaceholderQualityIssue(source, "Seleccionados {{count}} elementos")).toBeNull();
    expect(cachedPlaceholderQualityIssue(source, "Seleccionados elementos")).toMatch(
      /token count changed|Unexpected/
    );
  });
});
