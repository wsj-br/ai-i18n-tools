import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { setupLogOutput } from "../../src/cli/log-output.js";
import {
  startProgressSession,
  stopProgressSession,
  writeProgressFrame,
} from "../../src/cli/progress-display.js";

describe("setupLogOutput", () => {
  let cleanup: (() => void) | undefined;

  afterEach(() => {
    cleanup?.();
    cleanup = undefined;
    stopProgressSession();
  });

  it("strips ANSI from captured lines and skips redraw frames on the dedicated path", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "i18n-write-logs-"));
    const logPath = path.join(dir, "run.log");
    ({ cleanup } = setupLogOutput({ logPath }));

    process.stdout.write("\u001B[32mTranslation complete\u001B[39m\n");
    process.stderr.write("\u001B[33mWarning: retrying\u001B[39m\n");

    const text = fs.readFileSync(logPath, "utf8");
    expect(text).toContain("Translation complete\n");
    expect(text).toContain("Warning: retrying\n");
    expect(text.includes("\u001B[")).toBe(false);
  });

  it("tees logical stdout lines during a TTY progress session and skips redraw frames", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "i18n-write-logs-"));
    const logPath = path.join(dir, "run.log");
    ({ cleanup } = setupLogOutput({ logPath }));
    startProgressSession({
      mode: "tty",
      stream: {
        write: () => true,
        isTTY: true,
        columns: 80,
      },
      logPath,
    });

    process.stdout.write("logical transcript line\n");
    writeProgressFrame(process.stdout, "\u001B[2Klive frame\n");
    process.stderr.write("Warning: still captured\n");

    const text = fs.readFileSync(logPath, "utf8");
    expect(text).toContain("logical transcript line");
    expect(text).not.toContain("live frame");
    expect(text).toContain("Warning: still captured");
    expect(text.includes("\u001B[")).toBe(false);
  });
});
