/**
 * Docker BuildKit-style TTY progress for translation runs.
 *
 * Plain / CI / piped output stays append-only. On a TTY, each phase keeps a live
 * region of in-flight file lines and collapses to a one-line header when it ends.
 */

import fs from "node:fs";
import { format } from "node:util";
import chalk from "chalk";
import { displayWidth } from "../utils/table.js";
import { stripAnsi } from "../utils/logger.js";
import { t } from "../i18n/index.js";

export type ProgressModeRequest = "auto" | "tty" | "plain";
export type ProgressMode = "tty" | "plain";

export interface ProgressStream {
  write(chunk: string): boolean;
  columns?: number;
  rows?: number;
  isTTY?: boolean;
}

export interface FileProgressKey {
  locale: string;
  path: string;
}

export interface FileStartEvent extends FileProgressKey {
  total: number;
  translatable?: number;
}

export interface FileProgressEvent extends FileProgressKey {
  done: number;
  total: number;
  model?: string;
}

export interface FileRetryEvent extends FileProgressKey {
  failedModel: string;
  nextModel?: string;
  detail?: string;
}

export interface FileFailEvent extends FileProgressKey {
  detail?: string;
}

export interface FileDoneEvent extends FileProgressKey {
  cached?: number;
  translated?: number;
  elapsedMs?: number;
  costUsd?: number;
  skipped?: boolean;
  /** When false, remove the live line without incrementing the phase counter. */
  advancePhase?: boolean;
}

interface FileLineState {
  locale: string;
  path: string;
  total: number;
  done: number;
  retries: number;
  fails: number;
  model?: string;
  failed: boolean;
  failDetail?: string;
}

interface PhaseState {
  title: string;
  startedAt: number;
  total: number;
  done: number;
  unit: string;
  files: Map<string, FileLineState>;
  warnings: string[];
  transcript: string[];
}

const HIDE_CURSOR = "\u001B[?25l";
const SHOW_CURSOR = "\u001B[?25h";
const ERASE_LINE = "\u001B[2K";
const COLUMN0 = "\u001B[0G";
const REDRAW_MS = 80;

let activeSession: ProgressSession | null = null;

export function parseProgressMode(raw: string | undefined): ProgressModeRequest {
  const value = (raw ?? "auto").trim().toLowerCase();
  if (value === "auto" || value === "tty" || value === "plain") {
    return value;
  }
  throw new Error(
    t('Invalid --progress value "{{value}}". Use auto, tty, or plain.', { value: raw ?? "" })
  );
}

export function resolveProgressMode(
  requested: ProgressModeRequest | undefined,
  stream: ProgressStream = process.stdout
): ProgressMode {
  const mode = requested ?? "auto";
  if (mode === "plain") {
    return "plain";
  }
  if (mode === "tty") {
    return stream.isTTY === true ? "tty" : "plain";
  }
  if (process.env.CI) {
    return "plain";
  }
  return stream.isTTY === true ? "tty" : "plain";
}

export function getProgressSession(): ProgressSession | null {
  return activeSession;
}

export function ttyProgressActive(): boolean {
  return activeSession?.isTty() === true;
}

export function startProgressSession(options?: {
  mode?: ProgressModeRequest;
  stream?: ProgressStream;
  logPath?: string;
}): ProgressSession {
  activeSession?.stop();
  const session = new ProgressSession(options);
  activeSession = session;
  session.start();
  return session;
}

export function stopProgressSession(): void {
  activeSession?.stop();
  activeSession = null;
}

function fileKey(locale: string, path: string): string {
  return `${locale}\0${path}`;
}

function clipToWidth(text: string, width: number): string {
  if (width <= 0) {
    return "";
  }
  if (displayWidth(stripAnsi(text)) <= width) {
    return text;
  }
  const ellipsis = "…";
  const budget = Math.max(1, width - displayWidth(ellipsis));
  let out = "";
  let used = 0;
  for (const char of stripAnsi(text)) {
    const next = used + displayWidth(char);
    if (next > budget) {
      break;
    }
    out += char;
    used = next;
  }
  return `${out}${ellipsis}`;
}

