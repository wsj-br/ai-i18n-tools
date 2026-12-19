import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  catalogUsdPerMillionDisplay,
  fetchOpenRouterModelsCatalog,
  fetchProviderModelsCatalog,
  openRouterModelEndpointsUrl,
  parseOpenRouterModelEndpoints,
  providerModelsCatalogUrl,
  formatListedUsdPerMillion,
  formatUsdPerMillionTokens,
  isExpirationDatePast,
  parseModelsListResponse,
} from "../../src/api/provider-models-catalog.js";

describe("parseModelsListResponse", () => {
  it("builds a map keyed by model id", () => {
    const map = parseModelsListResponse({
      data: [
        {
          id: "a/b",
          pricing: { prompt: "1", completion: "2" },
        },
        {
          id: "c/d",
          name: "CD",
          expiration_date: null,
        },
      ],
    });
    expect(map.size).toBe(2);
    expect(map.get("a/b")?.pricing?.prompt).toBe("1");
    expect(map.get("c/d")?.name).toBe("CD");
  });

  it("throws on invalid shape", () => {
    expect(() => parseModelsListResponse({})).toThrow(/invalid JSON shape/);
    expect(() => parseModelsListResponse({ data: "x" })).toThrow(/invalid JSON shape/);
  });
});

describe("parseOpenRouterModelEndpoints", () => {
  it("counts providers and keeps a rewritten id", () => {
    expect(
      parseOpenRouterModelEndpoints({
        data: { id: "google/gemini-2.5-pro", endpoints: [] },
      })
    ).toEqual({ id: "google/gemini-2.5-pro", providerCount: 0 });
    expect(
      parseOpenRouterModelEndpoints({
        data: {
          id: "google/gemini-3.1-flash-lite-preview",
          endpoints: [{ provider_name: "Google AI Studio" }, { provider_name: "Google AI Studio" }],
        },
      }).providerCount
    ).toBe(2);
  });

  it("throws on the models-list shape", () => {
    expect(() => parseOpenRouterModelEndpoints({ data: [{ id: "m1" }] })).toThrow(
      /invalid JSON shape/
    );
  });

  it("builds the endpoints URL from the catalog base", () => {
    expect(
      openRouterModelEndpointsUrl("https://openrouter.ai/api/v1/", "google/gemini-2.5-pro-preview")
    ).toBe("https://openrouter.ai/api/v1/models/google/gemini-2.5-pro-preview/endpoints");
    expect(() => openRouterModelEndpointsUrl("https://openrouter.ai/api/v1", "../etc")).toThrow(
      /Invalid model id/
    );
  });
});

describe("isExpirationDatePast", () => {
  it("returns false for missing or invalid", () => {
    expect(isExpirationDatePast(undefined)).toBe(false);
    expect(isExpirationDatePast(null)).toBe(false);
    expect(isExpirationDatePast("")).toBe(false);
    expect(isExpirationDatePast("not-a-date")).toBe(false);
  });

  it("compares YYYY-MM-DD to UTC today", () => {
    const farPast = "1999-01-01";
    expect(isExpirationDatePast(farPast)).toBe(true);
    const farFuture = "2099-12-31";
    expect(isExpirationDatePast(farFuture)).toBe(false);
  });
});

describe("formatUsdPerMillionTokens", () => {
  it("converts OpenRouter per-token strings to USD per 1M tokens (3 decimals)", () => {
    expect(formatUsdPerMillionTokens("0.000000071")).toBe("$0.071");
    expect(formatUsdPerMillionTokens("0.0000001")).toBe("$0.100");
    expect(formatUsdPerMillionTokens("0")).toBe("$0.000");
    expect(formatUsdPerMillionTokens("-1")).toBe("n.a.");
    expect(formatUsdPerMillionTokens(undefined)).toBe("—");
    expect(formatUsdPerMillionTokens("")).toBe("—");
  });
});

