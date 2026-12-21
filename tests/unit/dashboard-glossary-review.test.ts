/// <reference lib="dom" />
/**
 * @vitest-environment jsdom
 */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const html = readFileSync("src/dashboard-app/index.html", "utf8");
const script = readFileSync("src/dashboard-app/app.js", "utf8");
const reviewLoadingMessage = "Calling the model, please wait for the response…";

const reviewPayload = {
  counts: {
    openSegments: 2,
    openIssues: 2,
    acknowledgedIssues: 0,
    needsReview: 0,
    corrections: 1,
  },
  defaultModel: "google/gemini-3.1-flash-lite-preview",
  translationModels: ["google/gemini-3.1-flash-lite-preview", "google/gemma-4-31b-it"],
  storeRevision: 3,
  issues: [
    {
      id: "issue-a",
      status: "open",
      locale: "de",
      relPath: "docs/a.md",
      sourceHash: "hash-a",
      term: "Save",
      expectedTranslation: "Speichern",
      sourceText: "Save",
      chosenText: "Save",
      chosenModel: "google/gemini-3.1-flash-lite-preview",
    },
    {
      id: "issue-b",
      status: "open",
      locale: "fr",
      relPath: "docs/b.md",
      sourceHash: "hash-b",
      term: "Save",
      expectedTranslation: "Enregistrer",
      sourceText: "Save",
      chosenText: "Save",
      chosenModel: "google/gemma-4-31b-it",
    },
  ],
  decisions: [
    {
      id: "fix-a",
      kind: "fix",
      status: "applied",
      locale: "de",
      relPath: "docs/a.md",
      sourceHash: "hash-a",
      approvedText: "Speichern",
      sourceText: "Save",
    },
  ],
};

const suggestions = {
  models: [
    {
      id: "google/gemini-3.1-flash-lite-preview",
      blendedPerMTokens: 0.1,
      index: 88.2,
    },
    { id: "google/gemma-4-31b-it", blendedPerMTokens: 0.25, index: 95.4 },
  ],
  translationModels: ["google/gemini-3.1-flash-lite-preview"],
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

function boot(handlers: {
  suggestions?: () => Promise<Response>;
  review?: (url: string) => Promise<Response> | Response;
  check?: (body: unknown) => Promise<Response> | Response;
  fix?: (body: unknown) => Promise<Response> | Response;
  retranslate?: (body: unknown) => Promise<Response> | Response;
  audit?: () => Promise<Response> | Response;
}) {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval"] });
  document.documentElement.lang = "en-GB";
  document.body.innerHTML = new DOMParser().parseFromString(html, "text/html").body.innerHTML;
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const path = url.split("?")[0];
    switch (path) {
      case "/api/ui-i18n":
        return Response.json({ locale: "en-GB", bundle: {} });
      case "/api/model-suggestions":
        return handlers.suggestions ? handlers.suggestions() : Response.json(suggestions);
      case "/api/glossary-review":
        return handlers.review ? handlers.review(url) : Response.json(reviewPayload);
      case "/api/glossary-review/check":
        return handlers.check
          ? handlers.check(init?.body ? JSON.parse(String(init.body)) : {})
          : Response.json({ reviews: [] });
      case "/api/glossary-review/fix":
        return handlers.fix
          ? handlers.fix(init?.body ? JSON.parse(String(init.body)) : {})
          : Response.json({ ok: true });
      case "/api/glossary-review/retranslate":
        return handlers.retranslate
          ? handlers.retranslate(init?.body ? JSON.parse(String(init.body)) : {})
          : Response.json({ ok: true, text: "Speichern", model: "google/gemma-4-31b-it" });
      case "/api/glossary-review/audit":
        return handlers.audit
          ? handlers.audit()
          : Response.json({ complete: true, findings: [], missingFiles: [] });
      case "/api/locales":
        return Response.json({ sourceLocale: "en-GB", locales: ["de", "fr"] });
      default:
        return Response.json({ rows: [], total: 0, filepaths: [], locales: [], models: [] });
    }
  });
  vi.stubGlobal("fetch", fetchMock);
  window.eval(script);
  return fetchMock;
}

