import { execFileSync } from "node:child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { runGlossaryReviewCheck } from "../../src/cli/glossary-review.js";
import { TranslationCache } from "../../src/core/cache.js";
import { mergeWithDefaults, parseI18nConfig, toDocTranslateConfig } from "../../src/core/config.js";
import { buildMarkdownExtractOpts } from "../../src/cli/doc-translate.js";
import { MarkdownExtractor } from "../../src/extractors/markdown-extractor.js";
import {
  chunkGlossaryReviewIssues,
  glossaryReviewLlmSystemPrompt,
  parseGlossaryReviewLlmResponse,
  reviewGlossaryIssuesWithLlm,
  type GlossaryReviewChat,
} from "../../src/glossary/glossary-review-llm.js";
import { buildGlossaryReviewSnapshot } from "../../src/glossary/glossary-review-service.js";
import {
  glossaryReviewStorePath,
  readGlossaryReviewStore,
} from "../../src/glossary/glossary-review-store.js";
import type { GlossaryReviewIssue } from "../../src/glossary/glossary-review-service.js";
import { createTranslationDashboardApp } from "../../src/server/translation-dashboard.js";

const HI_SAVE = "परिवर्तन सहेजें";

function writeProject(dir: string, files: Record<string, string>): void {
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, "utf8");
  }
}

function makeConfig() {
  return parseI18nConfig(
    mergeWithDefaults({
      sourceLocale: "en-GB",
      targetLocales: ["hi"],
      cacheDir: ".translation-cache",
      ui: { sourceRoots: [], stringsJson: "strings.json", flatOutputDir: "locales" },
      docs: [
        {
          contentPaths: ["docs"],
          outputDir: "out",
          addFrontmatter: false,
          docsOutput: { style: "nested" as const },
        },
      ],
      glossary: { userGlossary: "glossary-user.csv" },
      openrouter: {
        baseUrl: "https://openrouter.ai/api/v1",
        translationModels: ["m"],
        maxTokens: 100,
        temperature: 0.1,
      },
      features: { translateDocs: true, translateUIStrings: false },
    })
  );
}

function issue(
  partial: Partial<GlossaryReviewIssue> & Pick<GlossaryReviewIssue, "id" | "locale">
): GlossaryReviewIssue {
  return {
    status: "open",
    relPath: "docs/a.md",
    sourceHash: "abcd1234",
    sourceText: "Use **Save changes**.",
    chosenText: "Save changes.",
    chosenModel: "test/model",
    startLine: 1,
    term: "Save changes",
    expectedTranslation: HI_SAVE,
    message: "missing",
    cacheFlagged: true,
    ...partial,
  };
}

