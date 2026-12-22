import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyBenchmarkCache, type BenchmarkCacheFile } from "../../src/core/model-benchmarks.js";
import { DEFAULT_PRICE_WEIGHTS } from "../../src/core/model-suggestion.js";
import { suggestProviderModels } from "../../src/core/suggest-provider-models.js";
import type { I18nConfig } from "../../src/core/types.js";

function freshCache(mutate?: (cache: BenchmarkCacheFile) => void): BenchmarkCacheFile {
  const cache = emptyBenchmarkCache();
  const now = new Date().toISOString();
  cache.sources.languagebench.fetchedAt = now;
  cache.sources.arena.fetchedAt = now;
  cache.sources.modelsDev.fetchedAt = now;
  cache.languagebench.models = {
    "chat-a": {
      chrfByBcp47: {
        en: { from: { sum: 0, n: 0 }, to: { sum: 0.9, n: 1 } },
        de: { from: { sum: 0, n: 0 }, to: { sum: 0.4, n: 1 } },
      },
      cost: null,
    },
    "chat-b": {
      chrfByBcp47: {
        en: { from: { sum: 0, n: 0 }, to: { sum: 0.5, n: 1 } },
        de: { from: { sum: 0, n: 0 }, to: { sum: 0.8, n: 1 } },
      },
      cost: null,
    },
  };
  cache.arena.models = [
    { model: "chat-a", vendor: "test", score: 1400, publishDate: null },
    { model: "chat-b", vendor: "test", score: 1000, publishDate: null },
  ];
  cache.modelsDev.pricing = { "chat-b": { input: 0.1, output: 0.2 } };
  mutate?.(cache);
  return cache;
}

function project(cache: BenchmarkCacheFile): { dir: string; config: I18nConfig } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "suggest-provider-"));
  const cacheDir = path.join(dir, ".translation-cache");
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.writeFileSync(path.join(cacheDir, "benchmark-scores.json"), `${JSON.stringify(cache)}\n`);
  const config = {
    sourceLocale: "de",
    targetLocales: [],
    cacheDir: ".translation-cache",
    provider: "openai",
    providers: { openai: { translationModels: ["chat-a"] } },
  } as unknown as I18nConfig;
  return { dir, config };
}

const catalogBody = JSON.stringify({
  data: [
    { id: "chat-a", name: "Chat A", pricing: { prompt: "0.000003", completion: "0.000012" } },
    { id: "chat-b", name: "Chat B" },
  ],
});

