import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ProgressSession,
  getProgressSession,
  logPhaseDetail,
  parseProgressMode,
  phaseResultFromTotals,
  reportFileDone,
  reportFileRetry,
  reportFileStart,
  resolveProgressMode,
  startProgressSession,
  stopProgressSession,
  ttyProgressActive,
} from "../../src/cli/progress-display.js";
import { stripAnsi } from "../../src/utils/logger.js";
import { displayWidth } from "../../src/utils/table.js";

class FakeStream {
  columns = 80;
  rows = 24;
  isTTY = true;
  chunks: string[] = [];

  write(chunk: string): boolean {
    this.chunks.push(chunk);
    return true;
  }

  text(): string {
    return this.chunks.join("");
  }

  visible(): string {
    return stripAnsi(this.text()).replace(/\r/g, "");
  }
}

afterEach(() => {
  stopProgressSession();
});

describe("resolveProgressMode", () => {
  it("uses plain mode when stdout is not a TTY", () => {
    expect(resolveProgressMode("auto", { write: () => true, isTTY: false })).toBe("plain");
  });

  it("uses plain mode for auto when CI is set", () => {
    const previous = process.env.CI;
    process.env.CI = "true";
    try {
      expect(resolveProgressMode("auto", { write: () => true, isTTY: true })).toBe("plain");
    } finally {
      if (previous === undefined) {
        delete process.env.CI;
      } else {
        process.env.CI = previous;
      }
    }
  });

  it("uses tty mode when requested and a TTY is available", () => {
    expect(resolveProgressMode("tty", { write: () => true, isTTY: true })).toBe("tty");
  });

  it("falls back to plain when tty is requested without a TTY", () => {
    expect(resolveProgressMode("tty", { write: () => true, isTTY: false })).toBe("plain");
  });

  it("honours explicit plain mode on a TTY", () => {
    expect(resolveProgressMode("plain", { write: () => true, isTTY: true })).toBe("plain");
  });
});

describe("parseProgressMode", () => {
  it("accepts auto, tty, and plain", () => {
    expect(parseProgressMode("auto")).toBe("auto");
    expect(parseProgressMode("TTY")).toBe("tty");
    expect(parseProgressMode("plain")).toBe("plain");
  });

  it("rejects unknown values", () => {
    expect(() => parseProgressMode("verbose")).toThrow(/Invalid --progress/);
  });
});

