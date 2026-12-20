#!/usr/bin/env node
/**
 * Full release gate: sync example `ai-i18n-tools` pins and plugin manifest
 * versions, i18n:self, format,
 * lint, clean, build, test, the standalone executable, docs build,
 * the test-markdown stress translation, and production builds for every
 * workspace example with a site build.
 *
 * Usage:
 *   node scripts/pre-release.mjs
 *   pnpm pre-release
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnPackageManager } from "./lib/spawn-package-manager.mjs";
import { syncExampleAiI18nToolsVersion } from "./sync-example-ai-i18n-tools-version.mjs";
import { syncTestMarkdownProvider } from "./sync-test-markdown-provider.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const startedMs = Date.now();

function seconds2mmss(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function elapsed() {
  return seconds2mmss(Math.floor((Date.now() - startedMs) / 1000));
}

function banner(message) {
  console.log("================================================");
  console.log(`${message} (${elapsed()})`);
}

/**
 * Node 25+ exposes `localStorage` and warns when `--localstorage-file` is unset.
 * Docusaurus touches that global during `docusaurus build`. Turning the
 * experimental API off keeps `localStorage` undefined, which is what those
 * builds already see, without the warning. Node 22 and 24 do not print it.
 * @param {NodeJS.ProcessEnv} env
 * @returns {NodeJS.ProcessEnv}
 */
function withoutExperimentalWebStorage(env) {
  const major = Number.parseInt(process.versions.node.split(".")[0] ?? "", 10);
  if (!Number.isFinite(major) || major < 25) {
    return env;
  }
  const existing = env.NODE_OPTIONS ?? "";
  if (existing.includes("webstorage") || existing.includes("localstorage-file")) {
    return env;
  }
  return { ...env, NODE_OPTIONS: `${existing} --no-experimental-webstorage`.trim() };
}

const DOCUSAURUS_EXAMPLE_DIRS = new Set([
  "examples/docusaurus-docs",
  "examples/nextjs-app/docs-site",
]);

/**
 * Run pnpm with the given args. Uses `$npm_execpath` when set (native binary or
 * JS CLI); falls back to a shell `pnpm` so Windows resolves `pnpm.cmd`.
 * @param {string[]} args
 * @param {NodeJS.ProcessEnv} [env]
 */
function runPnpm(args, env = process.env) {
  const result = spawnPackageManager(args, {
    cwd: root,
    stdio: "inherit",
    env,
  });

  if (result.error) {
    console.error(`pre-release: failed to start pnpm: ${result.error.message}`);
    process.exit(1);
  }

  const status = result.status ?? 1;
  if (status !== 0) {
    process.exit(status);
  }
}

/**
 * Run a Node script from the repository root. Used for standalone fixtures
 * that are not workspace packages, so pnpm does not try to install their
 * unpublished `ai-i18n-tools` pin from npm.
 * @param {string[]} args
 */
function runNode(args) {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    stdio: "inherit",
    env: process.env,
  });

  if (result.error) {
    console.error(`pre-release: failed to start node: ${result.error.message}`);
    process.exit(1);
  }

  const status = result.status ?? 1;
  if (status !== 0) {
    process.exit(status);
  }
}

const EXAMPLE_BUILDS = [
  ["examples/astro-docs", "build"],
  ["examples/astro-website", "build"],
  ["examples/console-app", "start"],
  ["examples/fumadocs-docs", "build"],
  ["examples/multi-provider", "build"],
  ["examples/docusaurus-docs", "build"],
  ["examples/nextjs-app", "build"],
  ["examples/nextjs-app/docs-site", "build"],
  ["examples/nextra-docs", "build"],
  ["examples/vitepress-docs", "docs:build"],
];

banner("Syncing example ai-i18n-tools version pins and plugin manifest versions");
{
  let result;
  try {
    result = syncExampleAiI18nToolsVersion(root);
  } catch (error) {
    console.error(`pre-release: failed to sync example pins: ${error.message}`);
    process.exit(1);
  }
  if (result.updated.length > 0) {
    for (const file of result.updated) {
      console.log(`updated ${path.relative(root, file)} → ${result.expected}`);
    }
  } else {
    console.log(`example ai-i18n-tools pins already match ${result.expected}`);
  }
  if (result.manifestsUpdated.length > 0) {
    for (const file of result.manifestsUpdated) {
      console.log(`updated ${path.relative(root, file)} → ${result.version}`);
    }
  } else {
    console.log(`plugin manifest versions already match ${result.version}`);
  }
}

// Build the package and check if all UI strings are translated
banner("Building the package and checking if all UI strings are translated");
runPnpm(["run", "build"]);
runPnpm(["i18n:self"]);

// Format, lint, clean, build, test
banner("Formatting, linting, cleaning, building, and testing");
runPnpm(["run", "format"]);
runPnpm(["run", "lint"]);
runPnpm(["run", "clean"]);
runPnpm(["run", "build"]);
runPnpm(["test"]);

// Build the current-platform executable. build:binary smoke-tests --version,
// list-languages, init, and status.
banner("Building the standalone executable");
runPnpm(["run", "build:binary"]);

// Translate docs landing (docs/index.md) and theme JSON
banner("Translating docs landing (docs/index.md)");
runPnpm(["i18n:sync"]);

// Update heading ids and translate the docs
banner("Updating heading ids and translating the docs");
runPnpm(["i18n:update-headings"]);
runPnpm(["i18n:translate:sync"]);

// Build the docs
banner("Building the docs");
runPnpm(["run", "docs:build"]);

// Copy the documentation provider/models, then run the markdown stress test.
banner("Copying root provider and models into examples/test-markdown");
{
  let result;
  try {
    result = syncTestMarkdownProvider(root);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`pre-release: failed to copy test-markdown provider config: ${message}`);
    process.exit(1);
  }
  if (result.updated.length > 0) {
    for (const file of result.updated) {
      console.log(`updated ${path.relative(root, file)} → provider ${result.provider}`);
    }
  } else {
    console.log(
      `examples/test-markdown provider configs already match root provider ${result.provider}`
    );
  }
}

banner("Building examples/test-markdown (build)");
runNode(["examples/test-markdown/build.mjs"]);

// Build the examples to check if they are working
for (const [dir, script] of EXAMPLE_BUILDS) {
  banner(`Building ${dir} (${script})`);
  const env = DOCUSAURUS_EXAMPLE_DIRS.has(dir)
    ? withoutExperimentalWebStorage(process.env)
    : process.env;
  runPnpm(["--dir", dir, "run", script], env);
}

console.log("================================================");
console.log(`Pre-release completed (${elapsed()})`);
console.log("================================================");