function element(id: string) {
  return document.getElementById(id)!;
}

function openTab(tab: string) {
  document.querySelector<HTMLButtonElement>(`button[data-tab="${tab}"]`)!.click();
}

describe("dashboard Glossary Review page", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("opens the review before model suggestions finish, then fills ranked models", async () => {
    const request = deferred<Response>();
    const fetchMock = boot({ suggestions: () => request.promise });
    openTab("glossary-review");
    await vi.waitFor(() => expect(element("gr-list").textContent).toContain("issue-a"));
    expect(fetchMock.mock.calls.map((call) => String(call[0]))).toContain(
      "/api/model-suggestions?priority=quality&list=cache"
    );
    expect(element("gr-loading").textContent).toBe("");
    expect(element("gr-body").hasAttribute("inert")).toBe(false);
    expect(element("panel-glossary-review").getAttribute("aria-busy")).toBe("false");
    expect((element("gr-model") as HTMLSelectElement).value).toBe(
      "google/gemini-3.1-flash-lite-preview"
    );
    expect(element("gr-model").textContent).not.toContain("$0.25/95.4");

    request.resolve(Response.json(suggestions));
    await vi.waitFor(() =>
      expect(element("gr-model").textContent).toContain("google/gemma-4-31b-it ($0.25/95.4)")
    );
    expect(element("gr-loading").textContent).toBe("");
    expect((element("gr-model") as HTMLSelectElement).value).toBe(
      "google/gemini-3.1-flash-lite-preview"
    );
  });

  it("applies the view filter immediately and opens the help modal", async () => {
    const review = vi.fn((url: string) => {
      if (url.includes("status=corrections")) {
        return Response.json({ ...reviewPayload, issues: [] });
      }
      return Response.json(reviewPayload);
    });
    boot({ review });
    openTab("glossary-review");
    await vi.waitFor(() => expect(element("gr-list").textContent).toContain("issue-a"));

    document.querySelector<HTMLButtonElement>('[data-gr-view="corrections"]')!.click();
    await vi.waitFor(() => expect(element("gr-list").textContent).toContain("fix-a"));
    expect(review.mock.calls.some((call) => String(call[0]).includes("status=corrections"))).toBe(
      true
    );
    expect(element("gr-model-row").hidden).toBe(true);
    expect(element("gr-btn-ack-selected").hidden).toBe(true);
    expect(element("gr-btn-undo-selected").hidden).toBe(false);
    expect(element("gr-count-corrections").textContent).toBe("1");

    element("gr-btn-help").click();
    expect(element("gr-help-overlay").classList.contains("hidden")).toBe(false);
    expect(element("gr-help-title").textContent).toContain("How to use Glossary Review");
    expect(element("gr-help-overlay").querySelectorAll(".gr-help-table").length).toBe(2);
    expect(element("gr-help-overlay").textContent).toContain("Open in Documentation");
    expect(element("gr-help-overlay").textContent).toContain("Delete translation");
    expect(element("gr-help-overlay").querySelector(".gr-help-name")?.textContent).toBe("Open");
    element("gr-btn-help-close").click();
    expect(element("gr-help-overlay").classList.contains("hidden")).toBe(true);
  });

  it("selects rows, locks the screen during review, and posts the selected model", async () => {
    const check = deferred<Response>();
    const posted: unknown[] = [];
    boot({
      check: (body) => {
        posted.push(body);
        return check.promise;
      },
    });
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true)
    );
    openTab("glossary-review");
    await vi.waitFor(() =>
      expect(element("gr-list").querySelectorAll("input[data-gr-id]").length).toBe(2)
    );

    element("gr-btn-select-all").click();
    expect(
      [...element("gr-list").querySelectorAll<HTMLInputElement>("input[data-gr-id]")].every(
        (input) => input.checked
      )
    ).toBe(true);

    (element("gr-model") as HTMLSelectElement).value = "google/gemma-4-31b-it";
    element("gr-btn-check").click();
    expect(element("gr-loading").textContent).toBe(reviewLoadingMessage);
    expect(element("gr-body").hasAttribute("inert")).toBe(true);
    expect(document.getElementById("gr-busy-overlay")).toBeNull();

    check.resolve(
      Response.json({
        reviews: [
          { id: "issue-a", verdict: "FALSE_POSITIVE", reason: "ok" },
          { id: "issue-b", verdict: "TRUE_POSITIVE", reason: "missing" },
        ],
      })
    );
    await vi.waitFor(() => expect(element("gr-loading").textContent).toBe(""));
    expect(posted).toEqual([expect.objectContaining({ model: "google/gemma-4-31b-it" })]);

    element("gr-btn-select-false").click();
    const checked = [...element("gr-list").querySelectorAll<HTMLInputElement>("input[data-gr-id]")]
      .filter((input) => input.checked)
      .map((input) => input.getAttribute("data-gr-id"));
    expect(checked).toEqual(["issue-a"]);
  });

  it("shows hover hints on Audit, Preview cleanup, and Undo selected", async () => {
    boot({});
    openTab("glossary-review");
    await vi.waitFor(() => expect(element("gr-btn-audit").getAttribute("title")).toBeTruthy());
    expect(element("gr-btn-audit").getAttribute("title")).toContain("Scan current sources");
    expect(element("gr-btn-prune").getAttribute("title")).toContain("unused decisions");
    expect(element("gr-btn-undo-selected").getAttribute("title")).toContain("saved decisions");
  });

  it("shows the audit result and findings under Maintenance", async () => {
    const audit = deferred<Response>();
    boot({ audit: () => audit.promise });
    openTab("glossary-review");
    await vi.waitFor(() => expect(element("gr-list").textContent).toContain("issue-a"));

    element("gr-btn-audit").click();
    expect((element("gr-btn-audit") as HTMLButtonElement).disabled).toBe(true);
    expect(element("gr-audit-result").hidden).toBe(false);
    expect(element("gr-audit-result").textContent).toBe("Scanning current sources…");

    audit.resolve(
      Response.json({
        complete: true,
        findings: [
          {
            id: "fix-a",
            kind: "pending-output",
            locale: "de",
            relPath: "docs/a.md",
            detail: "Saved correction is not yet in the translated document",
          },
        ],
        missingFiles: [],
      })
    );
    await vi.waitFor(() =>
      expect(element("gr-audit-result").textContent).toContain("Audit completed. 1 finding.")
    );
    expect((element("gr-btn-audit") as HTMLButtonElement).disabled).toBe(false);
    expect(element("gr-status").textContent).toContain("Audit completed. 1 finding.");
    expect(element("gr-audit-result").textContent).toContain(
      "Correction not yet in the translated document"
    );
    expect(element("gr-audit-result").textContent).toContain("docs/a.md");
  });

  it("shows an empty state and hides list actions when the current view has no rows", async () => {
    boot({
      review: () =>
        Response.json({
          ...reviewPayload,
          counts: {
            openSegments: 0,
            openIssues: 0,
            acknowledgedIssues: 0,
            needsReview: 0,
            corrections: 0,
          },
          issues: [],
          decisions: [],
        }),
    });
    openTab("glossary-review");
    await vi.waitFor(() =>
      expect(element("gr-empty").textContent).toBe("No open glossary-label issues.")
    );
    expect(element("gr-empty").hidden).toBe(false);
    expect(element("gr-bulk").hidden).toBe(true);
    expect((element("gr-btn-check") as HTMLButtonElement).disabled).toBe(true);
  });

  it("clears locale, file, and term filters", async () => {
    const review = vi.fn((url: string) => {
      void url;
      return Response.json(reviewPayload);
    });
    boot({ review });
    openTab("glossary-review");
    await vi.waitFor(() => expect(element("gr-list").textContent).toContain("issue-a"));

    (element("gr-filter-locale") as HTMLInputElement).value = "de";
    (element("gr-filter-path") as HTMLInputElement).value = "docs/a.md";
    (element("gr-filter-term") as HTMLInputElement).value = "Save";
    element("gr-btn-apply").click();
    await vi.waitFor(() =>
      expect(review.mock.calls.some((call) => String(call[0]).includes("locale=de"))).toBe(true)
    );
    element("gr-btn-clear").click();
    await vi.waitFor(() => {
      expect((element("gr-filter-locale") as HTMLInputElement).value).toBe("");
      expect((element("gr-filter-path") as HTMLInputElement).value).toBe("");
      expect((element("gr-filter-term") as HTMLInputElement).value).toBe("");
    });
    const lastReviewUrl = String(review.mock.calls[review.mock.calls.length - 1]?.[0] ?? "");
    expect(lastReviewUrl.includes("locale=")).toBe(false);
    expect(lastReviewUrl.includes("path=")).toBe(false);
  });

  it("opens Documentation filtered to the review source hash and locale", async () => {
    const translationUrls: string[] = [];
    boot({
      review: () => Response.json(reviewPayload),
    });
    const originalFetch = globalThis.fetch;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (String(url).startsWith("/api/translations")) translationUrls.push(String(url));
        return originalFetch(url, init);
      })
    );
    openTab("glossary-review");
    await vi.waitFor(() => expect(element("gr-list").textContent).toContain("issue-a"));

    const openDocs = [...element("gr-list").querySelectorAll("button")].find(
      (button) => button.textContent === "Open in Documentation"
    );
    expect(openDocs).toBeTruthy();
    openDocs!.click();
    await vi.waitFor(() =>
      expect(element("panel-segments").classList.contains("active")).toBe(true)
    );
    expect((element("seg-filter-source-hash") as HTMLInputElement).value).toBe("hash-a");
    expect((element("seg-filter-locale") as HTMLSelectElement).value).toBe("de");
    await vi.waitFor(() =>
      expect(
        translationUrls.some(
          (url) => url.includes("source_hash=hash-a") && url.includes("locale=de")
        )
      ).toBe(true)
    );
  });

  it("deletes the cached translation for a review row after confirmation", async () => {
    const deleted: string[] = [];
    boot({
      review: () => Response.json(reviewPayload),
    });
    const originalFetch = globalThis.fetch;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === "DELETE" && String(url).startsWith("/api/translations/")) {
          deleted.push(String(url));
          return Response.json({ ok: true });
        }
        return originalFetch(url, init);
      })
    );
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true)
    );
    openTab("glossary-review");
    await vi.waitFor(() => expect(element("gr-list").textContent).toContain("issue-a"));

    const buttons = [...element("gr-list").querySelectorAll("button")].map(
      (button) => button.textContent
    );
    expect(buttons).toContain("Open in Documentation");
    expect(buttons).toContain("Delete translation");

    const del = [...element("gr-list").querySelectorAll("button")].find(
      (button) => button.textContent === "Delete translation"
    );
    del!.click();
    await vi.waitFor(() => expect(deleted).toEqual(["/api/translations/hash-a/de"]));
    await vi.waitFor(() =>
      expect(element("gr-status").textContent).toContain("Cached translation deleted")
    );
  });

  it("saves a correction from the modal instead of a browser prompt", async () => {
    const posted: unknown[] = [];
    boot({
      fix: (body) => {
        posted.push(body);
        return Response.json({ ok: true });
      },
    });
    const promptSpy = vi.fn();
    vi.stubGlobal("prompt", promptSpy);
    openTab("glossary-review");
    await vi.waitFor(() => expect(element("gr-list").textContent).toContain("issue-a"));

    const save = [...element("gr-list").querySelectorAll("button")].find(
      (button) => button.textContent === "Edit a correction"
    );
    save!.click();
    expect(promptSpy).not.toHaveBeenCalled();
    expect(element("gr-fix-overlay").classList.contains("hidden")).toBe(false);
    expect((element("gr-fix-source") as HTMLTextAreaElement).value).toBe("Save");
    expect((element("gr-fix-source") as HTMLTextAreaElement).readOnly).toBe(true);
    expect((element("gr-fix-textarea") as HTMLTextAreaElement).value).toBe("Save");

    (element("gr-fix-textarea") as HTMLTextAreaElement).value = "Speichern";
    element("gr-btn-fix-save").click();
    await vi.waitFor(() => expect(posted).toHaveLength(1));
    expect(posted[0]).toEqual({ id: "issue-a", text: "Speichern", revision: 3 });
    await vi.waitFor(() =>
      expect(element("gr-fix-overlay").classList.contains("hidden")).toBe(true)
    );
  });

  it("shows the translating model, wraps review text, and keeps Delete translation last", async () => {
    boot({
      check: () =>
        Response.json({
          reviews: [
            {
              id: "issue-a",
              verdict: "TRUE_POSITIVE",
              reason: "The catalog label is missing from this long unbroken reason text.",
              suggestedText: "Speichern",
            },
          ],
        }),
    });
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true)
    );
    openTab("glossary-review");
    await vi.waitFor(() => expect(element("gr-list").textContent).toContain("issue-a"));
    expect(element("gr-list").textContent).toContain("google/gemini-3.1-flash-lite-preview");

    const firstCard = element("gr-list").querySelector(".gr-card")!;
    const labels = [...firstCard.querySelectorAll("button")].map((button) => button.textContent);
    expect(labels[0]).toBe("Acknowledge");
    expect(labels[1]).toBe("Edit a correction");
    expect(labels[labels.length - 1]).toBe("Delete translation");
    expect(firstCard.querySelector("select.gr-entry-model")).toBeTruthy();
    expect(labels).toContain("Retranslate");

    element("gr-btn-check").click();
    await vi.waitFor(() => expect(element("gr-list").textContent).toContain("True positive"));
    const verdict = element("gr-list").querySelector(".gr-verdict");
    expect(verdict?.querySelector("pre")?.textContent).toBe("Speichern");
    expect(
      [...element("gr-list").querySelectorAll("button")].some(
        (button) => button.textContent === "Accept model suggestion"
      )
    ).toBe(true);
  });

  it("accepts a model review suggestion and retranslates with the card model", async () => {
    const fixes: unknown[] = [];
    const retranslates: unknown[] = [];
    boot({
      check: () =>
        Response.json({
          reviews: [
            {
              id: "issue-a",
              verdict: "TRUE_POSITIVE",
              reason: "Restore the catalog label.",
              suggestedText: "Speichern",
            },
          ],
        }),
      fix: (body) => {
        fixes.push(body);
        return Response.json({ ok: true });
      },
      retranslate: (body) => {
        retranslates.push(body);
        return Response.json({
          ok: true,
          text: "Speichern",
          model: "google/gemma-4-31b-it",
          glossaryWarning: false,
        });
      },
    });
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true)
    );
    openTab("glossary-review");
    await vi.waitFor(() => expect(element("gr-list").textContent).toContain("issue-a"));
    element("gr-btn-check").click();
    await vi.waitFor(() =>
      expect(element("gr-list").textContent).toContain("Accept model suggestion")
    );

    const accept = [...element("gr-list").querySelectorAll("button")].find(
      (button) => button.textContent === "Accept model suggestion"
    );
    accept!.click();
    await vi.waitFor(() => expect(fixes).toHaveLength(1));
    expect(fixes[0]).toEqual(
      expect.objectContaining({ id: "issue-a", text: "Speichern", revision: 3 })
    );

    const firstCard = element("gr-list").querySelector(".gr-card")!;
    const modelSelect = firstCard.querySelector<HTMLSelectElement>("select.gr-entry-model")!;
    modelSelect.value = "google/gemma-4-31b-it";
    const retranslate = [...firstCard.querySelectorAll("button")].find(
      (button) => button.textContent === "Retranslate"
    );
    retranslate!.click();
    await vi.waitFor(() => expect(retranslates).toHaveLength(1));
    expect(retranslates[0]).toEqual(
      expect.objectContaining({ id: "issue-a", model: "google/gemma-4-31b-it" })
    );
  });
});
