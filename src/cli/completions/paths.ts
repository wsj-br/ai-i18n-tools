import os from "node:os";
import path from "node:path";
import type { CompletionShell } from "./types.js";

export interface CompletionInstallTarget {
  shell: CompletionShell;
  filePath: string;
}

function homeDir(env: NodeJS.ProcessEnv, home: string | undefined): string | null {
  const resolved = home ?? env.HOME ?? env.USERPROFILE ?? os.homedir();
  return resolved && resolved.trim() !== "" ? resolved : null;
}

function xdgDataHome(env: NodeJS.ProcessEnv, home: string): string {
  const xdg = env.XDG_DATA_HOME?.trim();
  return xdg && path.isAbsolute(xdg) ? xdg : path.join(home, ".local", "share");
}

function xdgConfigHome(env: NodeJS.ProcessEnv, home: string): string {
  const xdg = env.XDG_CONFIG_HOME?.trim();
  return xdg && path.isAbsolute(xdg) ? xdg : path.join(home, ".config");
}

/** Standard user-level completion file for one shell. */
export function defaultCompletionPath(
  shell: CompletionShell,
  options: {
    env?: NodeJS.ProcessEnv;
    homeDir?: string;
    platform?: NodeJS.Platform;
  } = {}
): string | null {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  let home: string | null;
  try {
    home = homeDir(env, options.homeDir);
  } catch {
    return null;
  }
  if (!home) {
    return null;
  }

  switch (shell) {
    case "bash":
      return path.join(xdgDataHome(env, home), "bash-completion", "completions", "ai-i18n-tools");
    case "zsh":
      return path.join(home, ".zsh", "completions", "_ai-i18n-tools");
    case "fish":
      return path.join(xdgConfigHome(env, home), "fish", "completions", "ai-i18n-tools.fish");
    case "tcsh":
      return path.join(home, ".tcsh", "completions", "ai-i18n-tools.tcsh");
    case "ksh":
      return path.join(home, ".ksh", "completions", "ai-i18n-tools.ksh");
    case "powershell":
      if (platform === "win32") {
        return path.join(home, "Documents", "PowerShell", "Completions", "ai-i18n-tools.ps1");
      }
      return path.join(xdgConfigHome(env, home), "powershell", "completions", "ai-i18n-tools.ps1");
    default: {
      const unreachable: never = shell;
      return unreachable;
    }
  }
}

/** Extra well-known files that may already exist from a manual install. */
export function candidateCompletionPaths(
  options: {
    env?: NodeJS.ProcessEnv;
    homeDir?: string;
    platform?: NodeJS.Platform;
  } = {}
): CompletionInstallTarget[] {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  let home: string | null;
  try {
    home = homeDir(env, options.homeDir);
  } catch {
    return [];
  }
  if (!home) {
    return [];
  }

  const targets: CompletionInstallTarget[] = [];
  const add = (shell: CompletionShell, filePath: string | null) => {
    if (filePath) {
      targets.push({ shell, filePath });
    }
  };

  add("bash", defaultCompletionPath("bash", { env, homeDir: home, platform }));
  add(
    "bash",
    path.join(xdgDataHome(env, home), "bash-completion", "completions", "ai-i18n-tools.bash")
  );
  add("zsh", defaultCompletionPath("zsh", { env, homeDir: home, platform }));
  add("zsh", path.join(home, ".oh-my-zsh", "completions", "_ai-i18n-tools"));
  add("fish", defaultCompletionPath("fish", { env, homeDir: home, platform }));
  add("tcsh", defaultCompletionPath("tcsh", { env, homeDir: home, platform }));
  add("ksh", defaultCompletionPath("ksh", { env, homeDir: home, platform }));
  add("powershell", defaultCompletionPath("powershell", { env, homeDir: home, platform }));
  if (platform === "win32") {
    add(
      "powershell",
      path.join(home, "Documents", "WindowsPowerShell", "Completions", "ai-i18n-tools.ps1")
    );
  }
  return targets;
}

export function detectCompletionShell(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform
): CompletionShell | null {
  if (platform === "win32" && env.PSModulePath) {
    return "powershell";
  }
  const shellPath = env.SHELL?.trim() ?? "";
  const base = path.basename(shellPath).toLowerCase();
  if (base === "bash" || base === "zsh" || base === "fish" || base === "tcsh" || base === "ksh") {
    return base;
  }
  if (base === "ksh93" || base === "ksh93u+m") {
    return "ksh";
  }
  if (base === "pwsh" || base === "powershell") {
    return "powershell";
  }
  return null;
}
