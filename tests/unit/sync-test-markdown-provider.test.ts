import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const modUrl = pathToFileURL(
  path.join(repoRoot, "scripts", "sync-test-markdown-provider.mjs")
).href;
const { readRootProviderConfig, syncTestMarkdownProvider } = await import(modUrl);

const tmpDirs: string[] = [];

afterEach(() => {
  for (const dir of tmpDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function writeJson(filePath: string, value: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function makeFixture(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sync-test-markdown-provider-"));
  tmpDirs.push(dir);
  writeJson(path.join(dir, "ai-i18n-tools.config.json"), {
    sourceLocale: "en-GB",
    provider: "openrouter",
    providers: {
      openrouter: {
        translationModels: ["google/gemini-3.1-flash-lite-preview", "openai/gpt-5.1"],
        uiModels: ["anthropic/claude-sonnet-5.5"],
      },
    },
  });
  const exampleDir = path.join(dir, "examples", "test-markdown");
  writeJson(path.join(exampleDir, "ai-i18n-tools.config.json"), {
    sourceLocale: "pt-BR",
    targetLocales: ["en-GB", "ja"],
    provider: "openai",
    providers: {
      openai: {
        translationModels: ["gpt-4o-mini"],
        maxTokens: 8192,
      },
    },
    docs: [{ contentPaths: ["test-markdown-pt-BR.md"] }],
  });
  writeJson(path.join(exampleDir, "ai-i18n-tools.config-en-GB.json"), {
    sourceLocale: "en-GB",
    targetLocales: ["ja"],
    provider: "openrouter",
    providers: {
      openrouter: {
        translationModels: ["google/gemini-2.5-flash-lite"],
        temperature: 0.2,
      },
    },
  });
  return dir;
}

describe("syncTestMarkdownProvider", () => {
  it("copies root provider and providers into both fixture configs and keeps other fields", () => {
    const root = makeFixture();
    const result = syncTestMarkdownProvider(root);
    expect(result.provider).toBe("openrouter");
    expect(result.updated).toHaveLength(2);

    const pt = JSON.parse(
      fs.readFileSync(path.join(root, "examples/test-markdown/ai-i18n-tools.config.json"), "utf8")
    );
    expect(pt.provider).toBe("openrouter");
    expect(pt.providers).toEqual({
      openrouter: {
        translationModels: ["google/gemini-3.1-flash-lite-preview", "openai/gpt-5.1"],
        uiModels: ["anthropic/claude-sonnet-5.5"],
      },
    });
    expect(pt.sourceLocale).toBe("pt-BR");
    expect(pt.targetLocales).toEqual(["en-GB", "ja"]);
    expect(pt.docs).toEqual([{ contentPaths: ["test-markdown-pt-BR.md"] }]);

    const en = JSON.parse(
      fs.readFileSync(
        path.join(root, "examples/test-markdown/ai-i18n-tools.config-en-GB.json"),
        "utf8"
      )
    );
    expect(en.provider).toBe("openrouter");
    expect(en.providers.openrouter.translationModels).toEqual([
      "google/gemini-3.1-flash-lite-preview",
      "openai/gpt-5.1",
    ]);
    expect(en.sourceLocale).toBe("en-GB");
    expect(en.providers.openrouter.temperature).toBeUndefined();
  });

  it("leaves already matching configs unchanged", () => {
    const root = makeFixture();
    syncTestMarkdownProvider(root);
    const before = fs.readFileSync(
      path.join(root, "examples/test-markdown/ai-i18n-tools.config.json"),
      "utf8"
    );
    const result = syncTestMarkdownProvider(root);
    expect(result.updated).toEqual([]);
    expect(result.unchanged).toHaveLength(2);
    expect(
      fs.readFileSync(path.join(root, "examples/test-markdown/ai-i18n-tools.config.json"), "utf8")
    ).toBe(before);
  });

  it("readRootProviderConfig rejects a missing translationModels list", () => {
    const root = makeFixture();
    writeJson(path.join(root, "ai-i18n-tools.config.json"), {
      provider: "openrouter",
      providers: { openrouter: { uiModels: ["anthropic/claude-sonnet-5.5"] } },
    });
    expect(() => readRootProviderConfig(root)).toThrow(/translationModels/);
  });
});