describe("ProgressSession TTY renderer", () => {
  it("reports written targets with retry warnings separately from a failed phase", () => {
    const stream = new FakeStream();
    const session = new ProgressSession({ mode: "tty", stream });
    session.start();
    const title = "Docs: Docusaurus site";
    session.beginPhase(title, { total: 1 });
    session.endPhase(
      phaseResultFromTotals({ filesProcessed: 1, filesWritten: 1 }, { total: 1, warnings: true })
    );
    expect(stream.visible()).toContain(`Warning  ${title} — 1 processed, 1 written`);
    expect(stream.visible()).not.toContain(`Failed  ${title}`);

    session.beginPhase(title, { total: 1 });
    session.failPhase(new Error("No model produced a valid translation"));
    expect(stream.visible()).toContain(`Failed  ${title}`);
    session.stop();
  });

  it("prefixes the live phase line with a braille spinner", () => {
    vi.useFakeTimers();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "i18n-progress-"));
    const logPath = path.join(dir, "run.log");
    const stream = new FakeStream();
    const session = new ProgressSession({ mode: "tty", stream, logPath });
    try {
      session.start();
      session.beginPhase("Docs: Docusaurus docs site with a long title", { total: 340 });
      const first = session.snapshotLines()[0] ?? "";
      expect(first.startsWith("⠋ ")).toBe(true);
      expect(first).toContain("Working  Docs: Docusaurus docs site");
      expect(displayWidth(first)).toBeLessThanOrEqual(stream.columns);

      vi.advanceTimersByTime(80);
      expect(session.snapshotLines()[0]?.startsWith("⠙ ")).toBe(true);

      session.endPhase();
      const transcript = fs.readFileSync(logPath, "utf8");
      expect(transcript.split("\n").some((line) => line.startsWith("Done  Docs:"))).toBe(true);
      expect(transcript).not.toMatch(/[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/);
      expect(stream.visible()).toContain("Done  Docs:");
    } finally {
      session.stop();
      vi.useRealTimers();
    }
  });

  it("updates a file line in place and collapses the phase to a header", () => {
    const stream = new FakeStream();
    const session = new ProgressSession({ mode: "tty", stream });
    session.start();
    session.beginPhase("VitePress website content", { total: 2, unit: "files" });
    session.fileStart({
      locale: "es",
      path: "docs/guide/installation.md",
      total: 67,
      translatable: 67,
    });
    session.fileProgress({
      locale: "es",
      path: "docs/guide/installation.md",
      done: 51,
      total: 67,
    });
    session.fileRetry({
      locale: "es",
      path: "docs/guide/installation.md",
      failedModel: "google/gemini-3.1-flash-lite-preview",
      nextModel: "google/gemma-4-31b-it",
    });

    const live = session.snapshotLines().join("\n");
    expect(live).toContain("Working  VitePress website content");
    expect(live).toContain("docs/guide/installation.md");
    expect(live).toContain("51/67");
    expect(live).toContain("retry 1");
    expect(live).toContain("google/gemma-4-31b-it");

    session.fileDone({
      locale: "es",
      path: "docs/guide/installation.md",
      cached: 52,
      translated: 1,
    });
    expect(session.snapshotLines().join("\n")).not.toContain("docs/guide/installation.md");

    session.endPhase("2 files, 00:01");
    session.stop();

    const visible = stream.visible();
    expect(visible).toContain("Done  VitePress website content — 2 files, 00:01");
    expect(visible).not.toContain("51/67");
  });

  it("clips long paths so status stays on the same line", () => {
    const stream = new FakeStream();
    stream.columns = 48;
    const session = new ProgressSession({ mode: "tty", stream });
    session.start();
    session.beginPhase("Docs", { total: 1, unit: "files" });
    session.fileStart({
      locale: "hi",
      path: "docs/guide/translation-dashboard/glossary-review.md",
      total: 15,
      translatable: 15,
    });
    session.fileProgress({
      locale: "hi",
      path: "docs/guide/translation-dashboard/glossary-review.md",
      done: 13,
      total: 15,
    });
    const line = session.snapshotLines()[1] ?? "";
    expect(line).toContain("13/15");
    expect(line.length).toBeLessThanOrEqual(48);
    session.stop();
  });

  it("keeps fail counts on the file line and persists a warning", () => {
    const stream = new FakeStream();
    const session = new ProgressSession({ mode: "tty", stream });
    session.start();
    session.beginPhase("JSON", { total: 1, unit: "files" });
    session.fileStart({ locale: "de", path: "data/ui.json", total: 4, translatable: 4 });
    session.fileFail({ locale: "de", path: "data/ui.json", detail: "placeholder leak" });
    const live = session.snapshotLines().join("\n");
    expect(live).toContain("fail 1");
    expect(live).toContain("placeholder leak");
    session.fileDone({ locale: "de", path: "data/ui.json", cached: 0, translated: 3 });
    session.endPhase();
    session.stop();
    expect(stream.visible()).toContain("placeholder leak");
  });

  it("does not draw a live region in plain mode", () => {
    const stream = new FakeStream();
    stream.isTTY = false;
    const session = new ProgressSession({ mode: "plain", stream });
    session.start();
    session.beginPhase("UI translation", { total: 9, unit: "locales" });
    session.fileStart({ locale: "de", path: "[plain]", total: 10, translatable: 10 });
    session.endPhase("9 locales, 00:01");
    expect(session.snapshotLines()).toEqual([]);
    expect(stream.text()).toBe("");
    session.stop();
  });

  it("keeps blank console.log lines in the TTY transcript", () => {
    const stream = new FakeStream();
    const session = new ProgressSession({ mode: "tty", stream });
    session.start();
    console.log("before");
    console.log("");
    console.log("after");
    session.stop();
    expect(stream.visible()).toContain("before\n\nafter\n");
  });

  it("restores the cursor when the session stops", () => {
    const stream = new FakeStream();
    const session = new ProgressSession({ mode: "tty", stream });
    session.start();
    session.beginPhase("SVG", { total: 1, unit: "files" });
    session.stop();
    expect(stream.text()).toContain("\u001B[?25l");
    expect(stream.text()).toContain("\u001B[?25h");
  });

  it("bounds active file rows and reports hidden work", () => {
    const stream = new FakeStream();
    const session = new ProgressSession({ mode: "tty", stream });
    session.start();
    session.beginPhase("Docs: Website", { total: 8, unit: "targets" });
    for (let i = 0; i < 8; i++) {
      session.fileStart({
        locale: "de",
        path: `docs/page-${i}.md`,
        total: 3,
        translatable: 3,
      });
    }
    const live = session.snapshotLines();
    expect(live.length).toBeLessThanOrEqual(8);
    expect(live.join("\n")).toContain("more in progress");
    session.stop();
  });

  it("marks an interrupted phase without a success state", () => {
    const stream = new FakeStream();
    const session = new ProgressSession({ mode: "tty", stream });
    session.start();
    session.beginPhase("UI translation", { total: 9, unit: "locales" });
    session.notePhaseItemDone();
    session.interruptPhase();
    session.stop();
    expect(stream.visible()).toContain("Interrupted  UI translation");
    expect(stream.visible()).not.toContain("Done  UI translation");
  });
});

