import { Command } from "commander";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";
import { program } from "../../src/cli/index.js";
import { buildCompletionSpec } from "../../src/cli/completions/spec.js";
import {
  generateCompletionScript,
  hasCompletionMarker,
  parseCompletionMarkerVersion,
  scriptInvokesCompleteHelper,
} from "../../src/cli/completions/scripts.js";
import { defaultCompletionPath } from "../../src/cli/completions/paths.js";
import {
  installCompletionScript,
  refreshInstalledCompletions,
} from "../../src/cli/completions/refresh.js";
import { COMPLETION_SHELLS } from "../../src/cli/completions/types.js";

const tempDirs: string[] = [];

function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-i18n-completions-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function sampleProgram(): Command {
  const program = new Command();
  program.name("ai-i18n-tools");
  program.option("-c, --config <path>", "Config file path");
  program.option("-P, --provider <name>", "Provider");
  program.command("sync").option("--no-ui", "Skip UI").option("-l, --locale <codes>", "Locales");
  program.command("dashboard").alias("dash");
  program.command("editor", { hidden: true });
  const review = program.command("glossary-review");
  review.command("report").option("--status <status>", "Status");
  program.command("completions").argument("[shell]", "shell").command("install");
  return program;
}

describe("completion spec", () => {
  it("walks commands, aliases, flags, and nested subcommands", () => {
    const spec = buildCompletionSpec(sampleProgram(), "1.16.0");
    const names = spec.commands.map((cmd) => cmd.name);
    expect(names).toContain("sync");
    expect(names).toContain("dashboard");
    expect(names).toContain("help");
    expect(names).not.toContain("editor");
    expect(spec.commands.find((cmd) => cmd.name === "dashboard")?.aliases).toContain("dash");
    expect(spec.globalOptions.some((option) => option.names.includes("--config"))).toBe(true);
    expect(
      spec.commands
        .find((cmd) => cmd.name === "sync")
        ?.options.some((option) => option.names.includes("--no-ui"))
    ).toBe(true);
    expect(
      spec.commands
        .find((cmd) => cmd.name === "glossary-review")
        ?.subcommands.map((cmd) => cmd.name)
    ).toContain("report");
    expect(spec.globalOptions.find((option) => option.names.includes("--config"))?.valueKind).toBe(
      "file"
    );
    expect(
      spec.commands
        .find((cmd) => cmd.name === "sync")
        ?.options.find((option) => option.names.includes("--locale"))?.valueKind
    ).toBe("locale");
  });

  it("includes the live CLI command surface", () => {
    const spec = buildCompletionSpec(program, "1.16.0");
    const names = spec.commands.flatMap((cmd) => [cmd.name, ...cmd.aliases]);
    expect(names).toEqual(expect.arrayContaining(["sync", "extract", "dash", "completions"]));
    expect(names).not.toContain("editor");
    expect(
      spec.commands
        .find((cmd) => cmd.name === "glossary-review")
        ?.subcommands.map((cmd) => cmd.name)
    ).toEqual(expect.arrayContaining(["report", "check", "ack"]));
  });
});

describe("completion scripts", () => {
  it("emits a static script for every supported shell", () => {
    const spec = buildCompletionSpec(sampleProgram(), "1.16.0");
    for (const shell of COMPLETION_SHELLS) {
      const script = generateCompletionScript(spec, shell);
      expect(hasCompletionMarker(script)).toBe(true);
      expect(parseCompletionMarkerVersion(script)).toBe("1.16.0");
      expect(script).toContain("ai-i18n-tools");
      expect(scriptInvokesCompleteHelper(script)).toBe(false);
      expect(script).toContain("sync");
    }
  });
});

describe("completion refresh", () => {
  it("rewrites a marked stale file and leaves unmarked files alone", () => {
    const home = tempDir();
    const cacheDir = path.join(home, "cache");
    const bashPath = defaultCompletionPath("bash", { homeDir: home, env: {}, platform: "linux" });
    expect(bashPath).toBeTruthy();
    fs.mkdirSync(path.dirname(bashPath!), { recursive: true });
    fs.writeFileSync(bashPath!, "# ai-i18n-tools completion 1.15.0\nold\n");
    const custom = path.join(home, "custom-complete.bash");
    fs.writeFileSync(custom, "# hand written\n");

    const spec = buildCompletionSpec(sampleProgram(), "1.16.0");
    const result = refreshInstalledCompletions({
      spec,
      homeDir: home,
      env: {},
      platform: "linux",
      cacheDir,
      force: true,
    });
    expect(result.rewritten).toContain(bashPath);
    expect(fs.readFileSync(bashPath!, "utf8")).toContain("ai-i18n-tools completion 1.16.0");
    expect(fs.readFileSync(custom, "utf8")).toBe("# hand written\n");
  });

  it("does not create completion files when none exist", () => {
    const home = tempDir();
    const spec = buildCompletionSpec(sampleProgram(), "1.16.0");
    const result = refreshInstalledCompletions({
      spec,
      homeDir: home,
      env: {},
      platform: "linux",
      cacheDir: path.join(home, "cache"),
      force: true,
    });
    expect(result.rewritten).toEqual([]);
    expect(
      fs.existsSync(defaultCompletionPath("bash", { homeDir: home, env: {}, platform: "linux" })!)
    ).toBe(false);
  });

  it("skips a file whose stamp already matches the current version", () => {
    const home = tempDir();
    const spec = buildCompletionSpec(sampleProgram(), "1.16.0");
    const bashPath = installCompletionScript({
      spec,
      shell: "bash",
      homeDir: home,
      env: {},
      platform: "linux",
      cacheDir: path.join(home, "cache"),
    });
    const before = fs.readFileSync(bashPath, "utf8");
    const result = refreshInstalledCompletions({
      spec,
      homeDir: home,
      env: {},
      platform: "linux",
      cacheDir: path.join(home, "cache"),
    });
    expect(result.rewritten).toEqual([]);
    expect(fs.readFileSync(bashPath, "utf8")).toBe(before);
  });
});

describe("bash completion smoke", () => {
  it("completes a command prefix without starting a helper process", () => {
    const bash = spawnSync("bash", ["-c", "command -v bash"], { encoding: "utf8" });
    if (bash.status !== 0) {
      return;
    }
    const spec = buildCompletionSpec(sampleProgram(), "1.16.0");
    const script = generateCompletionScript(spec, "bash");
    const dir = tempDir();
    const file = path.join(dir, "ai-i18n-tools.bash");
    fs.writeFileSync(file, script);
    const result = spawnSync(
      "bash",
      [
        "-c",
        `source ${JSON.stringify(file)}; COMP_WORDS=(ai-i18n-tools sy); COMP_CWORD=1; _ai_i18n_tools; printf '%s\\n' "\${COMPREPLY[@]}"`,
      ],
      { encoding: "utf8" }
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("sync");
  });
});
