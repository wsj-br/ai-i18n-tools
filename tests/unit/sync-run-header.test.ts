import path from "path";
import { describe, expect, it, vi } from "vitest";
import { loadI18nConfigFromFile } from "../../src/core/config.js";
import { printSyncRunHeader } from "../../src/cli/sync-run-header.js";
import type { TranslateRunOptions } from "../../src/cli/doc-translate.js";

const repoRoot = path.resolve(import.meta.dirname, "../..");

function baseTranslateOpts(): TranslateRunOptions {
  return {
    cwd: repoRoot,
    locales: ["de", "es"],
    dryRun: false,
    force: false,
    forceUpdate: false,
    noCache: false,
    verbose: false,
    promptFormat: "json-array",
  };
}

describe("printSyncRunHeader", () => {
  it("prints one shared provider, model, and concurrency block", () => {
    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((msg?: unknown) => {
      logs.push(String(msg ?? ""));
    });

    const config = loadI18nConfigFromFile(path.join(repoRoot, "ai-i18n-tools.config.json"));
    printSyncRunHeader({
      config,
      projectRoot: repoRoot,
      uiLocales: ["de", "es"],
      svgLocales: [],
      translateOpts: baseTranslateOpts(),
      noUi: false,
      noSvg: true,
      noDocs: false,
      noJson: true,
    });

    const text = logs.join("\n");
    expect(text).toContain("Provider:");
    expect(text).toContain("Models (try in order):");
    expect(text).not.toContain("UI models (try in order):");
    expect(text).toContain("Glossary terms:");
    expect(text).toContain("Parallel UI batches per locale:");
    expect(text).toContain("Locale concurrency:");
    expect(text).toContain("File concurrency per locale:");
    expect(text).toContain("Batch prompt format:");
    expect(text).toContain("Markdown emphasis placeholders:");
    expect(text.match(/Provider:/g)?.length).toBe(1);
    expect(text.match(/Models \(try in order\):/g)?.length).toBe(1);

    vi.restoreAllMocks();
  });
});