function clipPathLeft(path: string, width: number): string {
  if (width <= 0) {
    return "";
  }
  if (displayWidth(path) <= width) {
    return path;
  }
  const ellipsis = "…";
  const budget = Math.max(1, width - displayWidth(ellipsis));
  let out = "";
  let used = 0;
  const chars = [...path];
  for (let i = chars.length - 1; i >= 0; i--) {
    const char = chars[i]!;
    const next = used + displayWidth(char);
    if (next > budget) {
      break;
    }
    out = char + out;
    used = next;
  }
  return `${ellipsis}${out}`;
}

function cursorUp(lines: number): string {
  return lines > 0 ? `\u001B[${lines}A` : "";
}

export class ProgressSession {
  readonly mode: ProgressMode;
  private readonly stream: ProgressStream;
  private readonly logPath?: string;
  private phase: PhaseState | null = null;
  private paintedLines = 0;
  private cursorHidden = false;
  private redrawTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;
  private readonly onResize: () => void;
  private readonly onExit: () => void;
  private originalLog: typeof console.log | null = null;
  private originalWarn: typeof console.warn | null = null;
  private originalError: typeof console.error | null = null;

  constructor(options?: { mode?: ProgressModeRequest; stream?: ProgressStream; logPath?: string }) {
    this.stream = options?.stream ?? process.stdout;
    this.mode = resolveProgressMode(options?.mode, this.stream);
    this.logPath = options?.logPath;
    this.onResize = () => {
      this.paintedLines = 0;
      this.scheduleRedraw(true);
    };
    this.onExit = () => {
      this.restoreCursor();
    };
  }

  isTty(): boolean {
    return this.mode === "tty";
  }

  start(): void {
    if (!this.isTty()) {
      return;
    }
    this.hideCursor();
    this.installConsoleIntercept();
    process.once("exit", this.onExit);
    if (this.stream === process.stdout) {
      process.stdout.on("resize", this.onResize);
    }
  }

  stop(): void {
    if (this.stopped) {
      return;
    }
    this.stopped = true;
    if (this.redrawTimer) {
      clearTimeout(this.redrawTimer);
      this.redrawTimer = null;
    }
    if (this.phase) {
      this.endPhase();
    }
    this.clearLiveRegion();
    this.restoreCursor();
    this.restoreConsoleIntercept();
    process.removeListener("exit", this.onExit);
    if (this.stream === process.stdout) {
      process.stdout.removeListener("resize", this.onResize);
    }
    if (activeSession === this) {
      activeSession = null;
    }
  }

  beginPhase(title: string, options?: { total?: number; unit?: string }): void {
    if (!this.isTty()) {
      return;
    }
    if (this.phase) {
      this.endPhase();
    }
    this.phase = {
      title,
      startedAt: Date.now(),
      total: options?.total ?? 0,
      done: 0,
      unit: options?.unit ?? t("files"),
      files: new Map(),
      warnings: [],
      transcript: [],
    };
    this.scheduleRedraw(true);
  }

  setPhaseTotal(total: number, unit?: string): void {
    if (!this.phase) {
      return;
    }
    this.phase.total = total;
    if (unit) {
      this.phase.unit = unit;
    }
    this.scheduleRedraw();
  }

  notePhaseItemDone(): void {
    if (!this.phase) {
      return;
    }
    this.phase.done += 1;
    this.scheduleRedraw();
  }

  endPhase(summary?: string): void {
    if (!this.isTty()) {
      this.phase = null;
      return;
    }
    const phase = this.phase;
    if (!phase) {
      return;
    }
    this.clearLiveRegion();
    const elapsed = formatPhaseElapsed(Date.now() - phase.startedAt);
    const counts =
      phase.total > 0
        ? `${phase.done}/${phase.total} ${phase.unit}`
        : `${phase.done} ${phase.unit}`;
    const detail = summary?.trim() ? summary.trim() : `${counts}, ${elapsed}`;
    const header = `${chalk.green("✓")} ${phase.title} — ${detail}`;
    this.writePersist(header);
    for (const warning of phase.warnings) {
      this.writePersist(warning);
    }
    this.phase = null;
  }

  failPhase(error: unknown): void {
    if (!this.isTty()) {
      this.phase = null;
      return;
    }
    const phase = this.phase;
    if (!phase) {
      return;
    }
    this.clearLiveRegion();
    const message = error instanceof Error ? error.message : String(error);
    this.writePersist(`${chalk.red("✗")} ${phase.title} — ${message}`);
    for (const line of phase.transcript) {
      this.writePersist(line, { log: false });
    }
    this.phase = null;
  }

