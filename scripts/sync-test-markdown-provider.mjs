#!/usr/bin/env node
/**
 * Copy `provider` and `providers` from the repository root
 * `ai-i18n-tools.config.json` into both `examples/test-markdown` configs.
 * The markdown stress test then uses the same provider and model lists as
 * documentation translation. Other fixture fields (locales, docs paths,
 * cache) stay unchanged.
 *
 * Usage:
 *   node scripts/sync-test-markdown-provider.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const TEST_MARKDOWN_CONFIGS = [
  "examples/test-markdown/ai-i18n-tools.config.json",
  "examples/test-markdown/ai-i18n-tools.config-en-GB.json",
];

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * @param {string} filePath
 * @returns {unknown}
 */
function readJson(filePath) {
  let text;
  try {
    text = fs.readFileSync(filePath, "utf8");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not read ${filePath}: ${message}`, { cause: error });
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not parse ${filePath}: ${message}`, { cause: error });
  }
}

/**
 * @param {unknown} value
 * @returns {unknown}
 */
function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

/**
 * @param {string} root
 * @returns {{ provider: string, providers: Record<string, unknown> }}
 */
export function readRootProviderConfig(root) {
  const configPath = path.join(root, "ai-i18n-tools.config.json");
  const raw = readJson(configPath);
  if (!isRecord(raw)) {
    throw new Error(`${configPath} must be a JSON object`);
  }
  const provider = raw.provider;
  if (typeof provider !== "string" || provider.trim() === "") {
    throw new Error(`${configPath} is missing a non-empty "provider"`);
  }
  if (!isRecord(raw.providers)) {
    throw new Error(`${configPath} is missing a "providers" object`);
  }
  const selected = raw.providers[provider];
  if (!isRecord(selected)) {
    throw new Error(`${configPath} providers.${provider} is missing`);
  }
  const models = selected.translationModels;
  if (!Array.isArray(models) || models.length === 0) {
    throw new Error(`${configPath} providers.${provider}.translationModels must be a non-empty array`);
  }
  return {
    provider,
    providers: /** @type {Record<string, unknown>} */ (cloneJson(raw.providers)),
  };
}

/**
 * @param {string} root
 * @returns {{ updated: string[], unchanged: string[], provider: string }}
 */
export function syncTestMarkdownProvider(root) {
  const { provider, providers } = readRootProviderConfig(root);
  const updated = [];
  const unchanged = [];

  for (const relative of TEST_MARKDOWN_CONFIGS) {
    const filePath = path.join(root, relative);
    const raw = readJson(filePath);
    if (!isRecord(raw)) {
      throw new Error(`${filePath} must be a JSON object`);
    }
    const next = {
      ...raw,
      provider,
      providers: cloneJson(providers),
    };
    const serialized = `${JSON.stringify(next, null, 2)}\n`;
    const previous = fs.readFileSync(filePath, "utf8");
    if (previous === serialized) {
      unchanged.push(filePath);
      continue;
    }
    fs.writeFileSync(filePath, serialized);
    updated.push(filePath);
  }

  return { updated, unchanged, provider };
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  let result;
  try {
    result = syncTestMarkdownProvider(root);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`sync-test-markdown-provider: ${message}`);
    process.exit(1);
  }

  if (result.updated.length === 0) {
    console.log(
      `examples/test-markdown provider configs already match root provider ${result.provider}`
    );
    return;
  }

  for (const file of result.updated) {
    console.log(`updated ${path.relative(root, file)} → provider ${result.provider}`);
  }
}

const thisFile = fileURLToPath(import.meta.url);
const invokedAs = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedAs && path.normalize(thisFile) === path.normalize(invokedAs)) {
  main();
}