describe("glossary review LLM helpers", () => {
  it("tells the model that backtick-wrapped labels are a source markup miss", () => {
    const prompt = glossaryReviewLlmSystemPrompt();
    expect(prompt).toContain("Inline code is restored verbatim from the English source");
    expect(prompt).toContain("consider removing the backticks from the source");
    expect(prompt).toContain("do not say a tab or page name should remain in English");
    expect(prompt).toContain("you must add a correction suggestion");
    expect(prompt).toContain('suggestedText is "Use **Speichern**."');
    expect(prompt).toContain("Omit suggestedText for FALSE_POSITIVE");
    expect(prompt).toContain("source backticks must be removed first");
  });

  it("parses fenced JSON and marks missing ids as UNSURE", () => {
    const parsed = parseGlossaryReviewLlmResponse(
      '```json\n{"reviews":[{"id":"a","verdict":"FALSE_POSITIVE","reason":"Inflected form is acceptable.","suggestedText":"ignore me"}]}\n```',
      ["a", "b"]
    );
    expect(parsed).toEqual([
      {
        id: "a",
        verdict: "FALSE_POSITIVE",
        reason: "Inflected form is acceptable.",
      },
      {
        id: "b",
        verdict: "UNSURE",
        reason: "The model did not return a verdict for this issue.",
      },
    ]);
  });

  it("keeps a suggested correction for true-positive and unsure verdicts", () => {
    const parsed = parseGlossaryReviewLlmResponse(
      JSON.stringify({
        reviews: [
          {
            id: "a",
            verdict: "TRUE_POSITIVE",
            reason: "Restore the catalog label.",
            suggestedText: "  Use Speichern.  ",
          },
          {
            id: "b",
            verdict: "UNSURE",
            reason: "The wording may be acceptable.",
            suggestedText: "Use Enregistrer.",
          },
        ],
      }),
      ["a", "b"]
    );
    expect(parsed).toEqual([
      {
        id: "a",
        verdict: "TRUE_POSITIVE",
        reason: "Restore the catalog label.",
        suggestedText: "  Use Speichern.  ",
      },
      {
        id: "b",
        verdict: "UNSURE",
        reason: "The wording may be acceptable.",
        suggestedText: "Use Enregistrer.",
      },
    ]);
  });

  it("chunks open issues by locale", () => {
    const batches = chunkGlossaryReviewIssues(
      [
        issue({ id: "1", locale: "hi" }),
        issue({ id: "2", locale: "de" }),
        issue({ id: "3", locale: "hi" }),
        issue({ id: "4", locale: "hi", status: "acknowledged" }),
      ],
      2
    );
    expect(batches.map((batch) => batch.map((item) => item.id))).toEqual([
      ["1", "3"],
      ["4"],
      ["2"],
    ]);
  });

  it("marks a batch UNSURE when the model response is not JSON", async () => {
    const chat: GlossaryReviewChat = async () => ({
      content: "I cannot decide.",
      model: "test/reviewer",
    });
    const result = await reviewGlossaryIssuesWithLlm([issue({ id: "x", locale: "hi" })], chat);
    expect(result.reviews).toEqual([
      {
        id: "x",
        verdict: "UNSURE",
        reason: expect.stringContaining("could not be read"),
        model: "test/reviewer",
      },
    ]);
  });
});

