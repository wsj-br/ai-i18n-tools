/**
 * Human-first TTY progress for translation runs.
 *
 * Plain / CI / piped output stays append-only. On a TTY, each phase keeps a live
 * region of in-flight file lines, with a braille spinner at the start of the
 * phase line, and collapses to one durable result when it ends.
 */

import fs from "node:fs";
import { format } from "node:util";
import { displayWidth } from "../utils/table.js";
import { stripAnsi } from "../utils/logger.js";
import { t } from "../i18n/index.js";
import {
  formatPhaseLine,
  outcomeFromCounts,
  stripDecorativeLogPrefix,
  styleMuted,
  stylePhaseLine,
  styleSpinner,
  styleWarn,
  type PhaseOutcomeKind,
  type PhaseResult,
  type PhaseWorkCounts,
} from "./format.js";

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

export interface BeginPhaseOptions {
  id?: string;
  total?: number;
  unit?: string;
  activity?: string;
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
  id: string;
  title: string;
  activity?: string;
  startedAt: number;
  lastProgressAt: number;
  total: number;
  done: number;
  skipped: number;
  failed: number;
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
const LONG_WAIT_MS = 8000;
/** npm/pnpm braille dots. One column each, so the status text does not jump. */
const SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"] as const;
const SPINNER_MS = 80;
const MAX_VISIBLE_FILES = 6;

let activeSession: ProgressSession | null = null;
let redrawWrite = false;
let logTeeActive = false;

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

export function isProgressRedrawWrite(): boolean {
  return redrawWrite;
}

export function setLogTeeActive(active: boolean): void {
  logTeeActive = active;
}

export function writeProgressFrame(stream: ProgressStream, chunk: string): void {
  redrawWrite = true;
  try {
    stream.write(chunk);
  } finally {
    redrawWrite = false;
  }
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

function clipNarrowLiveHeader(
  state: string,
  title: string,
  counts: string,
  elapsed: string,
  width: number
): string {
  const prefix = `${state}  `;
  const suffix = `  ${counts} · ${elapsed}`;
  const titleBudget = Math.max(4, width - displayWidth(prefix) - displayWidth(suffix));
  return `${prefix}${clipPlain(title, titleBudget)}${suffix}`;
}

function clipPhaseHeader(line: string, width: number): string {
  if (displayWidth(line) <= width) {
    return line;
  }
  const elapsedSplit = line.lastIndexOf(" · ");
  const elapsed = elapsedSplit >= 0 ? line.slice(elapsedSplit) : "";
  const withoutElapsed = elapsedSplit >= 0 ? line.slice(0, elapsedSplit) : line;
  const countSplit = withoutElapsed.indexOf(" — ");
  if (countSplit < 0) {
    return clipPlain(line, width);
  }
  const prefix = withoutElapsed.slice(0, countSplit);
  const counts = withoutElapsed.slice(countSplit);
  const suffix = `${counts}${elapsed}`;
  const stateSplit = prefix.indexOf("  ");
  const state = stateSplit >= 0 ? prefix.slice(0, stateSplit + 2) : "";
  const title = stateSplit >= 0 ? prefix.slice(stateSplit + 2) : prefix;
  const titleBudget = Math.max(4, width - displayWidth(state) - displayWidth(suffix));
  return `${state}${clipPlain(title, titleBudget)}${suffix}`;
}

function clipPlain(text: string, width: number): string {
  if (width <= 0) {
    return "";
  }
  if (displayWidth(text) <= width) {
    return text;
  }
  const ellipsis = "…";
  const budget = Math.max(1, width - displayWidth(ellipsis));
  let out = "";
  let used = 0;
  for (const char of text) {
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

function formatPhaseElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

function countsFromPhase(phase: PhaseState, extra?: PhaseWorkCounts): PhaseWorkCounts {
  const processed = extra?.processed ?? Math.max(0, phase.done - phase.skipped);
  const skipped = extra?.skipped ?? phase.skipped;
  const failed = extra?.failed ?? phase.failed;
  const checked = extra?.checked ?? phase.done;
  const unfinished =
    extra?.unfinished ?? (phase.total > 0 ? Math.max(0, phase.total - phase.done) : 0);
  return {
    processed,
    skipped,
    failed,
    written: extra?.written,
    checked,
    total: extra?.total ?? (phase.total > 0 ? phase.total : undefined),
    unfinished,
  };
}

function resolvePhaseResult(
  phase: PhaseState,
  result?: string | PhaseResult
): { outcome: PhaseOutcomeKind; line: string } {
  const elapsed = formatPhaseElapsed(Date.now() - phase.startedAt);
  if (typeof result === "string" && result.trim()) {
    const text = result.trim();
    const interrupted = /interrupt/i.test(text);
    const outcome: PhaseOutcomeKind = interrupted ? "interrupted" : "done";
    return {
      outcome,
      line: formatPhaseLine({
        outcome,
        title: phase.title,
        detail: text,
        elapsed,
      }),
    };
  }
  const structured = typeof result === "object" ? result : undefined;
  const counts = countsFromPhase(phase, structured?.counts);
  const outcome =
    structured?.outcome ??
    outcomeFromCounts(counts, {
      dryRun: structured?.dryRun,
      warnings: phase.warnings.length > 0,
    });
  return {
    outcome,
    line: formatPhaseLine({
      outcome,
      title: phase.title,
      counts,
      detail: structured?.detail,
      elapsed,
      unit: structured?.unit ?? phase.unit,
    }),
  };
}

export class ProgressSession {
  readonly mode: ProgressMode;
  private readonly stream: ProgressStream;
  private readonly logPath?: string;
  private phase: PhaseState | null = null;
  private paintedLines = 0;
  private lastPainted = "";
  private cursorHidden = false;
  private redrawTimer: ReturnType<typeof setTimeout> | null = null;
  private waitTimer: ReturnType<typeof setTimeout> | null = null;
  private spinnerTimer: ReturnType<typeof setInterval> | null = null;
  private spinnerFrame = 0;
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
      this.clearLiveRegion();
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
    if (this.waitTimer) {
      clearTimeout(this.waitTimer);
      this.waitTimer = null;
    }
    this.stopSpinner();
    if (this.phase) {
      this.endPhase({
        outcome: "interrupted",
        counts: countsFromPhase(this.phase),
      });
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

  beginPhase(title: string, options?: BeginPhaseOptions): void {
    if (this.phase) {
      this.endPhase();
    }
    this.phase = {
      id: options?.id ?? title,
      title,
      activity: options?.activity,
      startedAt: Date.now(),
      lastProgressAt: Date.now(),
      total: options?.total ?? 0,
      done: 0,
      skipped: 0,
      failed: 0,
      unit: options?.unit ?? t("targets"),
      files: new Map(),
      warnings: [],
      transcript: [],
    };
    if (!this.isTty()) {
      const line = formatPhaseLine({
        outcome: "working",
        title,
        counts:
          (options?.total ?? 0) > 0
            ? { checked: 0, total: options?.total, processed: 0 }
            : undefined,
        detail: options?.activity,
        unit: options?.unit,
      });
      this.writePlain(line);
      return;
    }
    this.startSpinner();
    this.scheduleRedraw(true);
    this.scheduleWaitSignal();
  }

  setPhaseTotal(total: number, unit?: string): void {
    if (!this.phase) {
      return;
    }
    this.phase.total = total;
    if (unit) {
      this.phase.unit = unit;
    }
    this.noteProgress();
  }

  setPhaseActivity(activity: string): void {
    if (!this.phase) {
      return;
    }
    this.phase.activity = activity;
    this.noteProgress();
  }

  notePhaseItemDone(skipped = false): void {
    if (!this.phase) {
      return;
    }
    this.phase.done += 1;
    if (skipped) {
      this.phase.skipped += 1;
    }
    this.noteProgress();
  }

  endPhase(result?: string | PhaseResult): void {
    const phase = this.phase;
    if (!phase) {
      return;
    }
    this.stopSpinner();
    const resolved = resolvePhaseResult(phase, result);
    if (this.isTty()) {
      this.clearLiveRegion();
    }
    this.writeDurable(stylePhaseLine(resolved.line, resolved.outcome, this.stream), resolved.line);
    for (const warning of phase.warnings) {
      this.writeDurable(styleWarn(warning, this.stream), warning);
    }
    this.phase = null;
  }

  interruptPhase(detail?: string): void {
    const phase = this.phase;
    if (!phase) {
      return;
    }
    this.endPhase({
      outcome: "interrupted",
      counts: countsFromPhase(phase),
      detail,
    });
  }

  failPhase(error: unknown): void {
    const phase = this.phase;
    if (!phase) {
      return;
    }
    this.stopSpinner();
    if (this.isTty()) {
      this.clearLiveRegion();
    }
    const message = error instanceof Error ? error.message : String(error);
    const elapsed = formatPhaseElapsed(Date.now() - phase.startedAt);
    const line = formatPhaseLine({
      outcome: "failed",
      title: phase.title,
      counts: countsFromPhase(phase),
      detail: message,
      elapsed,
      unit: phase.unit,
    });
    this.writeDurable(stylePhaseLine(line, "failed", this.stream), line);
    if (this.isTty()) {
      for (const transcriptLine of phase.transcript) {
        this.writePersist(transcriptLine, { log: false });
      }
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
        t("{{locale}} {{path}}: {{count}} segments", {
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
    this.noteProgress();
  }

  fileProgress(event: FileProgressEvent, transcriptLine?: string): void {
    this.recordTranscript(
      transcriptLine ??
        t("{{locale}} {{path}}: {{done}}/{{total}}", {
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
    this.noteProgress();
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
          transcriptLine ?? t("{{locale}} {{path}}: +{{delta}}", { locale, path, delta })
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
        t("{{locale}} {{path}}: {{done}}/{{total}}", {
          locale,
          path,
          done: file.done,
          total: file.total,
        })
    );
    this.noteProgress();
  }

  fileRetry(event: FileRetryEvent, transcriptLine?: string): void {
    const detail = event.detail ? ` (${event.detail})` : "";
    const line =
      transcriptLine ??
      (event.nextModel
        ? t(
            "Warning: {{locale}} {{path}}: {{failedModel}} failed{{detail}}. Trying {{nextModel}}…",
            {
              locale: event.locale,
              path: event.path,
              failedModel: event.failedModel,
              detail,
              nextModel: event.nextModel,
            }
          )
        : t("Warning: {{locale}} {{path}}: {{failedModel}} failed{{detail}}", {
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
    this.noteProgress();
  }

  fileFail(event: FileFailEvent, transcriptLine?: string): void {
    const line =
      transcriptLine ??
      t("Warning: {{locale}} {{path}}: {{detail}}", {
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
    if (this.phase) {
      this.phase.failed += 1;
    }
    this.persistWarning(line);
  }

  fileDone(event: FileDoneEvent, transcriptLine?: string): void {
    if (!event.skipped || transcriptLine) {
      this.recordTranscript(
        transcriptLine ??
          t("{{locale}} {{path}} ({{cached}} cached, {{translated}} new)", {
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
        t("Warning: {{locale}} {{path}}: {{detail}}", {
          locale: event.locale,
          path: event.path,
          detail: file.failDetail,
        })
      );
    }
    this.phase.files.delete(key);
    if (event.advancePhase !== false) {
      this.phase.done += 1;
      if (event.skipped) {
        this.phase.skipped += 1;
      }
    }
    this.noteProgress();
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
    const plain = stripDecorativeLogPrefix(line);
    if (this.phase) {
      if (!this.phase.warnings.includes(plain)) {
        this.phase.warnings.push(plain);
      }
      this.scheduleRedraw();
      return;
    }
    if (this.isTty()) {
      this.writeStderr(plain);
    }
  }

  /** Record a plain transcript line without drawing it on the TTY live region. */
  noteTranscript(line: string): void {
    this.recordTranscript(stripDecorativeLogPrefix(stripAnsi(line)));
  }

  /** Test helper: current live-region lines without ANSI. */
  snapshotLines(): string[] {
    if (!this.isTty()) {
      return [];
    }
    return this.renderLiveLines().map((line) => stripAnsi(line));
  }

  private noteProgress(): void {
    if (this.phase) {
      this.phase.lastProgressAt = Date.now();
    }
    this.scheduleRedraw();
    this.scheduleWaitSignal();
  }

  private scheduleWaitSignal(): void {
    if (!this.isTty() || this.stopped) {
      return;
    }
    if (this.waitTimer) {
      clearTimeout(this.waitTimer);
    }
    this.waitTimer = setTimeout(() => {
      this.waitTimer = null;
      this.scheduleRedraw(true);
      this.scheduleWaitSignal();
    }, LONG_WAIT_MS);
  }

  private recordTranscript(line: string): void {
    const plain = stripDecorativeLogPrefix(stripAnsi(line));
    this.phase?.transcript.push(plain);
    if (this.logPath && (this.isTty() || !logTeeActive)) {
      this.appendLog(plain);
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
      this.handleConsoleArgs(args, this.originalLog!, "stdout");
    };
    console.warn = (...args: unknown[]) => {
      this.handleConsoleArgs(args, this.originalWarn!, "stderr");
    };
    console.error = (...args: unknown[]) => {
      this.handleConsoleArgs(args, this.originalError!, "stderr");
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

  private handleConsoleArgs(
    args: unknown[],
    fallback: (...args: unknown[]) => void,
    stream: "stdout" | "stderr"
  ): void {
    if (this.stopped || !this.isTty()) {
      fallback(...args);
      return;
    }
    const text = args.length === 0 ? "" : format(...args);
    for (const part of text.split("\n")) {
      const plain = stripDecorativeLogPrefix(part);
      if (stream === "stderr") {
        this.clearLiveRegion();
        this.writeStderr(plain);
        this.scheduleRedraw(true);
      } else {
        this.persist(plain);
      }
    }
  }

  private startSpinner(): void {
    if (!this.isTty() || this.stopped || this.spinnerTimer) {
      return;
    }
    this.spinnerFrame = 0;
    this.spinnerTimer = setInterval(() => {
      if (this.stopped || !this.phase) {
        this.stopSpinner();
        return;
      }
      this.spinnerFrame = (this.spinnerFrame + 1) % SPINNER_FRAMES.length;
      this.scheduleRedraw(true);
    }, SPINNER_MS);
    this.spinnerTimer.unref();
  }

  private stopSpinner(): void {
    if (this.spinnerTimer) {
      clearInterval(this.spinnerTimer);
      this.spinnerTimer = null;
    }
    this.spinnerFrame = 0;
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
    const painted = lines.join("\n");
    if (painted === this.lastPainted && this.paintedLines === lines.length) {
      return;
    }
    this.clearLiveRegion();
    if (lines.length === 0) {
      this.lastPainted = "";
      return;
    }
    this.hideCursor();
    for (const line of lines) {
      writeProgressFrame(this.stream, `${line}\n`);
    }
    this.paintedLines = lines.length;
    this.lastPainted = painted;
  }

  private renderLiveLines(): string[] {
    const phase = this.phase;
    if (!phase) {
      return [];
    }
    const reported = this.stream.columns ?? 80;
    const width = Math.max(20, reported > 0 ? reported : 80);
    const elapsed = formatPhaseElapsed(Date.now() - phase.startedAt);
    const waiting = Date.now() - phase.lastProgressAt >= LONG_WAIT_MS;
    const counts: PhaseWorkCounts | undefined =
      phase.total > 0
        ? { checked: phase.done, total: phase.total, processed: phase.done - phase.skipped }
        : undefined;
    const spinner = SPINNER_FRAMES[this.spinnerFrame] ?? SPINNER_FRAMES[0];
    const bodyWidth = Math.max(4, width - displayWidth(`${spinner} `));
    const headerPlain =
      width < 72 && phase.total > 0
        ? clipNarrowLiveHeader(
            waiting ? t("Waiting") : t("Working"),
            phase.title,
            `${phase.done}/${phase.total}`,
            elapsed,
            bodyWidth
          )
        : formatPhaseLine({
            outcome: waiting ? "waiting" : "working",
            title: phase.title,
            counts,
            detail: phase.total > 0 ? undefined : (phase.activity ?? t("in progress")),
            elapsed,
            unit: phase.unit,
          });
    const header = `${styleSpinner(spinner, this.stream)} ${stylePhaseLine(
      clipPhaseHeader(headerPlain, bodyWidth),
      waiting ? "waiting" : "working",
      this.stream
    )}`;
    const lines = [header];
    const files = [...phase.files.values()].sort((a, b) => {
      const loc = a.locale.localeCompare(b.locale);
      return loc !== 0 ? loc : a.path.localeCompare(b.path);
    });
    const rowBudget = Math.max(
      1,
      Math.min(MAX_VISIBLE_FILES, Math.max(1, (this.stream.rows ?? 24) - 3))
    );
    const visible = files.slice(0, rowBudget);
    for (const file of visible) {
      lines.push(this.renderFileLine(file, width));
      if (file.failed && file.failDetail) {
        lines.push(clipPlain(`    ${file.failDetail}`, width));
      }
    }
    const hidden = files.length - visible.length;
    if (hidden > 0) {
      lines.push(
        styleMuted(
          clipPlain(t("{{count}} more in progress", { count: hidden }), width),
          this.stream
        )
      );
    }
    return lines;
  }

  private renderFileLine(file: FileLineState, width: number): string {
    const narrow = width < 60;
    const statusParts = [
      file.total > 0 ? `${file.done}/${file.total}` : t("cached"),
      file.retries > 0 ? t("retry {{count}}", { count: file.retries }) : "",
      file.fails > 0 ? t("fail {{count}}", { count: file.fails }) : "",
      !narrow && file.model ? file.model : "",
    ].filter((part) => part !== "");
    const status = statusParts.join("  ");
    const prefix = narrow ? "  " : `  ${file.locale}  `;
    const statusWidth = displayWidth(status);
    const pathBudget = Math.max(8, width - displayWidth(prefix) - statusWidth - 2);
    const path = clipPathLeft(file.path, pathBudget);
    const gap = Math.max(2, width - displayWidth(prefix) - displayWidth(path) - statusWidth);
    const line = clipPlain(`${prefix}${path}${" ".repeat(gap)}${status}`, width);
    if (file.retries > 0 || file.fails > 0) {
      return styleWarn(line, this.stream);
    }
    return line;
  }

  private clearLiveRegion(): void {
    if (!this.isTty() || this.paintedLines <= 0) {
      return;
    }
    writeProgressFrame(this.stream, cursorUp(this.paintedLines));
    for (let i = 0; i < this.paintedLines; i++) {
      writeProgressFrame(this.stream, `${COLUMN0}${ERASE_LINE}\n`);
    }
    writeProgressFrame(this.stream, cursorUp(this.paintedLines));
    this.paintedLines = 0;
    this.lastPainted = "";
  }

  private writeDurable(styled: string, plain: string): void {
    if (this.isTty()) {
      this.stream.write(`${styled}\n`);
    } else {
      console.log(styled);
    }
    this.appendLogIfNeeded(plain);
  }

  private writePlain(line: string): void {
    console.log(line);
    this.appendLogIfNeeded(line);
  }

  private writePersist(line: string, options?: { log?: boolean }): void {
    this.stream.write(`${line}\n`);
    if (options?.log === false) {
      return;
    }
    this.appendLogIfNeeded(stripAnsi(line));
  }

  private writeStderr(line: string): void {
    process.stderr.write(`${line}\n`);
    this.appendLogIfNeeded(stripAnsi(line));
  }

  private appendLogIfNeeded(line: string): void {
    if (!this.logPath) {
      return;
    }
    if (logTeeActive && this.stream === process.stdout) {
      return;
    }
    this.appendLog(line);
  }

  private appendLog(line: string): void {
    if (!this.logPath) {
      return;
    }
    try {
      fs.appendFileSync(this.logPath, `${line}\n`, "utf8");
    } catch (error) {
      process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    }
  }

  private hideCursor(): void {
    if (!this.isTty() || this.cursorHidden) {
      return;
    }
    writeProgressFrame(this.stream, HIDE_CURSOR);
    this.cursorHidden = true;
  }

  private restoreCursor(): void {
    if (!this.cursorHidden) {
      return;
    }
    writeProgressFrame(this.stream, SHOW_CURSOR);
    this.cursorHidden = false;
  }
}

/** Print a file-progress line in plain mode; TTY mode records it on the live file line instead. */
export function logPlainFileLine(line: string): void {
  if (ttyProgressActive()) {
    return;
  }
  console.log(stripDecorativeLogPrefix(line));
}

/** Print a detail line in plain mode; TTY mode keeps it in the transcript only. */
export function logPhaseDetail(line: string): void {
  const session = getProgressSession();
  if (session?.isTty()) {
    session.noteTranscript(line);
    return;
  }
  console.log(stripDecorativeLogPrefix(line));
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
      session.notePhaseItemDone(true);
    }
    return;
  }
  session?.notePhaseItemDone(true);
  if (plainLine !== undefined) {
    console.log(plainLine);
  }
}

export function reportFileRetry(
  event: FileRetryEvent,
  plainWarn: () => void,
  transcriptLine?: string
): void {
  const session = getProgressSession();
  if (session?.isTty()) {
    session.fileRetry(event, transcriptLine ? stripAnsi(transcriptLine) : undefined);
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

export function phaseResultFromTotals(
  totals: {
    filesProcessed?: number;
    filesSkipped?: number;
    filesWritten?: number;
    segmentValidationFailures?: number;
  },
  opts?: {
    dryRun?: boolean;
    interrupted?: boolean;
    failed?: boolean;
    total?: number;
    warnings?: boolean;
  }
): PhaseResult {
  const processed = totals.filesProcessed ?? 0;
  const skipped = totals.filesSkipped ?? 0;
  const failed = totals.segmentValidationFailures ?? 0;
  const checked = processed + skipped;
  const counts: PhaseWorkCounts = {
    processed: opts?.dryRun ? 0 : processed,
    skipped: opts?.dryRun ? checked : skipped,
    failed,
    written: opts?.dryRun ? 0 : totals.filesWritten,
    checked,
    total: opts?.total,
    unfinished: opts?.interrupted && opts.total ? Math.max(0, opts.total - checked) : 0,
  };
  return {
    outcome: outcomeFromCounts(counts, {
      dryRun: opts?.dryRun,
      interrupted: opts?.interrupted,
      failed: opts?.failed,
      warnings: opts?.warnings,
    }),
    counts,
    dryRun: opts?.dryRun,
  };
}
