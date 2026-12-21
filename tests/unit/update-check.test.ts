import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkForUpdate,
  compareRelease,
  GITHUB_RELEASES_LATEST,
  UPDATE_CHECK_TTL_MS,
  updateCheckCachePath,
  updateCheckDisabled,
  userCacheDir,
} from "../../src/core/update-check.js";

function releaseResponse(tag: string, status = 200): Response {
  return new Response(JSON.stringify({ tag_name: tag }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("compareRelease", () => {
  it("orders major, minor, and patch numbers and ignores a v prefix", () => {
    expect(compareRelease("1.2.3", "v1.2.3")).toBe(0);
    expect(compareRelease("1.2.3", "1.2.4")).toBe(-1);
    expect(compareRelease("1.10.0", "1.9.9")).toBe(1);
    expect(compareRelease("2.0.0", "10.0.0")).toBe(-1);
  });

  it("returns null when a version is not semver", () => {
    expect(compareRelease("dev", "1.0.0")).toBeNull();
  });
});

describe("userCacheDir", () => {
  it("uses XDG_CACHE_HOME on Linux when it is absolute", () => {
    expect(userCacheDir({ XDG_CACHE_HOME: "/var/cache/me" }, "linux", "/home/me")).toBe(
      path.join("/var/cache/me", "ai-i18n-tools")
    );
  });

  it("falls back to ~/.cache on Linux when XDG_CACHE_HOME is relative or unset", () => {
    const expected = path.join("/home/me", ".cache", "ai-i18n-tools");
    expect(userCacheDir({ XDG_CACHE_HOME: "relative" }, "linux", "/home/me")).toBe(expected);
    expect(userCacheDir({}, "linux", "/home/me")).toBe(expected);
  });

  it("uses ~/Library/Caches on macOS", () => {
    expect(userCacheDir({}, "darwin", "/Users/me")).toBe(
      path.join("/Users/me", "Library", "Caches", "ai-i18n-tools")
    );
  });

  it("uses LOCALAPPDATA on Windows", () => {
    expect(userCacheDir({ LOCALAPPDATA: "C:\\Users\\me\\AppData\\Local" }, "win32", "")).toBe(
      path.join("C:\\Users\\me\\AppData\\Local", "ai-i18n-tools", "Cache")
    );
  });

  it("returns null without a home directory", () => {
    expect(userCacheDir({}, "linux", "")).toBeNull();
    expect(updateCheckCachePath({}, "darwin", "")).toBeNull();
  });
});

describe("updateCheckDisabled", () => {
  it("is off by default", () => {
    expect(updateCheckDisabled({})).toBe(false);
  });

  it("honours AI_I18N_NO_UPDATE_CHECK, NO_UPDATE_NOTIFIER, and CI", () => {
    expect(updateCheckDisabled({ AI_I18N_NO_UPDATE_CHECK: "1" })).toBe(true);
    expect(updateCheckDisabled({ NO_UPDATE_NOTIFIER: "true" })).toBe(true);
    expect(updateCheckDisabled({ CI: "true" })).toBe(true);
  });

  it("treats 0, false, and empty values as unset", () => {
    expect(updateCheckDisabled({ AI_I18N_NO_UPDATE_CHECK: "0" })).toBe(false);
    expect(updateCheckDisabled({ CI: "false" })).toBe(false);
    expect(updateCheckDisabled({ NO_UPDATE_NOTIFIER: "" })).toBe(false);
  });
});

describe("checkForUpdate", () => {
  let dir: string;
  let cachePath: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "update-check-"));
    cachePath = path.join(dir, "nested", "update-check.json");
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("reports a newer release and writes the cache", async () => {
    const fetchImpl = vi.fn(async () => releaseResponse("v1.16.0"));
    const result = await checkForUpdate({
      currentVersion: "1.15.3",
      cachePath,
      fetchImpl,
      now: () => 1_000,
    });
    expect(result).toEqual({ current: "1.15.3", latest: "1.16.0" });
    expect(fetchImpl).toHaveBeenCalledWith(GITHUB_RELEASES_LATEST, expect.anything());
    expect(JSON.parse(fs.readFileSync(cachePath, "utf8"))).toEqual({
      checkedAt: 1_000,
      latestVersion: "1.16.0",
    });
  });

  it("returns null when the installed version is current or newer", async () => {
    const fetchImpl = vi.fn(async () => releaseResponse("v1.15.3"));
    expect(await checkForUpdate({ currentVersion: "1.15.3", cachePath, fetchImpl })).toBeNull();
    fs.rmSync(cachePath);
    expect(await checkForUpdate({ currentVersion: "1.16.0", cachePath, fetchImpl })).toBeNull();
  });

  it("uses a fresh cache entry without a request", async () => {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, JSON.stringify({ checkedAt: 1_000, latestVersion: "2.0.0" }));
    const fetchImpl = vi.fn(async () => releaseResponse("v9.9.9"));
    const result = await checkForUpdate({
      currentVersion: "1.15.3",
      cachePath,
      fetchImpl,
      now: () => 1_000 + UPDATE_CHECK_TTL_MS - 1,
    });
    expect(result).toEqual({ current: "1.15.3", latest: "2.0.0" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("asks GitHub again once the cache entry is a day old", async () => {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, JSON.stringify({ checkedAt: 1_000, latestVersion: "1.15.3" }));
    const fetchImpl = vi.fn(async () => releaseResponse("v1.17.0"));
    const result = await checkForUpdate({
      currentVersion: "1.15.3",
      cachePath,
      fetchImpl,
      now: () => 1_000 + UPDATE_CHECK_TTL_MS,
    });
    expect(result).toEqual({ current: "1.15.3", latest: "1.17.0" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("asks GitHub again when the cache timestamp is in the future", async () => {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, JSON.stringify({ checkedAt: 5_000, latestVersion: null }));
    const fetchImpl = vi.fn(async () => releaseResponse("v1.16.0"));
    await checkForUpdate({ currentVersion: "1.15.3", cachePath, fetchImpl, now: () => 1_000 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("ignores a corrupt cache file", async () => {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, "{not json");
    const fetchImpl = vi.fn(async () => releaseResponse("v1.16.0"));
    const result = await checkForUpdate({ currentVersion: "1.15.3", cachePath, fetchImpl });
    expect(result).toEqual({ current: "1.15.3", latest: "1.16.0" });
  });

  it("returns null silently when GitHub cannot be reached, and caches the attempt", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    const result = await checkForUpdate({
      currentVersion: "1.15.3",
      cachePath,
      fetchImpl,
      now: () => 1_000,
    });
    expect(result).toBeNull();
    expect(JSON.parse(fs.readFileSync(cachePath, "utf8"))).toEqual({
      checkedAt: 1_000,
      latestVersion: null,
    });
  });

  it("keeps the previously cached release when a refresh fails", async () => {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, JSON.stringify({ checkedAt: 0, latestVersion: "1.16.0" }));
    const fetchImpl = vi.fn(async () => releaseResponse("rate limited", 403));
    const result = await checkForUpdate({
      currentVersion: "1.15.3",
      cachePath,
      fetchImpl,
      now: () => UPDATE_CHECK_TTL_MS * 2,
    });
    expect(result).toEqual({ current: "1.15.3", latest: "1.16.0" });
  });

  it("ignores a release tag that is not semver", async () => {
    const fetchImpl = vi.fn(async () => releaseResponse("nightly"));
    expect(await checkForUpdate({ currentVersion: "1.15.3", cachePath, fetchImpl })).toBeNull();
  });

  it("does not cache when the caller aborts the request", async () => {
    const controller = new AbortController();
    const fetchImpl: typeof fetch = async (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const pending = checkForUpdate({
      currentVersion: "1.15.3",
      cachePath,
      fetchImpl,
      signal: controller.signal,
    });
    controller.abort();
    expect(await pending).toBeNull();
    expect(fs.existsSync(cachePath)).toBe(false);
  });

  it("works without a cache path", async () => {
    const fetchImpl = vi.fn(async () => releaseResponse("v1.16.0"));
    const result = await checkForUpdate({ currentVersion: "1.15.3", cachePath: null, fetchImpl });
    expect(result).toEqual({ current: "1.15.3", latest: "1.16.0" });
  });
});