describe("suggestProviderModels", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
  });

  it("rejects a missing or blank API key before calling the catalog", async () => {
    const { dir, config } = project(freshCache());
    delete process.env.OPENAI_API_KEY;
    await expect(
      suggestProviderModels({ config, projectRoot: dir, provider: "openai", profile: "quality" })
    ).rejects.toThrow("OPENAI_API_KEY is required");

    process.env.OPENAI_API_KEY = "   ";
    await expect(
      suggestProviderModels({ config, projectRoot: dir, provider: "openai", profile: "quality" })
    ).rejects.toThrow("OPENAI_API_KEY is required");
  });

  it("ranks a keyless provider and trims a bearer token", async () => {
    const { dir, config } = project(freshCache());
    const headers: Record<string, string>[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      headers.push({ ...(init?.headers as Record<string, string>) });
      const url = String(input);
      expect(url.includes("api.openai.com") || url.includes("11434")).toBe(true);
      return new Response(catalogBody, {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    process.env.OPENAI_API_KEY = "  sk-test  ";
    const priced = await suggestProviderModels({
      config,
      projectRoot: dir,
      provider: "openai",
      profile: "price",
    });
    expect(priced.profile).toBe("price");
    expect(priced.weights).toEqual(DEFAULT_PRICE_WEIGHTS);
    expect(priced.warnings).toEqual([]);
    expect(priced.models.find((row) => row.id === "chat-a")?.chrf).toBeCloseTo(0.4);
    expect(priced.models.find((row) => row.id === "chat-b")?.chrf).toBeCloseTo(0.8);
    expect(priced.attribution.languagebench.license).toBe("CC-BY-SA-4.0");
    expect(priced.attribution.arena.license).toBe("CC-BY-4.0");
    expect(priced.attribution.modelsDev.license).toBe("MIT");
    expect(priced.attribution.modelsDev.url).toContain("models.dev");
    expect(headers[0]?.Authorization).toBe("Bearer sk-test");

    const ollama = await suggestProviderModels({
      config: {
        ...config,
        provider: "ollama",
        providers: { ollama: { translationModels: ["chat-a"] } },
      } as I18nConfig,
      projectRoot: dir,
      provider: "ollama",
      profile: "quality",
      refresh: true,
    });
    expect(ollama.provider).toBe("ollama");
    expect(ollama.models.map((row) => row.id)).toEqual(
      expect.arrayContaining(["chat-a", "chat-b"])
    );
    expect(headers[headers.length - 1]?.Authorization).toBeUndefined();
  });

  it("sends OpenRouter attribution and surfaces benchmark source errors", async () => {
    const cache = freshCache((next) => {
      next.sources.languagebench.error = "lb down";
      next.sources.arena.error = "arena down";
      next.sources.modelsDev.error = "dev down";
    });
    const { dir, config } = project(cache);
    process.env.OPENROUTER_API_KEY = "sk-or";
    let seen: Record<string, string> = {};
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      seen = { ...(init?.headers as Record<string, string>) };
      const url = String(input);
      expect(url).toContain("openrouter.ai");
      if (url.includes("/endpoints")) {
        const id = url.split("/models/")[1]?.replace(/\/endpoints$/, "") ?? "";
        return new Response(
          JSON.stringify({ data: { id, endpoints: [{ provider_name: "Test" }] } }),
          { status: 200 }
        );
      }
      return new Response(catalogBody, { status: 200 });
    });

    const result = await suggestProviderModels({
      config: {
        ...config,
        provider: "openrouter",
        providers: { openrouter: { translationModels: ["chat-a"] } },
      } as I18nConfig,
      projectRoot: dir,
      provider: "openrouter",
      profile: "quality",
    });
    expect(result.warnings).toEqual([
      "languagebench: lb down",
      "Arena: arena down",
      "models.dev: dev down",
    ]);
    expect(seen.Authorization).toBe("Bearer sk-or");
    expect(seen["X-Title"]).toBe("ai-i18n-tools suggest-models");
    expect(seen["HTTP-Referer"]).toContain("github.com/wsj-br/ai-i18n-tools");
  });

  it("leaves an OpenRouter model out of the ranking when no provider serves it", async () => {
    const { dir, config } = project(freshCache());
    process.env.OPENROUTER_API_KEY = "sk-or";
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/models/chat-b/endpoints")) {
        return new Response(JSON.stringify({ data: { id: "chat-b", endpoints: [] } }), {
          status: 200,
        });
      }
      if (url.includes("/endpoints")) {
        const id = url.split("/models/")[1]?.replace(/\/endpoints$/, "") ?? "";
        return new Response(
          JSON.stringify({ data: { id, endpoints: [{ provider_name: "Test" }] } }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          data: [
            {
              id: "chat-a",
              name: "Chat A",
              pricing: { prompt: "0.000003", completion: "0.000012" },
            },
            { id: "chat-b", name: "Chat B" },
            { id: "openrouter/auto", name: "Auto", pricing: { prompt: "-1", completion: "-1" } },
          ],
        }),
        { status: 200 }
      );
    });

    const result = await suggestProviderModels({
      config: {
        ...config,
        provider: "openrouter",
        providers: { openrouter: { translationModels: ["chat-a"] } },
      } as I18nConfig,
      projectRoot: dir,
      provider: "openrouter",
      profile: "quality",
    });
    expect(result.models.map((row) => row.id)).toContain("chat-a");
    expect(result.models.map((row) => row.id)).toContain("openrouter/auto");
    expect(result.models.map((row) => row.id)).not.toContain("chat-b");
    expect(result.warnings.some((warning) => warning.includes("Omitting"))).toBe(false);
  });

  it("ranks the serving-provider cache and refreshes only expired rows", async () => {
    const { dir, config } = project(freshCache());
    const previousVitest = process.env.VITEST;
    delete process.env.VITEST;
    process.env.OPENROUTER_API_KEY = "sk-or";
    const now = new Date().toISOString();
    fs.writeFileSync(
      path.join(dir, ".translation-cache", "openrouter-serving-providers.json"),
      `${JSON.stringify({
        cacheVersion: 1,
        models: {
          "chat-a": { resolvedId: "chat-a", providerCount: 2, checkedAt: now },
          "chat-b": { resolvedId: "chat-b", providerCount: 0, checkedAt: now },
          "chat-old": {
            resolvedId: "chat-old",
            providerCount: 1,
            checkedAt: "2020-01-01T00:00:00.000Z",
          },
        },
      })}\n`
    );
    const endpointCalls: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/endpoints")) {
        endpointCalls.push(url);
        const id = url.split("/models/")[1]?.replace(/\/endpoints$/, "") ?? "";
        return new Response(
          JSON.stringify({ data: { id, endpoints: [{ provider_name: "Test" }] } }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          data: [
            {
              id: "chat-a",
              name: "Chat A",
              pricing: { prompt: "0.000003", completion: "0.000012" },
            },
            {
              id: "chat-b",
              name: "Chat B",
              pricing: { prompt: "0.000003", completion: "0.000012" },
            },
            {
              id: "chat-c",
              name: "Chat C",
              pricing: { prompt: "0.000003", completion: "0.000012" },
            },
            {
              id: "chat-old",
              name: "Chat Old",
              pricing: { prompt: "0.000003", completion: "0.000012" },
            },
          ],
        }),
        { status: 200 }
      );
    });

    try {
      const result = await suggestProviderModels({
        config: {
          ...config,
          provider: "openrouter",
          providers: { openrouter: { translationModels: ["chat-a"] } },
        } as I18nConfig,
        projectRoot: dir,
        provider: "openrouter",
        profile: "quality",
        servingList: "cache",
      });
      expect(result.servingCache).toBe("applied");
      expect(result.models.map((row) => row.id).sort()).toEqual(["chat-a", "chat-old"]);
      expect(endpointCalls).toEqual([expect.stringContaining("/models/chat-old/endpoints")]);
    } finally {
      if (previousVitest === undefined) {
        delete process.env.VITEST;
      } else {
        process.env.VITEST = previousVitest;
      }
    }
  });

  it("does not call the catalog when the serving-provider cache is missing", async () => {
    const { dir, config } = project(freshCache());
    const previousVitest = process.env.VITEST;
    delete process.env.VITEST;
    process.env.OPENROUTER_API_KEY = "sk-or";
    vi.stubGlobal("fetch", async () => {
      throw new Error("catalog should not be fetched");
    });
    try {
      const result = await suggestProviderModels({
        config: {
          ...config,
          provider: "openrouter",
          providers: { openrouter: { translationModels: ["chat-a"] } },
        } as I18nConfig,
        projectRoot: dir,
        provider: "openrouter",
        profile: "quality",
        servingList: "cache",
      });
      expect(result.servingCache).toBe("missing");
      expect(result.models).toEqual([]);
    } finally {
      if (previousVitest === undefined) {
        delete process.env.VITEST;
      } else {
        process.env.VITEST = previousVitest;
      }
    }
  });

  it("treats a serving-provider cache list as missing while the cache path is hidden", async () => {
    const { dir, config } = project(freshCache());
    process.env.OPENROUTER_API_KEY = "sk-or";
    const result = await suggestProviderModels({
      config: {
        ...config,
        provider: "openrouter",
        providers: { openrouter: { translationModels: ["chat-a"] } },
      } as I18nConfig,
      projectRoot: dir,
      provider: "openrouter",
      profile: "quality",
      servingList: "cache",
    });
    expect(result.servingCache).toBe("missing");
    expect(result.models).toEqual([]);
  });

  it("ignores a serving-provider cache list for providers other than OpenRouter", async () => {
    const { dir, config } = project(freshCache());
    process.env.OPENAI_API_KEY = "sk-test";
    vi.stubGlobal("fetch", async () => new Response(catalogBody, { status: 200 }));
    const result = await suggestProviderModels({
      config,
      projectRoot: dir,
      provider: "openai",
      profile: "quality",
      servingList: "cache",
    });
    expect(result.servingCache).toBeUndefined();
    expect(result.models.map((row) => row.id)).toEqual(
      expect.arrayContaining(["chat-a", "chat-b"])
    );
  });

  it("drops failed empty cache rows and refreshes a catalog list from disk", async () => {
    const { dir, config } = project(freshCache());
    const previousVitest = process.env.VITEST;
    delete process.env.VITEST;
    process.env.OPENROUTER_API_KEY = "sk-or";
    const now = new Date().toISOString();
    fs.writeFileSync(
      path.join(dir, ".translation-cache", "openrouter-serving-providers.json"),
      `${JSON.stringify({
        cacheVersion: 1,
        models: {
          "chat-a": { resolvedId: "chat-a", providerCount: 2, checkedAt: now },
          "chat-empty": {
            resolvedId: "chat-empty",
            providerCount: 0,
            checkedAt: "2020-01-01T00:00:00.000Z",
          },
          "chat-ghost": { resolvedId: "chat-ghost", providerCount: 1, checkedAt: now },
        },
      })}\n`
    );
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/endpoints")) {
        if (url.includes("chat-empty")) {
          return new Response("unavailable", { status: 500 });
        }
        const id = url.split("/models/")[1]?.replace(/\/endpoints$/, "") ?? "chat-a";
        return new Response(
          JSON.stringify({ data: { id, endpoints: [{ provider_name: "Test" }] } }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          data: [
            {
              id: "chat-a",
              name: "Chat A",
              pricing: { prompt: "0.000003", completion: "0.000012" },
            },
            {
              id: "chat-b",
              name: "Chat B",
              pricing: { prompt: "0.000003", completion: "0.000012" },
            },
            {
              id: "chat-empty",
              name: "Chat Empty",
              pricing: { prompt: "0.000003", completion: "0.000012" },
            },
          ],
        }),
        { status: 200 }
      );
    });
    const openrouter = {
      ...config,
      provider: "openrouter",
      providers: { openrouter: { translationModels: ["chat-a"] } },
    } as I18nConfig;
    try {
      const cached = await suggestProviderModels({
        config: openrouter,
        projectRoot: dir,
        provider: "openrouter",
        profile: "quality",
        servingList: "cache",
      });
      expect(cached.servingCache).toBe("applied");
      expect(cached.models.map((row) => row.id)).toEqual(["chat-a"]);
      expect(cached.warnings.some((warning) => warning.includes("serving providers"))).toBe(false);

      const listed = await suggestProviderModels({
        config: openrouter,
        projectRoot: dir,
        provider: "openrouter",
        profile: "quality",
      });
      expect(listed.servingCache).toBeUndefined();
      expect(listed.models.map((row) => row.id).sort()).toEqual(["chat-a", "chat-b"]);
      expect(listed.warnings.some((warning) => warning.includes("serving providers"))).toBe(false);
    } finally {
      if (previousVitest === undefined) {
        delete process.env.VITEST;
      } else {
        process.env.VITEST = previousVitest;
      }
    }
  });
});
