#!/usr/bin/env node
/**
 * Clear the fixture cache and translate both test-markdown configs.
 * In the monorepo this uses the local checkout CLI and, when needed, API keys
 * from the repository root `.env` / `.env.local`. A degit copy uses the
 * installed `ai-i18n-tools` package after `pnpm install`.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const exampleDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(exampleDir, "../..");
const CONFIGS = ["ai-i18n-tools.config.json", "ai-i18n-tools.config-en-GB.json"];

/**
 * @param {string} dir
 * @param {NodeJS.ProcessEnv} env
 * @returns {NodeJS.ProcessEnv}
 */
function applyDotenv(dir, env) {
  const next = { ...env };
  /** @type {Record<string, string>} */
  const fromFile = {};
  for (const file of [".env", ".env.local"]) {
    const full = path.join(dir, file);
    if (!fs.existsSync(full)) {
      continue;
    }
    const parsed = parseEnv(fs.readFileSync(full, "utf8"));
    for (const [name, value] of Object.entries(parsed)) {
      if (typeof value === "string") {
        fromFile[name] = value;
      }
    }
  }
  for (const [name, value] of Object.entries(fromFile)) {
    if ((next[name] ?? "").trim() === "" && value.trim() !== "") {
      next[name] = value;
    }
  }
  return next;
}

/**
 * @returns {string}
 */
function resolveCliEntry() {
  const monorepoCli = path.join(repoRoot, "bin", "ai-i18n-tools.mjs");
  const monorepoConfig = path.join(repoRoot, "ai-i18n-tools.config.json");
  if (fs.existsSync(monorepoCli) && fs.existsSync(monorepoConfig)) {
    return monorepoCli;
  }
  const installed = path.join(
    exampleDir,
    "node_modules",
    "ai-i18n-tools",
    "bin",
    "ai-i18n-tools.mjs"
  );
  if (fs.existsSync(installed)) {
    return installed;
  }
  throw new Error(
    "ai-i18n-tools CLI not found. From a degit copy run `pnpm install`. From the monorepo run `pnpm build` at the repository root."
  );
}

function main() {
  fs.rmSync(path.join(exampleDir, ".translation-cache"), { recursive: true, force: true });
  fs.rmSync(path.join(exampleDir, "translated-docs"), { recursive: true, force: true });

  const cliEntry = resolveCliEntry();
  let env = { ...process.env };
  const monorepoConfig = path.join(repoRoot, "ai-i18n-tools.config.json");
  if (fs.existsSync(monorepoConfig)) {
    env = applyDotenv(repoRoot, env);
  }
  env = applyDotenv(exampleDir, env);

  for (const config of CONFIGS) {
    const result = spawnSync(process.execPath, [cliEntry, "translate-docs", "-c", config], {
      cwd: exampleDir,
      stdio: "inherit",
      env,
    });
    if (result.error) {
      console.error(`test-markdown build: failed to start CLI: ${result.error.message}`);
      process.exit(1);
    }
    const status = result.status ?? 1;
    if (status !== 0) {
      process.exit(status);
    }
  }

  const check = spawnSync(process.execPath, [path.join(exampleDir, "check-brace-invariants.mjs")], {
    cwd: exampleDir,
    stdio: "inherit",
    env,
  });
  if (check.error) {
    console.error(`test-markdown build: failed to start brace invariant check: ${check.error.message}`);
    process.exit(1);
  }
  const checkStatus = check.status ?? 1;
  if (checkStatus !== 0) {
    process.exit(checkStatus);
  }
}

main();