describe("catalogUsdPerMillionDisplay", () => {
  it("formats Cheaper Inference per-million rates without scaling", () => {
    expect(formatListedUsdPerMillion("0.080000")).toBe("$0.080");
    expect(formatListedUsdPerMillion(1.25)).toBe("$1.250");
    expect(formatListedUsdPerMillion(-1_000_000)).toBe("n.a.");
    expect(formatListedUsdPerMillion(undefined)).toBe("—");
    const map = parseModelsListResponse({
      data: [
        {
          id: "deepseek-v4.1-flash",
          pricing: { input_per_million: "0.080000", output_per_million: "0.330000" },
        },
      ],
    });
    expect(catalogUsdPerMillionDisplay(map.get("deepseek-v4.1-flash")!)).toEqual({
      input: "$0.080",
      output: "$0.330",
    });
  });

  it("prefers OpenRouter per-token rates when both shapes are present", () => {
    const map = parseModelsListResponse({
      data: [
        {
          id: "x",
          pricing: {
            prompt: "0.0000001",
            completion: "0.0000002",
            input_per_million: "9",
          },
        },
      ],
    });
    expect(catalogUsdPerMillionDisplay(map.get("x")!)).toEqual({
      input: "$0.100",
      output: "$0.200",
    });
  });

  it("returns undefined when the row has no token rates", () => {
    const map = parseModelsListResponse({ data: [{ id: "x" }] });
    expect(catalogUsdPerMillionDisplay(map.get("x")!)).toBeUndefined();
  });
});

describe("providerModelsCatalogUrl", () => {
  it("appends a zero-data-retention query", () => {
    expect(providerModelsCatalogUrl("https://api.cheaperinference.com/v1", { zdr: "true" })).toBe(
      "https://api.cheaperinference.com/v1/models?zdr=true"
    );
    expect(providerModelsCatalogUrl("https://api.openai.com/v1/")).toBe(
      "https://api.openai.com/v1/models"
    );
  });
});

describe("fetchProviderModelsCatalog query", () => {
  let prevFetch: typeof fetch;

  beforeEach(() => {
    prevFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = prevFetch;
  });

  it("sends the query string on GET /models", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ data: [{ id: "gemini-2.5-flash" }] }),
    }) as unknown as typeof fetch;

    await fetchProviderModelsCatalog({
      baseUrl: "https://api.cheaperinference.com/v1",
      apiKey: "ci",
      query: { zdr: "true" },
    });

    expect(globalThis.fetch).toHaveBeenCalledWith(
      "https://api.cheaperinference.com/v1/models?zdr=true",
      expect.objectContaining({ method: "GET" })
    );
  });
});

describe("fetchOpenRouterModelsCatalog", () => {
  let prevFetch: typeof fetch;

  beforeEach(() => {
    prevFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = prevFetch;
    vi.restoreAllMocks();
  });

  it("GETs baseUrl/models and parses data", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          data: [{ id: "openai/gpt-4o-mini", pricing: { prompt: "0.5", completion: "1.5" } }],
        }),
    }) as unknown as typeof fetch;

    const map = await fetchOpenRouterModelsCatalog({
      baseUrl: "https://openrouter.ai/api/v1",
      apiKey: "sk-test",
    });

    expect(globalThis.fetch).toHaveBeenCalledWith(
      "https://openrouter.ai/api/v1/models",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer sk-test",
        }),
        signal: expect.any(AbortSignal),
      })
    );
    expect(map.get("openai/gpt-4o-mini")?.pricing?.completion).toBe("1.5");
  });

  it("throws on HTTP error with body snippet", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => '{"error":{"message":"bad"}}',
    }) as unknown as typeof fetch;

    await expect(
      fetchOpenRouterModelsCatalog({
        baseUrl: "https://openrouter.ai/api/v1/",
        apiKey: "x",
      })
    ).rejects.toThrow(/401/);
  });

  it("throws on invalid JSON body", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => "not-json",
    }) as unknown as typeof fetch;

    await expect(
      fetchOpenRouterModelsCatalog({
        baseUrl: "https://openrouter.ai/api/v1",
        apiKey: "x",
      })
    ).rejects.toThrow(/invalid JSON/);
  });
});
