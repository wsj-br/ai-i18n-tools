import fs from "node:fs";
import path from "node:path";
import { userCacheDir } from "../../core/update-check.js";
import { candidateCompletionPaths, defaultCompletionPath } from "./paths.js";
import {
  generateCompletionScript,
  hasCompletionMarker,
  parseCompletionMarkerVersion,
} from "./scripts.js";
import type { CompletionShell, CompletionSpec } from "./types.js";

const STATE_FILE_NAME = "completions-install.json";

export interface CompletionInstallState {
  version: string;
  paths: Array<{ shell: CompletionShell; path: string }>;
}

export interface RefreshCompletionsOptions {
  spec: CompletionSpec;
  env?: NodeJS.ProcessEnv;
  homeDir?: string;
  platform?: NodeJS.Platform;
  cacheDir?: string | null;
  force?: boolean;
}

export interface RefreshCompletionsResult {
  rewritten: string[];
  skipped: boolean;
  reason?: string;
}

function refreshDisabled(env: NodeJS.ProcessEnv): boolean {
  const flag = (name: string): boolean => {
    const value = env[name]?.trim().toLowerCase();
    return value !== undefined && value !== "" && value !== "0" && value !== "false";
  };
  return flag("AI_I18N_NO_COMPLETION_REFRESH") || flag("CI") || Boolean(env.VITEST);
}

export function completionStatePath(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  homeDir?: string,
  cacheDir?: string | null
): string | null {
  if (cacheDir) {
    return path.join(cacheDir, STATE_FILE_NAME);
  }
  try {
    const dir = userCacheDir(env, platform, homeDir);
    return dir ? path.join(dir, STATE_FILE_NAME) : null;
  } catch {
    return null;
  }
}

export function readCompletionState(statePath: string | null): CompletionInstallState | null {
  if (!statePath) {
    return null;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(statePath, "utf8")) as CompletionInstallState;
    if (!parsed || !Array.isArray(parsed.paths)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeCompletionState(
  statePath: string | null,
  state: CompletionInstallState
): void {
  if (!statePath) {
    return;
  }
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`);
}

function readFileIfPresent(filePath: string): string | null {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}

function collectInstalledTargets(options: RefreshCompletionsOptions): Array<{
  shell: CompletionShell;
  filePath: string;
}> {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  const seen = new Set<string>();
  const targets: Array<{ shell: CompletionShell; filePath: string }> = [];
  const add = (shell: CompletionShell, filePath: string) => {
    const key = path.resolve(filePath);
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    targets.push({ shell, filePath });
  };

  for (const candidate of candidateCompletionPaths({
    env,
    homeDir: options.homeDir,
    platform,
  })) {
    add(candidate.shell, candidate.filePath);
  }

  const state = readCompletionState(
    completionStatePath(env, platform, options.homeDir, options.cacheDir)
  );
  for (const entry of state?.paths ?? []) {
    add(entry.shell, entry.path);
  }
  return targets;
}

/** Rewrite previously installed completion files whose marker version is stale. */
export function refreshInstalledCompletions(
  options: RefreshCompletionsOptions
): RefreshCompletionsResult {
  const env = options.env ?? process.env;
  if (!options.force && refreshDisabled(env)) {
    return { rewritten: [], skipped: true, reason: "disabled" };
  }

  const rewritten: string[] = [];
  for (const target of collectInstalledTargets(options)) {
    const contents = readFileIfPresent(target.filePath);
    if (contents === null || !hasCompletionMarker(contents)) {
      continue;
    }
    const stamped = parseCompletionMarkerVersion(contents);
    if (!options.force && stamped === options.spec.version) {
      continue;
    }
    const next = generateCompletionScript(options.spec, target.shell);
    fs.mkdirSync(path.dirname(target.filePath), { recursive: true });
    fs.writeFileSync(target.filePath, next);
    rewritten.push(target.filePath);
  }

  if (rewritten.length > 0) {
    const statePath = completionStatePath(
      env,
      options.platform ?? process.platform,
      options.homeDir,
      options.cacheDir
    );
    const previous = readCompletionState(statePath);
    writeCompletionState(statePath, {
      version: options.spec.version,
      paths:
        previous?.paths ??
        rewritten.map((filePath) => {
          const match = collectInstalledTargets(options).find(
            (target) => target.filePath === filePath
          );
          return { shell: match?.shell ?? "bash", path: filePath };
        }),
    });
  }

  return { rewritten, skipped: false };
}

export function installCompletionScript(options: {
  spec: CompletionSpec;
  shell: CompletionShell;
  filePath?: string;
  env?: NodeJS.ProcessEnv;
  homeDir?: string;
  platform?: NodeJS.Platform;
  cacheDir?: string | null;
}): string {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  const filePath =
    options.filePath ??
    defaultCompletionPath(options.shell, { env, homeDir: options.homeDir, platform });
  if (!filePath) {
    throw new Error("Could not resolve a home directory for completion install");
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, generateCompletionScript(options.spec, options.shell));

  const statePath = completionStatePath(env, platform, options.homeDir, options.cacheDir);
  const previous = readCompletionState(statePath);
  const paths = [...(previous?.paths ?? [])];
  if (!paths.some((entry) => entry.path === filePath)) {
    paths.push({ shell: options.shell, path: filePath });
  }
  writeCompletionState(statePath, { version: options.spec.version, paths });
  return filePath;
}
