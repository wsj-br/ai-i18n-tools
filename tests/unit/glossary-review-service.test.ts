import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";
import type { LlmClient } from "../../src/api/llm-client.js";
import {
  buildMarkdownExtractOpts,
  translateMarkdownFile,
  type TranslateRunOptions,
} from "../../src/cli/doc-translate.js";
import {
  collectProjectGlossaryReviewSummary,
  printProjectGlossaryReviewSummary,
  runGlossaryReviewAck,
  runGlossaryReviewReport,
} from "../../src/cli/glossary-review.js";
import { TranslationCache } from "../../src/core/cache.js";
import { mergeWithDefaults, parseI18nConfig, toDocTranslateConfig } from "../../src/core/config.js";
import { MarkdownExtractor } from "../../src/extractors/markdown-extractor.js";
import { Glossary } from "../../src/glossary/glossary.js";
import {
  acknowledgeGlossaryReviewIssue,
  auditGlossaryReview,
  buildGlossaryReviewSnapshot,
  correctGlossaryReviewSegment,
  findActiveCorrection,
  glossaryReviewNewThisRunCount,
  previewGlossaryReviewPrune,
  undoGlossaryReviewDecision,
} from "../../src/glossary/glossary-review-service.js";
import {
  glossaryReviewStorePath,
  readGlossaryReviewStore,
} from "../../src/glossary/glossary-review-store.js";
import { renderGlossaryReviewCurrentReport } from "../../src/glossary/glossary-review-report.js";
import { createTranslationDashboardApp } from "../../src/server/translation-dashboard.js";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

const HI_SAVE = "परिवर्तन सहेजें";
const HI_LANG = "लक्ष्य भाषा";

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

