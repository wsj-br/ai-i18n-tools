import { describe, expect, it } from "vitest";
import {
  keysForCatalogModel,
  openAiProModeBaseId,
  qualityKeysForCatalogModel,
  stripModelVariantSuffixes,
} from "../../src/core/model-match.js";

describe("stripModelVariantSuffixes", () => {
  it("drops catalog and routing suffixes and keeps an unknown suffix", () => {
    expect(stripModelVariantSuffixes("google/gemini-3-flash-preview:batch")).toBe(
      "google/gemini-3-flash-preview"
    );
    expect(stripModelVariantSuffixes("moonshotai/kimi-k3:tee")).toBe("moonshotai/kimi-k3");
    expect(stripModelVariantSuffixes("z-ai/glm-5.3:free")).toBe("z-ai/glm-5.3");
    expect(stripModelVariantSuffixes("openai/gpt-6.2-astra:nitro:exacto")).toBe(
      "openai/gpt-6.2-astra"
    );
    expect(stripModelVariantSuffixes("vendor/model:custom")).toBe("vendor/model:custom");
  });
});

describe("qualityKeysForCatalogModel", () => {
  it("matches a :batch preview id to the same keys as the base preview id", () => {
    const base = qualityKeysForCatalogModel("openrouter", {
      id: "google/gemini-3-flash-preview",
    });
    const batch = qualityKeysForCatalogModel("openrouter", {
      id: "google/gemini-3-flash-preview:batch",
    });
    expect(base).toContain("gemini-3-flash");
    expect(batch).toContain("gemini-3-flash");
    expect(
      keysForCatalogModel("openrouter", { id: "google/gemini-3-flash-preview:batch" })
    ).not.toContain("gemini-3-flash");
  });
});

describe("openAiProModeBaseId", () => {
  it("maps GPT-5.6 and GPT-6 Pro ids to the base model and leaves earlier Pro ids alone", () => {
    expect(openAiProModeBaseId("openai/gpt-6.2-astra-pro")).toBe("openai/gpt-6.2-astra");
    expect(openAiProModeBaseId("openai/gpt-6.2-sol-pro:batch")).toBe("openai/gpt-6.2-sol");
    expect(openAiProModeBaseId("gpt-5.6-luna-pro")).toBe("gpt-5.6-luna");
    expect(openAiProModeBaseId("openai/gpt-5.5-pro")).toBeNull();
    expect(openAiProModeBaseId("perplexity/sonar-pro")).toBeNull();
    expect(openAiProModeBaseId("moonshotai/kimi-k3.1-pro")).toBeNull();
  });
});
