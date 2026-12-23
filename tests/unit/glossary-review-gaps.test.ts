import fs from "fs";
import os from "os";
import path from "path";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFilteredLlmClient } from "../../src/cli/llm-client-factory.js";
import { buildMarkdownExtractOpts } from "../../src/cli/doc-translate.js";
import { TranslationCache } from "../../src/core/cache.js";
import { mergeWithDefaults, parseI18nConfig, toDocTranslateConfig } from "../../src/core/config.js";
import { MarkdownExtractor } from "../../src/extractors/markdown-extractor.js";
import {
  acknowledgeGlossaryReviewIssue,
  attachGlossaryReviewDecision,
  auditGlossaryReview,
  buildGlossaryReviewSnapshot,
  collectSourceSegments,
  correctGlossaryReviewSegment,
  filterAcknowledgedLabelIssues,
  glossaryLooksAvailable,
  glossaryReviewNewThisRunCount,
  glossaryReviewOutputNeedsRefresh,
  loadProjectGlossary,
  previewGlossaryReviewPrune,
  pruneGlossaryReviewDecisions,
  undoGlossaryReviewDecision,
} from "../../src/glossary/glossary-review-service.js";
import {
  createDefaultGlossaryReviewTranslateSegment,
  retranslateGlossaryReviewSegment as retranslateSegment,
} from "../../src/glossary/glossary-review-retranslate.js";
import * as reviewService from "../../src/glossary/glossary-review-service.js";
import {
  emptyGlossaryReviewStore,
  glossaryReviewAckId,
  glossaryReviewFixId,
  glossaryReviewStorePath,
  readGlossaryReviewStore,
  sourceHashForText,
  upsertDecision,
  writeGlossaryReviewStore,
  type GlossaryReviewAcknowledgement,
  type GlossaryReviewCorrection,
} from "../../src/glossary/glossary-review-store.js";
import { createTranslationDashboardApp } from "../../src/server/translation-dashboard.js";
import type { I18nConfig } from "../../src/core/types.js";

vi.mock("../../src/cli/llm-client-factory.js", () => ({
  createFilteredLlmClient: vi.fn(),
}));

const HI_SAVE = "परिवर्तन सहेजें";
const APPROVED = `इस पृष्ठ पर **${HI_SAVE}** उपयोग करें।`;

function writeProject(dir: string, files: Record<string, string>): void {
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, "utf8");
  }
}

