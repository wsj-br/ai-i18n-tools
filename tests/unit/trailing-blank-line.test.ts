import { describe, expect, it } from "vitest";
import { writeProgressFrame } from "../../src/cli/progress-display.js";
import {
  createTrailingBlankTracker,
  ensureTrailingBlankLine,
  trackTerminalWrites,
  type TerminalOut,
} from "../../src/cli/trailing-blank-line.js";

function ttyStream(writes: string[], tty: boolean): TerminalOut {
  const stream: TerminalOut = {
    isTTY: tty,
    writable: true,
    write(chunk: string) {
      writes.push(chunk);
      return true;
    },
  };
  return stream;
}

describe("createTrailingBlankTracker", () => {
  it("adds nothing before any output", () => {
    expect(createTrailingBlankTracker().padding()).toBe("");
  });

  it("adds one newline when the output already ends on its own line", () => {
    const tracker = createTrailingBlankTracker();
    tracker.record("Cleanup complete\n");
    expect(tracker.padding()).toBe("\n");
  });

  it("adds a full blank line when the last write has no newline", () => {
    const tracker = createTrailingBlankTracker();
    tracker.record("still open");
    expect(tracker.padding()).toBe("\n\n");
  });

  it("leaves an existing blank line alone", () => {
    const tracker = createTrailingBlankTracker();
    tracker.record("Total elapsed time: 00:04\n");
    tracker.record("\n");
    expect(tracker.padding()).toBe("");
  });

  it("treats CRLF the same way", () => {
    const tracker = createTrailingBlankTracker();
    tracker.record("done\r\n");
    expect(tracker.padding()).toBe("\n");
    tracker.record("\r\n");
    expect(tracker.padding()).toBe("");
  });

  it("ignores empty chunks and cursor redraws", () => {
    const tracker = createTrailingBlankTracker();
    tracker.record("");
    tracker.record("\u001B[?25h", { redraw: true });
    expect(tracker.padding()).toBe("");
    tracker.record("Done\n");
    tracker.record("\u001B[?25h", { redraw: true });
    expect(tracker.padding()).toBe("\n");
  });
});

describe("ensureTrailingBlankLine", () => {
  it("writes the gap to a terminal and does not repeat it", () => {
    const writes: string[] = [];
    const stdout = ttyStream(writes, true);
    const tracker = createTrailingBlankTracker();
    trackTerminalWrites(stdout, tracker);
    trackTerminalWrites(stdout, tracker);
    stdout.write("Unconfigured locales: 0\n");
    ensureTrailingBlankLine(stdout, ttyStream([], false), tracker);
    ensureTrailingBlankLine(stdout, ttyStream([], false), tracker);
    expect(writes).toEqual(["Unconfigured locales: 0\n", "\n"]);
  });

  it("ignores progress redraws when deciding the gap", () => {
    const writes: string[] = [];
    const stdout = ttyStream(writes, true);
    const tracker = createTrailingBlankTracker();
    trackTerminalWrites(stdout, tracker);
    stdout.write("Summary line\n\n");
    writeProgressFrame(stdout, "\u001B[?25h");
    ensureTrailingBlankLine(stdout, ttyStream([], false), tracker);
    expect(writes).toEqual(["Summary line\n\n", "\u001B[?25h"]);
  });

  it("does not track a pipe", () => {
    const writes: string[] = [];
    const stdout = ttyStream(writes, false);
    const tracker = createTrailingBlankTracker();
    trackTerminalWrites(stdout, tracker);
    stdout.write('{"ok":true}\n');
    ensureTrailingBlankLine(stdout, ttyStream([], false), tracker);
    expect(writes).toEqual(['{"ok":true}\n']);
    expect(tracker.padding()).toBe("");
  });

  it("writes the gap to stderr when only stderr is a terminal", () => {
    const stdoutWrites: string[] = [];
    const stderrWrites: string[] = [];
    const stdout = ttyStream(stdoutWrites, false);
    const stderr = ttyStream(stderrWrites, true);
    const tracker = createTrailingBlankTracker();
    trackTerminalWrites(stderr, tracker);
    stderr.write("Error: failed\n");
    ensureTrailingBlankLine(stdout, stderr, tracker);
    expect(stdoutWrites).toEqual([]);
    expect(stderrWrites).toEqual(["Error: failed\n", "\n"]);
  });

  it("skips a closed terminal", () => {
    const writes: string[] = [];
    const stdout = ttyStream(writes, true);
    stdout.destroyed = true;
    const tracker = createTrailingBlankTracker();
    tracker.record("Done\n");
    ensureTrailingBlankLine(stdout, ttyStream([], false), tracker);
    expect(writes).toEqual([]);
  });
});
