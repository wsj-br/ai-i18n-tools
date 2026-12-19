/// <reference lib="dom" />
/**
 * @vitest-environment jsdom
 */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const html = readFileSync("src/dashboard-app/index.html", "utf8");
const script = readFileSync("src/dashboard-app/app.js", "utf8");
const loadingMessage = "Loading model suggestions…";
const localizedLoadingMessage = "Carregando sugestões de modelos…";
const suggestions = {
  provider: "openai",
  providers: ["openai"],
  models: [{ id: "test-model", rank: 1 }],
  translationModels: ["test-model"],
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

function boot(loadSuggestions: () => Promise<Response>, locale = "en-GB") {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval"] });
  document.documentElement.lang = "en-GB";
  document.body.innerHTML = new DOMParser().parseFromString(html, "text/html").body.innerHTML;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      switch (url.split("?")[0]) {
        case "/api/model-suggestions":
          return loadSuggestions();
        case "/api/ui-i18n":
          return Response.json({
            locale,
            bundle: locale === "pt-BR" ? { [loadingMessage]: localizedLoadingMessage } : {},
          });
        default:
          return Response.json({ rows: [], total: 0, filepaths: [], locales: [], models: [] });
      }
    })
  );
  window.eval(script);
}

function element(id: string) {
  return document.getElementById(id)!;
}

function openTab(tab: string) {
  document.querySelector<HTMLButtonElement>(`button[data-tab="${tab}"]`)!.click();
}

describe("dashboard Models loading state", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("announces loading and locks controls until the suggestions render", async () => {
    const request = deferred<Response>();
    const loadSuggestions = vi.fn(() => request.promise);
    boot(loadSuggestions, "pt-BR");
    await vi.waitFor(() => expect(document.documentElement.lang).toBe("pt-BR"));

    openTab("models");
    expect(element("models-loading").getAttribute("role")).toBe("status");
    expect(element("models-loading").textContent).toBe(localizedLoadingMessage);
    expect(element("models-toolbar").hasAttribute("inert")).toBe(true);
    expect(element("models-results").getAttribute("aria-busy")).toBe("true");
    expect(element("models-results").hasAttribute("inert")).toBe(true);
    expect(element("models-actions").hasAttribute("inert")).toBe(true);

    openTab("segments");
    expect(element("panel-segments").classList.contains("active")).toBe(true);
    openTab("models");
    expect(loadSuggestions).toHaveBeenCalledTimes(1);

    request.resolve(Response.json(suggestions));
    await vi.waitFor(() => expect(element("models-tbody").textContent).toContain("test-model"));
    expect(element("models-loading").textContent).toBe("");
    expect(element("models-toolbar").hasAttribute("inert")).toBe(false);
    expect(element("models-results").getAttribute("aria-busy")).toBe("false");
    expect(element("models-results").hasAttribute("inert")).toBe(false);
    expect(element("models-actions").hasAttribute("inert")).toBe(false);
  });

  it("clears loading on a failed refresh, leaves stale results inert, and permits retry", async () => {
    const refresh = deferred<Response>();
    boot(
      vi
        .fn<() => Promise<Response>>()
        .mockResolvedValueOnce(Response.json(suggestions))
        .mockReturnValueOnce(refresh.promise)
        .mockResolvedValueOnce(Response.json(suggestions))
    );
    openTab("models");
    await vi.waitFor(() => expect(element("models-results").hasAttribute("inert")).toBe(false));

    element("models-btn-reload").click();
    expect(element("models-loading").textContent).toBe(loadingMessage);
    expect(element("models-toolbar").hasAttribute("inert")).toBe(true);
    expect(element("models-results").hasAttribute("inert")).toBe(true);
    refresh.resolve(Response.json({ error: "Catalog unavailable" }, { status: 503 }));

    await vi.waitFor(() =>
      expect(element("models-status").textContent).toBe("Catalog unavailable")
    );
    expect(element("models-loading").textContent).toBe("");
    expect(element("models-toolbar").hasAttribute("inert")).toBe(false);
    expect(element("models-results").getAttribute("aria-busy")).toBe("false");
    expect(element("models-results").hasAttribute("inert")).toBe(true);
    expect(element("models-actions").hasAttribute("inert")).toBe(true);

    element("models-btn-reload").click();
    await vi.waitFor(() => expect(element("models-results").hasAttribute("inert")).toBe(false));
    expect(element("models-status").textContent).toBe("");
    expect(element("models-loading").textContent).toBe("");
  });
});
