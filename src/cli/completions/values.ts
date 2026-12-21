import { initConfigTemplates, listPresetInitProviderKeys } from "../../core/config.js";
import {
  loadUiLanguagesMaster,
  resolveBundledUiLanguagesCompletePath,
} from "../../core/ui-languages-catalog.js";
import { availableUiLocales } from "../../i18n/index.js";
import type { CompletionValueKind } from "./types.js";

export const COMPLETION_SHELL_CHOICES = [
  "bash",
  "zsh",
  "fish",
  "tcsh",
  "ksh",
  "powershell",
] as const;

const FILE_FLAGS = new Set([
  "config",
  "file",
  "output",
  "report",
  "backup",
  "master",
  "write-logs",
]);

const DIRECTORY_FLAGS = new Set(["output-dir", "root"]);

const PATH_FLAGS = new Set(["path"]);

const LOCALE_FLAGS = new Set(["locale", "clear-cache"]);

const FLAG_CHOICES: Record<string, readonly string[]> = {
  type: ["markdown", "json", "astro", "html"],
  "prompt-format": ["xml", "json-array", "json-object"],
  progress: ["auto", "tty", "plain"],
  "slug-style": ["github", "bitbucket", "gitlab", "pymdown", "azure-devops", "mdx-comment"],
  "pymdown-case": ["lower", "title", "none"],
  "pymdown-normalize": ["nfc", "nfd", "none"],
  since: ["30m", "1h", "6h", "12h", "24h", "7d", "30d", "1mo", "2mo", "3mo"],
  outcome: ["accepted", "discarded"],
  "older-than": ["1mo", "2mo", "3mo", "6mo", "1y", "all"],
  status: [
    "open",
    "acknowledged",
    "passing",
    "unverifiable",
    "needs-review",
    "active",
    "unmatched",
    "suspended",
    "pending-output",
  ],
  operation: [
    "translate-ui",
    "translate-json",
    "translate-docs",
    "translate-svg",
    "proofread-ui",
    "bench-models",
    "glossary-review-check",
    "glossary-review-retranslate",
  ],
};

function camelToKebab(value: string): string {
  return value.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`);
}

/** CLI `-t` / `--template` names accepted by `init`. */
export function listInitTemplateCliNames(): string[] {
  return Object.keys(initConfigTemplates).map(camelToKebab).sort();
}

/** Bundled catalog locale codes, used for `-l` / `--locale`. */
export function listCompletionLocaleCodes(): string[] {
  try {
    const master = loadUiLanguagesMaster(resolveBundledUiLanguagesCompletePath());
    return [...master.values()].map((row) => row.code).sort((a, b) => a.localeCompare(b));
  } catch {
    return [];
  }
}

export function optionLongName(flags: string): string | undefined {
  const long = flags
    .split(/[ ,|]+/)
    .map((part) => part.trim())
    .find((part) => part.startsWith("--"));
  if (!long) {
    return undefined;
  }
  return long.replace(/^--/, "").replace(/\[.*$/, "").replace(/<.+$/, "");
}

export function classifyOptionValue(
  longName: string | undefined,
  takesValue: boolean
): { valueKind: CompletionValueKind; choices: string[] } {
  if (!takesValue || !longName) {
    return { valueKind: "none", choices: [] };
  }
  if (longName === "ui-lang") {
    return { valueKind: "ui-lang", choices: availableUiLocales() };
  }
  if (longName === "provider") {
    return { valueKind: "provider", choices: listPresetInitProviderKeys() };
  }
  if (longName === "template") {
    return { valueKind: "template", choices: listInitTemplateCliNames() };
  }
  if (LOCALE_FLAGS.has(longName)) {
    return { valueKind: "locale", choices: listCompletionLocaleCodes() };
  }
  if (FILE_FLAGS.has(longName)) {
    return { valueKind: "file", choices: [] };
  }
  if (DIRECTORY_FLAGS.has(longName)) {
    return { valueKind: "directory", choices: [] };
  }
  if (PATH_FLAGS.has(longName)) {
    return { valueKind: "path", choices: [] };
  }
  const choices = FLAG_CHOICES[longName];
  if (choices) {
    return { valueKind: "choices", choices: [...choices] };
  }
  return { valueKind: "choices", choices: [] };
}

export function classifyArgumentValue(
  commandName: string,
  argumentName: string
): {
  valueKind: CompletionValueKind;
  choices: string[];
} {
  if (commandName === "completions" || commandName === "completion") {
    if (argumentName === "shell") {
      return { valueKind: "choices", choices: [...COMPLETION_SHELL_CHOICES] };
    }
  }
  if (commandName === "help") {
    return { valueKind: "choices", choices: [] };
  }
  if (argumentName === "paths" || argumentName === "path") {
    return { valueKind: "path", choices: [] };
  }
  return { valueKind: "choices", choices: [] };
}
