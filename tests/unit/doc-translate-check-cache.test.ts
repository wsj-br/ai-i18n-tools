import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LlmClient } from "../../src/api/llm-client.js";
import {
  buildMarkdownExtractOpts,
  translateMarkdownFile,
  type TranslateRunOptions,
} from "../../src/cli/doc-translate.js";
import { hashFileContent } from "../../src/cli/helpers.js";
import { mergeWithDefaults, parseI18nConfig, toDocTranslateConfig } from "../../src/core/config.js";
import { TranslationCache } from "../../src/core/cache.js";
import { documentationFileTrackingKey } from "../../src/core/doc-file-tracking.js";
import type { Segment } from "../../src/core/types.js";
import { MarkdownExtractor } from "../../src/extractors/markdown-extractor.js";
import { Glossary } from "../../src/glossary/glossary.js";
import { computeGuidanceFingerprint } from "../../src/glossary/translation-context.js";

const SOURCE = "Hello world.\n";
const HI_TRANSLATION = "नमस्ते दुनिया।";

function makeDocConfig() {
  const full = parseI18nConfig(
    mergeWithDefaults({
      sourceLocale: "en-GB",
      targetLocales: ["hi"],
      cacheDir: ".translation-cache",
      docs: [
        {
          contentPaths: ["page.md"],
          outputDir: "out",
          addFrontmatter: false,
          docsOutput: { style: "nested" as const },
        },
      ],
      openrouter: {
        baseUrl: "https://openrouter.ai/api/v1",
        translationModels: ["m"],
        maxTokens: 100,
        temperature: 0.1,
      },
      features: {
        translateDocs: true,
        translateUIStrings: false,
      },
    })
  );
  return toDocTranslateConfig(full, full.docs[0]!);
}

function baseOpts(cwd: string, extra?: Partial<TranslateRunOptions>): TranslateRunOptions {
  return {
    cwd,
    locales: ["hi"],
    dryRun: false,
    force: false,
    forceUpdate: false,
    noCache: false,
    verbose: false,
    documentationBlockIndex: 0,
    ...extra,
  };
}

describe("translateMarkdownFile file-level skip vs --check-cache", () => {
  let dir: string | undefined;
  let cache: TranslationCache | undefined;

  afterEach(() => {
    cache?.close();
    cache = undefined;
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
      dir = undefined;
    }
  });

  function setupUnchangedHiFile(): {
    cwd: string;
    abs: string;
    config: ReturnType<typeof makeDocConfig>;
  } {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "doc-check-cache-"));
    const abs = path.join(dir, "page.md");
    const outPath = path.join(dir, "out", "hi", "page.md");
    fs.writeFileSync(abs, SOURCE, "utf8");
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, `${HI_TRANSLATION}\n`, "utf8");
    const nowSec = Date.now() / 1000;
    fs.utimesSync(abs, nowSec - 20, nowSec - 20);
    fs.utimesSync(outPath, nowSec, nowSec);

    cache = new TranslationCache(":memory:");
    const fileHash = hashFileContent(SOURCE);
    cache.setFileStatus(documentationFileTrackingKey(0, "page.md"), "hi", fileHash);

    const config = makeDocConfig();
    const md = new MarkdownExtractor();
    const segments = md.extract(SOURCE, "page.md", buildMarkdownExtractOpts(config.doc));
    for (const s of segments) {
      if (s.translatable) {
        cache.setSegment(s.hash, "hi", s.content, HI_TRANSLATION, "test/model", "page.md", 1);
      }
    }
    return { cwd: dir, abs, config };
  }

  it("skips an unchanged tracked file for hi without --check-cache", async () => {
    const { cwd, abs, config } = setupUnchangedHiFile();
    const glossary = new Glossary(undefined, undefined, ["hi"]);
    const { skipped, totals } = await translateMarkdownFile(
      abs,
      "page.md",
      "hi",
      config,
      cache!,
      null,
      glossary,
      baseOpts(cwd),
      new Set(),
      new Set(["page.md"])
    );
    expect(skipped).toBe(true);
    expect(totals.filesSkipped).toBe(1);
    expect(totals.filesProcessed).toBe(0);
    expect(totals.filesWritten).toBe(0);
  });

  it("reprocesses an unchanged tracked es file when --check-cache is set", async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "doc-check-cache-es-"));
    const abs = path.join(dir, "page.md");
    const outPath = path.join(dir, "out", "es", "page.md");
    const source = "Hello world.\n";
    const translated = "Hola mundo.\n";
    fs.writeFileSync(abs, source, "utf8");
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, translated, "utf8");
    const nowSec = Date.now() / 1000;
    fs.utimesSync(abs, nowSec - 20, nowSec - 20);
    fs.utimesSync(outPath, nowSec, nowSec);

    cache = new TranslationCache(":memory:");
    const fileHash = hashFileContent(source);
    cache.setFileStatus(documentationFileTrackingKey(0, "page.md"), "es", fileHash);
    const full = parseI18nConfig(
      mergeWithDefaults({
        sourceLocale: "en-GB",
        targetLocales: ["es"],
        cacheDir: ".translation-cache",
        docs: [
          {
            contentPaths: ["page.md"],
            outputDir: "out",
            addFrontmatter: false,
            docsOutput: { style: "nested" as const },
          },
        ],
        openrouter: {
          baseUrl: "https://openrouter.ai/api/v1",
          translationModels: ["m"],
          maxTokens: 100,
          temperature: 0.1,
        },
        features: {
          translateDocs: true,
          translateUIStrings: false,
        },
      })
    );
    const config = toDocTranslateConfig(full, full.docs[0]!);
    const md = new MarkdownExtractor();
    const segments = md.extract(source, "page.md", buildMarkdownExtractOpts(config.doc));
    for (const s of segments) {
      if (s.translatable) {
        cache.setSegment(s.hash, "es", s.content, translated, "test/model", "page.md", 1);
      }
    }
    const glossary = new Glossary(undefined, undefined, ["es"]);
    const { skipped, totals } = await translateMarkdownFile(
      abs,
      "page.md",
      "es",
      config,
      cache,
      null,
      glossary,
      {
        cwd: dir,
        locales: ["es"],
        dryRun: false,
        force: false,
        forceUpdate: false,
        noCache: false,
        verbose: false,
        documentationBlockIndex: 0,
        checkCache: true,
      },
      new Set(),
      new Set(["page.md"])
    );
    expect(skipped).toBe(false);
    expect(totals.filesProcessed).toBe(1);
    expect(totals.segmentsCached).toBeGreaterThan(0);
    expect(totals.segmentsTranslated).toBe(0);
  });

  it("reprocesses an unchanged tracked hi file when --check-cache is set", async () => {
    const { cwd, abs, config } = setupUnchangedHiFile();
    const glossary = new Glossary(undefined, undefined, ["hi"]);
    const { skipped, totals } = await translateMarkdownFile(
      abs,
      "page.md",
      "hi",
      config,
      cache!,
      null,
      glossary,
      baseOpts(cwd, { checkCache: true }),
      new Set(),
      new Set(["page.md"])
    );
    expect(skipped).toBe(false);
    expect(totals.filesProcessed).toBe(1);
    expect(totals.filesWritten).toBe(1);
    expect(totals.segmentsCached).toBeGreaterThan(0);
    expect(totals.segmentsTranslated).toBe(0);
  });
});

