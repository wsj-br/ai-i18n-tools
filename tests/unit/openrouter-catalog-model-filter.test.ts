import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  filterTranslationModelsAgainstOpenRouterCatalog,
  prepareTranslationModelsForRun,
  retainRunnableTranslationModels,
  warnIgnoredUnknownOpenRouterModels,
} from "../../src/cli/openrouter-catalog-model-filter.js";
import type { I18nConfig } from "../../src/core/types.js";

function tinyConfig(): Pick<I18nConfig, "provider" | "providers"> {
  return {
    provider: "openrouter",
    providers: {
      openrouter: {
        translationModels: ["a"],
        maxTokens: 1,
        temperature: 0,
        requestTimeoutMs: 30_000,
      },
    },
  };
}

describe("filterTranslationModelsAgainstOpenRouterCatalog", () => {
  let prevKey: string | undefined;
  let prevFetch: typeof fetch;

  beforeEach(() => {
    prevKey = process.env.OPENROUTER_API_KEY;
    process.env.OPENROUTER_API_KEY = "k";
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

  it("returns inputs unchanged when OPENROUTER_API_KEY is unset", async () => {
    delete process.env.OPENROUTER_API_KEY;
    const r = await filterTranslationModelsAgainstOpenRouterCatalog(["x", "y"], tinyConfig());
    expect(r).toEqual({ models: ["x", "y"], unknownIds: [], unservedIds: [] });
  });

  it("filters ids missing from catalog response", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async (url: string | URL) => {
      const address = String(url);
      if (address.includes("/endpoints")) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              data: { id: "good", endpoints: [{ provider_name: "Test" }] },
            }),
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            data: [{ id: "good", pricing: { prompt: "0", completion: "0" } }],
          }),
      };
    }) as unknown as typeof fetch;

    const r = await filterTranslationModelsAgainstOpenRouterCatalog(["good", "bad"], tinyConfig());
    expect(r.models).toEqual(["good"]);
    expect(r.unknownIds).toEqual(["bad"]);
    expect(r.unservedIds).toEqual([]);
  });

  it("drops a listed id that no provider serves and keeps a router", async () => {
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
                id: "google/gemini-3.1-flash-lite",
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
              { id: "google/gemini-3.1-flash-lite" },
              { id: "google/gemini-2.5-pro-preview" },
              { id: "openrouter/auto", pricing: { prompt: "-1", completion: "-1" } },
            ],
          }),
      };
    }) as unknown as typeof fetch;

    const r = await filterTranslationModelsAgainstOpenRouterCatalog(
      ["google/gemini-3.1-flash-lite", "google/gemini-2.5-pro-preview", "openrouter/auto"],
      tinyConfig()
    );
    expect(r.models).toEqual(["google/gemini-3.1-flash-lite", "openrouter/auto"]);
    expect(r.unknownIds).toEqual([]);
    expect(r.unservedIds).toEqual(["google/gemini-2.5-pro-preview"]);
  });

  it("keeps an id when the endpoints request fails", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async (url: string | URL) => {
      if (String(url).includes("/endpoints")) {
        return { ok: false, status: 503, text: async () => "unavailable" };
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ data: [{ id: "good" }] }),
      };
    }) as unknown as typeof fetch;

    const r = await filterTranslationModelsAgainstOpenRouterCatalog(["good"], tinyConfig());
    expect(r.models).toEqual(["good"]);
    expect(r.unservedIds).toEqual([]);
  });
});

function catalogResponse(known: readonly string[]) {
  return vi.fn(async (url: string | URL) => {
    const address = String(url);
    if (address.includes("/endpoints")) {
      const id = decodeURIComponent(address.split("/models/")[1]?.split("/endpoints")[0] ?? "");
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            data: { id, endpoints: [{ provider_name: "Test" }] },
          }),
      };
    }
    return {
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          data: known.map((id) => ({ id, pricing: { prompt: "0", completion: "0" } })),
        }),
    };
  });
}

describe("prepareTranslationModelsForRun", () => {
  let prevKey: string | undefined;
  let prevFetch: typeof fetch;

  beforeEach(() => {
    prevKey = process.env.OPENROUTER_API_KEY;
    process.env.OPENROUTER_API_KEY = "k";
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

  function runConfig() {
    return {
      provider: "openrouter" as const,
      cacheDir: ".translation-cache",
      providers: {
        openrouter: {
          translationModels: ["good", "missing"],
          uiModels: ["good", "missing-ui"],
          localeModels: [
            { locale: "de", models: ["missing-locale", "good"] },
            { locale: "fr", models: ["missing-fr"] },
          ],
          maxTokens: 1,
          temperature: 0,
          requestTimeoutMs: 30_000,
        },
      },
    };
  }

  it("warns once, drops unknown ids from every chain, and does not check again", async () => {
    const fetchImpl = catalogResponse(["good"]);
    globalThis.fetch = fetchImpl as unknown as typeof fetch;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const config = runConfig();

    const first = prepareTranslationModelsForRun(config, "/tmp/project");
    const second = prepareTranslationModelsForRun(config, "/tmp/project");
    await Promise.all([first, second]);
    await prepareTranslationModelsForRun(config, "/tmp/project");

    expect(config.providers.openrouter.translationModels).toEqual(["good"]);
    expect(config.providers.openrouter.uiModels).toEqual(["good"]);
    expect(config.providers.openrouter.localeModels).toEqual([{ locale: "de", models: ["good"] }]);
    const warningText = warn.mock.calls.map((call) => String(call[0])).join("\n");
    expect(warningText).toContain("missing");
    expect(warningText).toContain("missing-ui");
    expect(warningText).toContain("missing-locale");
    expect(warningText).toContain("missing-fr");
    expect(warningText.match(/Ignoring/g)?.length).toBe(1);
    const fetchesAfterPrepare = fetchImpl.mock.calls.length;
    expect(fetchesAfterPrepare).toBeGreaterThan(0);

    const kept = await retainRunnableTranslationModels(
      config,
      ["good", "missing", "also-missing"],
      "/tmp/project"
    );
    expect(kept).toEqual(["good"]);
    const fetchesAfterExtra = fetchImpl.mock.calls.length;
    expect(fetchesAfterExtra).toBeGreaterThan(fetchesAfterPrepare);
    expect(warn.mock.calls.filter((call) => String(call[0]).includes("Ignoring")).length).toBe(2);

    await retainRunnableTranslationModels(
      config,
      ["good", "missing", "also-missing"],
      "/tmp/project"
    );
    expect(fetchImpl.mock.calls.length).toBe(fetchesAfterExtra);
    expect(warn.mock.calls.filter((call) => String(call[0]).includes("Ignoring")).length).toBe(2);

    warn.mockRestore();
  });
});

describe("warnIgnoredUnknownOpenRouterModels", () => {
  it("logs when unknown ids present", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    warnIgnoredUnknownOpenRouterModels(["m1"]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("no-op when empty", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    warnIgnoredUnknownOpenRouterModels([]);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
