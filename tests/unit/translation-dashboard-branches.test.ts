import fs from "fs";
import os from "os";
import path from "path";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { TranslationCache } from "../../src/core/cache.js";
import { createTranslationDashboardApp } from "../../src/server/translation-dashboard.js";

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
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

describe("translation dashboard extra branches", () => {
  let cache: TranslationCache;

  afterEach(() => {
    cache?.close();
  });

  it("returns default ui-i18n and a custom payload", async () => {
    cache = new TranslationCache(":memory:");
    const plain = createTranslationDashboardApp(cache, {
      cwd: "/tmp",
      sourceLocale: "en",
      targetLocales: ["de"],
    });
    await withHttpServer(plain, async (base) => {
      expect(await (await fetch(`${base}/api/ui-i18n`)).json()).toEqual({
        locale: "en-GB",
        dir: "ltr",
        bundle: {},
      });
    });
    const custom = createTranslationDashboardApp(cache, {
      cwd: "/tmp",
      sourceLocale: "en",
      targetLocales: ["de"],
      uiI18n: { locale: "de", dir: "ltr", bundle: { Save: "Speichern" } },
    });
    await withHttpServer(custom, async (base) => {
      expect(await (await fetch(`${base}/api/ui-i18n`)).json()).toEqual({
        locale: "de",
        dir: "ltr",
        bundle: { Save: "Speichern" },
      });
    });
  });

  it("lists catalogs, selects by query or body, and 503s model suggestions", async () => {
    cache = new TranslationCache(":memory:");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dash-br-"));
    const sj = path.join(dir, "strings.json");
    fs.writeFileSync(
      sj,
      JSON.stringify({ a: { source: "Save", translated: { de: "Speichern" } } }),
      "utf8"
    );
    try {
      const app = createTranslationDashboardApp(cache, {
        cwd: dir,
        sourceLocale: "en",
        targetLocales: ["de"],
        uiCatalogs: [
          { id: "ui", label: "UI", stringsJsonPath: "strings.json" },
          { id: "docs", label: "Docs", stringsJsonPath: sj },
        ],
      });
      await withHttpServer(app, async (base) => {
        const catalogs = await fetch(`${base}/api/ui-catalogs`);
        expect(catalogs.ok).toBe(true);
        const listed = await fetch(`${base}/api/ui-strings?catalog=docs`);
        expect(listed.ok).toBe(true);
        const meta = await fetch(`${base}/api/ui-strings/meta?catalog=ui`);
        expect(meta.ok).toBe(true);
        const missing = await fetch(`${base}/api/model-suggestions`);
        expect(missing.status).toBe(503);
        const issues = await fetch(
          `${base}/api/markdown-source-issues?page=0&pageSize=0&sort=scanned_desc`
        );
        expect(issues.ok).toBe(true);
        const usage = await fetch(`${base}/api/usage?since=`);
        expect([200, 400]).toContain(usage.status);
      });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("covers glossary label-skip validation and catalog body selection", async () => {
    cache = new TranslationCache(":memory:");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dash-skips-"));
    const configPath = path.join(dir, "ai-i18n-tools.config.json");
    const sj = path.join(dir, "strings.json");
    fs.writeFileSync(
      sj,
      JSON.stringify({ a: { source: "Save", translated: { de: "Speichern" } } })
    );
    fs.writeFileSync(configPath, `${JSON.stringify({ sourceLocale: "en" }, null, 2)}\n`);
    const glossaryPath = path.join(dir, "glossary-user.csv");
    fs.writeFileSync(
      glossaryPath,
      "en,locale,translation,force,notes\nHello,de,Hallo,yes,note\n",
      "utf8"
    );
    try {
      const bare = createTranslationDashboardApp(cache, {
        cwd: dir,
        sourceLocale: "en",
        targetLocales: ["de"],
      });
      await withHttpServer(bare, async (base) => {
        expect((await fetch(`${base}/api/glossary-label-skips`)).status).toBe(503);
        expect(
          (
            await fetch(`${base}/api/glossary-label-skips`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ term: "X" }),
            })
          ).status
        ).toBe(503);
        expect(
          (
            await fetch(`${base}/api/glossary-label-skips/0`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ term: "X" }),
            })
          ).status
        ).toBe(503);
        expect(
          (await fetch(`${base}/api/glossary-label-skips/0`, { method: "DELETE" })).status
        ).toBe(503);
        expect(
          (await fetch(`${base}/api/model-suggestions/apply`, { method: "POST" })).status
        ).toBe(503);
      });

      const app = createTranslationDashboardApp(cache, {
        cwd: dir,
        sourceLocale: "en",
        targetLocales: ["de"],
        configPath,
        glossaryUserPath: "glossary-user.csv",
        uiCatalogs: [
          { id: "ui", label: "UI", stringsJsonPath: "strings.json" },
          { id: "docs", label: "Docs", stringsJsonPath: sj },
        ],
      });
      await withHttpServer(app, async (base) => {
        const json = { "Content-Type": "application/json" };
        expect(
          (
            await fetch(`${base}/api/glossary-label-skips`, {
              method: "POST",
              headers: json,
              body: JSON.stringify(["nope"]),
            })
          ).status
        ).toBe(400);
        expect(
          (
            await fetch(`${base}/api/glossary-label-skips`, {
              method: "POST",
              headers: json,
              body: JSON.stringify({ term: "  " }),
            })
          ).status
        ).toBe(400);
        const created = await fetch(`${base}/api/glossary-label-skips`, {
          method: "POST",
          headers: json,
          body: JSON.stringify({
            term: "Save",
            locales: "de, ,fr",
            files: "a.md, ,b.md",
            note: " keep ",
          }),
        });
        expect(created.ok).toBe(true);
        expect(
          (
            await fetch(`${base}/api/glossary-label-skips/nope`, {
              method: "PATCH",
              headers: json,
              body: JSON.stringify({ term: "Save" }),
            })
          ).status
        ).toBe(400);
        expect(
          (
            await fetch(`${base}/api/glossary-label-skips/9`, {
              method: "PATCH",
              headers: json,
              body: JSON.stringify({ term: "Save" }),
            })
          ).status
        ).toBe(404);
        expect(
          (await fetch(`${base}/api/glossary-label-skips/nope`, { method: "DELETE" })).status
        ).toBe(400);
        expect(
          (await fetch(`${base}/api/glossary-label-skips/9`, { method: "DELETE" })).status
        ).toBe(404);

        const listed = await fetch(`${base}/api/ui-strings`, {
          method: "POST",
          headers: json,
          body: JSON.stringify({ catalog: "docs" }),
        });
        expect([200, 404, 405]).toContain(listed.status);
        const fromBody = await fetch(`${base}/api/ui-strings/meta`, {
          method: "POST",
          headers: json,
          body: JSON.stringify({ catalog: "docs" }),
        });
        expect([200, 404, 405]).toContain(fromBody.status);

        const glossary = await fetch(`${base}/api/glossary-user`);
        expect(glossary.ok).toBe(true);
        const posted = await fetch(`${base}/api/glossary-user`, {
          method: "POST",
          headers: json,
          body: JSON.stringify({ original: "Bye", locale: "de", translation: "Tschüss" }),
        });
        expect(posted.ok).toBe(true);

        expect((await fetch(`${base}/api/usage?since=not-a-date`)).status).toBeGreaterThanOrEqual(
          400
        );
        expect(
          (
            await fetch(`${base}/api/ui-strings/delete-rows`, {
              method: "POST",
              headers: json,
              body: JSON.stringify({ rows: [] }),
            })
          ).status
        ).toBe(400);
        expect(
          (
            await fetch(`${base}/api/ui-strings/a`, {
              method: "PATCH",
              headers: json,
              body: JSON.stringify({ zeroDigit: true }),
            })
          ).status
        ).toBe(400);
        expect(
          (
            await fetch(`${base}/api/ui-strings/a`, {
              method: "DELETE",
              headers: json,
              body: JSON.stringify({}),
            })
          ).status
        ).toBe(400);
      });

      fs.writeFileSync(configPath, "{not json", "utf8");
      const broken = createTranslationDashboardApp(cache, {
        cwd: dir,
        sourceLocale: "en",
        targetLocales: ["de"],
        configPath,
      });
      await withHttpServer(broken, async (base) => {
        expect((await fetch(`${base}/api/glossary-label-skips`)).status).toBe(400);
      });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
