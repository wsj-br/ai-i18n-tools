/**
 * Replace one provider's `translationModels` in the config file.
 * Other keys, including `uiModels` and `localeModels`, are left as they are.
 * The previous file bytes are copied beside the config before the write.
 */

import fs from "fs";
import path from "path";
import { writeAtomicUtf8 } from "../cli/helpers.js";
import { normalizeLocale } from "./locale-utils.js";

export class TranslationModelsApplyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TranslationModelsApplyError";
  }
}

/** Filesystem-safe ISO timestamp (`:` and `.` become `-`). */
export function configBackupTimestamp(now: Date): string {
  return now.toISOString().replace(/[:.]/g, "-");
}

/**
 * Sibling path `basename.{timestamp}.backup.json`. A collision adds `-2`, `-3`, …
 * before `.backup.json`. Matches the repo gitignore rule `*.backup.*`.
 */
export function configBackupPath(configPath: string, now: Date = new Date()): string {
  const resolved = path.resolve(configPath);
  const dir = path.dirname(resolved);
  const ext = path.extname(resolved);
  const base = ext.length > 0 ? path.basename(resolved, ext) : path.basename(resolved);
  const stem = `${base}.${configBackupTimestamp(now)}`;
  let name = `${stem}.backup.json`;
  let n = 2;
  while (fs.existsSync(path.join(dir, name))) {
    name = `${stem}-${n}.backup.json`;
    n += 1;
    if (n > 1000) {
      throw new TranslationModelsApplyError(`Could not choose a backup path for ${resolved}`);
    }
  }
  return path.join(dir, name);
}

interface LoadedProviderEntry {
  resolved: string;
  root: Record<string, unknown>;
  entry: Record<string, unknown>;
}

function loadProviderEntry(configPath: string, provider: string): LoadedProviderEntry {
  const resolved = path.resolve(configPath);
  let json: unknown;
  try {
    json = JSON.parse(fs.readFileSync(resolved, "utf8")) as unknown;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new TranslationModelsApplyError(`Could not read ${resolved}: ${msg}`);
  }
  if (!json || typeof json !== "object" || Array.isArray(json)) {
    throw new TranslationModelsApplyError("Config root must be a JSON object");
  }
  const root = json as Record<string, unknown>;
  const providers = root.providers;
  if (!providers || typeof providers !== "object" || Array.isArray(providers)) {
    throw new TranslationModelsApplyError("Config has no providers object");
  }
  const entry = (providers as Record<string, unknown>)[provider];
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    throw new TranslationModelsApplyError(`providers.${provider} is not configured`);
  }
  return { resolved, root, entry: entry as Record<string, unknown> };
}

function backupAndWrite(loaded: LoadedProviderEntry, now: Date): string {
  const backupPath = configBackupPath(loaded.resolved, now);
  try {
    fs.copyFileSync(loaded.resolved, backupPath);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new TranslationModelsApplyError(`Could not back up ${loaded.resolved}: ${msg}`);
  }
  try {
    writeAtomicUtf8(loaded.resolved, `${JSON.stringify(loaded.root, null, 2)}\n`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new TranslationModelsApplyError(`Could not write ${loaded.resolved}: ${msg}`);
  }
  return backupPath;
}

function trimModelIds(modelIds: readonly string[], label: string): string[] {
  const ids = modelIds.map((id) => id.trim()).filter((id) => id.length > 0);
  if (ids.length === 0 || ids.length !== modelIds.length) {
    throw new TranslationModelsApplyError(`${label} must be a non-empty list of model ids`);
  }
  return ids;
}

interface LocaleModelRow {
  locale: string;
  models: string[];
}

function readLocaleModelRows(entry: Record<string, unknown>): LocaleModelRow[] {
  const raw = entry.localeModels;
  if (!Array.isArray(raw)) {
    return [];
  }
  const rows: LocaleModelRow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      continue;
    }
    const locale = (item as { locale?: unknown }).locale;
    const models = (item as { models?: unknown }).models;
    if (typeof locale !== "string" || !locale.trim() || !Array.isArray(models)) {
      continue;
    }
    const ids = models.filter((id): id is string => typeof id === "string" && id.trim().length > 0);
    if (ids.length === 0) {
      continue;
    }
    rows.push({ locale, models: ids.map((id) => id.trim()) });
  }
  return rows;
}

/**
 * Copy the current config, then replace `providers.<provider>.translationModels`.
 * Returns the backup path. A failed copy leaves the config unchanged.
 */
export function replaceProviderTranslationModels(
  configPath: string,
  provider: string,
  modelIds: readonly string[],
  now: Date = new Date()
): string {
  const ids = trimModelIds(modelIds, "translationModels");
  const loaded = loadProviderEntry(configPath, provider);
  loaded.entry.translationModels = ids;
  return backupAndWrite(loaded, now);
}

export interface LocaleModelWrite {
  locale: string;
  models: readonly string[];
}

/**
 * Copy the current config, then upsert `providers.<provider>.localeModels`.
 * A case-insensitive match keeps the stored locale spelling and replaces `models`.
 * A new locale is appended with the spelling passed in. Other entries stay.
 */
export function upsertProviderLocaleModels(
  configPath: string,
  provider: string,
  entries: readonly LocaleModelWrite[],
  now: Date = new Date()
): string {
  if (entries.length === 0) {
    throw new TranslationModelsApplyError("localeModels needs at least one locale");
  }
  const writes = entries.map((entry) => {
    const locale = entry.locale.trim();
    if (!locale) {
      throw new TranslationModelsApplyError("localeModels locale must not be empty");
    }
    return { locale, models: trimModelIds(entry.models, "localeModels") };
  });
  const loaded = loadProviderEntry(configPath, provider);
  const rows = readLocaleModelRows(loaded.entry);
  for (const write of writes) {
    const key = normalizeLocale(write.locale);
    const index = rows.findIndex((row) => normalizeLocale(row.locale) === key);
    if (index >= 0) {
      const current = rows[index];
      if (!current) {
        continue;
      }
      rows[index] = { locale: current.locale, models: write.models };
    } else {
      rows.push(write);
    }
  }
  loaded.entry.localeModels = rows;
  return backupAndWrite(loaded, now);
}

/**
 * Copy the current config, then delete one `localeModels` entry.
 * The key is removed when that was the last entry.
 */
export function removeProviderLocaleModel(
  configPath: string,
  provider: string,
  locale: string,
  now: Date = new Date()
): string {
  const trimmed = locale.trim();
  if (!trimmed) {
    throw new TranslationModelsApplyError("localeModels locale must not be empty");
  }
  const loaded = loadProviderEntry(configPath, provider);
  const rows = readLocaleModelRows(loaded.entry);
  const key = normalizeLocale(trimmed);
  const next = rows.filter((row) => normalizeLocale(row.locale) !== key);
  if (next.length === rows.length) {
    throw new TranslationModelsApplyError(
      `providers.${provider}.localeModels has no entry for ${trimmed}`
    );
  }
  if (next.length === 0) {
    delete loaded.entry.localeModels;
  } else {
    loaded.entry.localeModels = next;
  }
  return backupAndWrite(loaded, now);
}