const ES_SOURCE =
  "Neither format includes `/app/data/.duplistatus.key`. Back up that file as well if you need to restore encrypted settings on another instance. Keep the key private and preserve its `0400` permissions.\n";
const ES_BAD =
  "Ninguno de los formatos incluye `/app/data/.duplistatus.key`. Realice también una copia de seguridad de ese archivo si necesita restaurar la {{Configuración}} cifrada en otra instancia. Mantenga la clave privada y conserve sus permisos `0400`.";

function makeEsDocConfig() {
  const full = parseI18nConfig(
    mergeWithDefaults({
      sourceLocale: "en-GB",
      targetLocales: ["es"],
      cacheDir: ".translation-cache",
      docs: [
        {
          contentPaths: ["page.md"],
          outputDir: "out",
          addFrontmatter: false,
          docsOutput: { style: "nested" as const },
        },
      ],
      openrouter: {
        baseUrl: "https://openrouter.ai/api/v1",
        translationModels: ["m"],
        maxTokens: 100,
        temperature: 0.1,
      },
      features: {
        translateDocs: true,
        translateUIStrings: false,
      },
    })
  );
  return toDocTranslateConfig(full, full.docs[0]!);
}

describe("translateMarkdownFile rejects cached invented glossary wrappers", () => {
  let dir: string | undefined;
  let cache: TranslationCache | undefined;

  afterEach(() => {
    cache?.close();
    cache = undefined;
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
      dir = undefined;
    }
  });

  it("does not reuse a stored {{Configuración}} translation", async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "doc-invented-braces-cache-"));
    const abs = path.join(dir, "page.md");
    const outPath = path.join(dir, "out", "es", "page.md");
    fs.writeFileSync(abs, ES_SOURCE, "utf8");
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, `${ES_BAD}\n`, "utf8");

    cache = new TranslationCache(":memory:");
    const config = makeEsDocConfig();
    const md = new MarkdownExtractor();
    const segments = md.extract(ES_SOURCE, "page.md", buildMarkdownExtractOpts(config.doc));
    const translatable = segments.filter((s) => s.translatable);
    expect(translatable.length).toBeGreaterThan(0);
    for (const s of translatable) {
      cache.setSegment(s.hash, "es", s.content, ES_BAD, "test/model", "page.md", 1);
    }

    const glossary = new Glossary(undefined, undefined, ["es"]);
    const client = {
      getConfiguredModels: () => ["m"],
      translateDocumentBatch: vi.fn(async (batch: Segment[]) => {
        const translations = new Map<number, string>();
        for (let i = 0; i < batch.length; i++) {
          translations.set(
            i,
            batch[i]!.content.replace(/encrypted settings/g, "Configuración cifrada")
          );
        }
        return {
          translations,
          model: "m",
          usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
          cost: 0,
        };
      }),
      translateDocumentSegment: vi.fn(async (text: string) => ({
        content: text.replace(/encrypted settings/g, "Configuración cifrada"),
        model: "m",
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
        cost: 0,
        debugPrompt: { systemPrompt: "", userContent: "" },
        rawAssistantContent: "",
      })),
    } as unknown as LlmClient;

    const { skipped, totals } = await translateMarkdownFile(
      abs,
      "page.md",
      "es",
      config,
      cache,
      client,
      glossary,
      {
        cwd: dir,
        locales: ["es"],
        dryRun: false,
        force: false,
        forceUpdate: true,
        noCache: false,
        verbose: false,
        documentationBlockIndex: 0,
      },
      new Set(),
      new Set(["page.md"])
    );

    expect(skipped).toBe(false);
    expect(totals.segmentsCached).toBe(0);
    expect(totals.segmentsTranslated).toBe(1);
    const written = fs.readFileSync(outPath, "utf8");
    expect(written).not.toContain("{{Configuración}}");
    expect(written).toContain("Configuración cifrada");
    const stored = cache.getSegment(translatable[0]!.hash, "es");
    expect(stored).not.toBeNull();
    expect(stored).not.toContain("{{Configuración}}");
    expect(stored).toContain("Configuración cifrada");
  });
});