describe("progress session module state", () => {
  it("reports ttyProgressActive only for a TTY session", () => {
    const stream = new FakeStream();
    startProgressSession({ mode: "tty", stream });
    expect(ttyProgressActive()).toBe(true);
    stopProgressSession();
    expect(ttyProgressActive()).toBe(false);
  });
});

describe("TTY transcripts", () => {
  it("keeps original retry wording in the write-logs transcript", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "i18n-progress-"));
    const logPath = path.join(dir, "run.log");
    const stream = new FakeStream();
    startProgressSession({ mode: "tty", stream, logPath });
    getProgressSession()?.beginPhase("Docs", { total: 1, unit: "jobs" });
    reportFileStart(
      { locale: "de", path: "docs/index.md", total: 4, translatable: 4 },
      "de docs/index.md: 4 segments (4 translatable)"
    );
    reportFileRetry(
      {
        locale: "de",
        path: "docs/index.md",
        failedModel: "bad",
        nextModel: "good",
        detail: "placeholder leak",
      },
      () => {
        throw new Error("plain warn should not run on a TTY");
      },
      "  Warning: de docs/index.md: bad output failed quality check (placeholder leak). Trying good (2/2)…"
    );
    reportFileDone(
      { locale: "de", path: "docs/index.md", cached: 3, translated: 1 },
      "de docs/index.md (3 cached, 1 new)"
    );
    getProgressSession()?.endPhase("1 jobs, 00:01");
    stopProgressSession();
    const transcript = fs.readFileSync(logPath, "utf8");
    expect(transcript).toContain(
      "Warning: de docs/index.md: bad output failed quality check (placeholder leak). Trying good (2/2)…"
    );
    expect(transcript.includes("\u001B[")).toBe(false);
    expect(stream.visible()).not.toContain("___");
  });

  it("records phase details in the TTY transcript without drawing them live", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "i18n-progress-"));
    const logPath = path.join(dir, "run.log");
    const stream = new FakeStream();
    startProgressSession({ mode: "tty", stream, logPath });
    logPhaseDetail("Extracted 12 strings (2 new, 1 updated) → strings.json");
    stopProgressSession();
    expect(stream.visible()).not.toContain("Extracted 12 strings");
    expect(fs.readFileSync(logPath, "utf8")).toContain(
      "Extracted 12 strings (2 new, 1 updated) → strings.json"
    );
  });
});