  persist(line: string): void {
    if (!this.isTty()) {
      return;
    }
    this.clearLiveRegion();
    this.writePersist(line);
    this.scheduleRedraw(true);
  }

  fileStart(event: FileStartEvent, transcriptLine?: string): void {
    this.recordTranscript(
      transcriptLine ??
        t("📄 {{locale}} {{path}}: {{count}} segments", {
          plurals: true,
          locale: event.locale,
          path: event.path,
          count: event.total,
        })
    );
    if (!this.phase) {
      return;
    }
    const total = event.translatable ?? event.total;
    this.phase.files.set(fileKey(event.locale, event.path), {
      locale: event.locale,
      path: event.path,
      total,
      done: 0,
      retries: 0,
      fails: 0,
      failed: false,
    });
    this.scheduleRedraw();
  }

  fileProgress(event: FileProgressEvent, transcriptLine?: string): void {
    this.recordTranscript(
      transcriptLine ??
        t("✔️  {{locale}} {{path}}: {{done}}/{{total}}", {
          locale: event.locale,
          path: event.path,
          done: event.done,
          total: event.total,
        })
    );
    const file = this.phase?.files.get(fileKey(event.locale, event.path));
    if (!file) {
      return;
    }
    file.done = event.done;
    file.total = event.total;
    if (event.model) {
      file.model = event.model;
    }
    this.scheduleRedraw();
  }

  fileProgressAdd(
    locale: string,
    path: string,
    delta: number,
    model?: string,
    transcriptLine?: string
  ): void {
    const file = this.phase?.files.get(fileKey(locale, path));
    if (!file) {
      if (!this.isTty()) {
        this.recordTranscript(
          transcriptLine ?? t("✔️  {{locale}} {{path}}: +{{delta}}", { locale, path, delta })
        );
      }
      return;
    }
    file.done = Math.min(file.total, file.done + delta);
    if (model) {
      file.model = model;
    }
    this.recordTranscript(
      transcriptLine ??
        t("✔️  {{locale}} {{path}}: {{done}}/{{total}}", {
          locale,
          path,
          done: file.done,
          total: file.total,
        })
    );
    this.scheduleRedraw();
  }

  fileRetry(event: FileRetryEvent, transcriptLine?: string): void {
    const detail = event.detail ? ` (${event.detail})` : "";
    const line =
      transcriptLine ??
      (event.nextModel
        ? t("  ⚠️  {{locale}} {{path}}: {{failedModel}} failed{{detail}}. Trying {{nextModel}}…", {
            locale: event.locale,
            path: event.path,
            failedModel: event.failedModel,
            detail,
            nextModel: event.nextModel,
          })
        : t("  ⚠️  {{locale}} {{path}}: {{failedModel}} failed{{detail}}", {
            locale: event.locale,
            path: event.path,
            failedModel: event.failedModel,
            detail,
          }));
    this.recordTranscript(line);
    const file = this.findFileLine(event.locale, event.path);
    if (file) {
      file.retries += 1;
      if (event.nextModel) {
        file.model = event.nextModel;
      }
    }
    if (!event.nextModel) {
      this.persistWarning(line);
      return;
    }
    this.scheduleRedraw();
  }

  fileFail(event: FileFailEvent, transcriptLine?: string): void {
    const line =
      transcriptLine ??
      t("  ⚠️  {{locale}} {{path}}: {{detail}}", {
        locale: event.locale,
        path: event.path,
        detail: event.detail ?? t("translation failed"),
      });
    this.recordTranscript(line);
    const file = this.findFileLine(event.locale, event.path);
    if (file) {
      file.fails += 1;
      file.failed = true;
      file.failDetail = event.detail;
    }
    this.persistWarning(line);
  }

  fileDone(event: FileDoneEvent, transcriptLine?: string): void {
    if (!event.skipped || transcriptLine) {
      this.recordTranscript(
        transcriptLine ??
          t("✅ {{locale}} {{path}} ({{cached}} cached, {{translated}} new)", {
            locale: event.locale,
            path: event.path,
            cached: event.cached ?? 0,
            translated: event.translated ?? 0,
          })
      );
    }
    if (!this.phase) {
      return;
    }
    const key = fileKey(event.locale, event.path);
    const file = this.phase.files.get(key);
    if (file?.failed && file.failDetail) {
      this.persistWarning(
        t("  ⚠️  {{locale}} {{path}}: {{detail}}", {
          locale: event.locale,
          path: event.path,
          detail: file.failDetail,
        })
      );
    }
    this.phase.files.delete(key);
    if (event.advancePhase !== false) {
      this.phase.done += 1;
    }
    this.scheduleRedraw();
  }

