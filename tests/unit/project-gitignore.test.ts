import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_GITIGNORE_BLOCK,
  ensureProjectGitignore,
  gitignorePatternSet,
  normalizeCacheDir,
  requiredGitignorePatterns,
} from "../../src/cli/project-gitignore.js";

describe("normalizeCacheDir", () => {
  it("trims, uses forward slashes, and drops a trailing slash", () => {
    expect(normalizeCacheDir("  .i18n-cache/  ")).toBe(".i18n-cache");
    expect(normalizeCacheDir(".i18n-cache\\nested\\")).toBe(".i18n-cache/nested");
    expect(normalizeCacheDir("   ")).toBe(".translation-cache");
  });
});

describe("requiredGitignorePatterns", () => {
  it("uses the configured cache directory for the two cache lines", () => {
    expect(requiredGitignorePatterns(".translation-cache")).toEqual([
      ".translation-cache/*",
      "!.translation-cache/cache.db",
      "benchmark-scores.json",
      ".env",
      ".env.local",
      ".env.*.local",
      "*.tmp",
      "*.backup.*",
    ]);
    expect(requiredGitignorePatterns(".i18n-cache/")).toEqual([
      ".i18n-cache/*",
      "!.i18n-cache/cache.db",
      "benchmark-scores.json",
      ".env",
      ".env.local",
      ".env.*.local",
      "*.tmp",
      "*.backup.*",
    ]);
  });
});