describe("translateMarkdownFile glossary model retries", () => {
  it.each([
    { scenario: "a batch glossary miss", recheck: false, batchText: "Consulta aquí." },
    {
      scenario: "a previously cached glossary miss",
      recheck: true,
      batchText: "Consulta Otros modelos aquí.",
    },
  ])(
    "tries the entire single-segment model chain after $scenario",
    async ({ recheck, batchText }) => {
      const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "doc-glossary-model-chain-"));
      const cache = new TranslationCache(":memory:");
      try {
        const abs = path.join(cwd, "page.md");
        const strings = path.join(cwd, "strings.json");
        const source = "See **Other Models** here.\n";
        fs.writeFileSync(abs, source, "utf8");
        fs.writeFileSync(
          strings,
          JSON.stringify({ a: { source: "Other Models", translated: { es: "Otros modelos" } } }),
          "utf8"
        );
        const glossary = new Glossary(strings, undefined, ["es"]);
        const models = Array.from({ length: 10 }, (_, i) => `model-${i + 1}`);
        const usage = { inputTokens: 1, outputTokens: 1, totalTokens: 2 };
        const accepted = "Consulta **Otros modelos** aquí.";
        const config = makeEsDocConfig();
        const segment = new MarkdownExtractor()
          .extract(source, "page.md", buildMarkdownExtractOpts(config.doc))
          .find((seg) => seg.translatable)!;
        const contextHash = computeGuidanceFingerprint(glossary, "es", "");
        if (recheck) {
          cache.setSegment(
            segment.hash,
            "es",
            segment.content,
            "Consulta **aquí** por favor.",
            "cached-model",
            "page.md",
            1,
            contextHash,
            true
          );
        }
        const translateDocumentSegment = vi.fn(
          async (
            _text: string,
            _locale: string,
            _hints: string[],
            opts?: { startModelIndex: number }
          ) => {
            const index = opts?.startModelIndex ?? 0;
            return {
              content: index === models.length - 1 ? accepted : "Consulta Otros modelos aquí.",
              model: models[index]!,
              usage,
              cost: 0,
            };
          }
        );
        const client = {
          getConfiguredModels: () => models,
          translateDocumentBatch: vi.fn(async () => ({
            translations: new Map([[0, batchText]]),
            // Earlier models did not produce a usable batch response.
            model: models[3]!,
            usage,
            cost: 0,
          })),
          translateDocumentSegment,
        } as unknown as LlmClient;

        const { totals } = await translateMarkdownFile(
          abs,
          "page.md",
          "es",
          config,
          cache,
          client,
          glossary,
          baseOpts(cwd, { locales: ["es"], recheckGlossaryWarnings: recheck }),
          new Set(),
          new Set(["page.md"])
        );

        expect(totals.individualSegmentTranslations).toBe(models.length);
        expect(translateDocumentSegment.mock.calls.map((call) => call[3]?.startModelIndex)).toEqual(
          models.map((_, i) => i)
        );
        expect(fs.readFileSync(path.join(cwd, "out", "es", "page.md"), "utf8")).toContain(accepted);
        expect(cache.getSegmentsBatch([segment.hash], "es", contextHash).get(segment.hash)).toEqual(
          {
            text: accepted,
            model: models[models.length - 1],
            glossaryWarning: false,
          }
        );
      } finally {
        cache.close();
        fs.rmSync(cwd, { recursive: true, force: true });
      }
    }
  );
});
