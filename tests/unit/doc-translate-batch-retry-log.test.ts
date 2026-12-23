import { afterEach, describe, expect, it, vi } from "vitest";
import type { LlmClient } from "../../src/api/llm-client.js";
import {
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

function warnText(spy: ReturnType<typeof vi.spyOn>): string {
  return spy.mock.calls.map((call) => call.map(String).join(" ")).join("\n");
}

describe("batch quality miss first individual retry logs", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("stays quiet when the first individual retry recovers the failed segment", async () => {
    const source = "Selected {{count}} items";
    const segment = jsonSegment(source);
    const glossary = new Glossary(undefined, undefined, ["es"]);
    const { text: protectedText, state } = protectSegmentForTranslation(
      source,
      glossary,
      "es",
      false
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const translateDocumentSegment = vi.fn(async () => ({
      content: protectedText,
      model: "m1",
      usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
      cost: 0,
      debugPrompt: { systemPrompt: "", userContent: "" },
      rawAssistantContent: "",
    }));
    const client = {
      getConfiguredModels: () => ["m1"],
      translateDocumentBatch: vi.fn(async () => ({
        translations: new Map([[0, "Seleccionados elementos"]]),
        model: "m1",
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
        cost: 0,
      })),
      translateDocumentSegment,
    } as unknown as LlmClient;

    const result = await translateSegmentsBatched(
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
    );

    expect(result.map.get(segment.hash)?.text).toBe(source);
    expect(translateDocumentSegment).toHaveBeenCalledTimes(1);
    expect(warnText(warn)).not.toMatch(/batch validation complete|retrying .* individually/);
  });

  it("prints the batch failure logs when the first individual retry also fails", async () => {
    const source = "Selected {{count}} items";
    const segment = jsonSegment(source);
    const glossary = new Glossary(undefined, undefined, ["es"]);
    const { text: protectedText, state } = protectSegmentForTranslation(
      source,
      glossary,
      "es",
      false
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const translateDocumentSegment = vi.fn(
      async (
        _text: string,
        _locale: string,
        _hints: unknown,
        opts?: { startModelIndex?: number }
      ) => {
        const model = (opts?.startModelIndex ?? 0) === 0 ? "m1" : "m2";
        return {
          content: model === "m1" ? "Seleccionados elementos" : protectedText,
          model,
          usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
          cost: 0,
          debugPrompt: { systemPrompt: "", userContent: "" },
          rawAssistantContent: "",
        };
      }
    );
    const client = {
      getConfiguredModels: () => ["m1", "m2"],
      translateDocumentBatch: vi.fn(async () => ({
        translations: new Map([[0, "Seleccionados elementos"]]),
        model: "m1",
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
        cost: 0,
      })),
      translateDocumentSegment,
    } as unknown as LlmClient;

    const result = await translateSegmentsBatched(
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
    );

    expect(result.map.get(segment.hash)?.text).toBe(source);
    expect(translateDocumentSegment).toHaveBeenCalledTimes(2);
    const logged = warnText(warn);
    expect(logged).toMatch(/batch validation complete/);
    expect(logged).toMatch(/retrying .* individually/);
    expect(logged).toMatch(/Trying m2/);
  });
});