describe("ensureProjectGitignore", () => {
  let root: string;

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("creates the default block when .gitignore is absent", () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "gitignore-"));
    expect(ensureProjectGitignore(root)).toBe("created");
    expect(fs.readFileSync(path.join(root, ".gitignore"), "utf8")).toBe(DEFAULT_GITIGNORE_BLOCK);
    expect(ensureProjectGitignore(root)).toBe("unchanged");
    expect(fs.readFileSync(path.join(root, ".gitignore"), "utf8")).toBe(DEFAULT_GITIGNORE_BLOCK);
  });

  it("appends only missing patterns and keeps existing lines", () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "gitignore-"));
    const file = path.join(root, ".gitignore");
    fs.writeFileSync(file, "node_modules/\n\n.env\n# .env.local\n", "utf8");
    expect(ensureProjectGitignore(root)).toBe("updated");
    const text = fs.readFileSync(file, "utf8");
    expect(text.startsWith("node_modules/\n\n.env\n# .env.local\n\n")).toBe(true);
    expect(text).toContain("# Cache\n.translation-cache/*\n!.translation-cache/cache.db\n");
    expect(text).toContain("# Environment\n.env.local\n.env.*.local\n");
    expect(text).not.toContain("# Environment\n.env\n");
    expect(text).toContain("# Temporary files\n*.tmp\n*.backup.*\n");
    expect(gitignorePatternSet(text).has(".env")).toBe(true);
    expect(ensureProjectGitignore(root)).toBe("unchanged");
    expect(fs.readFileSync(file, "utf8")).toBe(text);
  });

  it("writes cache lines for a configured cacheDir", () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "gitignore-"));
    expect(ensureProjectGitignore(root, ".i18n-cache/")).toBe("created");
    const text = fs.readFileSync(path.join(root, ".gitignore"), "utf8");
    expect(text).toContain("# Cache\n.i18n-cache/*\n!.i18n-cache/cache.db\n");
    expect(text).not.toContain(".translation-cache/");
    expect(ensureProjectGitignore(root, ".i18n-cache")).toBe("unchanged");
  });

  it("appends one comment and the missing lines when appendComment is set", () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "gitignore-"));
    const file = path.join(root, ".gitignore");
    fs.writeFileSync(file, "dist/\r\n.env\r\n", "utf8");
    expect(ensureProjectGitignore(root, ".translation-cache", "# ai-i18n-tools doctor fix")).toBe(
      "updated"
    );
    const text = fs.readFileSync(file, "utf8");
    expect(text.startsWith("dist/\r\n.env\r\n\r\n# ai-i18n-tools doctor fix\r\n")).toBe(true);
    expect(text).toContain("\r\n.translation-cache/*\r\n!.translation-cache/cache.db\r\n");
    expect(text).not.toContain("# Cache");
    expect(text).not.toContain(".env.local\r\n.env\r\n");
    expect(text.replace(/\r\n/g, "")).not.toContain("\n");
    expect(ensureProjectGitignore(root, ".translation-cache", "# ai-i18n-tools doctor fix")).toBe(
      "unchanged"
    );
  });

  it("leaves a cache-directory ignore in place unless rewriteDirectoryIgnore is set", () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "gitignore-"));
    const file = path.join(root, ".gitignore");
    const original = "# cache\n.translation-cache/\n!.translation-cache/cache.db\n";
    fs.writeFileSync(file, original, "utf8");
    expect(ensureProjectGitignore(root)).toBe("updated");
    const appended = fs.readFileSync(file, "utf8");
    expect(appended).toContain(".translation-cache/\n");
    expect(appended).toContain(".translation-cache/*\n");

    fs.writeFileSync(file, original, "utf8");
    expect(
      ensureProjectGitignore(root, ".translation-cache", "# ai-i18n-tools doctor fix", {
        rewriteDirectoryIgnore: true,
      })
    ).toBe("updated");
    const text = fs.readFileSync(file, "utf8");
    expect(text.startsWith("# cache\n.translation-cache/*\n!.translation-cache/cache.db\n")).toBe(
      true
    );
    expect(text).not.toContain(".translation-cache/\n");
    expect(text).toContain(
      "\n# ai-i18n-tools doctor fix\nbenchmark-scores.json\n.env\n.env.local\n.env.*.local\n*.tmp\n*.backup.*\n"
    );
    expect(text.match(/\.translation-cache\/\*/g)).toHaveLength(1);
    expect(
      ensureProjectGitignore(root, ".translation-cache", "# ai-i18n-tools doctor fix", {
        rewriteDirectoryIgnore: true,
      })
    ).toBe("unchanged");
    expect(fs.readFileSync(file, "utf8")).toBe(text);
  });

  it("replaces one directory ignore and drops a second", () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "gitignore-"));
    const file = path.join(root, ".gitignore");
    fs.writeFileSync(file, ".translation-cache\n.translation-cache/\n", "utf8");
    expect(
      ensureProjectGitignore(root, ".translation-cache", "# ai-i18n-tools doctor fix", {
        rewriteDirectoryIgnore: true,
      })
    ).toBe("updated");
    const text = fs.readFileSync(file, "utf8");
    expect(text.startsWith(".translation-cache/*\n")).toBe(true);
    expect(text.match(/\.translation-cache\/\*/g)).toHaveLength(1);
    expect(text).not.toMatch(/^\.translation-cache$/m);
    expect(text).not.toMatch(/^\.translation-cache\/$/m);
  });

  it("drops a directory ignore when the contents pattern is already present", () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "gitignore-"));
    const file = path.join(root, ".gitignore");
    fs.writeFileSync(
      file,
      ".i18n-cache/\r\n.i18n-cache/*\r\n!.i18n-cache/cache.db\r\n# .i18n-cache/\r\n",
      "utf8"
    );
    expect(
      ensureProjectGitignore(root, ".i18n-cache", "# ai-i18n-tools doctor fix", {
        rewriteDirectoryIgnore: true,
      })
    ).toBe("updated");
    const text = fs.readFileSync(file, "utf8");
    expect(text).toBe(
      ".i18n-cache/*\r\n!.i18n-cache/cache.db\r\n# .i18n-cache/\r\n\r\n# ai-i18n-tools doctor fix\r\nbenchmark-scores.json\r\n.env\r\n.env.local\r\n.env.*.local\r\n*.tmp\r\n*.backup.*\r\n"
    );
  });

  it("keeps CRLF when appending", () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "gitignore-"));
    const file = path.join(root, ".gitignore");
    fs.writeFileSync(file, "dist/\r\n", "utf8");
    expect(ensureProjectGitignore(root)).toBe("updated");
    const text = fs.readFileSync(file, "utf8");
    expect(text.startsWith("dist/\r\n\r\n# Cache\r\n")).toBe(true);
    expect(text.replace(/\r\n/g, "")).not.toContain("\n");
  });
});
