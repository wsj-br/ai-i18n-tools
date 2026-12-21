import type { Command } from "commander";
import { PACKAGE_VERSION } from "../../build-info.generated.js";
import { t } from "../../i18n/index.js";
import { detectCompletionShell } from "./paths.js";
import { refreshInstalledCompletions, installCompletionScript } from "./refresh.js";
import { generateCompletionScript, isCompletionShell } from "./scripts.js";
import { buildCompletionSpec } from "./spec.js";
import { COMPLETION_SHELLS, type CompletionShell } from "./types.js";

export function completionSpecFromProgram(program: Command) {
  return buildCompletionSpec(program, PACKAGE_VERSION || "0.0.0");
}

export function runCompletionsPrint(program: Command, shellRaw: string): number {
  if (!isCompletionShell(shellRaw)) {
    console.error(
      t("Unknown shell {{shell}}. Expected one of: {{shells}}", {
        shell: shellRaw,
        shells: COMPLETION_SHELLS.join(", "),
      })
    );
    return 1;
  }
  process.stdout.write(generateCompletionScript(completionSpecFromProgram(program), shellRaw));
  return 0;
}

export function runCompletionsInstall(program: Command, shellRaw: string | undefined): number {
  const shell = shellRaw && isCompletionShell(shellRaw) ? shellRaw : detectCompletionShell();
  if (!shell) {
    console.error(
      t("Could not detect the current shell. Pass one of: {{shells}}", {
        shells: COMPLETION_SHELLS.join(", "),
      })
    );
    return 1;
  }
  if (shellRaw && !isCompletionShell(shellRaw)) {
    console.error(
      t("Unknown shell {{shell}}. Expected one of: {{shells}}", {
        shell: shellRaw,
        shells: COMPLETION_SHELLS.join(", "),
      })
    );
    return 1;
  }
  try {
    const filePath = installCompletionScript({
      spec: completionSpecFromProgram(program),
      shell,
    });
    console.log(t("Wrote {{shell}} completions to {{path}}", { shell, path: filePath }));
    printShellInstallHint(shell, filePath);
    return 0;
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    return 1;
  }
}

export function runCompletionsRefresh(program: Command, force = false): number {
  const result = refreshInstalledCompletions({
    spec: completionSpecFromProgram(program),
    force,
  });
  if (result.skipped) {
    console.log(t("Completion refresh is disabled"));
    return 0;
  }
  if (result.rewritten.length === 0) {
    console.log(t("No installed completion scripts needed an update"));
    return 0;
  }
  for (const filePath of result.rewritten) {
    console.log(t("Updated completions: {{path}}", { path: filePath }));
  }
  console.error(t("Open a new shell so the updated completion scripts are loaded."));
  return 0;
}

/** Best-effort refresh on the first command of a new version. Never writes to stdout. */
export function maybeRefreshCompletionsOnStartup(program: Command, commandName: string): void {
  if (commandName === "completions" || commandName === "completion") {
    return;
  }
  try {
    const result = refreshInstalledCompletions({
      spec: completionSpecFromProgram(program),
    });
    if (result.rewritten.length === 0) {
      return;
    }
    console.error(
      t("Updated {{count}} completion script(s) for this version. Open a new shell to load them.", {
        count: String(result.rewritten.length),
      })
    );
  } catch (e) {
    // Completion refresh must never change the outcome of the user's command.
    if (process.env.DEBUG) {
      console.error(e instanceof Error ? e.message : String(e));
    }
  }
}

function printShellInstallHint(shell: CompletionShell, filePath: string): void {
  switch (shell) {
    case "bash":
      console.log(
        t("bash-completion loads this file automatically. Otherwise add: source {{path}}", {
          path: filePath,
        })
      );
      return;
    case "zsh":
      console.log(
        t("Add this directory to fpath before compinit: {{path}}", {
          path: filePath.replace(/\/_ai-i18n-tools$/, ""),
        })
      );
      return;
    case "fish":
      console.log(t("Fish loads this file automatically from its completions directory."));
      return;
    case "tcsh":
    case "ksh":
      console.log(
        t("Add this line to your shell startup file: source {{path}}", { path: filePath })
      );
      return;
    case "powershell":
      console.log(t("Add this line to your PowerShell profile: . {{path}}", { path: filePath }));
      return;
    default: {
      const unreachable: never = shell;
      return unreachable;
    }
  }
}
