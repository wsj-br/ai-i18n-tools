/**
 * Background check for a newer ai-i18n-tools release on GitHub.
 *
 * The latest release tag is cached in the user's cache directory for a day, so most runs read a
 * small JSON file instead of calling GitHub. Network, parse, and file errors are swallowed: the
 * check only ever adds a notice and never changes the outcome of a command.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { z } from "zod";

export const GITHUB_RELEASES_LATEST =
  "https://api.github.com/repos/wsj-br/ai-i18n-tools/releases/latest";
export const GITHUB_RELEASES_PAGE = "https://github.com/wsj-br/ai-i18n-tools/releases";

export const UPDATE_CHECK_TTL_MS = 24 * 60 * 60 * 1000;
const UPDATE_CHECK_TIMEOUT_MS = 5_000;
const CACHE_FILE_NAME = "update-check.json";

const cacheFileSchema = z.object({
  checkedAt: z.number().finite(),
  latestVersion: z.string().nullable(),
});

const githubLatestSchema = z.object({
  tag_name: z.string().min(1),
});

type UpdateCheckCache = z.infer<typeof cacheFileSchema>;

export interface UpdateInfo {
  current: string;
  latest: string;
}

export interface CheckForUpdateOptions {
  currentVersion: string;
  cachePath?: string | null;
  fetchImpl?: typeof fetch;
  now?: () => number;
  ttlMs?: number;
  signal?: AbortSignal;
}

interface Semver {
  major: number;
  minor: number;
  patch: number;
}

function parseSemver(raw: string): Semver | null {
  const match = raw
    .trim()
    .replace(/^v/i, "")
    .match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!match) {
    return null;
  }
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

/** Negative when `installed` is older than `remote`. */
export function compareRelease(installed: string, remote: string): -1 | 0 | 1 | null {
  const left = parseSemver(installed);
  const right = parseSemver(remote);
  if (!left || !right) {
    return null;
  }
  if (left.major !== right.major) {
    return left.major < right.major ? -1 : 1;
  }
  if (left.minor !== right.minor) {
    return left.minor < right.minor ? -1 : 1;
  }
  if (left.patch !== right.patch) {
    return left.patch < right.patch ? -1 : 1;
  }
  return 0;
}

/** Per-user cache directory for this tool, following each platform's convention. */
export function userCacheDir(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  homeDir: string = os.homedir()
): string | null {
  if (platform === "win32") {
    const base =
      env.LOCALAPPDATA?.trim() || (homeDir ? path.join(homeDir, "AppData", "Local") : "");
    return base ? path.join(base, "ai-i18n-tools", "Cache") : null;
  }
  if (platform === "darwin") {
    return homeDir ? path.join(homeDir, "Library", "Caches", "ai-i18n-tools") : null;
  }
  const xdg = env.XDG_CACHE_HOME?.trim();
  if (xdg && path.isAbsolute(xdg)) {
    return path.join(xdg, "ai-i18n-tools");
  }
  return homeDir ? path.join(homeDir, ".cache", "ai-i18n-tools") : null;
}

export function updateCheckCachePath(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  homeDir: string = os.homedir()
): string | null {
  const dir = userCacheDir(env, platform, homeDir);
  return dir ? path.join(dir, CACHE_FILE_NAME) : null;
}

/** `AI_I18N_NO_UPDATE_CHECK`, `NO_UPDATE_NOTIFIER`, and CI environments turn the check off. */
export function updateCheckDisabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const flag = (name: string): boolean => {
    const value = env[name]?.trim().toLowerCase();
    return value !== undefined && value !== "" && value !== "0" && value !== "false";
  };
  return flag("AI_I18N_NO_UPDATE_CHECK") || flag("NO_UPDATE_NOTIFIER") || flag("CI");
}

function defaultCachePath(): string | null {
  try {
    return updateCheckCachePath();
  } catch {
    // os.homedir() throws when neither HOME nor the passwd entry names a home directory.
    return null;
  }
}

function readCache(cachePath: string): UpdateCheckCache | null {
  try {
    const parsed = cacheFileSchema.safeParse(JSON.parse(fs.readFileSync(cachePath, "utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function writeCache(cachePath: string, entry: UpdateCheckCache): void {
  try {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, `${JSON.stringify(entry)}\n`);
  } catch {
    // A read-only or missing home directory only means the next run checks again.
    return;
  }
}

async function fetchLatestTag(
  fetchImpl: typeof fetch,
  signal: AbortSignal | undefined
): Promise<string | null> {
  const timeout = AbortSignal.timeout(UPDATE_CHECK_TIMEOUT_MS);
  try {
    const response = await fetchImpl(GITHUB_RELEASES_LATEST, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "ai-i18n-tools",
      },
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (!response.ok) {
      return null;
    }
    const parsed = githubLatestSchema.safeParse(await response.json());
    if (!parsed.success) {
      return null;
    }
    const version = parsed.data.tag_name.trim().replace(/^v/i, "");
    return parseSemver(version) ? version : null;
  } catch {
    return null;
  }
}

function newerRelease(current: string, latest: string | null): UpdateInfo | null {
  if (!latest) {
    return null;
  }
  return compareRelease(current, latest) === -1 ? { current, latest } : null;
}

/**
 * Latest release when it is newer than `currentVersion`, otherwise `null`.
 *
 * A cache entry younger than `ttlMs` is used without a request. A failed request is cached too,
 * so an offline machine or a rate-limited client asks GitHub at most once per `ttlMs`.
 */
export async function checkForUpdate(options: CheckForUpdateOptions): Promise<UpdateInfo | null> {
  const now = options.now ?? Date.now;
  const ttlMs = options.ttlMs ?? UPDATE_CHECK_TTL_MS;
  const cachePath = options.cachePath === undefined ? defaultCachePath() : options.cachePath;

  const cached = cachePath ? readCache(cachePath) : null;
  const age = cached ? now() - cached.checkedAt : Number.POSITIVE_INFINITY;
  if (cached && age >= 0 && age < ttlMs) {
    return newerRelease(options.currentVersion, cached.latestVersion);
  }

  const latest = await fetchLatestTag(options.fetchImpl ?? fetch, options.signal);
  const latestVersion = latest ?? cached?.latestVersion ?? null;
  // An abort means the command finished first, not that GitHub is unreachable.
  if (cachePath && !options.signal?.aborted) {
    writeCache(cachePath, { checkedAt: now(), latestVersion });
  }
  return newerRelease(options.currentVersion, latestVersion);
}
