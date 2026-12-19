import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runCheckModels } from "../../src/cli/check-models.js";
import { mergeWithDefaults, parseI18nConfig } from "../../src/core/config.js";
import type { I18nConfig } from "../../src/core/types.js";

/** Catalog list for `GET /models`, and one serving provider for each OpenRouter endpoints request. */
function mockCatalogFetch(catalog: unknown, endpoints: Record<string, number> = {}): typeof fetch {
  return vi.fn().mockImplementation(async (url: string | URL) => {
    const address = String(url);
    if (address.includes("/endpoints")) {
      const id = address.split("/models/")[1]?.replace(/\/endpoints$/, "") ?? "";
      const count = endpoints[id] ?? 1;
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            data: {
              id,
              endpoints: Array.from({ length: count }, () => ({ provider_name: "Test" })),
            },
          }),
      };
    }
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify(catalog),
    };
  }) as unknown as typeof fetch;
}

function minimalConfig(translationModels: string[], provider = "openrouter"): I18nConfig {
  return parseI18nConfig(
    mergeWithDefaults({
      sourceLocale: "en",
      targetLocales: [],
      concurrency: 1,
      batchConcurrency: 1,
      batchSize: 1,
      maxBatchChars: 100,
      cacheDir: ".cache",
      features: {
        translateUIStrings: false,
        translateDocs: false,
        translateJson: false,
        translateSVG: false,
      },
      provider,
      providers: {
        [provider]: {
          translationModels,
          maxTokens: 100,
          temperature: 0,
          requestTimeoutMs: 30_000,
        },
      },
    })
  );
}