function makeConfig(blockCount = 1): I18nConfig {
  return parseI18nConfig(
    mergeWithDefaults({
      sourceLocale: "en-GB",
      targetLocales: ["hi"],
      cacheDir: ".translation-cache",
      ui: { sourceRoots: [], stringsJson: "strings.json", flatOutputDir: "locales" },
      docs: Array.from({ length: blockCount }, () => ({
        contentPaths: ["docs"],
        outputDir: "out",
        addFrontmatter: false,
        docsOutput: { style: "nested" as const },
      })),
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

describe("glossary review gaps", () => {
  let dir: string | undefined;
  let cache: TranslationCache | undefined;

  afterEach(() => {
    cache?.close();
    cache = undefined;
    vi.restoreAllMocks();
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
      dir = undefined;
    }
  });

  function setup(options?: {
    source?: string;
    translated?: string;
    glossary?: boolean;
    blocks?: number;
    astro?: string;
    userGlossary?: string;
    startLine?: number | null;
  }): {
    cwd: string;
    config: I18nConfig;
    configPath: string;
    relPath: string;
    sourceText: string;
    sourceHash: string;
  } {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "glossary-review-gaps-"));
    const cwd = dir;
    const config = makeConfig(options?.blocks ?? 1);
    if (options?.glossary === false) {
      (config as { glossary?: unknown }).glossary = undefined;
    }
    const configPath = path.join(cwd, "ai-i18n-tools.config.json");
    const relPath = "docs/flag.md";
    const source = options?.source ?? "Use **Save changes** on this page.\n";
    const files: Record<string, string> = {
      "ai-i18n-tools.config.json": `${JSON.stringify(
        {
          sourceLocale: "en-GB",
          targetLocales: ["hi"],
          providers: { openrouter: { translationModels: ["m"] } },
        },
        null,
        2
      )}\n`,
      [relPath]: source,
    };
    if (options?.glossary !== false) {
      files["strings.json"] = `${JSON.stringify({
        save: { source: "Save changes", translated: { hi: HI_SAVE } },
      })}\n`;
      files["glossary-user.csv"] =
        options?.userGlossary ??
        `"Original language string","locale","Translation","Force","Context"\n`;
    }
    if (options?.astro) {
      files["docs/page.astro"] = options.astro;
    }
    writeProject(cwd, files);
    cache = new TranslationCache(path.join(cwd, ".translation-cache"));
    const extractor = new MarkdownExtractor();
    const docConfig = toDocTranslateConfig(config, config.docs[0]!);
    const segments = extractor.extract(source, relPath, buildMarkdownExtractOpts(docConfig.doc));
    const segment = segments.find((item) => item.translatable);
    if (!segment) {
      throw new Error("expected a translatable segment");
    }
    cache.setSegment(
      segment.hash,
      "hi",
      segment.content,
      options?.translated ?? "इस पृष्ठ पर Save changes उपयोग करें।",
      "test/model",
      relPath,
      options?.startLine === undefined ? 1 : options.startLine,
      undefined,
      true
    );
    return {
      cwd,
      config,
      configPath,
      relPath,
      sourceText: segment.content,
      sourceHash: segment.hash,
    };
  }

  function ctxOf(project: {
    cwd: string;
    config: I18nConfig;
    configPath: string;
  }): reviewService.GlossaryReviewContext {
    return { ...project, cache: cache! };
  }

  it("filters snapshots, refreshes output, and records audit findings", async () => {
    const project = setup({
      blocks: 2,
      astro: "---\ntitle: Hello\n---\nHello world\n",
    });
    const ctx = ctxOf(project);
    expect(glossaryLooksAvailable(project.config, project.cwd)).toBe(true);
    const collected = collectSourceSegments(project.config, project.cwd);
    expect(collected.segments.filter((item) => item.relPath === project.relPath)).toHaveLength(1);
    expect(collected.segments.some((item) => item.kind === "astro")).toBe(true);

    const open = buildGlossaryReviewSnapshot(ctx);
    const issue = open.issues.find((item) => item.status === "open")!;
    expect(
      buildGlossaryReviewSnapshot(ctx, { locale: "de", path: "missing", status: "corrections" })
        .issues
    ).toEqual([]);
    expect(buildGlossaryReviewSnapshot(ctx, { path: "  FLAG  " }).issues.length).toBeGreaterThan(0);
    expect(glossaryReviewNewThisRunCount(open, [])).toBe(0);
    expect(
      glossaryReviewNewThisRunCount(open, [
        {
          locale: "hi",
          relPath: project.relPath,
          sourceText: project.sourceText,
          chosenModel: "test/model",
          chosenText: "इस पृष्ठ पर Save changes उपयोग करें।",
          candidates: [{ model: "alt", text: "other" }],
        },
        {
          locale: "de",
          relPath: "docs/other.md",
          sourceText: "elsewhere",
          chosenModel: "test/model",
          chosenText: "anders",
        },
      ])
    ).toBe(1);

    cache!.setSegment(
      project.sourceHash,
      "hi",
      project.sourceText,
      APPROVED,
      "test/model",
      project.relPath,
      1,
      undefined,
      true
    );
    const passed = buildGlossaryReviewSnapshot(ctx);
    expect(passed.issues.some((item) => item.status === "passing")).toBe(true);
    expect(passed.counts.passingFlags).toBeGreaterThan(0);
    cache!.setSegment(
      project.sourceHash,
      "hi",
      project.sourceText,
      "इस पृष्ठ पर Save changes उपयोग करें।",
      "test/model",
      project.relPath,
      1,
      undefined,
      true
    );

    const glossary = loadProjectGlossary(project.config, project.cwd, ["hi"]);
    const misses = glossary.missingLockedUiLabels(
      project.sourceText,
      "इस पृष्ठ पर Save changes उपयोग करें।",
      "hi",
      project.relPath
    );
    expect(
      filterAcknowledgedLabelIssues(misses, undefined, {
        locale: "hi",
        relPath: project.relPath,
        sourceText: project.sourceText,
        chosenText: "x",
      })
    ).toEqual(misses);
    const ack = acknowledgeGlossaryReviewIssue(ctx, { issueId: issue.id, note: "keep" });
    expect(
      buildGlossaryReviewSnapshot(ctx, { status: "acknowledged" }).decisions.some(
        (item) => item.kind === "ack" && item.status === "active"
      )
    ).toBe(true);
    undoGlossaryReviewDecision(ctx, { id: issue.id, dryRun: true });
    const hidden = filterAcknowledgedLabelIssues(misses, ack.store, {
      locale: " HI ",
      relPath: `docs\\flag.md`,
      sourceText: project.sourceText,
      chosenText: ack.decision.chosenText,
    });
    expect(hidden.some((item) => item.term === ack.decision.term)).toBe(false);
    expect(
      filterAcknowledgedLabelIssues(
        misses,
        { ...ack.store, decisions: [] },
        {
          locale: "hi",
          relPath: project.relPath,
          sourceText: project.sourceText,
          chosenText: ack.decision.chosenText,
        }
      )
    ).toEqual(misses);

    cache!.setSegment(
      project.sourceHash,
      "hi",
      project.sourceText,
      "इस पृष्ठ पर Save changes फिर से।",
      "test/model",
      project.relPath,
      1,
      undefined,
      true
    );
    const changed = buildGlossaryReviewSnapshot(ctx, { status: "needs-review" });
    expect(changed.decisions.some((item) => item.reason?.includes("wording changed"))).toBe(true);
    cache!.setSegment(
      project.sourceHash,
      "hi",
      project.sourceText,
      APPROVED,
      "test/model",
      project.relPath,
      1,
      undefined,
      true
    );
    const cleared = buildGlossaryReviewSnapshot(ctx, { status: "needs-review" });
    expect(cleared.decisions.some((item) => item.reason?.includes("can be removed"))).toBe(true);

    undoGlossaryReviewDecision(ctx, { id: ack.decision.id });
    cache!.setSegment(
      project.sourceHash,
      "hi",
      project.sourceText,
      "इस पृष्ठ पर Save changes उपयोग करें।",
      "test/model",
      project.relPath,
      1,
      undefined,
      true
    );
    await correctGlossaryReviewSegment(ctx, {
      locale: "hi",
      relPath: project.relPath,
      sourceHash: project.sourceHash,
      approvedText: APPROVED,
      note: "scoped",
      dryRun: true,
    });
    const fixed = await correctGlossaryReviewSegment(ctx, {
      issueId: issue.id,
      approvedText: APPROVED,
    });
    const outPath = path.join(project.cwd, "out", "hi", "docs", "flag.md");
    fs.mkdirSync(outPath, { recursive: true });
    const pendingAudit = auditGlossaryReview(ctx);
    expect(pendingAudit.findings.some((item) => item.kind === "pending-output")).toBe(true);
    fs.rmSync(outPath, { recursive: true, force: true });
    expect(
      glossaryReviewOutputNeedsRefresh(fixed.store, glossary, {
        locale: "hi",
        relPath: project.relPath,
        fileContent: project.sourceText,
        outputPath: outPath,
        kind: "markdown",
      })
    ).toBe(true);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, `${APPROVED}\n`, "utf8");
    expect(
      glossaryReviewOutputNeedsRefresh(undefined, glossary, {
        locale: "hi",
        relPath: project.relPath,
        fileContent: project.sourceText,
        outputPath: outPath,
        kind: "markdown",
      })
    ).toBe(false);
    expect(
      glossaryReviewOutputNeedsRefresh(fixed.store, glossary, {
        locale: "hi",
        relPath: project.relPath,
        fileContent: project.sourceText,
        outputPath: outPath,
        kind: "markdown",
      })
    ).toBe(false);

    const astro = collected.segments.find(
      (item) => item.kind === "astro" && item.sourceText.trim()
    );
    expect(astro).toBeDefined();
    const astroFix: GlossaryReviewCorrection = {
      id: glossaryReviewFixId({
        locale: "hi",
        relPath: astro!.relPath,
        sourceHash: astro!.sourceHash,
      }),
      kind: "fix",
      locale: "hi",
      relPath: astro!.relPath,
      sourceHash: astro!.sourceHash,
      sourceText: astro!.sourceText,
      approvedText: "नमस्ते दुनिया",
      termExpectations: [],
      updatedAt: "2026-12-21T00:00:00.000Z",
    };
    const astroOut = path.join(project.cwd, "astro-out");
    fs.mkdirSync(astroOut);
    expect(
      glossaryReviewOutputNeedsRefresh(
        writeGlossaryReviewStore(
          path.join(project.cwd, "astro-review.json"),
          upsertDecision(emptyGlossaryReviewStore(), astroFix)
        ),
        glossary,
        {
          locale: "hi",
          relPath: astro!.relPath,
          fileContent: fs.readFileSync(path.join(project.cwd, astro!.relPath), "utf8"),
          outputPath: astroOut,
          kind: "astro",
        }
      )
    ).toBe(true);

    fs.writeFileSync(
      path.join(project.cwd, "strings.json"),
      `${JSON.stringify({
        save: { source: "Save changes", translated: { hi: "बदलाव सहेजें" } },
      })}\n`
    );
    const suspended = auditGlossaryReview(ctx);
    expect(suspended.findings.some((item) => item.kind === "changed-terms")).toBe(true);
    expect(
      buildGlossaryReviewSnapshot(ctx, { status: "corrections" }).decisions.some(
        (item) => item.status === "suspended"
      )
    ).toBe(true);
  });

  it("attaches, prunes, and rejects stale review actions", async () => {
    const project = setup();
    const ctx = ctxOf(project);
    const issue = buildGlossaryReviewSnapshot(ctx).issues.find((item) => item.status === "open")!;
    expect(() => acknowledgeGlossaryReviewIssue(ctx, { issueId: "deadbeefdeadbeef" })).toThrow(
      /Unknown or stale/
    );
    const ack = acknowledgeGlossaryReviewIssue(ctx, { issueId: issue.id });
    writeProject(project.cwd, { "docs/other.md": "Use **Save changes** on the other page.\n" });
    const other = collectSourceSegments(project.config, project.cwd).segments.find(
      (item) => item.relPath === "docs/other.md"
    )!;
    expect(() =>
      attachGlossaryReviewDecision(ctx, {
        id: "missing",
        relPath: other.relPath,
        sourceHash: other.sourceHash,
      })
    ).toThrow(/Unknown or stale/);
    expect(() =>
      attachGlossaryReviewDecision(ctx, {
        id: ack.decision.id,
        relPath: "docs/missing.md",
        sourceHash: other.sourceHash,
      })
    ).toThrow(/Target source segment is missing/);
    const attached = attachGlossaryReviewDecision(ctx, {
      id: ack.decision.id,
      relPath: other.relPath,
      sourceHash: other.sourceHash,
      locale: "hi",
      dryRun: true,
    });
    expect(attached.decision.relPath).toBe(other.relPath);
    expect(
      readGlossaryReviewStore(glossaryReviewStorePath(project.configPath)).decisions
    ).toHaveLength(1);
    attachGlossaryReviewDecision(ctx, {
      id: ack.decision.id,
      relPath: other.relPath,
      sourceHash: other.sourceHash,
    });

    const fixed = await correctGlossaryReviewSegment(ctx, {
      issueId: issue.id,
      approvedText: APPROVED,
    });
    await correctGlossaryReviewSegment(ctx, {
      issueId: fixed.decision.id,
      approvedText: APPROVED,
    });
    fs.writeFileSync(
      path.join(project.cwd, project.relPath),
      "Use **Save changes** after the edit.\n"
    );
    await expect(
      correctGlossaryReviewSegment(ctx, {
        issueId: fixed.decision.id,
        approvedText: APPROVED,
      })
    ).rejects.toThrow(/Source segment is missing/);
    await expect(correctGlossaryReviewSegment(ctx, { approvedText: APPROVED })).rejects.toThrow(
      /requires an issue id/
    );
    await expect(
      correctGlossaryReviewSegment(ctx, {
        locale: "hi",
        relPath: project.relPath,
        sourceHash: "deadbeefdeadbeef",
        approvedText: APPROVED,
      })
    ).rejects.toThrow(/Source segment is missing/);

    fs.writeFileSync(path.join(project.cwd, "docs/other.md"), "A rewritten other page.\n");
    const preview = previewGlossaryReviewPrune(ctx);
    expect(preview.complete).toBe(true);
    expect(preview.ids.length).toBeGreaterThan(0);
    const dry = pruneGlossaryReviewDecisions(ctx, { confirm: false, dryRun: true });
    expect(dry.ids).toEqual(preview.ids);
    expect(
      readGlossaryReviewStore(glossaryReviewStorePath(project.configPath)).decisions.length
    ).toBeGreaterThan(0);
    expect(() => pruneGlossaryReviewDecisions(ctx, { confirm: false })).toThrow(/--yes/);
    const pruned = pruneGlossaryReviewDecisions(ctx, { confirm: true });
    expect(pruned.ids).toEqual(preview.ids);

    const readFileSync = fs.readFileSync;
    const flagPath = path.join(project.cwd, project.relPath);
    const spy = vi.spyOn(fs, "readFileSync").mockImplementation((file, options) => {
      if (path.resolve(String(file)) === flagPath) {
        throw new Error("EACCES");
      }
      return readFileSync(file, options);
    });
    try {
      const blocked = auditGlossaryReview(ctx);
      expect(blocked.complete).toBe(false);
      expect(blocked.findings.some((item) => item.kind === "unavailable-input")).toBe(true);
      expect(() => pruneGlossaryReviewDecisions(ctx, { confirm: true })).toThrow(/complete scan/);
    } finally {
      spy.mockRestore();
    }

    expect(() => undoGlossaryReviewDecision(ctx, { id: "not-a-decision" })).toThrow(
      /Unknown or stale/
    );
  });

  it("reports unverifiable issues when glossary catalogs are missing", () => {
    const project = setup({ glossary: false });
    const ctx = ctxOf(project);
    expect(glossaryLooksAvailable(project.config, project.cwd)).toBe(false);
    const ack: GlossaryReviewAcknowledgement = {
      id: glossaryReviewAckId({
        locale: "hi",
        relPath: project.relPath,
        sourceHash: project.sourceHash,
        term: "Save changes",
      }),
      kind: "ack",
      locale: "hi",
      relPath: project.relPath,
      sourceHash: project.sourceHash,
      sourceText: project.sourceText,
      chosenText: "saved",
      term: "Save changes",
      expectedTranslation: HI_SAVE,
      note: "offline",
      updatedAt: "2026-12-21T00:00:00.000Z",
    };
    const fix: GlossaryReviewCorrection = {
      id: glossaryReviewFixId({
        locale: "hi",
        relPath: project.relPath,
        sourceHash: project.sourceHash,
      }),
      kind: "fix",
      locale: "hi",
      relPath: project.relPath,
      sourceHash: project.sourceHash,
      sourceText: project.sourceText,
      approvedText: APPROVED,
      termExpectations: [{ term: "Save changes", translation: "old" }],
      updatedAt: "2026-12-21T00:00:00.000Z",
    };
    writeGlossaryReviewStore(
      glossaryReviewStorePath(project.configPath),
      upsertDecision(upsertDecision(emptyGlossaryReviewStore(), ack), fix)
    );
    const snapshot = buildGlossaryReviewSnapshot(ctx, {}, [
      {
        locale: "hi",
        relPath: project.relPath,
        sourceText: project.sourceText,
        chosenModel: "test/model",
        chosenText: "saved",
        candidates: [],
      },
    ]);
    expect(snapshot.glossaryAvailable).toBe(false);
    expect(snapshot.issues.some((item) => item.status === "unverifiable")).toBe(true);
    expect(snapshot.decisions.every((item) => item.status === "needs-review")).toBe(true);
    const audit = auditGlossaryReview(ctx);
    expect(audit.findings.some((item) => item.detail.includes("Glossary catalogs"))).toBe(true);
    expect(sourceHashForText(project.sourceText)).toBe(project.sourceHash);
  });

  it("retranslates through the default client and rejects bad requests", async () => {
    const translateDocumentSegment = vi.fn(
      async (
        content: string,
        _locale: string,
        _hints: string[],
        options?: { labelMissHints?: unknown }
      ) => ({
        content: content.includes("Save changes")
          ? content.replace(/Save changes/g, HI_SAVE)
          : content,
        model: options?.labelMissHints ? "hint-model" : "",
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
      })
    );
    vi.mocked(createFilteredLlmClient).mockImplementation(
      async () => ({ translateDocumentSegment }) as never
    );

    const project = setup({
      source: "Use **Save changes** on this page for Brand.\n",
      userGlossary: `"Original language string","locale","Translation","Force","Context"
"Brand","*","Brand","true",""
`,
      startLine: null,
    });
    const ctx = ctxOf(project);
    const issue = buildGlossaryReviewSnapshot(ctx).issues.find(
      (item) => item.term === "Save changes"
    )!;
    const translate = await createDefaultGlossaryReviewTranslateSegment({
      cwd: project.cwd,
      config: project.config,
      cache: cache!,
    });
    await translate({
      content: "Save changes",
      locale: "hi",
      model: "mock/model",
      glossaryHints: [],
      contentType: "markdown",
      relPath: project.relPath,
      labelMissHints: [{ term: "Save changes", translation: HI_SAVE }],
    });
    await translate({
      content: "Save changes",
      locale: "hi",
      model: "mock/model",
      glossaryHints: [],
      contentType: "markdown",
      relPath: project.relPath,
    });
    const uncached = await createDefaultGlossaryReviewTranslateSegment({
      cwd: project.cwd,
      config: project.config,
      cache: null,
    });
    await uncached({
      content: "Save changes",
      locale: "de",
      model: "mock/other",
      glossaryHints: [],
      contentType: "markdown",
      relPath: project.relPath,
    });
    expect(vi.mocked(createFilteredLlmClient).mock.calls.length).toBeGreaterThanOrEqual(2);

    await expect(
      retranslateSegment({ ...ctx, cache: null }, { issueId: issue.id, model: "m" })
    ).rejects.toThrow(/cache is required/);
    await expect(retranslateSegment(ctx, { issueId: issue.id, model: "  " })).rejects.toThrow(
      /model is required/
    );
    await expect(retranslateSegment(ctx, { issueId: "missing", model: "m" })).rejects.toThrow(
      /Unknown or stale/
    );

    cache!.setSegment(
      project.sourceHash,
      "hi",
      project.sourceText,
      APPROVED,
      "test/model",
      project.relPath,
      null,
      undefined,
      true
    );
    const passingIssue = buildGlossaryReviewSnapshot(ctx).issues.find(
      (item) => item.status === "passing"
    )!;
    const fallback = await retranslateSegment(ctx, {
      issueId: passingIssue.id,
      model: "mock/model",
    });
    expect(fallback.model).toBe("mock/model");
    cache!.setSegment(
      project.sourceHash,
      "hi",
      project.sourceText,
      "इस पृष्ठ पर Save changes उपयोग करें।",
      "test/model",
      project.relPath,
      null,
      undefined,
      true
    );
    const openIssue = buildGlossaryReviewSnapshot(ctx).issues.find(
      (item) => item.term === "Save changes"
    )!;

    await expect(
      retranslateSegment(ctx, {
        issueId: openIssue.id,
        model: "mock/model",
        translate: async () => ({ content: "broken", model: "mock/model" }),
      })
    ).rejects.toThrow(/placeholder|token|\{\{/);
    await expect(
      retranslateSegment(ctx, {
        issueId: openIssue.id,
        model: "mock/model",
        translate: async ({ content }) => ({
          content: `${content} untranslatedword`,
          model: "mock/model",
        }),
      })
    ).rejects.toThrow();

    const restored = await retranslateSegment(ctx, { issueId: openIssue.id, model: "mock/model" });
    expect(restored.text).toContain(HI_SAVE);
    expect(restored.model).toBe("hint-model");

    const flagPath = path.join(project.cwd, project.relPath);
    const originalSource = fs.readFileSync(flagPath);
    fs.writeFileSync(flagPath, "Use **Save changes** somewhere else.\n");
    await expect(
      retranslateSegment(ctx, { issueId: openIssue.id, model: "mock/model" })
    ).rejects.toThrow(/Source segment is missing|Unknown or stale/);
    fs.writeFileSync(flagPath, originalSource);

    cache?.close();
    fs.rmSync(project.cwd, { recursive: true, force: true });
    dir = undefined;
    cache = undefined;

    const again = setup();
    const againCtx = ctxOf(again);
    const open = buildGlossaryReviewSnapshot(againCtx).issues.find(
      (item) => item.status === "open"
    )!;
    await correctGlossaryReviewSegment(againCtx, { issueId: open.id, approvedText: APPROVED });
    const passing = buildGlossaryReviewSnapshot(againCtx).issues.find(
      (item) => item.relPath === again.relPath
    );
    await expect(
      retranslateSegment(againCtx, {
        issueId: (passing ?? open).id,
        model: "mock/model",
        translate: async ({ content }) => ({ content, model: "" }),
      })
    ).rejects.toThrow(/approved glossary-review correction/);
    const saved = readGlossaryReviewStore(glossaryReviewStorePath(again.configPath));
    undoGlossaryReviewDecision(againCtx, { id: saved.decisions[0]!.id });
    expect(
      readGlossaryReviewStore(glossaryReviewStorePath(again.configPath)).decisions
    ).toHaveLength(0);
  });
});

async function withHttpServer(
  app: ReturnType<typeof createTranslationDashboardApp>,
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.listen(0, "127.0.0.1", () => resolve());
    server.on("error", reject);
  });
  const addr = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

describe("glossary review dashboard routes", () => {
  let dir: string | undefined;
  let cache: TranslationCache | undefined;

  afterEach(() => {
    cache?.close();
    cache = undefined;
    vi.restoreAllMocks();
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
      dir = undefined;
    }
  });

  function setup(): {
    cwd: string;
    config: I18nConfig;
    configPath: string;
    issueId: string;
    relPath: string;
    sourceHash: string;
  } {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "glossary-review-http-"));
    const cwd = dir;
    const config = makeConfig();
    const configPath = path.join(cwd, "ai-i18n-tools.config.json");
    const relPath = "docs/flag.md";
    const source = "Use **Save changes** on this page.\n";
    writeProject(cwd, {
      "ai-i18n-tools.config.json": `${JSON.stringify(
        {
          sourceLocale: "en-GB",
          targetLocales: ["hi"],
          providers: { openrouter: { translationModels: ["disk-model"] } },
        },
        null,
        2
      )}\n`,
      "strings.json": `${JSON.stringify({
        save: { source: "Save changes", translated: { hi: HI_SAVE } },
      })}\n`,
      "glossary-user.csv": `"Original language string","locale","Translation","Force","Context"\n`,
      [relPath]: source,
    });
    cache = new TranslationCache(path.join(cwd, ".translation-cache"));
    const extractor = new MarkdownExtractor();
    const segments = extractor.extract(
      source,
      relPath,
      buildMarkdownExtractOpts(toDocTranslateConfig(config, config.docs[0]!).doc)
    );
    const segment = segments.find((item) => item.translatable)!;
    cache.setSegment(
      segment.hash,
      "hi",
      segment.content,
      "इस पृष्ठ पर Save changes उपयोग करें।",
      "test/model",
      relPath,
      1,
      undefined,
      true
    );
    const issueId = buildGlossaryReviewSnapshot({ cwd, config, configPath, cache }).issues.find(
      (item) => item.status === "open"
    )!.id;
    return { cwd, config, configPath, issueId, relPath, sourceHash: segment.hash };
  }

  function appFor(
    project: { cwd: string; config: I18nConfig; configPath: string },
    extra?: Partial<Parameters<typeof createTranslationDashboardApp>[1]>
  ) {
    return createTranslationDashboardApp(cache!, {
      cwd: project.cwd,
      sourceLocale: "en-GB",
      targetLocales: ["hi"],
      configPath: project.configPath,
      suggestion: {
        config: project.config,
        projectRoot: project.cwd,
        configPath: project.configPath,
        activeProvider: "openrouter",
        providerNames: ["openrouter"],
      },
      ...extra,
    });
  }

  async function post(base: string, route: string, body: unknown): Promise<Response> {
    return fetch(`${base}${route}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  it("rejects glossary routes when no config is loaded", async () => {
    cache = new TranslationCache(":memory:");
    const app = createTranslationDashboardApp(cache, {
      cwd: "/tmp",
      sourceLocale: "en",
      targetLocales: ["de"],
    });
    await withHttpServer(app, async (base) => {
      expect((await fetch(`${base}/api/glossary-review`)).status).toBe(503);
      expect((await post(base, "/api/glossary-review/ack", { id: "x" })).status).toBe(503);
      expect((await post(base, "/api/glossary-review/prune", {})).status).toBe(503);
    });
  });

  it("acknowledges, corrects, retranslates, and prunes from the dashboard", async () => {
    const project = setup();
    vi.mocked(createFilteredLlmClient).mockImplementation(
      async () =>
        ({
          chat: async () => ({ content: JSON.stringify({ reviews: [] }), model: "mock/review" }),
          translateDocumentSegment: async (content: string) => ({
            content: content.replace(/Save changes/g, HI_SAVE),
            model: "mock/model",
            usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
          }),
        }) as never
    );
    writeProject(project.cwd, { "docs/other.md": "Use **Save changes** on the other page.\n" });
    const other = collectSourceSegments(project.config, project.cwd).segments.find(
      (item) => item.relPath === "docs/other.md"
    )!;
    const app = appFor(project);
    await withHttpServer(app, async (base) => {
      const filtered = await fetch(
        `${base}/api/glossary-review?locale=hi&locale=de&path=flag&status=open`
      );
      expect(filtered.ok).toBe(true);
      const body = (await filtered.json()) as { issues: Array<{ id: string }> };
      expect(body.issues.some((item) => item.id === project.issueId)).toBe(true);

      expect((await post(base, "/api/glossary-review/ack", {})).status).toBe(400);
      expect((await post(base, "/api/glossary-review/ack", { ids: [1] })).status).toBe(400);
      expect((await post(base, "/api/glossary-review/ack", { id: "missing" })).status).toBe(409);
      const dryAck = await post(base, "/api/glossary-review/ack", {
        ids: [project.issueId, 4],
        note: "later",
        dryRun: true,
        revision: 0,
      });
      expect(dryAck.ok).toBe(true);
      const acked = await post(base, "/api/glossary-review/ack", { id: project.issueId });
      expect(acked.ok).toBe(true);

      expect((await post(base, "/api/glossary-review/undo", { ids: [] })).status).toBe(400);
      const undone = await post(base, "/api/glossary-review/undo", {
        id: project.issueId,
        dryRun: false,
      });
      expect(undone.ok).toBe(true);

      expect((await post(base, "/api/glossary-review/fix", { id: project.issueId })).status).toBe(
        400
      );
      const dryFix = await post(base, "/api/glossary-review/fix", {
        id: project.issueId,
        text: APPROVED,
        note: "dash",
        dryRun: true,
      });
      expect(dryFix.ok).toBe(true);
      const fixed = await post(base, "/api/glossary-review/fix", {
        id: project.issueId,
        text: APPROVED,
        revision: 1,
      });
      expect(fixed.status).toBe(400);
      const storedFix = await post(base, "/api/glossary-review/fix", {
        id: project.issueId,
        text: APPROVED,
      });
      expect(storedFix.ok).toBe(true);
      const storedBody = (await storedFix.json()) as { decision: { id: string } };

      expect((await post(base, "/api/glossary-review/attach", { id: "x" })).status).toBe(400);
      expect(
        (
          await post(base, "/api/glossary-review/attach", {
            id: "missing",
            path: other.relPath,
            sourceHash: other.sourceHash,
          })
        ).status
      ).toBe(400);
      const attached = await post(base, "/api/glossary-review/attach", {
        id: storedBody.decision.id,
        path: other.relPath,
        sourceHash: other.sourceHash,
        locale: "hi",
        dryRun: true,
      });
      expect(attached.ok).toBe(true);

      const check = await post(base, "/api/glossary-review/check", {
        locale: "  ",
        path: "  ",
        model: "  ",
      });
      expect(check.ok).toBe(true);
      const dryCheck = await post(base, "/api/glossary-review/check", {
        dryRun: true,
        locale: "hi",
        path: "flag",
      });
      expect(dryCheck.ok).toBe(true);

      expect(
        (await post(base, "/api/glossary-review/retranslate", { id: project.issueId })).status
      ).toBe(400);
      const translated = await post(base, "/api/glossary-review/retranslate", {
        id: project.issueId,
        model: "mock/model",
      });
      expect(translated.status).toBe(400);

      const audit = await fetch(`${base}/api/glossary-review/audit`);
      expect(audit.ok).toBe(true);
      const preview = await post(base, "/api/glossary-review/prune", { confirm: false });
      expect(preview.ok).toBe(true);
      expect(((await preview.json()) as { preview: boolean }).preview).toBe(true);
    });
  });

  it("returns an empty model check after every open issue is acknowledged", async () => {
    const project = setup();
    const app = appFor(project, {
      glossaryReviewChat: async () => {
        throw new Error("model down");
      },
    });
    await withHttpServer(app, async (base) => {
      expect((await post(base, "/api/glossary-review/check", {})).status).toBe(400);
      const acked = await post(base, "/api/glossary-review/ack", { id: project.issueId });
      expect(acked.ok).toBe(true);
      const empty = await post(base, "/api/glossary-review/check", { dryRun: true });
      expect(await empty.json()).toMatchObject({ ok: true, reviews: [], batches: 0 });
    });
  });

  it("surfaces cache failures and a missing provider as review errors", async () => {
    const project = setup();
    const failing = appFor(project);
    const spy = vi.spyOn(cache!, "listGlossaryWarningRows");
    spy.mockImplementationOnce(() => {
      throw new Error("cache down");
    });
    spy.mockImplementationOnce(() => {
      // The route stringifies non-Error failures.
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- exercise that branch
      throw "boom";
    });
    await withHttpServer(failing, async (base) => {
      const first = await fetch(`${base}/api/glossary-review`);
      expect(first.status).toBe(400);
      expect(((await first.json()) as { error: string }).error).toContain("cache down");
      const second = await fetch(`${base}/api/glossary-review`);
      expect(second.status).toBe(400);
      expect(((await second.json()) as { error: string }).error).toBe("boom");
    });

    const missingProvider = createTranslationDashboardApp(cache!, {
      cwd: project.cwd,
      sourceLocale: "en-GB",
      targetLocales: ["hi"],
      configPath: project.configPath,
      suggestion: {
        config: project.config,
        projectRoot: project.cwd,
        configPath: path.join(project.cwd, "missing-config-dir"),
        activeProvider: "missing",
        providerNames: ["openrouter"],
      },
    });
    await withHttpServer(missingProvider, async (base) => {
      const res = await fetch(`${base}/api/glossary-review`);
      expect(res.ok).toBe(true);
      expect(((await res.json()) as { translationModels: string[] }).translationModels).toEqual([]);
    });
  });
});