describe("glossary review check command", () => {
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

  function setupOneFlag(): {
    cwd: string;
    config: ReturnType<typeof makeConfig>;
    configPath: string;
    issueId: string;
  } {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "glossary-review-llm-"));
    const cwd = dir;
    const config = makeConfig();
    const configPath = path.join(cwd, "ai-i18n-tools.config.json");
    writeProject(cwd, {
      "ai-i18n-tools.config.json": `${JSON.stringify({ sourceLocale: "en-GB" }, null, 2)}\n`,
      "strings.json": `${JSON.stringify({
        save: { source: "Save changes", translated: { hi: HI_SAVE } },
      })}\n`,
      "glossary-user.csv": `"Original language string","locale","Translation","Force","Context"\n`,
      "docs/flag.md": "Use **Save changes** on this page.\n",
    });
    cache = new TranslationCache(path.join(cwd, ".translation-cache"));
    const extractor = new MarkdownExtractor();
    const docConfig = toDocTranslateConfig(config, config.docs[0]!);
    const rel = "docs/flag.md";
    const source = "Use **Save changes** on this page.\n";
    const segments = extractor.extract(source, rel, buildMarkdownExtractOpts(docConfig.doc));
    for (const segment of segments) {
      if (!segment.translatable) continue;
      cache.setSegment(
        segment.hash,
        "hi",
        segment.content,
        "इस पृष्ठ पर Save changes उपयोग करें।",
        "test/model",
        rel,
        1,
        undefined,
        true
      );
    }
    const snapshot = buildGlossaryReviewSnapshot({ cwd, config, configPath, cache });
    return { cwd, config, configPath, issueId: snapshot.issues[0]!.id };
  }

  function idsFromPrompt(user: string): string[] {
    return [...user.matchAll(/- Id: (\S+)/g)].map((match) => match[1]!);
  }

  it("dry-run counts open warnings without calling a model", async () => {
    const { cwd, config, configPath } = setupOneFlag();
    let called = 0;
    const logs: string[] = [];
    const original = console.log;
    console.log = (...args: unknown[]) => {
      logs.push(args.map(String).join(" "));
    };
    try {
      const code = await runGlossaryReviewCheck({
        cwd,
        config,
        configPath,
        dryRun: true,
        chat: async () => {
          called += 1;
          throw new Error("model should not be called");
        },
      });
      expect(code).toBe(0);
    } finally {
      console.log = original;
    }
    expect(called).toBe(0);
    expect(logs.join("\n")).toMatch(/Would ask a model to review 1 open glossary-label warnings/);
    expect(fs.existsSync(path.join(cwd, ".translation-cache", "glossary-review-llm.md"))).toBe(
      false
    );
  });

  it("logs the selected model and still reviews with the injected chat", async () => {
    const { cwd, config, configPath } = setupOneFlag();
    const logs: string[] = [];
    const original = console.log;
    console.log = (...args: unknown[]) => {
      logs.push(args.map(String).join(" "));
    };
    try {
      const code = await runGlossaryReviewCheck({
        cwd,
        config,
        configPath,
        model: "google/gemma-4-31b-it",
        chat: async ({ user }) => ({
          model: "google/gemma-4-31b-it",
          content: JSON.stringify({
            reviews: idsFromPrompt(user).map((id) => ({
              id,
              verdict: "UNSURE",
              reason: "The Hindi sentence needs a human decision.",
            })),
          }),
        }),
      });
      expect(code).toBe(0);
    } finally {
      console.log = original;
    }
    expect(logs.join("\n")).toContain(
      "Asking google/gemma-4-31b-it to review 1 open glossary-label warnings"
    );
    expect(logs.join("\n")).toContain("Models: google/gemma-4-31b-it");
  });

  it("lists --model on glossary-review check --help", () => {
    const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
    const binShim = path.join(repoRoot, "bin", "ai-i18n-tools.mjs");
    const help = execFileSync(process.execPath, [binShim, "glossary-review", "check", "--help"], {
      encoding: "utf8",
      cwd: repoRoot,
      env: { ...process.env, AI_I18N_LANG: "en-GB" },
    });
    expect(help).toContain("--model <id>");
    expect(help).toContain("Review with this model only");
  });

  it("writes verdicts and acknowledges only model-confirmed false positives", async () => {
    const { cwd, config, configPath, issueId } = setupOneFlag();
    const logs: string[] = [];
    const original = console.log;
    console.log = (...args: unknown[]) => {
      logs.push(args.map(String).join(" "));
    };
    try {
      const code = await runGlossaryReviewCheck({
        cwd,
        config,
        configPath,
        chat: async ({ user }) => ({
          model: "test/reviewer",
          content: JSON.stringify({
            reviews: idsFromPrompt(user).map((id) => ({
              id,
              verdict: id === issueId ? "FALSE_POSITIVE" : "UNSURE",
              reason: "The Hindi sentence is acceptable without the catalog spelling.",
            })),
          }),
        }),
      });
      expect(code).toBe(0);
    } finally {
      console.log = original;
    }
    const report = fs.readFileSync(
      path.join(cwd, ".translation-cache", "glossary-review-llm.md"),
      "utf8"
    );
    expect(report).toContain("FALSE_POSITIVE");
    expect(report).toContain(issueId);
    expect(report).toContain("False positives were acknowledged automatically.");
    expect(report).toContain("Acknowledged automatically as a false positive.");
    expect(logs.join("\n")).toContain("glossary-review-llm.md");
    expect(logs.join("\n")).not.toContain("# Glossary review — model check");
    expect(logs.join("\n")).toContain("False positives");
    expect(logs.join("\n")).toContain("Models: test/reviewer");
    expect(logs.join("\n")).toMatch(/Acknowledged 1 model-confirmed false positive/);
    const store = readGlossaryReviewStore(glossaryReviewStorePath(configPath));
    expect(store.decisions).toHaveLength(1);
    expect(store.decisions[0]?.kind).toBe("ack");
    const snapshot = buildGlossaryReviewSnapshot({ cwd, config, configPath, cache: cache! });
    expect(snapshot.counts.openIssues).toBe(0);
    const current = fs.readFileSync(
      path.join(cwd, ".translation-cache", "glossary-review-current.md"),
      "utf8"
    );
    expect(current).toContain("Open labels: 0");
  });

  it("leaves false positives open with applyAcks false", async () => {
    const { cwd, config, configPath, issueId } = setupOneFlag();
    const logs: string[] = [];
    const original = console.log;
    console.log = (...args: unknown[]) => {
      logs.push(args.map(String).join(" "));
    };
    try {
      const code = await runGlossaryReviewCheck({
        cwd,
        config,
        configPath,
        applyAcks: false,
        chat: async ({ user }) => ({
          model: "test/reviewer",
          content: JSON.stringify({
            reviews: idsFromPrompt(user).map((id) => ({
              id,
              verdict: "FALSE_POSITIVE",
              reason: "The Hindi sentence is acceptable without the catalog spelling.",
            })),
          }),
        }),
      });
      expect(code).toBe(0);
    } finally {
      console.log = original;
    }
    const report = fs.readFileSync(
      path.join(cwd, ".translation-cache", "glossary-review-llm.md"),
      "utf8"
    );
    expect(report).toContain(`Acknowledge: \`ai-i18n-tools glossary-review ack ${issueId}\``);
    expect(logs.join("\n")).toContain("--no-apply-acks");
    expect(fs.existsSync(glossaryReviewStorePath(configPath))).toBe(false);
    const snapshot = buildGlossaryReviewSnapshot({ cwd, config, configPath, cache: cache! });
    expect(snapshot.counts.openIssues).toBe(1);
  });

  it("does not acknowledge a true positive", async () => {
    const { cwd, config, configPath } = setupOneFlag();
    const original = console.log;
    console.log = () => undefined;
    try {
      const code = await runGlossaryReviewCheck({
        cwd,
        config,
        configPath,
        chat: async ({ user }) => ({
          model: "test/reviewer",
          content: JSON.stringify({
            reviews: idsFromPrompt(user).map((id) => ({
              id,
              verdict: "TRUE_POSITIVE",
              reason: "The catalog wording is missing.",
            })),
          }),
        }),
      });
      expect(code).toBe(0);
    } finally {
      console.log = original;
    }
    expect(fs.existsSync(glossaryReviewStorePath(configPath))).toBe(false);
    const snapshot = buildGlossaryReviewSnapshot({ cwd, config, configPath, cache: cache! });
    expect(snapshot.counts.openIssues).toBe(1);
  });

  it("does not save a suggested correction that fails validation", async () => {
    const { cwd, config, configPath } = setupOneFlag();
    const warnings: string[] = [];
    const originalLog = console.log;
    const originalWarn = console.warn;
    console.log = () => undefined;
    console.warn = (...args: unknown[]) => {
      warnings.push(args.map(String).join(" "));
    };
    try {
      const code = await runGlossaryReviewCheck({
        cwd,
        config,
        configPath,
        applyFixes: true,
        chat: async ({ user }) => ({
          model: "test/reviewer",
          content: JSON.stringify({
            reviews: idsFromPrompt(user).map((id) => ({
              id,
              verdict: "TRUE_POSITIVE",
              reason: "The catalog wording is missing.",
              suggestedText: "इस पृष्ठ पर Save changes उपयोग करें।",
            })),
          }),
        }),
      });
      expect(code).toBe(0);
    } finally {
      console.log = originalLog;
      console.warn = originalWarn;
    }
    expect(warnings.join("\n")).toMatch(/Could not apply the suggested correction/);
    expect(fs.existsSync(glossaryReviewStorePath(configPath))).toBe(false);
  });

  it("saves a validated suggested correction", async () => {
    const { cwd, config, configPath } = setupOneFlag();
    const original = console.log;
    console.log = () => undefined;
    try {
      const code = await runGlossaryReviewCheck({
        cwd,
        config,
        configPath,
        applyFixes: true,
        chat: async ({ user }) => ({
          model: "test/reviewer",
          content: JSON.stringify({
            reviews: idsFromPrompt(user).map((id) => ({
              id,
              verdict: "TRUE_POSITIVE",
              reason: "Restore the catalog label.",
              suggestedText: `इस पृष्ठ पर **${HI_SAVE}** उपयोग करें।`,
            })),
          }),
        }),
      });
      expect(code).toBe(0);
    } finally {
      console.log = original;
    }
    const store = readGlossaryReviewStore(glossaryReviewStorePath(configPath));
    expect(store.decisions).toHaveLength(1);
    expect(store.decisions[0]?.kind).toBe("fix");
  });

  it("dashboard check returns model verdicts without saving decisions", async () => {
    const { cwd, config, configPath, issueId } = setupOneFlag();
    const app = createTranslationDashboardApp(cache!, {
      cwd,
      sourceLocale: "en-GB",
      targetLocales: ["hi"],
      configPath,
      suggestion: {
        config,
        projectRoot: cwd,
        configPath,
        activeProvider: "openrouter",
        providerNames: ["openrouter"],
      },
      glossaryReviewChat: async ({ user }) => ({
        model: "test/reviewer",
        content: JSON.stringify({
          reviews: idsFromPrompt(user).map((id) => ({
            id,
            verdict: "FALSE_POSITIVE",
            reason: "Inflected Hindi is acceptable.",
          })),
        }),
      }),
    });
    const server = createServer(app);
    await new Promise<void>((resolve, reject) => {
      server.listen(0, "127.0.0.1", () => resolve());
      server.on("error", reject);
    });
    const addr = server.address() as AddressInfo;
    try {
      const res = await fetch(`http://127.0.0.1:${addr.port}/api/glossary-review/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "google/gemma-4-31b-it" }),
      });
      expect(res.ok).toBe(true);
      const body = (await res.json()) as {
        reviews: Array<{ id: string; verdict: string }>;
      };
      expect(body.reviews).toEqual([
        expect.objectContaining({ id: issueId, verdict: "FALSE_POSITIVE" }),
      ]);
      expect(fs.existsSync(glossaryReviewStorePath(configPath))).toBe(false);
      expect(fs.existsSync(path.join(cwd, ".translation-cache", "glossary-review-llm.md"))).toBe(
        true
      );
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });

  it("dashboard retranslate writes the selected model result to the cache", async () => {
    const { cwd, config, configPath, issueId } = setupOneFlag();
    const app = createTranslationDashboardApp(cache!, {
      cwd,
      sourceLocale: "en-GB",
      targetLocales: ["hi"],
      configPath,
      suggestion: {
        config,
        projectRoot: cwd,
        configPath,
        activeProvider: "openrouter",
        providerNames: ["openrouter"],
      },
      glossaryReviewTranslateSegment: async ({ content, model, labelMissHints }) => {
        expect(labelMissHints).toEqual([{ term: "Save changes", translation: HI_SAVE }]);
        return {
          content: content.split("Save changes").join(HI_SAVE),
          model,
        };
      },
    });
    const server = createServer(app);
    await new Promise<void>((resolve, reject) => {
      server.listen(0, "127.0.0.1", () => resolve());
      server.on("error", reject);
    });
    const addr = server.address() as AddressInfo;
    try {
      const res = await fetch(`http://127.0.0.1:${addr.port}/api/glossary-review/retranslate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: issueId, model: "test/other" }),
      });
      expect(res.ok).toBe(true);
      const body = (await res.json()) as { text: string; model: string; glossaryWarning: boolean };
      expect(body.model).toBe("test/other");
      expect(body.text).toContain(HI_SAVE);
      expect(body.glossaryWarning).toBe(false);
      const snapshot = buildGlossaryReviewSnapshot({ cwd, config, configPath, cache: cache! });
      expect(snapshot.issues.filter((issue) => issue.status === "open")).toHaveLength(0);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });
});