describe("runCheckModels", () => {
  let prevKey: string | undefined;
  let prevFetch: typeof fetch;

  beforeEach(() => {
    prevKey = process.env.OPENROUTER_API_KEY;
    process.env.OPENROUTER_API_KEY = "sk-test";
    prevFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = prevFetch;
    if (prevKey === undefined) {
      delete process.env.OPENROUTER_API_KEY;
    } else {
      process.env.OPENROUTER_API_KEY = prevKey;
    }
    vi.restoreAllMocks();
  });

  it("exitCode 1 when OPENROUTER_API_KEY is missing", async () => {
    delete process.env.OPENROUTER_API_KEY;
    const r = await runCheckModels(minimalConfig(["a"]));
    expect(r.exitCode).toBe(1);
  });

  it("exitCode 1 when translationModels resolve empty", async () => {
    const cfg = minimalConfig(["a"]);
    cfg.providers.openrouter!.translationModels = [];
    const r = await runCheckModels(cfg);
    expect(r.exitCode).toBe(1);
  });

  it("exitCode 0 when all configured ids exist and not expired", async () => {
    globalThis.fetch = mockCatalogFetch({
      data: [
        {
          id: "m1",
          name: "One",
          pricing: { prompt: "0.1", completion: "0.2" },
          expiration_date: null,
        },
        { id: "m2", pricing: { prompt: "1", completion: "2" } },
      ],
    });

    const r = await runCheckModels(minimalConfig(["m1", "m2"]));
    expect(r.exitCode).toBe(0);
  });

  it("exitCode 1 when a model is missing from catalog", async () => {
    globalThis.fetch = mockCatalogFetch({
      data: [{ id: "only-this", pricing: { prompt: "0", completion: "0" } }],
    });

    const r = await runCheckModels(minimalConfig(["only-this", "missing-id"]));
    expect(r.exitCode).toBe(1);
  });

  it("exitCode 1 when a model is past expiration_date", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          data: [
            {
              id: "old",
              pricing: { prompt: "0", completion: "0" },
              expiration_date: "1999-06-01",
            },
          ],
        }),
    }) as unknown as typeof fetch;

    const r = await runCheckModels(minimalConfig(["old"]));
    expect(r.exitCode).toBe(1);
  });

  it("exitCode 1 when a model from uiModels is missing from catalog", async () => {
    globalThis.fetch = mockCatalogFetch({
      data: [{ id: "base-model", pricing: { prompt: "0", completion: "0" } }],
    });

    const cfg = minimalConfig(["base-model"]);
    cfg.providers.openrouter!.uiModels = ["ui-only-model"];
    const r = await runCheckModels(cfg);
    expect(r.exitCode).toBe(1);
  });

  it("exitCode 1 when a model from localeModels is missing from catalog", async () => {
    globalThis.fetch = mockCatalogFetch({
      data: [{ id: "base-model", pricing: { prompt: "0", completion: "0" } }],
    });

    const cfg = minimalConfig(["base-model"]);
    cfg.providers.openrouter!.localeModels = [{ locale: "de", models: ["locale-only-model"] }];
    const r = await runCheckModels(cfg);
    expect(r.exitCode).toBe(1);
  });

  it("exitCode 0 when translationModels, uiModels, and localeModels ids all exist", async () => {
    globalThis.fetch = mockCatalogFetch({
      data: [
        { id: "base-model", pricing: { prompt: "0", completion: "0" } },
        { id: "ui-only-model", pricing: { prompt: "0", completion: "0" } },
        { id: "locale-only-model", pricing: { prompt: "0", completion: "0" } },
      ],
    });

    const cfg = minimalConfig(["base-model"]);
    cfg.providers.openrouter!.uiModels = ["ui-only-model"];
    cfg.providers.openrouter!.localeModels = [{ locale: "de", models: ["locale-only-model"] }];
    const r = await runCheckModels(cfg);
    expect(r.exitCode).toBe(0);
  });

  it("exitCode 1 when OpenRouter lists an id that no provider serves", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async (url: string | URL) => {
      const address = String(url);
      if (address.endsWith("/models/google/gemini-2.5-pro-preview/endpoints")) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({ data: { id: "google/gemini-2.5-pro", endpoints: [] } }),
        };
      }
      if (address.includes("/endpoints")) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              data: {
                id: "google/gemini-3.1-flash-lite-preview",
                endpoints: [{ provider_name: "Google" }],
              },
            }),
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            data: [
              {
                id: "google/gemini-2.5-pro-preview",
                name: "Google: Gemini 2.5 Pro Preview 06-05",
                pricing: { prompt: "0.00000125", completion: "0.00001" },
              },
              {
                id: "google/gemini-3.1-flash-lite-preview",
                pricing: { prompt: "0.00000025", completion: "0.0000015" },
              },
            ],
          }),
      };
    }) as unknown as typeof fetch;
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const cfg = minimalConfig(["google/gemini-3.1-flash-lite-preview"]);
    cfg.providers.openrouter!.uiModels = ["google/gemini-2.5-pro-preview"];

    const r = await runCheckModels(cfg);
    const output = logSpy.mock.calls.map((call) => String(call[0] ?? "")).join("\n");
    expect(r.exitCode).toBe(1);
    expect(output).toContain("1 problems");
    expect(output).toContain("Listed in the catalog, but no provider serves it");
    expect(output).toContain("google/gemini-2.5-pro-preview");
    expect(output).toContain("resolved id: google/gemini-2.5-pro");
    expect(output).toContain("google/gemini-3.1-flash-lite-preview");
  });

  it("keeps an OpenRouter router and a rolling alias when the endpoints list is empty", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async (url: string | URL) => {
      const address = String(url);
      if (address.includes("/endpoints")) {
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ data: { id: "unused", endpoints: [] } }),
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            data: [
              { id: "openrouter/auto", pricing: { prompt: "-1", completion: "-1" } },
              { id: "~google/gemini-flash-latest" },
              { id: "typesafe/jev-router", pricing: { prompt: "-1", completion: "0" } },
            ],
          }),
      };
    }) as unknown as typeof fetch;

    const r = await runCheckModels(
      minimalConfig(["openrouter/auto", "~google/gemini-flash-latest", "typesafe/jev-router"])
    );
    expect(r.exitCode).toBe(0);
    const calls = (globalThis.fetch as unknown as { mock: { calls: unknown[][] } }).mock.calls.map(
      (call) => String(call[0])
    );
    expect(calls.some((url) => url.includes("/endpoints"))).toBe(false);
  });

  it("exitCode 1 when the OpenRouter endpoints request fails", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async (url: string | URL) => {
      if (String(url).includes("/endpoints")) {
        return { ok: false, status: 503, text: async () => "unavailable" };
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ data: [{ id: "m1" }] }),
      };
    }) as unknown as typeof fetch;
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const r = await runCheckModels(minimalConfig(["m1"]));
    const output = logSpy.mock.calls.map((call) => String(call[0] ?? "")).join("\n");
    expect(r.exitCode).toBe(1);
    expect(output).toContain("Could not read which providers serve this model");
    expect(output).toContain("m1");
    expect(output).toContain("503");
    expect(output).not.toContain("Valid (in models list)");
  });

  it("validates configured models against a non-OpenRouter provider's models list", async () => {
    const prevOpenAi = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = "sk-openai";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          object: "list",
          data: [{ id: "gpt-4o-mini" }, { id: "gpt-4o" }],
        }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      const okRes = await runCheckModels(minimalConfig(["gpt-4o-mini"], "openai"));
      expect(okRes.exitCode).toBe(0);
      expect(fetchMock).toHaveBeenCalledWith(
        "https://api.openai.com/v1/models",
        expect.objectContaining({ method: "GET" })
      );

      const missRes = await runCheckModels(minimalConfig(["does-not-exist"], "openai"));
      expect(missRes.exitCode).toBe(1);
    } finally {
      if (prevOpenAi === undefined) {
        delete process.env.OPENAI_API_KEY;
      } else {
        process.env.OPENAI_API_KEY = prevOpenAi;
      }
    }
  });

  it("uses Anthropic's native auth headers (x-api-key + anthropic-version), not Bearer", async () => {
    const prevAnthropic = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = "sk-ant";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          data: [{ type: "model", id: "claude-opus-4-8", display_name: "Claude Opus 4.8" }],
        }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      const r = await runCheckModels(minimalConfig(["claude-opus-4-8"], "anthropic"));
      expect(r.exitCode).toBe(0);
      const [url, init] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://api.anthropic.com/v1/models");
      const headers = (init as RequestInit).headers as Record<string, string>;
      expect(headers["x-api-key"]).toBe("sk-ant");
      expect(headers["anthropic-version"]).toBe("2023-06-01");
      expect(headers).not.toHaveProperty("Authorization");
    } finally {
      if (prevAnthropic === undefined) {
        delete process.env.ANTHROPIC_API_KEY;
      } else {
        process.env.ANTHROPIC_API_KEY = prevAnthropic;
      }
    }
  });

  it("checks a keyless provider (ollama) without requiring an API key", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ data: [{ id: "llama3.1" }] }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const r = await runCheckModels(minimalConfig(["llama3.1"], "ollama"));
    expect(r.exitCode).toBe(0);
    const [, init] = fetchMock.mock.calls[0]!;
    expect((init as RequestInit).headers).not.toHaveProperty("Authorization");
  });

  it("checks Cheaper Inference against the zero-data-retention catalog when the flag is on", async () => {
    const prev = process.env.CHEAPERINFERENCE_API_KEY;
    process.env.CHEAPERINFERENCE_API_KEY = "ci-test";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ data: [{ id: "gemini-2.5-flash" }] }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      const cfg = minimalConfig(["gemini-2.5-pro-preview-06-05"], "cheaperinference");
      cfg.providers.cheaperinference!.zeroDataRetention = true;
      const r = await runCheckModels(cfg);
      expect(r.exitCode).toBe(1);
      expect(fetchMock).toHaveBeenCalledWith(
        "https://api.cheaperinference.com/v1/models?zdr=true",
        expect.objectContaining({ method: "GET" })
      );
      const output = logSpy.mock.calls.map((c) => String(c[0] ?? "")).join("\n");
      expect(output).toContain("zero-data-retention catalog");
      expect(output).toContain("gemini-2.5-pro-preview-06-05");
    } finally {
      logSpy.mockRestore();
      if (prev === undefined) {
        delete process.env.CHEAPERINFERENCE_API_KEY;
      } else {
        process.env.CHEAPERINFERENCE_API_KEY = prev;
      }
    }
  });
});