describe("glossary review service", () => {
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

  function setupIncident(): {
    cwd: string;
    config: ReturnType<typeof makeConfig>;
    configPath: string;
    hindiIssueIds: string[];
  } {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "glossary-review-"));
    const cwd = dir;
    const config = makeConfig();
    const configPath = path.join(cwd, "ai-i18n-tools.config.json");
    const files: Record<string, string> = {
      "ai-i18n-tools.config.json": `${JSON.stringify(
        {
          sourceLocale: "en-GB",
          targetLocales: ["hi"],
          cacheDir: ".translation-cache",
          ui: { sourceRoots: [], stringsJson: "strings.json", flatOutputDir: "locales" },
          docs: [{ contentPaths: ["docs"], outputDir: "out" }],
        },
        null,
        2
      )}\n`,
      "strings.json": `${JSON.stringify({
        save: { source: "Save changes", translated: { hi: HI_SAVE } },
        lang: { source: "Target language", translated: { hi: HI_LANG } },
      })}\n`,
      "glossary-user.csv": `"Original language string","locale","Translation","Force","Context"\n`,
    };
    for (let i = 0; i < 113; i++) {
      files[`docs/flag-${i}.md`] = `Use **Save changes** on page ${i}.\n`;
    }
    files["docs/hindi.md"] = "Click **Save changes** then **Target language**.\n";
    writeProject(cwd, files);

    cache = new TranslationCache(path.join(cwd, ".translation-cache"));
    const extractor = new MarkdownExtractor();
    const docConfig = toDocTranslateConfig(config, config.docs[0]!);
    for (let i = 0; i < 113; i++) {
      const rel = `docs/flag-${i}.md`;
      const source = files[rel]!;
      const segments = extractor.extract(source, rel, buildMarkdownExtractOpts(docConfig.doc));
      for (const segment of segments) {
        if (!segment.translatable) continue;
        cache.setSegment(
          segment.hash,
          "hi",
          segment.content,
          `पृष्ठ ${i} पर Save changes उपयोग करें।`,
          "test/model",
          rel,
          1,
          undefined,
          true
        );
      }
    }
    const hindiRel = "docs/hindi.md";
    const hindiSource = files[hindiRel]!;
    const hindiSegments = extractor.extract(
      hindiSource,
      hindiRel,
      buildMarkdownExtractOpts(docConfig.doc)
    );
    for (const segment of hindiSegments) {
      if (!segment.translatable) continue;
      cache.setSegment(
        segment.hash,
        "hi",
        segment.content,
        "Save changes दबाएँ फिर Target language चुनें।",
        "test/model",
        hindiRel,
        1,
        undefined,
        true
      );
    }
    const snapshot = buildGlossaryReviewSnapshot({
      cwd,
      config,
      configPath,
      cache,
    });
    const hindiIssueIds = snapshot.issues
      .filter((issue) => issue.relPath === hindiRel && issue.status === "open")
      .map((issue) => issue.id);
    return { cwd, config, configPath, hindiIssueIds };
  }

  it("reconciles 114 flagged segments, including a Hindi segment with two misses", () => {
    const { cwd, config, configPath, hindiIssueIds } = setupIncident();
    const snapshot = buildGlossaryReviewSnapshot({ cwd, config, configPath, cache: cache! });
    expect(snapshot.counts.openSegments).toBe(114);
    expect(snapshot.counts.openIssues).toBe(115);
    expect(hindiIssueIds).toHaveLength(2);

    const runItems = [
      {
        locale: "hi",
        relPath: "docs/hindi.md",
        sourceText: "Click **Save changes** then **Target language**.",
        chosenModel: "test/model",
        chosenText: "Save changes दबाएँ फिर Target language चुनें।",
        candidates: [{ model: "alt/model", text: "other" }],
      },
    ];
    expect(glossaryReviewNewThisRunCount(snapshot, runItems)).toBe(1);

    const markdown = renderGlossaryReviewCurrentReport(snapshot, { cacheEnabled: true });
    expect(markdown).toContain("Open segments: 114");
    expect(markdown).toContain(hindiIssueIds[0]!);

    const json = JSON.parse(JSON.stringify(snapshot)) as typeof snapshot;
    expect(json.counts.openSegments).toBe(114);
  });

  it("acknowledges one Hindi label and leaves the second miss open", () => {
    const { cwd, config, configPath, hindiIssueIds } = setupIncident();
    acknowledgeGlossaryReviewIssue(
      { cwd, config, configPath, cache: cache! },
      { issueId: hindiIssueIds[0]! }
    );
    const snapshot = buildGlossaryReviewSnapshot({ cwd, config, configPath, cache: cache! });
    expect(snapshot.counts.openSegments).toBe(114);
    expect(
      snapshot.issues.filter(
        (issue) => issue.relPath === "docs/hindi.md" && issue.status === "open"
      )
    ).toHaveLength(1);
    expect(
      snapshot.issues.filter(
        (issue) => issue.relPath === "docs/hindi.md" && issue.status === "acknowledged"
      )
    ).toHaveLength(1);
  });

  it("rejects a stale issue id and dry-run does not write decisions", () => {
    const { cwd, config, configPath } = setupIncident();
    expect(() =>
      acknowledgeGlossaryReviewIssue(
        { cwd, config, configPath, cache: cache! },
        { issueId: "deadbeefdeadbeef" }
      )
    ).toThrow(/stale|Unknown/);
    const code = runGlossaryReviewAck({
      cwd,
      config,
      configPath,
      ids: [
        buildGlossaryReviewSnapshot({ cwd, config, configPath, cache: cache! }).issues.find(
          (issue) => issue.status === "open"
        )!.id,
      ],
      dryRun: true,
    });
    expect(code).toBe(0);
    expect(fs.existsSync(glossaryReviewStorePath(configPath))).toBe(false);
  });

  it("keeps a scoped correction off the shared cache and applies it only to that file", async () => {
    const { cwd, config, configPath } = setupIncident();
    writeProject(cwd, {
      "docs/copy.md": "Use **Save changes** on page 0.\n",
    });
    const snapshot = buildGlossaryReviewSnapshot({ cwd, config, configPath, cache: cache! });
    const issue = snapshot.issues.find(
      (item) => item.relPath === "docs/flag-0.md" && item.status === "open"
    )!;
    const approved = `पृष्ठ 0 पर **${HI_SAVE}** उपयोग करें।`;
    await correctGlossaryReviewSegment(
      { cwd, config, configPath, cache: cache! },
      { issueId: issue.id, approvedText: approved }
    );
    const row = cache!.getGlossaryReviewRow(issue.sourceHash, "hi");
    expect(row?.translatedText).not.toBe(approved);
    const store = readGlossaryReviewStore(glossaryReviewStorePath(configPath));
    const glossary = new Glossary(
      path.join(cwd, "strings.json"),
      path.join(cwd, "glossary-user.csv"),
      ["hi"]
    );
    expect(
      findActiveCorrection(store, glossary, {
        locale: "hi",
        relPath: "docs/flag-0.md",
        sourceText: issue.sourceText,
      })?.approvedText
    ).toBe(approved);
    expect(
      findActiveCorrection(store, glossary, {
        locale: "hi",
        relPath: "docs/copy.md",
        sourceText: issue.sourceText,
      })
    ).toBeUndefined();
    const pending = buildGlossaryReviewSnapshot(
      { cwd, config, configPath, cache: cache! },
      { status: "needs-review" }
    );
    expect(pending.counts.needsReview).toBeGreaterThan(0);
    expect(pending.decisions.some((decision) => decision.status === "pending-output")).toBe(true);
  });

  it("suspends a correction when a relevant glossary term changes", async () => {
    const { cwd, config, configPath } = setupIncident();
    const snapshot = buildGlossaryReviewSnapshot({ cwd, config, configPath, cache: cache! });
    const issue = snapshot.issues.find((item) => item.relPath === "docs/flag-1.md")!;
    await correctGlossaryReviewSegment(
      { cwd, config, configPath, cache: cache! },
      { issueId: issue.id, approvedText: `पृष्ठ 1 पर **${HI_SAVE}** उपयोग करें।` }
    );
    fs.writeFileSync(
      path.join(cwd, "strings.json"),
      `${JSON.stringify({
        save: { source: "Save changes", translated: { hi: "बदलाव सहेजें" } },
        lang: { source: "Target language", translated: { hi: HI_LANG } },
      })}\n`
    );
    const next = buildGlossaryReviewSnapshot({ cwd, config, configPath, cache: cache! });
    expect(
      next.decisions.some((decision) => decision.kind === "fix" && decision.status === "suspended")
    ).toBe(true);
  });

  it("marks a decision unmatched after a source edit and does not prune on an incomplete audit", async () => {
    const { cwd, config, configPath } = setupIncident();
    const snapshot = buildGlossaryReviewSnapshot({ cwd, config, configPath, cache: cache! });
    const issue = snapshot.issues.find((item) => item.relPath === "docs/flag-2.md")!;
    acknowledgeGlossaryReviewIssue(
      { cwd, config, configPath, cache: cache! },
      { issueId: issue.id }
    );
    fs.writeFileSync(
      path.join(cwd, "docs/flag-2.md"),
      "Use **Save changes** on a rewritten page.\n"
    );
    const next = buildGlossaryReviewSnapshot({ cwd, config, configPath, cache: cache! });
    expect(next.decisions.some((decision) => decision.status === "unmatched")).toBe(true);
    fs.rmSync(path.join(cwd, "docs/flag-2.md"));
    const audit = auditGlossaryReview({ cwd, config, configPath, cache: cache! });
    expect(audit.complete).toBe(false);
    expect(previewGlossaryReviewPrune({ cwd, config, configPath, cache: cache! }).complete).toBe(
      false
    );
  });

  it("undo restores an acknowledged issue and cache reset keeps the decision file", () => {
    const { cwd, config, configPath, hindiIssueIds } = setupIncident();
    const ack = acknowledgeGlossaryReviewIssue(
      { cwd, config, configPath, cache: cache! },
      { issueId: hindiIssueIds[0]! }
    );
    cache!.close();
    fs.rmSync(path.join(cwd, ".translation-cache"), { recursive: true, force: true });
    cache = new TranslationCache(path.join(cwd, ".translation-cache"));
    expect(fs.existsSync(glossaryReviewStorePath(configPath))).toBe(true);
    undoGlossaryReviewDecision({ cwd, config, configPath, cache: cache! }, { id: ack.decision.id });
    expect(readGlossaryReviewStore(glossaryReviewStorePath(configPath)).decisions).toHaveLength(0);
  });

  it("CLI markdown and JSON reports agree with the snapshot counts", () => {
    const { cwd, config, configPath } = setupIncident();
    const log: string[] = [];
    const original = console.log;
    console.log = (...args: unknown[]) => {
      log.push(args.map(String).join(" "));
    };
    try {
      expect(runGlossaryReviewReport({ cwd, config, configPath, json: true, dryRun: true })).toBe(
        0
      );
    } finally {
      console.log = original;
    }
    const raw = log.join("\n");
    const parsed = JSON.parse(raw.slice(raw.indexOf("{"))) as { counts: { openSegments: number } };
    expect(parsed.counts.openSegments).toBe(114);
  });

  it("prints a project-wide summary even when this run saw one segment", () => {
    const { cwd, config, configPath } = setupIncident();
    const warnings: string[] = [];
    const original = console.warn;
    console.warn = (...args: unknown[]) => {
      warnings.push(args.map(String).join(" "));
    };
    try {
      printProjectGlossaryReviewSummary({
        cwd,
        config,
        configPath,
        dryRun: false,
        runItems: [
          {
            locale: "hi",
            relPath: "docs/hindi.md",
            sourceText: "Click **Save changes** then **Target language**.",
            chosenModel: "test/model",
            chosenText: "Save changes दबाएँ फिर Target language चुनें।",
          },
        ],
      });
    } finally {
      console.warn = original;
    }
    expect(warnings.join("\n")).toContain("114");
    expect(warnings.join("\n")).toContain("1");
    expect(fs.existsSync(path.join(cwd, ".translation-cache", "glossary-review-current.md"))).toBe(
      true
    );
  });

  it("still reports open glossary-review items when this run skipped every file", () => {
    const { cwd, config, configPath } = setupIncident();
    const lines = collectProjectGlossaryReviewSummary({
      cwd,
      config,
      configPath,
      dryRun: false,
      runItems: [],
    });
    expect(lines.join("\n")).toContain("114");
    expect(lines.join("\n")).toContain("glossary-review-current.md");
  });

  it("dashboard counts match the offline snapshot", async () => {
    const { cwd, config, configPath } = setupIncident();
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
    });
    const server = createServer(app);
    await new Promise<void>((resolve, reject) => {
      server.listen(0, "127.0.0.1", () => resolve());
      server.on("error", reject);
    });
    const addr = server.address() as AddressInfo;
    try {
      const res = await fetch(`http://127.0.0.1:${addr.port}/api/glossary-review`);
      expect(res.ok).toBe(true);
      const body = (await res.json()) as {
        counts: { openSegments: number; openIssues: number };
        defaultModel: string | null;
        translationModels: string[];
      };
      expect(body.counts.openSegments).toBe(114);
      expect(body.counts.openIssues).toBe(115);
      expect(body.defaultModel).toBe("m");
      expect(body.translationModels).toEqual(["m"]);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });

  it("applies a saved correction before cache reuse, including --force", async () => {
    const { cwd, config, configPath } = setupIncident();
    const snapshot = buildGlossaryReviewSnapshot({ cwd, config, configPath, cache: cache! });
    const issue = snapshot.issues.find((item) => item.relPath === "docs/flag-4.md")!;
    const approved = `पृष्ठ 4 पर **${HI_SAVE}** उपयोग करें।`;
    await correctGlossaryReviewSegment(
      { cwd, config, configPath, cache: cache! },
      { issueId: issue.id, approvedText: approved }
    );
    const store = readGlossaryReviewStore(glossaryReviewStorePath(configPath));
    const docConfig = toDocTranslateConfig(config, config.docs[0]!);
    const glossary = new Glossary(
      path.join(cwd, "strings.json"),
      path.join(cwd, "glossary-user.csv"),
      ["hi"]
    );
    const abs = path.join(cwd, "docs/flag-4.md");
    const outPath = path.join(cwd, "out", "hi", "docs", "flag-4.md");
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, "old output\n", "utf8");
    const opts: TranslateRunOptions = {
      cwd,
      locales: ["hi"],
      dryRun: false,
      force: true,
      forceUpdate: false,
      noCache: false,
      verbose: false,
      documentationBlockIndex: 0,
      configPath,
      glossaryReviewStore: store,
    };
    const client = {
      translateBatch: async () => {
        throw new Error("model should not be called for a scoped correction");
      },
    } as unknown as LlmClient;
    await translateMarkdownFile(
      abs,
      "docs/flag-4.md",
      "hi",
      docConfig,
      cache!,
      client,
      glossary,
      opts,
      new Set(),
      new Set(["docs/flag-4.md"])
    );
    expect(fs.readFileSync(outPath, "utf8")).toContain(approved);
  });
});
