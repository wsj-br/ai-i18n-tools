/// <reference lib="dom" />
/**
 * @vitest-environment jsdom
 */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const html = readFileSync("src/dashboard-app/index.html", "utf8");
const script = readFileSync("src/dashboard-app/app.js", "utf8");
const titleBase = "ai-i18n-tools - Translation Dashboard";
const localizedTitle = "ai-i18n-tools - Painel de Tradução";
const projectCwd = "/home/wsj/src/example-project";

function boot(options: { locale?: string; cwd?: string | null } = {}) {
  const locale = options.locale ?? "en-GB";
  document.documentElement.lang = "en-GB";
  document.title = titleBase;
  document.body.innerHTML = new DOMParser().parseFromString(html, "text/html").body.innerHTML;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      switch (url.split("?")[0]) {
        case "/api/ui-i18n":
          return Response.json({
            locale,
            bundle: locale === "pt-BR" ? { [titleBase]: localizedTitle } : {},
          });
        case "/api/project":
          if (options.cwd === null) {
            return Response.json({ error: "unavailable" }, { status: 503 });
          }
          return Response.json({ cwd: options.cwd ?? projectCwd });
        default:
          return Response.json({ rows: [], total: 0, filepaths: [], locales: [], models: [] });
      }
    })
  );
  window.eval(script);
}

describe("dashboard project path in the header", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("appends the project folder after the dashboard title", async () => {
    boot();
    const pathEl = document.getElementById("top-project-path")!;
    await vi.waitFor(() => expect(pathEl.hidden).toBe(false));
    expect(pathEl.textContent).toBe(`- ${projectCwd}`);
    expect(pathEl.getAttribute("title")).toBe(projectCwd);
    expect(document.querySelector(".top h1")?.textContent?.replace(/\s+/g, " ").trim()).toBe(
      `${titleBase}- ${projectCwd}`
    );
    expect(document.title).toBe(`${titleBase} - ${projectCwd}`);
  });

  it("keeps the translated title and still appends the project folder", async () => {
    boot({ locale: "pt-BR" });
    await vi.waitFor(() => expect(document.documentElement.lang).toBe("pt-BR"));
    await vi.waitFor(() =>
      expect(document.getElementById("top-project-path")?.textContent).toBe(`- ${projectCwd}`)
    );
    expect(document.querySelector(".top h1")?.textContent?.replace(/\s+/g, " ").trim()).toBe(
      `${localizedTitle}- ${projectCwd}`
    );
    expect(document.title).toBe(`${localizedTitle} - ${projectCwd}`);
  });

  it("leaves the title unchanged when the project folder cannot be loaded", async () => {
    boot({ cwd: null });
    await vi.waitFor(() => expect(document.documentElement.lang).toBe("en-GB"));
    const pathEl = document.getElementById("top-project-path")!;
    expect(pathEl.hidden).toBe(true);
    expect(pathEl.textContent).toBe("");
    expect(document.querySelector(".top h1")?.textContent?.trim()).toBe(titleBase);
    expect(document.title).toBe(titleBase);
  });
});