  private findFileLine(locale: string, path: string): FileLineState | undefined {
    const exact = this.phase?.files.get(fileKey(locale, path));
    if (exact) {
      return exact;
    }
    const matches = [...(this.phase?.files.values() ?? [])].filter(
      (file) => file.locale === locale
    );
    return matches.length === 1 ? matches[0] : undefined;
  }

  persistWarning(line: string): void {
    if (this.phase) {
      if (!this.phase.warnings.includes(line)) {
        this.phase.warnings.push(line);
      }
      this.scheduleRedraw();
      return;
    }
    if (this.isTty()) {
      this.writePersist(line);
    }
  }

  /** Test helper: current live-region lines without ANSI. */
  snapshotLines(): string[] {
    if (!this.isTty()) {
      return [];
    }
    return this.renderLiveLines().map((line) => stripAnsi(line));
  }

  private recordTranscript(line: string): void {
    const plain = stripAnsi(line);
    this.phase?.transcript.push(plain);
    if (this.isTty() && this.logPath) {
      try {
        fs.appendFileSync(this.logPath, `${plain}\n`, "utf8");
      } catch (error) {
        process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
      }
    }
  }

  private installConsoleIntercept(): void {
    if (this.originalLog) {
      return;
    }
    this.originalLog = console.log.bind(console);
    this.originalWarn = console.warn.bind(console);
    this.originalError = console.error.bind(console);
    console.log = (...args: unknown[]) => {
      this.handleConsoleArgs(args, this.originalLog!);
    };
    console.warn = (...args: unknown[]) => {
      this.handleConsoleArgs(args, this.originalWarn!);
    };
    console.error = (...args: unknown[]) => {
      this.handleConsoleArgs(args, this.originalError!);
    };
  }

  private restoreConsoleIntercept(): void {
    if (this.originalLog) {
      console.log = this.originalLog;
    }
    if (this.originalWarn) {
      console.warn = this.originalWarn;
    }
    if (this.originalError) {
      console.error = this.originalError;
    }
    this.originalLog = null;
    this.originalWarn = null;
    this.originalError = null;
  }

  private handleConsoleArgs(args: unknown[], fallback: (...args: unknown[]) => void): void {
    if (this.stopped || !this.isTty()) {
      fallback(...args);
      return;
    }
    const text = args.length === 0 ? "" : format(...args);
    for (const part of text.split("\n")) {
      this.persist(part);
    }
  }

  private scheduleRedraw(immediate = false): void {
    if (!this.isTty() || this.stopped) {
      return;
    }
    if (immediate) {
      if (this.redrawTimer) {
        clearTimeout(this.redrawTimer);
        this.redrawTimer = null;
      }
      this.redraw();
      return;
    }
    if (this.redrawTimer) {
      return;
    }
    this.redrawTimer = setTimeout(() => {
      this.redrawTimer = null;
      this.redraw();
    }, REDRAW_MS);
  }

  private redraw(): void {
    if (!this.isTty() || this.stopped) {
      return;
    }
    const lines = this.renderLiveLines();
    this.clearLiveRegion();
    if (lines.length === 0) {
      return;
    }
    this.hideCursor();
    for (const line of lines) {
      this.stream.write(`${line}\n`);
    }
    this.paintedLines = lines.length;
  }

  private renderLiveLines(): string[] {
    const phase = this.phase;
    if (!phase) {
      return [];
    }
    const width = Math.max(20, this.stream.columns ?? 80);
    const counts = phase.total > 0 ? `  ${phase.done}/${phase.total} ${phase.unit}` : "";
    const header = clipToWidth(`${chalk.cyan("▸")} ${phase.title}${counts}`, width);
    const lines = [header];
    const files = [...phase.files.values()].sort((a, b) => {
      const loc = a.locale.localeCompare(b.locale);
      return loc !== 0 ? loc : a.path.localeCompare(b.path);
    });
    for (const file of files) {
      lines.push(this.renderFileLine(file, width));
      if (file.failed && file.failDetail) {
        lines.push(clipToWidth(`    ${file.failDetail}`, width));
      }
    }
    return lines;
  }

