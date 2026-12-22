/**
 * Leave one blank line after CLI output on a terminal, so the next shell prompt
 * has a gap after the last line.
 */

import { isProgressRedrawWrite } from "./progress-display.js";

const TAIL_LENGTH = 4;

export interface TerminalOut {
  isTTY?: boolean;
  writable?: boolean;
  destroyed?: boolean;
  writableEnded?: boolean;
  write(chunk: string): boolean;
}

export interface TrailingBlankTracker {
  record(chunk: string, options?: { redraw?: boolean }): void;
  padding(): string;
}

export function createTrailingBlankTracker(): TrailingBlankTracker {
  let tail = "";
  let sawOutput = false;
  return {
    record(chunk, options) {
      if (options?.redraw || chunk.length === 0) {
        return;
      }
      sawOutput = true;
      tail = (tail + chunk).slice(-TAIL_LENGTH);
    },
    padding() {
      if (!sawOutput) {
        return "";
      }
      if (/(?:\r?\n){2}$/.test(tail)) {
        return "";
      }
      if (/(?:\r?\n)$/.test(tail)) {
        return "\n";
      }
      return "\n\n";
    },
  };
}

const trackedStreams = new WeakSet<object>();
const sharedTracker = createTrailingBlankTracker();
let installed = false;

function chunkText(chunk: unknown, encoding?: BufferEncoding): string {
  if (typeof chunk === "string") {
    return chunk;
  }
  if (chunk instanceof Uint8Array) {
    return Buffer.from(chunk).toString(encoding ?? "utf8");
  }
  return String(chunk);
}

type WriteCallback = (error?: Error | null) => void;

/** Record TTY writes. Cursor redraws are ignored so they cannot hide a finished blank line. */
export function trackTerminalWrites(stream: TerminalOut, tracker: TrailingBlankTracker): void {
  if (stream.isTTY !== true || trackedStreams.has(stream)) {
    return;
  }
  trackedStreams.add(stream);
  const original = stream.write.bind(stream) as (
    chunk: unknown,
    encodingOrCallback?: BufferEncoding | WriteCallback,
    callback?: WriteCallback
  ) => boolean;
  stream.write = function (
    chunk: unknown,
    encodingOrCallback?: BufferEncoding | WriteCallback,
    callback?: WriteCallback
  ): boolean {
    const encoding = typeof encodingOrCallback === "string" ? encodingOrCallback : undefined;
    tracker.record(chunkText(chunk, encoding), { redraw: isProgressRedrawWrite() });
    if (typeof encodingOrCallback === "function") {
      return original(chunk, encodingOrCallback);
    }
    if (callback) {
      return original(chunk, encodingOrCallback, callback);
    }
    if (encoding) {
      return original(chunk, encoding);
    }
    return original(chunk);
  } as TerminalOut["write"];
}

export function ensureTrailingBlankLine(
  stdout: TerminalOut,
  stderr: TerminalOut,
  tracker: TrailingBlankTracker = sharedTracker
): void {
  const padding = tracker.padding();
  if (padding.length === 0) {
    return;
  }
  const stream = stdout.isTTY === true ? stdout : stderr.isTTY === true ? stderr : undefined;
  if (
    !stream ||
    stream.writable === false ||
    stream.destroyed === true ||
    stream.writableEnded === true
  ) {
    return;
  }
  stream.write(padding);
}

/** Install once for a direct CLI run. Later log tees call through this wrapper. */
export function installTrailingBlankLine(): void {
  if (installed) {
    return;
  }
  installed = true;
  trackTerminalWrites(process.stdout, sharedTracker);
  trackTerminalWrites(process.stderr, sharedTracker);
  process.once("exit", () => {
    ensureTrailingBlankLine(process.stdout, process.stderr, sharedTracker);
  });
}
