/**
 * Tee stdout and stderr to a log file under `cacheDir`.
 * Call setupLogOutput() after config load when --write-logs is set; cleanup runs on exit.
 */

import fs from "fs";
import path from "path";
import { stripAnsi } from "../utils/logger.js";
import { isProgressRedrawWrite, setLogTeeActive } from "./progress-display.js";

function isoTimestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}

export function setupLogOutput(options?: {
  cacheDir?: string;
  prefix?: string;
  logPath?: string;
}): { logPath: string; cleanup: () => void } {
  let logPath: string;

  if (options?.logPath) {
    logPath = path.resolve(options.logPath);
    const dir = path.dirname(logPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } else {
    const cacheDir = options?.cacheDir ?? path.join(process.cwd(), ".translation-cache");
    const prefix = options?.prefix ?? "translate";
    const dir = path.resolve(cacheDir);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    logPath = path.join(dir, `${prefix}_${isoTimestamp()}.log`);
  }

  const originalStdoutWrite = process.stdout.write.bind(process.stdout);
  const originalStderrWrite = process.stderr.write.bind(process.stderr);
  setLogTeeActive(true);

  function chunkText(chunk: unknown, encoding?: BufferEncoding): string {
    return typeof chunk === "string" ? chunk : (chunk as Buffer).toString(encoding ?? "utf8");
  }

  function tee(
    original: NodeJS.WritableStream["write"],
    chunk: unknown,
    encodingOrCallback?: BufferEncoding | ((err?: Error) => void),
    callback?: (err?: Error) => void
  ): boolean {
    const enc = typeof encodingOrCallback === "string" ? encodingOrCallback : undefined;
    const cb = typeof encodingOrCallback === "function" ? encodingOrCallback : callback;
    try {
      if (!isProgressRedrawWrite()) {
        fs.appendFileSync(logPath, stripAnsi(chunkText(chunk, enc)), "utf8");
      }
    } catch (error) {
      originalStderrWrite(`${error instanceof Error ? error.message : String(error)}\n`);
    }
    if (cb) {
      return (original as (c: unknown, e?: BufferEncoding, cb?: (err?: Error) => void) => boolean)(
        chunk,
        enc,
        cb
      );
    }
    return (original as (c: unknown, e?: BufferEncoding) => boolean)(chunk, enc);
  }

  process.stdout.write = function (
    chunk: unknown,
    encodingOrCallback?: BufferEncoding | ((err?: Error) => void),
    callback?: (err?: Error) => void
  ): boolean {
    return tee(originalStdoutWrite, chunk, encodingOrCallback, callback);
  };

  process.stderr.write = function (
    chunk: unknown,
    encodingOrCallback?: BufferEncoding | ((err?: Error) => void),
    callback?: (err?: Error) => void
  ): boolean {
    return tee(originalStderrWrite, chunk, encodingOrCallback, callback);
  };

  const cleanup = (): void => {
    process.stdout.write = originalStdoutWrite;
    process.stderr.write = originalStderrWrite;
    setLogTeeActive(false);
  };

  // Restore stdout/stderr on any process exit. Do not call process.exit() from signal
  // handlers — that prevents async finally blocks (e.g. TranslationCache.close()) from running.
  process.once("exit", () => cleanup());

  return { logPath, cleanup };
}