  private renderFileLine(file: FileLineState, width: number): string {
    const statusParts = [
      file.total > 0 ? `${file.done}/${file.total}` : t("cached"),
      file.retries > 0 ? t("retry {{count}}", { count: file.retries }) : "",
      file.fails > 0 ? t("fail {{count}}", { count: file.fails }) : "",
      file.model ?? "",
    ].filter((part) => part !== "");
    const status = statusParts.join("  ");
    const prefix = `  ${file.locale}  `;
    const statusWidth = displayWidth(status);
    const pathBudget = Math.max(8, width - displayWidth(prefix) - statusWidth - 2);
    const path = clipPathLeft(file.path, pathBudget);
    const gap = Math.max(2, width - displayWidth(prefix) - displayWidth(path) - statusWidth);
    return clipToWidth(`${prefix}${path}${" ".repeat(gap)}${status}`, width);
  }

  private clearLiveRegion(): void {
    if (!this.isTty() || this.paintedLines <= 0) {
      return;
    }
    this.stream.write(cursorUp(this.paintedLines));
    for (let i = 0; i < this.paintedLines; i++) {
      this.stream.write(`${COLUMN0}${ERASE_LINE}\n`);
    }
    this.stream.write(cursorUp(this.paintedLines));
    this.paintedLines = 0;
  }

  private writePersist(line: string, options?: { log?: boolean }): void {
    this.stream.write(`${line}\n`);
    if (options?.log === false || !this.logPath) {
      return;
    }
    try {
      fs.appendFileSync(this.logPath, `${stripAnsi(line)}\n`, "utf8");
    } catch (error) {
      process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    }
  }

  private hideCursor(): void {
    if (!this.isTty() || this.cursorHidden) {
      return;
    }
    this.stream.write(HIDE_CURSOR);
    this.cursorHidden = true;
  }

  private restoreCursor(): void {
    if (!this.cursorHidden) {
      return;
    }
    this.stream.write(SHOW_CURSOR);
    this.cursorHidden = false;
  }
}

function formatPhaseElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

/** Print a file-progress line in plain mode; TTY mode records it on the live file line instead. */
export function logPlainFileLine(line: string): void {
  if (ttyProgressActive()) {
    return;
  }
  console.log(line);
}

export function reportFileStart(event: FileStartEvent, plainLine: string): void {
  getProgressSession()?.fileStart(event, stripAnsi(plainLine));
  logPlainFileLine(plainLine);
}

export function reportFileDone(event: FileDoneEvent, plainLine?: string): void {
  getProgressSession()?.fileDone(event, plainLine !== undefined ? stripAnsi(plainLine) : undefined);
  if (plainLine !== undefined) {
    logPlainFileLine(plainLine);
  }
}

export function reportFileSkipped(
  locale: string,
  path: string,
  verbose: boolean,
  plainLine?: string
): void {
  const session = getProgressSession();
  if (session?.isTty()) {
    if (verbose) {
      session.fileStart({ locale, path, total: 0 }, plainLine ? stripAnsi(plainLine) : undefined);
      session.fileDone({ locale, path, skipped: true });
    } else {
      session.notePhaseItemDone();
    }
    return;
  }
  session?.notePhaseItemDone();
  if (plainLine !== undefined) {
    console.log(plainLine);
  }
}

export function reportFileRetry(event: FileRetryEvent, plainWarn: () => void): void {
  const session = getProgressSession();
  if (session?.isTty()) {
    session.fileRetry(event);
    return;
  }
  plainWarn();
}

export function reportFileFail(event: FileFailEvent, plainWarn?: () => void): void {
  const session = getProgressSession();
  if (session?.isTty()) {
    session.fileFail(event, event.detail);
    return;
  }
  plainWarn?.();
}

export function reportBatchProgress(
  locale: string,
  path: string | undefined,
  delta: number,
  model: string | undefined,
  plainLine: string
): void {
  if (path) {
    getProgressSession()?.fileProgressAdd(locale, path, delta, model, stripAnsi(plainLine));
  }
  logPlainFileLine(plainLine);
}
