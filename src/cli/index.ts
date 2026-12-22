#!/usr/bin/env node
import { Command, InvalidArgumentError, type Help } from "commander";
import {
  SYNC_FORWARDS_FORCE_TO_UI,
  dualNegativeCliOptionSet,
  negatedCliOptionSet,
} from "./negated-cli-flag.js";

// node:sqlite emits an ExperimentalWarning on every startup even on Node 24+.
// The module is unflagged but not yet formally stable (nodejs/node#57445).
// Node.js installs its own 'warning' listener during bootstrap that writes to
// stderr unconditionally, so we must replace it rather than just add to it.
process.removeAllListeners("warning");
process.on("warning", (w) => {
  if (w.name === "ExperimentalWarning" && w.message.includes("SQLite")) return;
  process.stderr.write(`${w.name}: ${w.message}\n`);
});
import fs from "fs";
import path from "path";
import http from "http";
import { fileURLToPath } from "node:url";
import { exec, execFile } from "node:child_process";
import chalk from "chalk";
import {
  assertPresetInitProvider,
  DEFAULT_CONFIG_FILENAME,
  initConfigTemplates,
  listPresetInitProviderKeys,
  writeInitConfigFile,
  toDocTranslateConfig,
} from "../core/config.js";
import {
  collectUiTargetLocales,
  configHasUiWork,
  configHasJsonWork,
  effectiveUiManifestRel,
  effectiveUiTargetLocales,
  formatUiBlockLabel,
  resolveLocalesForUiBlock,
  selectUiBlocks,
} from "../core/ui-blocks.js";
import { scaffoldVitepressInitFiles } from "./vitepress-init-scaffold.js";
import {
  pythonScaffoldOptionsForTemplate,
  renderPythonI18nHelper,
} from "./python-init-scaffold.js";
import {
  discoverDotnetNamespace,
  dotnetResourceBaseName,
  localeStampsFor,
  renderDotnetI18nHelper,
  renderDotnetResxHelper,
} from "./dotnet-init-scaffold.js";
import { documentationFileTrackingKey } from "../core/doc-file-tracking.js";
import {
  pluralReferenceFormsFromRow,
  translationValuePlaceholderMessages,
} from "../core/ui-placeholder-audit.js";
import { resolveCacheTrackingKeyToAbs } from "../core/cache-tracking-keys.js";
import {
  getConfiguredCacheLocales,
  getDocumentationTargetLocaleCodes,
  getJsonTargetLocaleCodes,
  resolveLocalesForDocumentation,
  resolveLocalesForSvg,
} from "../core/ui-languages.js";
import { jsonBlockFileTrackingKey } from "../core/doc-file-tracking.js";
import { resolveContentPathEntries } from "../core/resolve-content-paths.js";
import { expandJsonBlockOutputPath, runTranslateJson } from "./translate-json-run.js";
import {
  loadConfigOrExit,
  loadDotenvForConfig,
  readConfigFlagFromArgv,
  warnDotenvLoaded,
  resolveConfigFileLocation,
  resolveStringsJsonPath,
  hashFileContent,
  resolveTranslatedOutputPath,
  writeAtomicUtf8,
} from "./helpers.js";
import { normalizeLocale } from "../core/config.js";
import {
  resolveActiveProvider,
  resolveApiKey,
  resolveProviderSettings,
} from "../core/llm-providers.js";
import { collectFilesByExtension, collectFilesRelativeToRoot } from "./file-utils.js";
import { filterFumadocsDotMarkdownSources } from "../core/fumadocs-dot-source-filter.js";
import { loadTranslateIgnore, isIgnored } from "../utils/ignore-parser.js";
import { runExtract } from "./extract-strings.js";
import { runMarkHtml } from "./mark-html.js";
import { runMigrateIntlayer } from "./migrate-intlayer.js";
import { runTranslateIntlayer } from "./translate-intlayer.js";
import { runMigratePythonI18n } from "./migrate-python-i18n.js";
import { runMigrateDotnetI18n } from "./migrate-dotnet-i18n.js";
import {
  runTranslate,
  shouldRunJson,
  type TranslateRunOptions,
  matchesPathFilter,
  normalizePathFilterForProjectRoot,
  jsonFileProjectRelativePath,
  augmentMarkdownFilesFromPathFilter,
  augmentAstroFilesFromPathFilter,
  augmentHtmlFilesFromPathFilter,
} from "./doc-translate.js";
import {
  accumulateTranslateTotals,
  emptyTranslateTotals,
  printOverallTranslationRunSummary,
  type TranslateTotalsSink,
  type TranslationPipelineSummary,
  type TranslationSummaryOutcome,
} from "./translate-summary.js";
import { printSyncRunHeader } from "./sync-run-header.js";
import { prepareTranslationModelsForRun } from "./openrouter-catalog-model-filter.js";
import {
  filterGeneratedHtmlOutputs,
  htmlOutputLocales,
  overlappingHtmlSources,
} from "../core/html-source-filter.js";
import { runTranslateSvg } from "./translate-svg.js";
import { runTranslateUI } from "./translate-ui-strings.js";
import { runProofreadUI } from "./proofread-ui.js";
import { runCheckMarkdown } from "./check-markdown.js";
import {
  collectProjectGlossaryReviewSummary,
  runGlossaryReviewAck,
  runGlossaryReviewAttach,
  runGlossaryReviewAudit,
  runGlossaryReviewCheck,
  runGlossaryReviewFix,
  runGlossaryReviewPrune,
  runGlossaryReviewReport,
  runGlossaryReviewUndo,
} from "./glossary-review.js";
import type { GlossaryReviewRunItem } from "../glossary/glossary-review-service.js";
import { runExportUIXliff } from "./export-ui-xliff.js";
import {
  logGenerateUiLanguagesWarnings,
  resolveDefaultUiLanguagesMasterPath,
  runGenerateUiLanguages,
} from "./generate-ui-languages.js";
import { TranslationCache } from "../core/cache.js";
import { collectProviderPricing } from "../core/usage-stats.js";
import { setupLogOutput } from "./log-output.js";
import { installTrailingBlankLine } from "./trailing-blank-line.js";
import { printDetail, printHeading, printRunHeader, printWarn } from "./format.js";
import { logPhaseDetail } from "./progress-display.js";
import {
  getProgressSession,
  parseProgressMode,
  startProgressSession,
  stopProgressSession,
  type ProgressModeRequest,
} from "./progress-display.js";
import { stripAnsi } from "../utils/logger.js";
import { displayWidth } from "../utils/table.js";
import {
  availableUiLanguagesHelpNotice,
  formatAvailableUiLanguagesInline,
  initUiI18nFromEnvironment,
  t,
  uiLocaleDirection,
  loadUiBundle,
  getUiLocale,
  withAvailableUiLanguagesOnMissingUiLang,
} from "../i18n/index.js";
import {
  createRunInterruptScope,
  exitIfRunInterrupted,
  isRunInterruptedError,
} from "../utils/run-interrupt.js";
import {
  createTranslationDashboardApp,
  createDashboardStaticMiddleware,
  resolveDashboardAppStaticDir,
} from "../server/translation-dashboard.js";
import { pluralTranslatedLocaleHasContent } from "../core/plural-forms.js";
import { bundledMasterAvailable, isRunningInSea } from "../core/sea-assets.js";
import { isPluralStringsEntry, type I18nConfig } from "../core/types.js";
import { BUILD_TIMESTAMP_ISO, PACKAGE_VERSION } from "../build-info.generated.js";
import { checkForUpdate, updateCheckDisabled, type UpdateInfo } from "../core/update-check.js";
import { computeProjectStats, uiModelShareDenominator } from "../core/project-stats.js";
import { parseSlugStyle, resolvePymdownOptions, runWriteHeadingIds } from "./write-heading-ids.js";
import { runCheckModels } from "./check-models.js";
import { DOCTOR_EXIT_ERROR, runDoctor } from "./doctor.js";
import { runUpgrade } from "./upgrade.js";
import { ensureProjectGitignore } from "./project-gitignore.js";
import { runListModels } from "./list-models.js";
import { parseSuggestLocales, runSuggestModels } from "./suggest-models.js";
import { runBenchModels } from "./bench-models.js";
import { runListLanguages } from "./list-languages.js";
import { runCleanTemp } from "./clean-temp.js";
import { runPurgeLocale } from "./purge-locale.js";
import { runUsage } from "./usage.js";
import {
  maybeRefreshCompletionsOnStartup,
  runCompletionsInstall,
  runCompletionsPrint,
  runCompletionsRefresh,
} from "./completions/index.js";

function openBrowser(url: string): void {
  const onErr = (err: Error | null) => {
    if (err)
      console.warn(t("[dashboard] Failed to open browser: {{error}}", { error: err.message }));
  };
  if (process.platform === "darwin") {
    execFile("open", [url], onErr);
  } else if (process.platform === "win32") {
    execFile("cmd", ["/c", "start", "", url], { windowsHide: true }, onErr);
  } else {
    const browser = process.env.BROWSER;
    if (browser) {
      exec(`${browser} ${JSON.stringify(url)}`, onErr);
    } else {
      execFile("xdg-open", [url], onErr);
    }
  }
}

/** Default for `dashboard --port`. Avoids common Windows TCP excluded ranges (e.g. Hyper-V 8705–8804). */
const DEFAULT_DASHBOARD_PORT = 8675;

function listenTranslationDashboardServer(
  server: http.Server,
  requestedPort: number,
  onListening: (actualPort: number) => void
): void {
  const maxPort = Math.min(requestedPort + 999, 65535);
  let current = requestedPort;

  const attempt = (): void => {
    server.removeAllListeners("error");
    /** Avoid stacking `listening` callbacks when retrying after `listen()` fails (e.g. `EADDRINUSE`). */
    server.removeAllListeners("listening");
    server.once("error", (err: NodeJS.ErrnoException) => {
      const retryable =
        err.code === "EADDRINUSE" ||
        err.code === "EACCES" ||
        err.code === "EPERM" ||
        err.code === "EADDRNOTAVAIL";
      if (retryable && current < maxPort) {
        current += 1;
        attempt();
      } else {
        console.error(
          chalk.red(
            t("[dashboard] Failed to bind (port {{port}}): {{error}}", {
              port: current,
              error: err.message,
            })
          )
        );
        process.exit(1);
      }
    });
    server.listen(current, "127.0.0.1", () => {
      server.removeAllListeners("error");
      onListening(current);
    });
  };
  attempt();
}

const version = PACKAGE_VERSION || "0.0.0";

function formatVersionOutput(): string {
  const build = BUILD_TIMESTAMP_ISO.trim() !== "" ? BUILD_TIMESTAMP_ISO.trim() : "unknown";
  return `${version} - ${build}`;
}

// When no provider API key is set, read `.env` / `.env.local` beside the config before the UI
// locale is chosen, so `AI_I18N_LANG` from those files can localize help text. A key already in
// the environment skips the files. The warning is printed after locale init.
const dotenvLoaded = loadDotenvForConfig(
  readConfigFlagFromArgv(process.argv.slice(2)),
  process.cwd()
);

// Resolve the tool's own UI locale before building the program, so that command/option help text
// (constructed at module load) and all subsequent output are localized. Config `uiLanguage` is
// applied later, once a command loads its config (see loadConfigOrExit), without disturbing the
// higher-priority --ui-lang flag / AI_I18N_LANG env var.
initUiI18nFromEnvironment();
warnDotenvLoaded(dotenvLoaded);

/** Plain entries store `translated[locale]` as a string; plural entries store per-CLDR-form maps. */
function uiStringsEntryTranslatedForLocale(entry: unknown, locale: string): boolean {
  if (entry === null || typeof entry !== "object") {
    return false;
  }
  const translated = (entry as { translated?: Record<string, unknown> }).translated;
  const value = translated?.[locale];
  if (value === undefined) {
    return false;
  }
  if (isPluralStringsEntry(entry as never)) {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return false;
    }
    return pluralTranslatedLocaleHasContent(value as Record<string, unknown>, locale);
  }
  return typeof value === "string" && value.trim().length > 0;
}

function filterIgnored(files: string[], cwd: string): string[] {
  const ig = loadTranslateIgnore(".translate-ignore", cwd);
  return files.filter((f) => !isIgnored(ig, path.join(cwd, f), cwd));
}

/** Visible terminal-column width of a (possibly ANSI-colored) string. */
function visWidth(s: string): number {
  return displayWidth(stripAnsi(s));
}

/** When set, keep only markdown/JSON files that fall under the project-root-relative path filter. */
function filterDocumentationFilesByPathFilter(
  projectRoot: string,
  jsonAbsRoot: string,
  md: string[],
  jsonFiles: string[],
  astro: string[],
  html: string[],
  pathFilter: string | undefined
): { markdown: string[]; json: string[]; astro: string[]; html: string[] } {
  if (!pathFilter?.trim()) {
    return { markdown: md, json: jsonFiles, astro, html };
  }
  return {
    markdown: md.filter((r) => matchesPathFilter(r, pathFilter)),
    json: jsonFiles.filter((r) =>
      matchesPathFilter(jsonFileProjectRelativePath(projectRoot, jsonAbsRoot, r), pathFilter)
    ),
    astro: astro.filter((r) => matchesPathFilter(r, pathFilter)),
    html: html.filter((r) => matchesPathFilter(r, pathFilter)),
  };
}

function discoverDocumentationHtml(
  projectRoot: string,
  config: I18nConfig,
  block: I18nConfig["docs"][number],
  blockIndex: number,
  pathFilter: string | undefined
): string[] {
  const locales = htmlOutputLocales(config.sourceLocale, config.targetLocales);
  const outputDirs = config.docs.map((entry) => entry.outputDir);
  const discovered = filterGeneratedHtmlOutputs(
    filterIgnored(
      collectFilesByExtension(block.contentPaths, [".html", ".htm"], projectRoot),
      projectRoot
    ),
    outputDirs,
    locales
  );
  const { html, warnings } = augmentHtmlFilesFromPathFilter(
    projectRoot,
    pathFilter,
    blockIndex,
    config.docs,
    discovered
  );
  for (const warning of warnings) {
    console.warn(chalk.yellow(`Warning: ${warning}`));
  }
  const htmlFiles = filterGeneratedHtmlOutputs(html, outputDirs, locales);
  const uiHtml = filterGeneratedHtmlOutputs(
    collectFilesByExtension(
      config.ui.flatMap((block) => block.sourceRoots),
      [".html", ".htm"],
      projectRoot
    ),
    outputDirs,
    locales
  );
  for (const rel of overlappingHtmlSources(uiHtml, htmlFiles)) {
    console.warn(
      chalk.yellow(
        t(
          "Warning: {{path}} is both a UI HTML source and a documentation HTML page. Catalog markers and document translation will both apply.",
          { path: rel }
        )
      )
    );
  }
  return htmlFiles;
}

function warnAndAugmentMarkdownForExplicitPath(
  projectRoot: string,
  pathFilter: string | undefined,
  blockIndex: number,
  config: I18nConfig,
  markdownDiscovered: string[]
): string[] {
  const { markdown, warnings } = augmentMarkdownFilesFromPathFilter(
    projectRoot,
    pathFilter,
    blockIndex,
    config.docs,
    markdownDiscovered
  );
  for (const w of warnings) {
    console.warn(chalk.yellow(`Warning: ${w}`));
  }
  return markdown;
}

function warnAndAugmentAstroForExplicitPath(
  projectRoot: string,
  pathFilter: string | undefined,
  blockIndex: number,
  config: I18nConfig,
  astroDiscovered: string[]
): string[] {
  const { astro, warnings } = augmentAstroFilesFromPathFilter(
    projectRoot,
    pathFilter,
    blockIndex,
    config.docs,
    astroDiscovered
  );
  for (const w of warnings) {
    console.warn(chalk.yellow(`Warning: ${w}`));
  }
  return astro;
}

function resolveCliPathOrFile(opts: { path?: string; file?: string }): string | undefined {
  const hasP = opts.path !== undefined && String(opts.path).trim() !== "";
  const hasF = opts.file !== undefined && String(opts.file).trim() !== "";
  if (hasP && hasF) {
    throw new Error(t("Use either --path or --file, not both"));
  }
  if (hasP) {
    return String(opts.path).trim();
  }
  if (hasF) {
    return String(opts.file).trim();
  }
  return undefined;
}

/** Warn when `--path` / `--file` was set and the path does not exist (file or directory). */
function warnIfCliPathOrFileNotFound(
  projectRoot: string,
  opts: { path?: string; file?: string }
): void {
  let raw: string | undefined;
  try {
    raw = resolveCliPathOrFile(opts);
  } catch {
    return;
  }
  if (raw === undefined) {
    return;
  }
  const trimmed = String(raw).trim();
  const resolved = path.isAbsolute(trimmed)
    ? path.normalize(trimmed)
    : path.resolve(projectRoot, trimmed);
  if (!fs.existsSync(resolved)) {
    console.warn(chalk.yellow(t("Warning: path/file does not exist: {{path}}", { path: trimmed })));
  }
}

function withConfig(cmd: Command): {
  configFlag: string | undefined;
  cwd: string;
  providerOverride: string | undefined;
} {
  const o = cmd.optsWithGlobals() as { config?: string; provider?: string };
  const provider = o.provider?.trim();
  return {
    configFlag: o.config,
    cwd: process.cwd(),
    providerOverride: provider && provider.length > 0 ? provider : undefined,
  };
}

/** Commander default order puts global options after command options; list globals first. */
function formatCliHelp(cmd: Command, helper: Help): string {
  const termWidth = helper.padWidth(cmd, helper);
  const helpWidth = helper.helpWidth ?? 80;

  const formatLine = (term: string, description: string): string =>
    helper.formatItem(term, termWidth, description, helper);

  let output: string[] = [
    `${helper.styleTitle(t("Usage:"))} ${helper.styleUsage(helper.commandUsage(cmd))}`,
    "",
  ];

  const commandDescription = t(helper.commandDescription(cmd));
  if (commandDescription.length > 0) {
    output = output.concat([
      helper.boxWrap(helper.styleCommandDescription(commandDescription), helpWidth),
      "",
    ]);
  }

  const argumentList = helper
    .visibleArguments(cmd)
    .map((argument) =>
      formatLine(
        helper.styleArgumentTerm(helper.argumentTerm(argument)),
        helper.styleArgumentDescription(t(helper.argumentDescription(argument)))
      )
    );
  output = output.concat(helper.formatItemList(t("Arguments:"), argumentList, helper));

  if (helper.showGlobalOptions) {
    const globalOptionList = helper
      .visibleGlobalOptions(cmd)
      .map((option) =>
        formatLine(
          helper.styleOptionTerm(helper.optionTerm(option)),
          helper.styleOptionDescription(t(helper.optionDescription(option)))
        )
      );
    output = output.concat(helper.formatItemList(t("Global Options:"), globalOptionList, helper));
  }

  // Commander's default group headings arrive as plain strings via groupItems; declaring them as
  // t() literals here both registers them for extraction and localizes the default groups. Custom
  // help-group headings still go through t(group) below.
  const DEFAULT_OPTIONS_GROUP = "Options:";
  const DEFAULT_COMMANDS_GROUP = "Commands:";
  const defaultOptionsHeading = t("Options:");
  const defaultCommandsHeading = t("Commands:");

  const optionGroups = helper.groupItems(
    [...cmd.options],
    helper.visibleOptions(cmd),
    (option) => option.helpGroupHeading ?? DEFAULT_OPTIONS_GROUP
  );
  optionGroups.forEach((options, group) => {
    const optionList = options.map((option) =>
      formatLine(
        helper.styleOptionTerm(helper.optionTerm(option)),
        helper.styleOptionDescription(t(helper.optionDescription(option)))
      )
    );
    const heading = group === DEFAULT_OPTIONS_GROUP ? defaultOptionsHeading : t(group);
    output = output.concat(helper.formatItemList(heading, optionList, helper));
  });

  const commandGroups = helper.groupItems(
    [...cmd.commands],
    helper.visibleCommands(cmd),
    (sub) => sub.helpGroup() || DEFAULT_COMMANDS_GROUP
  );
  commandGroups.forEach((commands, group) => {
    const commandList = commands.map((sub) =>
      formatLine(
        helper.styleSubcommandTerm(helper.subcommandTerm(sub)),
        helper.styleSubcommandDescription(t(helper.subcommandDescription(sub)))
      )
    );
    const heading = group === DEFAULT_COMMANDS_GROUP ? defaultCommandsHeading : t(group);
    output = output.concat(helper.formatItemList(heading, commandList, helper));
  });

  return output.join("\n");
}

/** Appended after the root command list (`ai-i18n-tools --help`). */
// Surrounding newlines stay outside t(); the extractor trims catalog keys, so a leading/trailing
// blank line in the argument would not match the trimmed key at runtime.
const ROOT_CLI_HELP_AFTER = `\n${t(`More detail:
  ai-i18n-tools <command> --help          all options for that command
  ai-i18n-tools help <command>            same output

Target locales (-l / --locale):
  translate-docs, translate-svg, translate-ui, sync, sync-ui, and export-ui-xliff accept
  -l, --locale <codes> with comma-separated BCP-47 codes (e.g. de,fr,pt-BR).
  When omitted, defaults come from config and ui-languages.json (see docs).

  proofread-ui uses -l, --locale <code> for a single source locale to review.

Related globals (every command): -c/--config, -v/--verbose, -P/--provider, -w/--write-logs, --progress, --debug-failed.

Provider override (-P / --provider):
  On translation commands, selects the active LLM provider for this run, overriding the config
  "provider" key. The name must be configured under "providers" (e.g. -P openai).
  On init, -P / --provider is required and selects which built-in preset to scaffold.`)}\n\n${availableUiLanguagesHelpNotice()}\n`;

const program = new Command();

program
  .name("ai-i18n-tools")
  .description(
    t(
      "AI internationalization for JS/TS, Python, and .NET apps, websites, docs, READMEs, JSON, and SVG (v{{version}})",
      {
        version,
      }
    )
  )
  .version(formatVersionOutput(), "-V, --version", t("show the version number"))
  .option("-c, --config <path>", t("Config file path"), DEFAULT_CONFIG_FILENAME)
  .option("-v, --verbose", t("Verbose logging"), false)
  .option(
    "-P, --provider <name>",
    t(
      "Active LLM provider (overrides the config `provider` key; must be configured under `providers`)"
    )
  )
  .option(
    "-w, --write-logs [path]",
    t("Tee console output to a .log file (default path: under cacheDir)")
  )
  .option("--progress <mode>", t("Progress display: auto, tty, or plain (default: auto)"))
  .option(
    "--debug-failed",
    t(
      "Write detailed FAILED-TRANSLATION logs under cacheDir for each discarded translation-check (wrong script, parse, or quality), including fallbacks — not only when every model fails (UI, docs, JSON, SVG). Provider API errors print on the console instead."
    ),
    false
  )
  .option(
    "-L, --ui-lang <code>",
    `${t(
      "Language for this tool's own UI/logs (BCP-47, e.g. es, pt-BR). Overrides AI_I18N_LANG and config uiLanguage."
    )} ${t("Available languages for -L / --ui-lang:")} ${formatAvailableUiLanguagesInline()}.`
  )
  // Register Commander's built-in help text as a catalog key so it (and every subcommand's -h, plus
  // the `help` command) is localized via the render-time t() in formatCliHelp.
  .helpOption("-h, --help", t("display help for command"));

program.configureHelp({
  showGlobalOptions: true,
  formatHelp: formatCliHelp,
});

// Registered before subcommands so they inherit the handler. A bare `-L` / `--ui-lang` otherwise
// stops in Commander with "argument missing" and never lists the codes the flag accepts.
program.configureOutput({
  outputError(str, write) {
    write(withAvailableUiLanguagesOnMissingUiLang(str));
  },
});

/** `upgrade` and `doctor` report the release themselves; the dashboard shows it in its header. */
const UPDATE_NOTICE_SKIPPED_COMMANDS = new Set([
  "upgrade",
  "doctor",
  "dashboard",
  "completions",
  "completion",
]);

function topLevelCommandName(cmd: Command): string {
  let current = cmd;
  while (current.parent?.parent) {
    current = current.parent;
  }
  return current.name();
}
/** How long a finished command waits for an uncached GitHub request before exiting without it. */
const UPDATE_NOTICE_WAIT_MS = 1_500;

let pendingUpdateCheck: {
  promise: Promise<UpdateInfo | null>;
  controller: AbortController;
} | null = null;

program.hook("preAction", (_root, actionCommand) => {
  const commandName = topLevelCommandName(actionCommand);
  maybeRefreshCompletionsOnStartup(program, commandName);
  if (
    pendingUpdateCheck ||
    !PACKAGE_VERSION ||
    UPDATE_NOTICE_SKIPPED_COMMANDS.has(commandName) ||
    process.stderr.isTTY !== true ||
    updateCheckDisabled()
  ) {
    return;
  }
  const controller = new AbortController();
  pendingUpdateCheck = {
    controller,
    promise: checkForUpdate({ currentVersion: PACKAGE_VERSION, signal: controller.signal }),
  };
});

program.hook("postAction", async () => {
  const pending = pendingUpdateCheck;
  if (!pending) {
    return;
  }
  pendingUpdateCheck = null;
  let timer: NodeJS.Timeout | undefined;
  const update = await Promise.race([
    pending.promise,
    new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), UPDATE_NOTICE_WAIT_MS);
    }),
  ]);
  clearTimeout(timer);
  pending.controller.abort();
  if (update) {
    console.error(
      chalk.yellow(
        t('Update available: {{current}} → {{latest}}. Run "ai-i18n-tools upgrade" to update.', {
          current: update.current,
          latest: update.latest,
        })
      )
    );
  }
});

program
  .command("version")
  .description(t("Show version and build time"))
  .action(() => {
    console.log(formatVersionOutput());
  });

program
  .command("upgrade")
  .description(t("Upgrade this install to the latest published version"))
  .option("-y, --yes", t("Skip the confirmation prompt"), false)
  .action(async (opts: { yes?: boolean }) => {
    try {
      process.exitCode = await runUpgrade({
        cwd: process.cwd(),
        scriptPath: process.argv[1] ?? process.execPath,
        sea: isRunningInSea(),
        execPath: process.execPath,
        platform: process.platform,
        arch: process.arch,
        installedVersion: PACKAGE_VERSION || "0.0.0",
        yes: opts.yes === true,
        stdinIsTTY: process.stdin.isTTY === true,
        ...(process.env.npm_config_user_agent !== undefined
          ? { userAgent: process.env.npm_config_user_agent }
          : {}),
      });
    } catch (e) {
      console.error(chalk.red(e instanceof Error ? e.message : String(e)));
      process.exitCode = 1;
    }
  })
  .addHelpText(
    "after",
    `\n${t(`Examples:
  ai-i18n-tools upgrade
  ai-i18n-tools upgrade --yes`)}\n`
  );

program
  .command("doctor")
  .description(
    t("Check that configuration, paths, providers, and the environment are ready to translate")
  )
  .option("--local", t("Skip the provider catalog and the GitHub release check"), false)
  .option("--strict", t("Exit with an error when any check warns"), false)
  .option("--json", t("Print the report as JSON"), false)
  .option(
    "--fix-gitignore",
    t(
      "Add missing .gitignore lines and replace a cache-directory ignore so cache.db stays tracked"
    ),
    false
  )
  .action(
    async (
      opts: { local?: boolean; strict?: boolean; json?: boolean; fixGitignore?: boolean },
      cmd: Command
    ) => {
      const { configFlag, cwd, providerOverride } = withConfig(cmd);
      try {
        const { exitCode } = await runDoctor({
          configFlag,
          cwd,
          providerOverride,
          local: opts.local === true,
          strict: opts.strict === true,
          json: opts.json === true,
          fixGitignore: opts.fixGitignore === true,
          dotenvLoaded,
          sea: isRunningInSea(),
          execPath: process.execPath,
          argv1: process.argv[1] ?? process.execPath,
        });
        process.exitCode = exitCode;
      } catch (e) {
        console.error(chalk.red(e instanceof Error ? e.message : String(e)));
        process.exitCode = DOCTOR_EXIT_ERROR;
      }
    }
  )
  .addHelpText(
    "after",
    `\n${t(`Examples:
  ai-i18n-tools doctor
  ai-i18n-tools doctor --local
  ai-i18n-tools doctor --strict
  ai-i18n-tools doctor --json
  ai-i18n-tools doctor --fix-gitignore`)}\n`
  );

program
  .command("check-models")
  .description(
    t(
      "Verify configured model ids against the active provider's catalog and print input/output pricing (USD per 1M tokens). For OpenRouter, also reject an id that no provider serves"
    )
  )
  .option(
    "--refresh",
    t("Check OpenRouter providers again instead of using the 6-hour cache"),
    false
  )
  .action(async (opts: { refresh?: boolean }, cmd: Command) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    try {
      const { exitCode } = await runCheckModels(config, projectRoot, {
        refresh: opts.refresh === true,
      });
      process.exitCode = exitCode;
    } catch {
      process.exitCode = 1;
    }
  })
  .addHelpText(
    "after",
    `\n${t(`Examples:
  ai-i18n-tools check-models
  ai-i18n-tools check-models --refresh`)}\n`
  );

program
  .command("list-models")
  .description(
    t(
      "List the models advertised by the active provider's OpenAI-compatible `GET /models` endpoint (active provider follows the config `provider` key; override with -P/--provider). Shows input/output pricing (USD per 1M tokens) when the provider returns it. For OpenRouter, omits an id that no provider serves"
    )
  )
  .option(
    "--refresh",
    t("Check OpenRouter providers again instead of using the 6-hour cache"),
    false
  )
  .action(async (opts: { refresh?: boolean }, cmd: Command) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    try {
      const { exitCode } = await runListModels(config, projectRoot, {
        refresh: opts.refresh === true,
      });
      process.exitCode = exitCode;
    } catch {
      process.exitCode = 1;
    }
  })
  .addHelpText(
    "after",
    `\n${t(`Examples:
  ai-i18n-tools list-models
  ai-i18n-tools list-models --refresh
  ai-i18n-tools -P openai list-models`)}\n`
  );

program
  .command("suggest-models")
  .description(
    t(
      "Rank the active provider's chat models by translation quality or price and optionally write the top ids to translationModels. --locales ranks each target language and can write localeModels. For OpenRouter, skips an id that no provider serves"
    )
  )
  .option(
    "--quality",
    t("Rank by translation quality: languagebench ChrF and Arena Score (default)"),
    false
  )
  .option(
    "--price",
    t("List the cheapest models on the quality-price frontier first, keeping a quality floor"),
    false
  )
  .option(
    "--top <n>",
    t("How many models to show, print, and apply. Defaults to 8, or 3 with --locales")
  )
  .option(
    "--locales <list>",
    t(
      "Comma-separated target locales. Rank each by into-language ChrF and, with --apply, write localeModels"
    )
  )
  .option(
    "--json",
    t(
      "Write a translationModels or localeModels JSON fragment to stdout (the table goes to stderr)"
    ),
    false
  )
  .option(
    "--apply",
    t(
      "Replace translationModels, or upsert localeModels when --locales is set, with the suggested ids"
    ),
    false
  )
  .option(
    "--list",
    t("Print the score table for the configured translationModels instead of the top suggestions"),
    false
  )
  .option(
    "--max-price <usd>",
    t(
      "Keep models whose blended price, (3 x input + output) / 4 USD per 1M tokens, is at most this many USD"
    )
  )
  .option(
    "--max-output <usd>",
    t("Keep models whose output price, USD per 1M tokens, is at most this many USD")
  )
  .option(
    "--min-delta <points>",
    t(
      "Keep a model only when its index differs by at least this many points from the previous kept model"
    )
  )
  .option(
    "--refresh",
    t(
      "Redownload languagebench, Arena, and models.dev instead of using the 7-day cache, and check OpenRouter providers again instead of using the 6-hour cache"
    ),
    false
  )
  .action(
    async (
      opts: {
        quality?: boolean;
        price?: boolean;
        top?: string;
        locales?: string;
        json?: boolean;
        apply?: boolean;
        refresh?: boolean;
        list?: boolean;
        maxPrice?: string;
        maxOutput?: string;
        minDelta?: string;
      },
      cmd: Command
    ) => {
      const { configFlag, cwd, providerOverride } = withConfig(cmd);
      const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
      let configPath: string;
      try {
        configPath = resolveConfigFileLocation(configFlag, cwd);
      } catch (e) {
        console.error(chalk.red(e instanceof Error ? e.message : String(e)));
        process.exitCode = 1;
        return;
      }
      const maxPrice = opts.maxPrice === undefined ? undefined : Number(opts.maxPrice);
      const maxOutput = opts.maxOutput === undefined ? undefined : Number(opts.maxOutput);
      const minDelta = opts.minDelta === undefined ? undefined : Number(opts.minDelta);
      let locales: string[] | undefined;
      if (opts.locales !== undefined) {
        const parsed = parseSuggestLocales(opts.locales);
        if (parsed.ok === false) {
          console.error(chalk.red(parsed.error));
          process.exitCode = 1;
          return;
        }
        locales = parsed.locales;
      }
      const top = opts.top === undefined ? undefined : Number(opts.top);
      try {
        const { exitCode } = await runSuggestModels(config, projectRoot, configPath, {
          quality: opts.quality === true,
          price: opts.price === true,
          ...(top !== undefined ? { top } : {}),
          json: opts.json === true,
          apply: opts.apply === true,
          refresh: opts.refresh === true,
          list: opts.list === true,
          ...(locales ? { locales } : {}),
          ...(maxPrice !== undefined ? { maxPrice } : {}),
          ...(maxOutput !== undefined ? { maxOutput } : {}),
          ...(minDelta !== undefined ? { minDelta } : {}),
        });
        process.exitCode = exitCode;
      } catch (e) {
        console.error(chalk.red(e instanceof Error ? e.message : String(e)));
        process.exitCode = 1;
      }
    }
  )
  .addHelpText(
    "after",
    `\n${t(`Examples:
  ai-i18n-tools suggest-models
  ai-i18n-tools suggest-models --price --top 8 --json
  ai-i18n-tools suggest-models --quality --apply
  ai-i18n-tools suggest-models --locales hi,zh-Hans --apply
  ai-i18n-tools suggest-models --list
  ai-i18n-tools suggest-models --max-price 2 --max-output 10 --min-delta 2
  ai-i18n-tools suggest-models --refresh`)}\n`
  );

program
  .command("bench-models")
  .description(
    t(
      "Benchmark each configured translation model by translating a sample in isolation (no fallback). Prints model id, input/output tokens, wall-clock time, and USD cost"
    )
  )
  .option(
    "--model <ids>",
    t(
      "Model ids to benchmark, comma-separated (default: all configured model ids from translationModels, uiModels, and localeModels)"
    )
  )
  .option("--text <text>", t("Inline sample text to translate (overrides --file and the default)"))
  .option("--file <path>", t("Read the sample text from a file (project-relative or absolute)"))
  .option("--source <locale>", t("Source locale (default: config sourceLocale)"))
  .option(
    "--target <locale>",
    t("Target locale (default: first configured documentation target locale)")
  )
  .action(async (_opts, cmd: Command) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const o = cmd.opts() as {
      model?: string;
      text?: string;
      file?: string;
      source?: string;
      target?: string;
    };
    try {
      const { exitCode } = await runBenchModels(config, projectRoot, {
        models: o.model ? o.model.split(",") : undefined,
        text: o.text,
        file: o.file,
        source: o.source,
        target: o.target,
      });
      process.exitCode = exitCode;
    } catch {
      process.exitCode = 1;
    }
  })
  .addHelpText(
    "after",
    `\n${t(`Examples:
  ai-i18n-tools bench-models
  ai-i18n-tools bench-models --target fr-FR
  ai-i18n-tools bench-models --model openai/gpt-5.3-codex,google/gemini-3-flash-preview
  ai-i18n-tools bench-models --file docs/intro.md --target de-DE`)}\n`
  );

program
  .command("list-languages")
  .description(
    t(
      "List the bundled UI languages catalog (data/ui-languages-complete.json) formatted for humans; pass an optional SEARCH term to filter by code, native label, English name, or text direction (case-insensitive)"
    )
  )
  .argument("[search]", t("Optional case-insensitive term to filter the catalog entries"))
  .action((search?: string) => {
    const { exitCode } = runListLanguages(search);
    process.exitCode = exitCode;
  })
  .addHelpText(
    "after",
    `\n${t(`Examples:
  ai-i18n-tools list-languages
  ai-i18n-tools list-languages portuguese
  ai-i18n-tools list-languages rtl
  ai-i18n-tools list-languages zh`)}\n`
  );

program
  .command("init")
  .description(t("Write starter ai-i18n-tools JSON config"))
  .usage("-P <provider> [options]")
  .option("-o, --output <path>", t("Config file path"), DEFAULT_CONFIG_FILENAME)
  .option(
    "-t, --template <name>",
    t(
      "ui-markdown | ui-docusaurus | ui-starlight | ui-vitepress | ui-nextra | ui-fumadocs | ui-astro-website | ui-plain-html | ui-json-bundles | docs-plain-html | docs-markdown | ui-python | ui-python-gettext | ui-python-django | ui-python-flask | ui-dotnet | ui-dotnet-resx"
    ),
    "ui-markdown"
  )
  .option("--with-translate-ignore", t("Create a starter .translate-ignore"), false)
  .option(
    "--with-readme",
    t("Also add a README.md translation block (flat output with a language list)"),
    false
  )
  .option(
    "--namespace <name>",
    t("C# namespace written into I18n.cs when the template is ui-dotnet")
  )
  .addHelpText(
    "after",
    `\n${t(
      `Examples:
  ai-i18n-tools init -P openrouter
  ai-i18n-tools init -t ui-docusaurus -P openai
  ai-i18n-tools init -t docs-markdown -P openrouter
  ai-i18n-tools init -t ui-python -P openrouter --with-readme
  ai-i18n-tools init -P cheaperinference --with-translate-ignore

Built-in presets for -P / --provider (required):
  {{presets}}`,
      {
        presets: listPresetInitProviderKeys().join(", "),
      }
    )}\n`
  )
  .action(
    (
      opts: {
        output: string;
        template: string;
        withTranslateIgnore?: boolean;
        withReadme?: boolean;
        namespace?: string;
      },
      cmd: Command
    ) => {
      const { providerOverride } = withConfig(cmd);
      if (!providerOverride) {
        console.error(
          t("init requires -P / --provider <name>. Choose a built-in preset: {{presets}}", {
            presets: listPresetInitProviderKeys().join(", "),
          })
        );
        process.exitCode = 1;
        return;
      }
      const providerKey = providerOverride;
      try {
        assertPresetInitProvider(providerKey);
      } catch (e) {
        console.error(t(e instanceof Error ? e.message : String(e)));
        process.exitCode = 1;
        return;
      }
      const tpl = opts.template.toLowerCase();
      const templateMap: Record<string, keyof typeof initConfigTemplates> = {
        "ui-markdown": "uiMarkdown",
        "ui-docusaurus": "uiDocusaurus",
        "ui-starlight": "uiStarlight",
        "ui-vitepress": "uiVitepress",
        "ui-nextra": "uiNextra",
        "ui-fumadocs": "uiFumadocs",
        "ui-astro-website": "uiAstroWebsite",
        "ui-plain-html": "uiPlainHtml",
        "docs-plain-html": "docsPlainHtml",
        "docs-markdown": "docsMarkdown",
        "ui-json-bundles": "uiJsonBundles",
        "ui-python": "uiPython",
        "ui-python-gettext": "uiPythonGettext",
        "ui-python-django": "uiPythonDjango",
        "ui-python-flask": "uiPythonFlask",
        "ui-dotnet": "uiDotnet",
        "ui-dotnet-resx": "uiDotnetResx",
      };
      const key = templateMap[tpl];
      if (!key) {
        console.error(
          t(
            'Template must be "ui-markdown", "ui-docusaurus", "ui-starlight", "ui-vitepress", "ui-nextra", "ui-fumadocs", "ui-astro-website", "ui-plain-html", "docs-plain-html", "docs-markdown", "ui-json-bundles", "ui-python", "ui-python-gettext", "ui-python-django", "ui-python-flask", "ui-dotnet", or "ui-dotnet-resx".'
          )
        );
        process.exitCode = 1;
        return;
      }
      const written = writeInitConfigFile(opts.output, key, process.cwd(), providerKey, {
        withReadme: opts.withReadme,
      });
      console.log(
        t("Wrote {{path}} ({{template}}, provider: {{provider}})", {
          path: opts.output,
          template: key,
          provider: providerKey,
        })
      );
      if (written.readmeBlockAdded) {
        console.log(t("Added a README.md translation block to {{path}}", { path: opts.output }));
      }
      if (written.hasReadmeBlock) {
        console.log(t("Add this line to README.md so the language list can be filled in:"));
        console.log('<small id="lang-list"></small>');
        if (!fs.existsSync(path.join(process.cwd(), "README.md"))) {
          console.warn(
            t(
              "No README.md in this directory. Create one and add the language-list markers before you translate."
            )
          );
        }
      }
      if (key === "uiVitepress") {
        scaffoldVitepressInitFiles(process.cwd());
      }
      if (tpl === "ui-dotnet-resx") {
        const helperPath = path.join(process.cwd(), "I18nResx.cs");
        if (!fs.existsSync(helperPath)) {
          const namespace = opts.namespace?.trim() || discoverDotnetNamespace(process.cwd());
          const raw = initConfigTemplates.uiDotnetResx();
          const ui = Array.isArray(raw.ui) ? raw.ui[0] : raw.ui;
          const resx =
            ui && typeof ui === "object" && "resx" in ui && ui.resx && typeof ui.resx === "object"
              ? (ui.resx as { outputDir?: string; baseName?: string })
              : {};
          fs.writeFileSync(
            helperPath,
            renderDotnetResxHelper({
              namespace,
              resourceBaseName: dotnetResourceBaseName(
                namespace,
                resx.outputDir ?? "Resources",
                resx.baseName ?? "SharedResource"
              ),
            }),
            "utf8"
          );
          console.log(t("Wrote I18nResx.cs"));
          console.log(
            t(
              "The SDK builds satellite assemblies from Resources/SharedResource.<culture>.resx. ResourceBaseName must match the manifest name."
            )
          );
        }
      }
      if (tpl === "ui-dotnet") {
        const helperPath = path.join(process.cwd(), "I18n.cs");
        if (!fs.existsSync(helperPath)) {
          const raw = initConfigTemplates.uiDotnet();
          const sourceLocale = typeof raw.sourceLocale === "string" ? raw.sourceLocale : "en";
          const targets = Array.isArray(raw.targetLocales)
            ? raw.targetLocales.filter((item): item is string => typeof item === "string")
            : [];
          const namespace = opts.namespace?.trim() || discoverDotnetNamespace(process.cwd());
          fs.writeFileSync(
            helperPath,
            renderDotnetI18nHelper({
              namespace,
              sourceLocale,
              locales: localeStampsFor([sourceLocale, ...targets]),
            }),
            "utf8"
          );
          console.log(t("Wrote I18n.cs"));
          console.log(
            t("Add this item to the .csproj so the locale JSON is embedded in the assembly:")
          );
          console.log('<EmbeddedResource Include="locales/*.json" />');
        }
      }
      if (tpl === "ui-python" || tpl === "ui-python-gettext" || tpl === "ui-python-flask") {
        const helperPath = path.join(process.cwd(), "i18n.py");
        if (!fs.existsSync(helperPath)) {
          fs.writeFileSync(
            helperPath,
            renderPythonI18nHelper(pythonScaffoldOptionsForTemplate(tpl)),
            "utf8"
          );
          console.log(t("Wrote i18n.py"));
        }
      }
      if (opts.withTranslateIgnore) {
        const ignorePath = path.join(process.cwd(), ".translate-ignore");
        if (!fs.existsSync(ignorePath)) {
          fs.writeFileSync(
            ignorePath,
            [
              "node_modules/",
              ".git/",
              "*.min.js",
              "dist/",
              ".venv/",
              "venv/",
              "__pycache__/",
              ".tox/",
              ".nox/",
              ".pytest_cache/",
              ".mypy_cache/",
              ".ruff_cache/",
              "*.pyc",
              "",
            ].join("\n"),
            "utf8"
          );
          console.log(t("Wrote .translate-ignore"));
        }
      }
      const gitignore = ensureProjectGitignore(process.cwd());
      if (gitignore === "created") {
        console.log(t("Wrote .gitignore"));
      } else if (gitignore === "updated") {
        console.log(t("Updated .gitignore"));
      }
    }
  );

program
  .command("write-heading-ids")
  .description(
    t(
      "Insert HTML anchors before ATX headings, or MDX comment ids with --slug-style mdx-comment (doctoc / PyMdown / Azure DevOps / Docusaurus)"
    )
  )
  .option(
    "-p, --path <path>",
    t("Only process files under this path (file or directory); project-relative or absolute")
  )
  .option("-f, --file <path>", t("Same as --path"))
  .option(
    "--slug-style <mode>",
    "github | bitbucket | gitlab | pymdown | azure-devops | mdx-comment",
    "github"
  )
  .option("--pymdown-case <mode>", t("With pymdown: lower | title | none (default: lower)"))
  .option("--pymdown-normalize <mode>", t("With pymdown: nfc | nfd | none (default: nfc)"))
  .option("--pymdown-percent-encode", t("With pymdown: percent-encode slug (default on)"), false)
  .option("--no-pymdown-percent-encode", t("With pymdown: disable percent-encoding"), false)
  .option(
    "--remove",
    t("Remove all heading ids (HTML anchors, classic {#id}, MDX comments) instead of writing them"),
    false
  )
  .option("--dry-run", t("Print files that would change; do not write"), false)
  .action((opts, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const g = cmd.optsWithGlobals() as { verbose?: boolean };
    const o = opts as {
      path?: string;
      file?: string;
      slugStyle?: string;
      pymdownCase?: string;
      pymdownNormalize?: string;
      pymdownPercentEncode?: boolean;
      noPymdownPercentEncode?: boolean;
      dryRun?: boolean;
      remove?: boolean;
    };
    const pathRaw = resolveCliPathOrFile({ path: o.path, file: o.file });
    warnIfCliPathOrFileNotFound(projectRoot, { path: o.path, file: o.file });
    const remove = Boolean(o.remove);
    let slugStyle;
    try {
      slugStyle = parseSlugStyle(o.slugStyle);
    } catch (e) {
      console.error(
        chalk.red(t("Error: {{error}}", { error: e instanceof Error ? e.message : String(e) }))
      );
      process.exit(1);
    }

    const pymdownFlagsUsed =
      o.pymdownCase !== undefined ||
      o.pymdownNormalize !== undefined ||
      o.pymdownPercentEncode ||
      o.noPymdownPercentEncode;

    if (pymdownFlagsUsed && (remove || slugStyle !== "pymdown")) {
      console.error(
        chalk.red(
          remove
            ? t("Error: --pymdown-* options cannot be used with --remove.")
            : t("Error: --pymdown-* options are only valid with --slug-style pymdown.")
        )
      );
      process.exit(1);
    }

    if (o.pymdownPercentEncode && o.noPymdownPercentEncode) {
      console.error(
        chalk.red(
          t("Error: Use either --pymdown-percent-encode or --no-pymdown-percent-encode, not both.")
        )
      );
      process.exit(1);
    }

    let pymdownOpts;
    try {
      pymdownOpts =
        slugStyle === "pymdown"
          ? resolvePymdownOptions({
              pymdownCase: o.pymdownCase,
              pymdownNormalize: o.pymdownNormalize,
              pymdownPercentEncode: o.pymdownPercentEncode,
              noPymdownPercentEncode: o.noPymdownPercentEncode,
            })
          : undefined;
    } catch (e) {
      console.error(
        chalk.red(t("Error: {{error}}", { error: e instanceof Error ? e.message : String(e) }))
      );
      process.exit(1);
    }

    if (!config.docs?.length) {
      console.error(chalk.red(t("Error: [write-heading-ids] config has no docs[] blocks.")));
      process.exit(1);
    }

    // Keeps cached translated segments (keyed by English source hash) in sync with any
    // repositioned/repaired heading id written to a translated file, so a later
    // `sync --force-update` reuses the fixed text instead of resurrecting the stale cached one.
    const cache = o.dryRun
      ? undefined
      : new TranslationCache(path.join(projectRoot, config.cacheDir));
    try {
      const sum = runWriteHeadingIds({
        cwd: projectRoot,
        config,
        pathRaw,
        slugStyle,
        dryRun: Boolean(o.dryRun),
        verbose: Boolean(g.verbose),
        pymdown: pymdownOpts,
        remove,
        cache,
      });
      console.log(
        chalk.green(
          "\n" +
            t("write-heading-ids: {{count}} files updated, {{unchanged}} unchanged", {
              plurals: true,
              count: sum.filesWritten,
              unchanged: sum.filesUnchanged,
            })
        )
      );
      if (sum.translatedFilesWritten + sum.translatedFilesUnchanged > 0) {
        console.log(
          chalk.green(
            t("   Repositioned {{count}} translated files, {{unchanged}} unchanged", {
              plurals: true,
              count: sum.translatedFilesWritten,
              unchanged: sum.translatedFilesUnchanged,
            })
          )
        );
      }
    } catch (e) {
      console.error(
        chalk.red(
          t("Error: [write-heading-ids] {{error}}", {
            error: e instanceof Error ? e.message : String(e),
          })
        )
      );
      process.exit(1);
    } finally {
      cache?.close();
    }
  });

program
  .command("extract")
  .description(
    t(
      "Extract UI strings to strings.json (t(…) / i18n.t(…), optional package.json description, optional ui-languages englishName)"
    )
  )
  .option(
    "--ui-block <selector>",
    t(
      "UI block to run: zero-based index, description, or strings.json path (default: every block with sourceRoots)"
    )
  )
  .action(async (_opts, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const uiBlock = (cmd.opts() as { uiBlock?: string }).uiBlock;
    try {
      const s = runExtract(config, projectRoot, uiBlock);
      console.log(
        chalk.green(
          t("Extracted {{found}} strings ({{added}} new, {{updated}} updated) → {{outPath}}", {
            found: s.found,
            added: s.added,
            updated: s.updated,
            outPath: s.outPath,
          })
        )
      );
    } catch (e) {
      console.error(
        chalk.red(
          t("Error: [extract] {{error}}", { error: e instanceof Error ? e.message : String(e) })
        )
      );
      process.exit(1);
    }
  });

program
  .command("mark-html")
  .description(
    t(
      "Insert bare data-i18n / data-i18n-title / data-i18n-placeholder markers into HTML so source text is written once (extract then captures it). Does not call an LLM."
    )
  )
  .argument("[paths...]", t("Files/dirs/globs to scan (default: .html/.htm under ui.sourceRoots)"))
  .option("--write", t("Apply changes to disk (default: dry run / report only)"), false)
  .action((paths: string[], opts: { write?: boolean }, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const g = cmd.optsWithGlobals() as { verbose?: boolean };
    try {
      const sum = runMarkHtml({
        cwd: projectRoot,
        config,
        paths,
        write: Boolean(opts.write),
        verbose: Boolean(g.verbose),
      });
      const markersClause =
        "(" + t("+{{count}} markers", { plurals: true, count: sum.markersAdded }) + ")";
      const headline = sum.written
        ? t("mark-html: {{changed}}/{{count}} files updated", {
            plurals: true,
            changed: sum.filesChanged,
            count: sum.filesScanned,
          }) +
          " " +
          markersClause
        : t("mark-html (dry run): {{changed}}/{{count}} files would change", {
            plurals: true,
            changed: sum.filesChanged,
            count: sum.filesScanned,
          }) +
          " " +
          markersClause +
          "; " +
          t("re-run with --write to apply");
      console.log(chalk.green("\n" + headline));
    } catch (e) {
      console.error(
        chalk.red(
          t("Error: [mark-html] {{error}}", { error: e instanceof Error ? e.message : String(e) })
        )
      );
      process.exit(1);
    }
  });

program
  .command("migrate-intlayer")
  .description(
    t(
      "Import Intlayer *.content.ts dictionaries into strings.json / flat locale files and rewrite simple useIntlayer call sites to t(). Dry run by default; does not call an LLM."
    )
  )
  .argument("[paths...]", t("Files/dirs/globs to scan (default: ui.sourceRoots)"))
  .option("--write", t("Apply catalog seeding and safe rewrites to disk (default: dry run)"), false)
  .option(
    "--report <path>",
    t("Write the AI-agent migration report to this path (default: migrate-intlayer-report.md)")
  )
  .option(
    "--content-glob <glob>",
    t("Glob for Intlayer dictionary files (default: **/*.content.ts)"),
    "**/*.content.ts"
  )
  .option(
    "--t-import <specifier>",
    t("Module specifier for the generated t() import (default: ./i18n or i18next)")
  )
  .option(
    "--ui-block <selector>",
    t("UI block to seed: zero-based index, description, or strings.json path (default: block 0)")
  )
  .action(
    (
      paths: string[],
      opts: {
        write?: boolean;
        report?: string;
        contentGlob?: string;
        tImport?: string;
        uiBlock?: string;
      },
      cmd
    ) => {
      const { configFlag, cwd, providerOverride } = withConfig(cmd);
      const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
      const g = cmd.optsWithGlobals() as { verbose?: boolean };
      try {
        const sum = runMigrateIntlayer({
          cwd: projectRoot,
          config,
          paths,
          contentGlob: opts.contentGlob,
          write: Boolean(opts.write),
          reportPath: opts.report,
          tImport: opts.tImport,
          uiBlock: opts.uiBlock,
          verbose: Boolean(g.verbose),
        });
        const headline = sum.written
          ? t("migrate-intlayer: {{changed}}/{{count}} files updated", {
              plurals: true,
              changed: sum.filesChanged,
              count: sum.filesScanned,
            }) +
            ", " +
            t("{{count}} leaves imported", { plurals: true, count: sum.leavesImported }) +
            ", " +
            t("{{count}} manual-review sites", { plurals: true, count: sum.reviews }) +
            " — " +
            t("see {{report}}", { report: sum.reportPath })
          : t("migrate-intlayer (dry run): {{changed}}/{{count}} files would change", {
              plurals: true,
              changed: sum.filesChanged,
              count: sum.filesScanned,
            }) +
            ", " +
            t("{{count}} leaves", { plurals: true, count: sum.leavesImported }) +
            ", " +
            t("{{count}} manual-review sites", { plurals: true, count: sum.reviews }) +
            "; " +
            t("re-run with --write to apply") +
            " — " +
            t("see {{report}}", { report: sum.reportPath });
        console.log(chalk.green("\n" + headline));
      } catch (e) {
        console.error(
          chalk.red(
            t("Error: [migrate-intlayer] {{error}}", {
              error: e instanceof Error ? e.message : String(e),
            })
          )
        );
        process.exit(1);
      }
    }
  );

program
  .command("translate-intlayer")
  .description(
    t(
      "Translate missing and stale locale leaves in Intlayer *.content.ts dictionaries in place, keeping the files as the source of truth. Dry run reports counts without calling an LLM."
    )
  )
  .argument("[paths...]", t("Files/dirs/globs to scan (default: ui.sourceRoots)"))
  .option(
    "-l, --locale <codes>",
    t("Target locales to fill, comma-separated (default: the block's configured targetLocales)")
  )
  .option(
    "--ui-block <selector>",
    t("UI block to use: zero-based index, description, or strings.json path (default: block 0)")
  )
  .option("--dry-run", t("Report missing/stale counts only; do not call an LLM or write"), false)
  .option(
    "-j, --concurrency <n>",
    t("Max parallel target locales (default: config concurrency or 4)")
  )
  .action(
    async (
      paths: string[],
      opts: { locale?: string; uiBlock?: string; dryRun?: boolean; concurrency?: string },
      cmd: Command
    ) => {
      const { configFlag, cwd, providerOverride } = withConfig(cmd);
      const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
      const g = cmd.optsWithGlobals() as {
        verbose?: boolean;
        writeLogs?: boolean | string;
        debugFailed?: boolean;
      };
      const logPath = activateWriteLogs(
        g.writeLogs,
        path.join(projectRoot, config.cacheDir),
        "translate-intlayer"
      );
      try {
        const sum = await runTranslateIntlayer({
          cwd: projectRoot,
          config,
          paths,
          localeFilter: opts.locale,
          uiBlock: opts.uiBlock,
          dryRun: Boolean(opts.dryRun),
          verbose: Boolean(g.verbose),
          ...(logPath !== undefined ? { logPath } : {}),
          ...(opts.concurrency !== undefined
            ? { concurrency: parsePositiveInt("Concurrency (-j)", opts.concurrency) }
            : {}),
          debugFailed: Boolean(g.debugFailed),
        });
        const headline = sum.written
          ? t("translate-intlayer: {{count}} files updated", {
              plurals: true,
              count: sum.filesChanged,
            }) +
            ", " +
            t("{{pairs}} leaf×locale translated ({{missing}} missing, {{stale}} stale)", {
              pairs: sum.pairsTranslated,
              missing: sum.pairsMissing,
              stale: sum.pairsStale,
            }) +
            " " +
            t("across {{count}} dictionaries", { plurals: true, count: sum.dictionaries })
          : t(
              "translate-intlayer (dry run): {{pairs}} leaf×locale would be translated ({{missing}} missing, {{stale}} stale)",
              {
                pairs: sum.pairsTranslated,
                missing: sum.pairsMissing,
                stale: sum.pairsStale,
              }
            ) +
            " " +
            t("across {{count}} dictionaries", { plurals: true, count: sum.dictionaries }) +
            "; " +
            t("re-run without --dry-run to apply");
        console.log(chalk.green("\n" + headline));
      } catch (e) {
        console.error(
          chalk.red(
            t("Error: [translate-intlayer] {{error}}", {
              error: e instanceof Error ? e.message : String(e),
            })
          )
        );
        process.exit(1);
      }
    }
  )
  .addHelpText(
    "after",
    `\n${t(`Examples:
  ai-i18n-tools translate-intlayer src --dry-run
  ai-i18n-tools translate-intlayer src
  ai-i18n-tools translate-intlayer src -l de,fr`)}\n`
  );

program
  .command("migrate-python-i18n")
  .description(
    t(
      "Rewrite unsafe Python f-string, modulo, and format lookups into t() calls, or into formatting that runs after lookup. Dry run by default."
    )
  )
  .option("--write", t("Apply safe rewrites to disk (default: dry run)"), false)
  .option(
    "--report <path>",
    t("Write the manual-review report to this path (default: migrate-python-i18n-report.md)")
  )
  .option(
    "--ui-block <selector>",
    t(
      "UI block to scan: zero-based index, description, or strings.json path (default: every block)"
    )
  )
  .action((opts: { write?: boolean; report?: string; uiBlock?: string }, cmd: Command) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    try {
      const sum = runMigratePythonI18n({
        cwd: projectRoot,
        config,
        write: Boolean(opts.write),
        reportPath: opts.report,
        uiBlock: opts.uiBlock,
      });
      console.log(
        chalk.green(
          sum.written
            ? t("migrate-python-i18n: {{changed}}/{{count}} files updated", {
                plurals: true,
                changed: sum.filesChanged,
                count: sum.filesScanned,
              }) +
                ", " +
                t("{{count}} rewrites", { plurals: true, count: sum.edits }) +
                ", " +
                t("{{count}} manual-review sites", { plurals: true, count: sum.reviews }) +
                " — " +
                t("see {{report}}", { report: sum.reportPath })
            : t("migrate-python-i18n (dry run): {{changed}}/{{count}} files would change", {
                plurals: true,
                changed: sum.filesChanged,
                count: sum.filesScanned,
              }) +
                ", " +
                t("{{count}} rewrites", { plurals: true, count: sum.edits }) +
                ", " +
                t("{{count}} manual-review sites", { plurals: true, count: sum.reviews }) +
                "; " +
                t("re-run with --write to apply") +
                " — " +
                t("see {{report}}", { report: sum.reportPath })
        )
      );
    } catch (e) {
      console.error(
        chalk.red(
          t("Error: [migrate-python-i18n] {{error}}", {
            error: e instanceof Error ? e.message : String(e),
          })
        )
      );
      process.exitCode = 1;
    }
  });

program
  .command("migrate-dotnet-i18n")
  .description(
    t(
      "Rewrite unsafe C# interpolation and concatenation inside T() into lookup-before-format calls. Dry run by default. --wrap also marks unmarked XAML and high-confidence C# sinks."
    )
  )
  .option("--write", t("Apply safe rewrites to disk (default: dry run)"), false)
  .option(
    "--wrap",
    t(
      "Also wrap unmarked XAML attributes and high-confidence C# UI strings. Without --write this is an audit."
    ),
    false
  )
  .option(
    "--report <path>",
    t("Write the manual-review report to this path (default: migrate-dotnet-i18n-report.md)")
  )
  .option(
    "--ui-block <selector>",
    t(
      "UI block to scan: zero-based index, description, or strings.json path (default: every block)"
    )
  )
  .action(
    (
      opts: { write?: boolean; wrap?: boolean; report?: string; uiBlock?: string },
      cmd: Command
    ) => {
      const { configFlag, cwd, providerOverride } = withConfig(cmd);
      const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
      try {
        const sum = runMigrateDotnetI18n({
          cwd: projectRoot,
          config,
          write: Boolean(opts.write),
          wrap: Boolean(opts.wrap),
          reportPath: opts.report,
          uiBlock: opts.uiBlock,
        });
        console.log(
          chalk.green(
            sum.written
              ? t("migrate-dotnet-i18n: {{changed}}/{{count}} files updated", {
                  plurals: true,
                  changed: sum.filesChanged,
                  count: sum.filesScanned,
                }) +
                  ", " +
                  t("{{count}} rewrites", { plurals: true, count: sum.edits }) +
                  ", " +
                  t("{{count}} manual-review sites", { plurals: true, count: sum.reviews }) +
                  ", " +
                  t("{{count}} candidates", { plurals: true, count: sum.candidates }) +
                  " — " +
                  t("see {{report}}", { report: sum.reportPath })
              : t("migrate-dotnet-i18n (dry run): {{changed}}/{{count}} files would change", {
                  plurals: true,
                  changed: sum.filesChanged,
                  count: sum.filesScanned,
                }) +
                  ", " +
                  t("{{count}} rewrites", { plurals: true, count: sum.edits }) +
                  ", " +
                  t("{{count}} manual-review sites", { plurals: true, count: sum.reviews }) +
                  ", " +
                  t("{{count}} candidates", { plurals: true, count: sum.candidates }) +
                  "; " +
                  t("re-run with --write to apply") +
                  " — " +
                  t("see {{report}}", { report: sum.reportPath })
          )
        );
      } catch (e) {
        console.error(
          chalk.red(
            t("Error: [migrate-dotnet-i18n] {{error}}", {
              error: e instanceof Error ? e.message : String(e),
            })
          )
        );
        process.exitCode = 1;
      }
    }
  );

function parsePositiveInt(optionLabel: string, value: string): number {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n < 1) {
    throw new InvalidArgumentError(
      t('{{label}} must be a positive integer (got "{{value}}")', { label: optionLabel, value })
    );
  }
  return n;
}

function activateWriteLogs(
  writeLogs: boolean | string | undefined,
  cacheDir: string,
  prefix: string
): string | undefined {
  if (!writeLogs) return undefined;
  const explicitPath = typeof writeLogs === "string" ? writeLogs : undefined;
  const { logPath } = setupLogOutput({ cacheDir, prefix, logPath: explicitPath });
  return logPath;
}

function activateTranslationProgress(cmd: Command, logPath?: string): void {
  const g = cmd.optsWithGlobals() as { progress?: string };
  let mode: ProgressModeRequest;
  try {
    mode = parseProgressMode(g.progress);
  } catch (e) {
    throw new InvalidArgumentError(e instanceof Error ? e.message : String(e));
  }
  startProgressSession({ mode, logPath });
}

async function withTranslationProgress<T>(
  cmd: Command,
  logPath: string | undefined,
  run: () => Promise<T>
): Promise<T> {
  activateTranslationProgress(cmd, logPath);
  try {
    return await run();
  } finally {
    stopProgressSession();
  }
}

function buildTranslateOpts(
  cmd: Command,
  config: I18nConfig,
  projectRoot: string,
  logPath?: string
): { locales: string[]; uiLocales: string[]; translateOpts: TranslateRunOptions } {
  const g = cmd.optsWithGlobals() as {
    verbose?: boolean;
    config?: string;
    debugFailed?: boolean;
  };
  const o = cmd.opts() as {
    locale?: string;
    path?: string;
    file?: string;
    dryRun?: boolean;
    force?: boolean;
    forceUpdate?: boolean;
    checkCache?: boolean;
    recheckGlossaryWarnings?: boolean;
    noCache?: boolean;
    type?: string;
    jsonOnly?: boolean;
    noJson?: boolean;
    concurrency?: string;
    batchConcurrency?: string;
    promptFormat?: string;
    emphasisPlaceholders?: boolean;
    noEmphasisPlaceholders?: boolean;
  };
  const locales = resolveLocalesForDocumentation(config, projectRoot, o.locale ?? null);
  const uiBlock = (cmd.opts() as { uiBlock?: string }).uiBlock;
  const uiLocales = collectUiTargetLocales(config, projectRoot, uiBlock, o.locale ?? null);
  const pathFilterRaw = resolveCliPathOrFile({ path: o.path, file: o.file });
  warnIfCliPathOrFileNotFound(projectRoot, { path: o.path, file: o.file });
  const translateOpts: TranslateRunOptions = {
    cwd: projectRoot,
    locales,
    dryRun: Boolean(o.dryRun),
    force: Boolean(o.force),
    forceUpdate: Boolean(o.forceUpdate),
    checkCache: Boolean(o.checkCache),
    recheckGlossaryWarnings: Boolean(o.recheckGlossaryWarnings),
    noCache: negatedCliOptionSet(cmd, "cache"),
    verbose: Boolean(g.verbose),
    pathFilter: normalizePathFilterForProjectRoot(projectRoot, pathFilterRaw),
    typeFilter: o.type as TranslateRunOptions["typeFilter"],
    jsonOnly: Boolean(o.jsonOnly),
    noJson: negatedCliOptionSet(cmd, "json"),
    logPath,
    concurrency:
      o.concurrency !== undefined ? parsePositiveInt("Concurrency (-j)", o.concurrency) : undefined,
    batchConcurrency:
      o.batchConcurrency !== undefined
        ? parsePositiveInt("Batch concurrency (-b)", o.batchConcurrency)
        : undefined,
    promptFormat: parseTranslatePromptFormat(o.promptFormat),
    emphasisPlaceholdersCli: Boolean(o.emphasisPlaceholders),
    noEmphasisPlaceholdersCli: dualNegativeCliOptionSet(cmd, "emphasisPlaceholders"),
    debugFailed: Boolean(g.debugFailed),
    configPath: resolveConfigFileLocation(g.config, projectRoot),
    deferGlossaryReviewSummary: true,
  };
  return { locales, uiLocales, translateOpts };
}

function parseTranslatePromptFormat(raw: string | undefined): TranslateRunOptions["promptFormat"] {
  if (raw === undefined || raw === "") {
    return "json-array";
  }
  if (raw === "xml" || raw === "json-array" || raw === "json-object") {
    return raw;
  }
  throw new InvalidArgumentError(
    t("Invalid --prompt-format: {{value}} (expected xml, json-array, or json-object)", {
      value: raw,
    })
  );
}

/** Same as `sync --force-update` (extract + UI + SVG + docs with force-update semantics). */
function buildCleanupSyncTranslateOpts(
  config: I18nConfig,
  projectRoot: string,
  logPath: string | undefined,
  g: { verbose?: boolean; debugFailed?: boolean },
  dryRun: boolean
): { uiLocales: string[]; translateOpts: TranslateRunOptions } {
  const locales = resolveLocalesForDocumentation(config, projectRoot, null);
  const uiLocales = collectUiTargetLocales(config, projectRoot, null, null);
  const translateOpts: TranslateRunOptions = {
    cwd: projectRoot,
    locales,
    dryRun,
    force: false,
    forceUpdate: true,
    noCache: false,
    verbose: Boolean(g.verbose),
    pathFilter: undefined,
    typeFilter: undefined,
    jsonOnly: false,
    noJson: false,
    logPath,
    concurrency: undefined,
    batchConcurrency: undefined,
    promptFormat: "json-array",
    debugFailed: Boolean(g.debugFailed),
    configPath: resolveConfigFileLocation(undefined, projectRoot),
    deferGlossaryReviewSummary: true,
  };
  return { uiLocales, translateOpts };
}

async function runSyncPipeline(args: {
  config: I18nConfig;
  projectRoot: string;
  uiLocales: string[];
  svgLocales: string[];
  translateOpts: TranslateRunOptions;
  noUi: boolean;
  noSvg: boolean;
  noDocs: boolean;
  noJson: boolean;
  uiBlock?: string;
  localeFilter?: string;
}): Promise<void> {
  const {
    config,
    projectRoot,
    uiLocales,
    svgLocales,
    translateOpts,
    noUi,
    noSvg,
    noDocs,
    noJson,
    uiBlock,
    localeFilter,
  } = args;
  const interrupt = createRunInterruptScope();
  const runSummaryWarnings: string[] = [];
  const sharedOpts: TranslateRunOptions = {
    ...translateOpts,
    abortSignal: interrupt.signal,
    runSummaryWarnings,
    suppressRunSummary: true,
    suppressRunHeader: true,
  };
  await prepareTranslationModelsForRun(config, projectRoot);
  printSyncRunHeader({
    config,
    projectRoot,
    uiLocales,
    svgLocales,
    translateOpts: sharedOpts,
    noUi,
    noSvg,
    noDocs,
    noJson,
  });
  const wallStart = Date.now();
  const pipelines: TranslationPipelineSummary[] = [];
  const warningLines: string[] = [];
  let outcome: TranslationSummaryOutcome = "success";
  let docsRan = false;
  const glossaryReviewRunItems: GlossaryReviewRunItem[] = [];
  try {
    if (config.features.translateUIStrings && configHasUiWork(config) && !noUi) {
      try {
        getProgressSession()?.beginPhase(t("Extract UI strings"), {
          id: "extract",
          activity: t("scanning source files"),
        });
        const s = runExtract(config, projectRoot, uiBlock);
        logPhaseDetail(
          t("Extracted {{found}} strings ({{added}} new, {{updated}} updated) → {{outPath}}", {
            found: s.found,
            added: s.added,
            updated: s.updated,
            outPath: s.outPath,
          })
        );
        getProgressSession()?.endPhase({
          outcome: "done",
          detail: t("{{count}} strings ({{added}} new, {{updated}} updated)", {
            plurals: true,
            count: s.found,
            added: s.added,
            updated: s.updated,
          }),
        });
      } catch (e) {
        getProgressSession()?.failPhase(e);
        console.error(
          chalk.red(
            t("Error: [sync][extract] {{error}}", {
              error: e instanceof Error ? e.message : String(e),
            })
          )
        );
        throw e;
      }
      const uiSink: TranslateTotalsSink = {};
      try {
        const uiSummary = await runTranslateUI(config, {
          cwd: projectRoot,
          locales: uiLocales,
          localeFilter,
          uiBlock,
          force: SYNC_FORWARDS_FORCE_TO_UI,
          dryRun: sharedOpts.dryRun,
          verbose: sharedOpts.verbose,
          logPath: sharedOpts.logPath,
          concurrency: sharedOpts.concurrency,
          abortSignal: interrupt.signal,
          debugFailed: sharedOpts.debugFailed,
          suppressRunSummary: true,
          suppressRunHeader: true,
          totalsSink: uiSink,
        });
        pipelines.push({ id: "ui", totals: uiSummary.totals });
      } catch (e) {
        if (uiSink.current) {
          pipelines.push({ id: "ui", totals: uiSink.current });
        }
        if (isRunInterruptedError(e)) {
          throw e;
        }
        console.error(
          chalk.red(
            t("Error: [sync][ui] {{error}}", { error: e instanceof Error ? e.message : String(e) })
          )
        );
        throw e;
      }
    }
    if (config.features.translateSVG && config.svg && !noSvg) {
      const svgSink: TranslateTotalsSink = {};
      try {
        const svgOpts: TranslateRunOptions = {
          ...sharedOpts,
          locales: svgLocales,
          totalsSink: svgSink,
        };
        const svgTotals = await runTranslateSvg(config, svgOpts);
        pipelines.push({ id: "svg", totals: svgTotals });
      } catch (e) {
        if (svgSink.current) {
          pipelines.push({ id: "svg", totals: svgSink.current });
        }
        if (isRunInterruptedError(e)) {
          throw e;
        }
        console.error(
          chalk.red(
            t("Error: [sync][svg] {{error}}", { error: e instanceof Error ? e.message : String(e) })
          )
        );
        throw e;
      }
    }
    if (!noDocs && config.features.translateDocs) {
      const docsTotals = emptyTranslateTotals();
      try {
        for (let bi = 0; bi < config.docs.length; bi++) {
          const block = config.docs[bi]!;
          const view = toDocTranslateConfig(config, block);
          const mdBase = filterIgnored(
            filterFumadocsDotMarkdownSources(
              collectFilesByExtension(block.contentPaths, [".md", ".mdx"], projectRoot),
              view,
              config
            ),
            projectRoot
          );
          const md = warnAndAugmentMarkdownForExplicitPath(
            projectRoot,
            sharedOpts.pathFilter,
            bi,
            config,
            mdBase
          );
          const astroBase = filterIgnored(
            collectFilesByExtension(block.contentPaths, [".astro"], projectRoot),
            projectRoot
          );
          const astro = warnAndAugmentAstroForExplicitPath(
            projectRoot,
            sharedOpts.pathFilter,
            bi,
            config,
            astroBase
          );
          const html = discoverDocumentationHtml(
            projectRoot,
            config,
            block,
            bi,
            sharedOpts.pathFilter
          );
          const jsonRoot = block.docusaurusCatalogDir
            ? path.resolve(projectRoot, block.docusaurusCatalogDir)
            : path.resolve(projectRoot, ".");
          const jsonFiles =
            block.docusaurusCatalogDir?.trim() && shouldRunJson(sharedOpts, view)
              ? collectFilesRelativeToRoot(jsonRoot, [".json"])
              : [];
          const {
            markdown: mdScoped,
            json: jsonScoped,
            astro: astroScoped,
            html: htmlScoped,
          } = filterDocumentationFilesByPathFilter(
            projectRoot,
            jsonRoot,
            md,
            jsonFiles,
            astro,
            html,
            sharedOpts.pathFilter
          );
          if (
            mdScoped.length === 0 &&
            jsonScoped.length === 0 &&
            astroScoped.length === 0 &&
            htmlScoped.length === 0
          ) {
            continue;
          }
          const blockSink: TranslateTotalsSink = {};
          const blockOpts = { ...sharedOpts, documentationBlockIndex: bi, totalsSink: blockSink };
          try {
            const blockSum = await runTranslate(
              view,
              blockOpts,
              {
                markdown: mdScoped,
                markdownForLinkRewrite: md,
                json: jsonScoped,
                astro: astroScoped,
                html: htmlScoped,
              },
              jsonRoot
            );
            docsRan = true;
            accumulateTranslateTotals(docsTotals, blockSum);
            glossaryReviewRunItems.push(...(blockOpts.glossaryWarningCollector?.items ?? []));
          } catch (e) {
            if (blockSink.current) {
              docsRan = true;
              accumulateTranslateTotals(docsTotals, blockSink.current);
              glossaryReviewRunItems.push(...(blockOpts.glossaryWarningCollector?.items ?? []));
            }
            throw e;
          }
        }
        if (docsRan) {
          pipelines.push({ id: "docs", totals: docsTotals });
        }
      } catch (e) {
        if (docsRan) {
          pipelines.push({ id: "docs", totals: docsTotals });
        }
        if (isRunInterruptedError(e)) {
          throw e;
        }
        console.error(
          chalk.red(t("Error: {{error}}", { error: e instanceof Error ? e.message : String(e) }))
        );
        throw e;
      }
    }
    if (!noJson && config.features.translateJson && configHasJsonWork(config)) {
      const jsonSink: TranslateTotalsSink = {};
      try {
        const jsonTotals = await runTranslateJson(config, projectRoot, {
          ...sharedOpts,
          totalsSink: jsonSink,
        });
        pipelines.push({ id: "json", totals: jsonTotals });
      } catch (e) {
        if (jsonSink.current) {
          pipelines.push({ id: "json", totals: jsonSink.current });
        }
        if (isRunInterruptedError(e)) {
          throw e;
        }
        console.error(
          chalk.red(
            t("Error: [sync][json] {{error}}", {
              error: e instanceof Error ? e.message : String(e),
            })
          )
        );
        throw e;
      }
    }
  } catch (e) {
    outcome = isRunInterruptedError(e) ? "interrupted" : "failure";
    throw e;
  } finally {
    interrupt.dispose();
    if (!noDocs && config.features.translateDocs) {
      warningLines.push(
        ...collectProjectGlossaryReviewSummary({
          cwd: projectRoot,
          config,
          configPath: sharedOpts.configPath ?? resolveConfigFileLocation(undefined, projectRoot),
          dryRun: sharedOpts.dryRun,
          runItems: glossaryReviewRunItems,
        })
      );
    }
    warningLines.push(...runSummaryWarnings);
    printOverallTranslationRunSummary(
      pipelines,
      Date.now() - wallStart,
      outcome,
      {
        success: t("Sync complete"),
        interrupted: t(
          "Sync interrupted; partial overall summary (tokens and cost reflect API work completed before the interrupt)."
        ),
        failure: t(
          "Sync failed; partial overall summary (tokens and cost reflect API work completed before the error)."
        ),
      },
      warningLines
    );
  }
}

program
  .command("translate-docs")
  .description(
    t(
      "Translate documentation (markdown, JSON) per config; -l/--locale <codes> limits targets (comma-separated; optional)"
    )
  )
  .option(
    "-l, --locale <codes>",
    t(
      "Target locales (comma-separated); default: documentation targets from config (union across docs[]: each block uses its targetLocales if set, otherwise root targetLocales; sourceLocale excluded)"
    )
  )
  .option(
    "-p, --path <path>",
    t("Only translate files under this path (file or directory); project-relative or absolute")
  )
  .option("-f, --file <path>", t("Same as --path"))
  .option("--dry-run", t("No writes, no API calls"), false)
  .option(
    "--force",
    t(
      "Re-translate: clear file tracking for each file and ignore segment cache (not combinable with --force-update)"
    ),
    false
  )
  .option(
    "--force-update",
    t(
      "Re-process files even when file tracking matches; still use segment cache (not combinable with --force)"
    ),
    false
  )
  .option(
    "--check-cache",
    t("Re-validate cached segments even when file tracking matches, for every locale"),
    false
  )
  .option(
    "--recheck-glossary-warnings",
    t(
      "Re-translate markdown segments cached with a glossary label warning. Unflagged segments stay cached"
    ),
    false
  )
  .option("--stats", t("Show cache statistics and exit"), false)
  .option("--clear-cache [locale]", t("Clear translation cache (all locales, or one locale)"))
  .option("--type <kind>", t("markdown | json | astro | html"))
  .option("--json-only", t("JSON only"), false)
  .option("--no-json", t("Skip JSON"), false)
  .option("-j, --concurrency <n>", t("Max parallel target locales (default: config or 3)"))
  .option(
    "-b, --batch-concurrency <n>",
    t("Max parallel batch API calls per file (default: config or 4)")
  )
  .option(
    "--prompt-format <mode>",
    t("Batch segment prompt/response: xml (<seg>/<t>), json-array, or json-object"),
    "json-array"
  )
  .option(
    "--emphasis-placeholders",
    t(
      "Mask markdown emphasis delimiters (**, *, _, ~~) as placeholders before translation for all locales (configuration has precedence over CLI flags)"
    ),
    false
  )
  .option(
    "--no-emphasis-placeholders",
    t(
      "Do not mask markdown emphasis (overrides CJK/RTL default, configuration has precedence over CLI flags)"
    ),
    false
  )
  .action(async (_a, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const g = cmd.optsWithGlobals() as { writeLogs?: boolean | string };
    const cacheDir = path.join(projectRoot, config.cacheDir);
    const raw = cmd.opts() as {
      force?: boolean;
      forceUpdate?: boolean;
      stats?: boolean;
      clearCache?: boolean | string;
    };
    if (raw.force && raw.forceUpdate) {
      console.error(
        chalk.red(
          "\n" +
            t("Error: Use either --force or --force-update, not both.") +
            "\n" +
            t("   --force: ignore segment cache and clear file tracking for processed files.") +
            "\n" +
            t(
              "   --force-update: re-run outputs when file tracking would skip; segment cache still applies."
            ) +
            "\n"
        )
      );
      cmd.outputHelp();
      process.exit(1);
    }
    if (raw.stats) {
      const cache = new TranslationCache(cacheDir);
      const cacheStats = cache.getStats();
      console.log("");
      printHeading(t("Cache statistics"));
      console.log(`   ${t("Cached segments: {{count}}", { count: cacheStats.totalSegments })}`);
      console.log(`   ${t("Tracked files: {{count}}", { count: cacheStats.totalFiles })}`);
      console.log(`   ${t("By locale:")}`);
      for (const [loc, count] of Object.entries(cacheStats.byLocale)) {
        console.log(`     - ${loc}: ${count}`);
      }
      cache.close();
      return;
    }
    if (raw.clearCache !== undefined) {
      const cache = new TranslationCache(cacheDir);
      let locale: string | undefined;
      if (typeof raw.clearCache === "string" && raw.clearCache.trim() !== "") {
        locale = normalizeLocale(raw.clearCache);
        const allowed = new Set(
          getDocumentationTargetLocaleCodes(config).map((c) => normalizeLocale(c))
        );
        if (allowed.size > 0 && !allowed.has(locale)) {
          console.error(
            chalk.red(
              "\n" +
                t('Error: Locale "{{locale}}" is not in documentation target locales.', {
                  locale,
                }) +
                "\n" +
                t("   Configured: {{locales}}", { locales: [...allowed].join(", ") }) +
                "\n"
            )
          );
          cache.close();
          process.exit(1);
        }
      }
      cache.clear(locale);
      console.log(
        chalk.blue(locale ? t("Cache cleared for {{locale}}", { locale }) : t("Cache cleared"))
      );
      cache.close();
      return;
    }
    const logPath = activateWriteLogs(g.writeLogs, cacheDir, "translate-docs");
    let translateOpts: TranslateRunOptions;
    try {
      ({ translateOpts } = buildTranslateOpts(cmd, config, projectRoot, logPath));
    } catch (e) {
      console.error(
        chalk.red(t("Error: {{error}}", { error: e instanceof Error ? e.message : String(e) }))
      );
      process.exit(1);
    }

    let docsBlocksRan = 0;
    const docsTotals = emptyTranslateTotals();
    const docsWallStart = Date.now();
    const runSummaryWarnings: string[] = [];
    translateOpts.runSummaryWarnings = runSummaryWarnings;
    const glossaryReviewRunItems: GlossaryReviewRunItem[] = [];
    try {
      activateTranslationProgress(cmd, logPath);
      for (let bi = 0; bi < config.docs.length; bi++) {
        const block = config.docs[bi]!;
        const view = toDocTranslateConfig(config, block);
        const mdBase = filterIgnored(
          filterFumadocsDotMarkdownSources(
            collectFilesByExtension(block.contentPaths, [".md", ".mdx"], projectRoot),
            view,
            config
          ),
          projectRoot
        );
        const md = warnAndAugmentMarkdownForExplicitPath(
          projectRoot,
          translateOpts.pathFilter,
          bi,
          config,
          mdBase
        );
        const astroBase = filterIgnored(
          collectFilesByExtension(block.contentPaths, [".astro"], projectRoot),
          projectRoot
        );
        const astro = warnAndAugmentAstroForExplicitPath(
          projectRoot,
          translateOpts.pathFilter,
          bi,
          config,
          astroBase
        );
        const html = discoverDocumentationHtml(
          projectRoot,
          config,
          block,
          bi,
          translateOpts.pathFilter
        );
        const jsonRoot = block.docusaurusCatalogDir
          ? path.resolve(projectRoot, block.docusaurusCatalogDir)
          : path.resolve(projectRoot, ".");
        const jsonFiles =
          block.docusaurusCatalogDir?.trim() && shouldRunJson(translateOpts, view)
            ? collectFilesRelativeToRoot(jsonRoot, [".json"])
            : [];
        const {
          markdown: mdScoped,
          json: jsonScoped,
          astro: astroScoped,
          html: htmlScoped,
        } = filterDocumentationFilesByPathFilter(
          projectRoot,
          jsonRoot,
          md,
          jsonFiles,
          astro,
          html,
          translateOpts.pathFilter
        );
        if (
          mdScoped.length === 0 &&
          jsonScoped.length === 0 &&
          astroScoped.length === 0 &&
          htmlScoped.length === 0
        ) {
          continue;
        }
        const desc =
          typeof block.description === "string" && block.description.trim()
            ? ` — ${block.description.trim()}`
            : "";
        const blockFileCount =
          mdScoped.length + astroScoped.length + htmlScoped.length + jsonScoped.length;
        if (!getProgressSession()) {
          printHeading(
            `${t("Docs {{index}}{{desc}}", { index: bi, desc })}: ${t("{{count}} files", { plurals: true, count: blockFileCount })} ${t("to {{count}} locales", { plurals: true, count: translateOpts.locales.length })}`
          );
        }
        const blockOpts = {
          ...translateOpts,
          documentationBlockIndex: bi,
          suppressPhaseHeading: true,
          suppressRunHeader: docsBlocksRan > 0 ? true : translateOpts.suppressRunHeader,
          suppressRunSummary: config.docs.length > 1 ? true : translateOpts.suppressRunSummary,
        };
        const sum = await runTranslate(
          view,
          blockOpts,
          {
            markdown: mdScoped,
            markdownForLinkRewrite: md,
            json: jsonScoped,
            astro: astroScoped,
            html: htmlScoped,
          },
          jsonRoot
        );
        glossaryReviewRunItems.push(...(blockOpts.glossaryWarningCollector?.items ?? []));
        accumulateTranslateTotals(docsTotals, sum);
        docsBlocksRan++;
      }
      const warningLines = [
        ...collectProjectGlossaryReviewSummary({
          cwd: projectRoot,
          config,
          configPath: translateOpts.configPath ?? resolveConfigFileLocation(undefined, projectRoot),
          dryRun: translateOpts.dryRun,
          runItems: glossaryReviewRunItems,
        }),
        ...runSummaryWarnings,
      ];
      if (docsBlocksRan > 1 || (docsBlocksRan === 1 && config.docs.length > 1)) {
        printOverallTranslationRunSummary(
          [{ id: "docs", totals: docsTotals }],
          Date.now() - docsWallStart,
          "success",
          {
            success: t("Translation complete"),
            interrupted: t(
              "Translation interrupted; partial summary (tokens and cost reflect API work completed before the interrupt)."
            ),
            failure: t(
              "Translation failed; partial summary (tokens and cost reflect API work completed before the error)."
            ),
          },
          warningLines
        );
      } else if (warningLines.length > 0) {
        console.log("");
        console.log(chalk.bold.yellow(t("Warnings:")));
        for (const line of warningLines) {
          console.log(chalk.yellow(line));
        }
        console.log("");
      }
    } catch (e) {
      if (exitIfRunInterrupted(e)) {
        return;
      }
      console.error(
        chalk.red(
          t("Error: [translate-docs] {{error}}", {
            error: e instanceof Error ? e.message : String(e),
          })
        )
      );
      process.exit(1);
    } finally {
      stopProgressSession();
    }
  })
  .addHelpText(
    "after",
    `\n${t(`Examples:
  ai-i18n-tools translate-docs -l de,fr
  ai-i18n-tools translate-docs --locale pt-BR --dry-run
  ai-i18n-tools translate-docs --path docs/guide --force-update`)}\n`
  );

program
  .command("translate-json")
  .description(
    t(
      "Translate arbitrary nested JSON per config.json[] (requires features.translateJson); -l/--locale limits targets"
    )
  )
  .option(
    "-l, --locale <codes>",
    t(
      "Target locales (comma-separated); default: union of json[].targetLocales or root targetLocales"
    )
  )
  .option(
    "-p, --path <path>",
    t(
      "Only translate files under this path (file, directory, or glob); project-relative or absolute"
    )
  )
  .option("-f, --file <path>", t("Same as --path"))
  .option("--dry-run", t("No writes, no API calls"), false)
  .option("--force", t("Re-translate: clear file tracking and ignore segment cache"), false)
  .option(
    "--force-update",
    t("Re-process when file tracking matches; segment cache still applies"),
    false
  )
  .option(
    "--check-cache",
    t("Re-validate cached segments even when file tracking matches, for every locale"),
    false
  )
  .option("-j, --concurrency <n>", t("Reserved for future parallel locales"))
  .option(
    "-b, --batch-concurrency <n>",
    t("Max parallel batch API calls per file (default: config or 4)")
  )
  .option(
    "--prompt-format <mode>",
    t("Batch segment prompt/response: xml, json-array, or json-object"),
    "json-array"
  )
  .action(async (_a, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const g = cmd.optsWithGlobals() as { writeLogs?: boolean | string };
    const cacheDir = path.join(projectRoot, config.cacheDir);
    const logPath = activateWriteLogs(g.writeLogs, cacheDir, "translate-json");
    let translateOpts: TranslateRunOptions;
    try {
      ({ translateOpts } = buildTranslateOpts(cmd, config, projectRoot, logPath));
    } catch (e) {
      console.error(
        chalk.red(t("Error: {{error}}", { error: e instanceof Error ? e.message : String(e) }))
      );
      process.exit(1);
    }
    try {
      await withTranslationProgress(cmd, logPath, () =>
        runTranslateJson(config, projectRoot, translateOpts)
      );
    } catch (e) {
      if (exitIfRunInterrupted(e)) {
        return;
      }
      console.error(
        chalk.red(
          t("Error: [translate-json] {{error}}", {
            error: e instanceof Error ? e.message : String(e),
          })
        )
      );
      process.exit(1);
    }
  });

program
  .command("translate-svg")
  .description(
    t(
      "Translate SVG files per config.svg (requires features.translateSVG); -l/--locale <codes> limits targets (comma-separated; optional)"
    )
  )
  .option(
    "-l, --locale <codes>",
    t(
      "Target locales (comma-separated); default: sourceLocale plus documentation targets (union across docs[]: each block uses its targetLocales if set, otherwise root targetLocales)"
    )
  )
  .option(
    "-p, --path <path>",
    t("Only translate files under this path (file or directory); project-relative or absolute")
  )
  .option("-f, --file <path>", t("Same as --path"))
  .option("--dry-run", t("No writes, no API calls"), false)
  .option(
    "--force",
    t(
      "Re-translate: clear file tracking for each file and ignore segment cache (not combinable with --force-update)"
    ),
    false
  )
  .option(
    "--force-update",
    t(
      "Re-process files even when file tracking matches; still use segment cache (not combinable with --force)"
    ),
    false
  )
  .option(
    "--check-cache",
    t("Re-validate cached segments even when file tracking matches, for every locale"),
    false
  )
  .option("--no-cache", t("Bypass SQLite cache"), false)
  .option("-j, --concurrency <n>", t("Max parallel target locales (default: config or 3)"))
  .option(
    "-b, --batch-concurrency <n>",
    t("Max parallel batch API calls per file (default: config or 4)")
  )
  .action(async (_a, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const g = cmd.optsWithGlobals() as { writeLogs?: boolean | string };
    const cacheDir = path.join(projectRoot, config.cacheDir);
    const raw = cmd.opts() as { force?: boolean; forceUpdate?: boolean };
    if (raw.force && raw.forceUpdate) {
      console.error(
        chalk.red(
          "\n" +
            t("Error: Use either --force or --force-update, not both.") +
            "\n" +
            t("   --force: ignore segment cache and clear file tracking for processed files.") +
            "\n" +
            t(
              "   --force-update: re-run outputs when file tracking would skip; segment cache still applies."
            ) +
            "\n"
        )
      );
      cmd.outputHelp();
      process.exit(1);
    }
    const logPath = activateWriteLogs(g.writeLogs, cacheDir, "translate-svg");
    let translateOpts: TranslateRunOptions;
    try {
      ({ translateOpts } = buildTranslateOpts(cmd, config, projectRoot, logPath));
    } catch (e) {
      console.error(
        chalk.red(t("Error: {{error}}", { error: e instanceof Error ? e.message : String(e) }))
      );
      process.exit(1);
    }
    const localeOpt = cmd.opts() as { locale?: string };
    translateOpts.locales = resolveLocalesForSvg(config, projectRoot, localeOpt.locale ?? null);
    if (!config.features.translateSVG) {
      console.error(chalk.red(t("Error: [translate-svg] Enable features.translateSVG in config.")));
      process.exit(1);
    }
    try {
      await withTranslationProgress(cmd, logPath, () => runTranslateSvg(config, translateOpts));
    } catch (e) {
      if (exitIfRunInterrupted(e)) {
        return;
      }
      console.error(
        chalk.red(
          t("Error: [translate-svg] {{error}}", {
            error: e instanceof Error ? e.message : String(e),
          })
        )
      );
      process.exit(1);
    }
  })
  .addHelpText(
    "after",
    `\n${t(`Examples:
  ai-i18n-tools translate-svg -l de,ja
  ai-i18n-tools translate-svg --path assets/icons --no-cache`)}\n`
  );

program
  .command("translate-ui")
  .description(
    t(
      "Translate UI strings (strings.json → locale JSON via the active LLM provider); -l/--locale <codes> limits targets (comma-separated; optional)"
    )
  )
  .option(
    "-l, --locale <codes>",
    t("Target locales (comma-separated); default: ui-languages.json or config.targetLocales")
  )
  .option("--dry-run", t("No writes, no API calls"), false)
  .option("--force", t("Re-translate all entries per locale"), false)
  .option("-j, --concurrency <n>", t("Max parallel target locales (default: config or 4)"))
  .option(
    "--ui-block <selector>",
    t(
      "UI block to run: zero-based index, description, or strings.json path (default: every block with sourceRoots)"
    )
  )
  .action(async (_a, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const g = cmd.optsWithGlobals() as {
      verbose?: boolean;
      writeLogs?: boolean | string;
      debugFailed?: boolean;
    };
    const o = cmd.opts() as {
      locale?: string;
      dryRun?: boolean;
      force?: boolean;
      concurrency?: string;
      uiBlock?: string;
    };
    const locales = collectUiTargetLocales(config, projectRoot, o.uiBlock, o.locale ?? null);
    if (!config.features.translateUIStrings) {
      console.error(
        chalk.red(t("Error: [translate-ui] Enable features.translateUIStrings in config."))
      );
      process.exit(1);
    }
    const cacheDir = path.join(projectRoot, config.cacheDir);
    const logPath = activateWriteLogs(g.writeLogs, cacheDir, "translate-ui");
    try {
      await withTranslationProgress(cmd, logPath, () =>
        runTranslateUI(config, {
          cwd: projectRoot,
          locales,
          localeFilter: o.locale,
          uiBlock: o.uiBlock,
          force: Boolean(o.force),
          dryRun: Boolean(o.dryRun),
          verbose: Boolean(g.verbose),
          logPath,
          concurrency:
            o.concurrency !== undefined
              ? parsePositiveInt("Concurrency (-j)", o.concurrency)
              : undefined,
          debugFailed: Boolean(g.debugFailed),
        })
      );
    } catch (e) {
      if (exitIfRunInterrupted(e)) {
        return;
      }
      console.error(
        chalk.red(
          t("Error: [translate-ui] {{error}}", {
            error: e instanceof Error ? e.message : String(e),
          })
        )
      );
      process.exit(1);
    }
  })
  .addHelpText(
    "after",
    `\n${t(`Examples:
  ai-i18n-tools translate-ui -l de,fr
  ai-i18n-tools translate-ui --force --locale es`)}\n`
  );

program
  .command("sync-ui")
  .description(
    t(
      "Extract UI strings, then translate UI strings (requires features.translateUIStrings); -l/--locale <codes> limits targets (comma-separated; optional)"
    )
  )
  .option(
    "-l, --locale <codes>",
    t("Target locales (comma-separated); default: ui-languages.json or config.targetLocales")
  )
  .option("--dry-run", t("No writes / no API"), false)
  .option("--force", t("Re-translate all UI entries per locale"), false)
  .option("-j, --concurrency <n>", t("Max parallel target locales (default: config)"))
  .option(
    "--ui-block <selector>",
    t(
      "UI block to run: zero-based index, description, or strings.json path (default: every block with sourceRoots)"
    )
  )
  .action(async (_a, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const g = cmd.optsWithGlobals() as {
      verbose?: boolean;
      writeLogs?: boolean | string;
      debugFailed?: boolean;
    };
    const o = cmd.opts() as {
      locale?: string;
      dryRun?: boolean;
      force?: boolean;
      concurrency?: string;
      uiBlock?: string;
    };
    const cacheDir = path.join(projectRoot, config.cacheDir);
    const logPath = activateWriteLogs(g.writeLogs, cacheDir, "sync-ui");

    if (!config.features.translateUIStrings) {
      console.error(chalk.red(t("Error: [sync-ui] Enable features.translateUIStrings in config.")));
      process.exit(1);
    }

    activateTranslationProgress(cmd, logPath);
    try {
      getProgressSession()?.beginPhase(t("Extract UI strings"), {
        id: "extract",
        activity: t("scanning source files"),
      });
      const s = runExtract(config, projectRoot, o.uiBlock);
      logPhaseDetail(
        t("Extracted {{found}} strings ({{added}} new, {{updated}} updated) → {{outPath}}", {
          found: s.found,
          added: s.added,
          updated: s.updated,
          outPath: s.outPath,
        })
      );
      getProgressSession()?.endPhase({
        outcome: "done",
        detail: t("{{count}} strings ({{added}} new, {{updated}} updated)", {
          plurals: true,
          count: s.found,
          added: s.added,
          updated: s.updated,
        }),
      });
    } catch (e) {
      getProgressSession()?.failPhase(e);
      stopProgressSession();
      console.error(
        chalk.red(
          t("Error: [sync-ui][extract] {{error}}", {
            error: e instanceof Error ? e.message : String(e),
          })
        )
      );
      process.exit(1);
    }

    const locales = collectUiTargetLocales(config, projectRoot, o.uiBlock, o.locale ?? null);
    try {
      await runTranslateUI(config, {
        cwd: projectRoot,
        locales,
        localeFilter: o.locale,
        uiBlock: o.uiBlock,
        force: Boolean(o.force),
        dryRun: Boolean(o.dryRun),
        verbose: Boolean(g.verbose),
        logPath,
        concurrency:
          o.concurrency !== undefined
            ? parsePositiveInt("Concurrency (-j)", o.concurrency)
            : undefined,
        debugFailed: Boolean(g.debugFailed),
      });
    } catch (e) {
      if (exitIfRunInterrupted(e)) {
        return;
      }
      console.error(
        chalk.red(
          t("Error: [sync-ui][ui] {{error}}", { error: e instanceof Error ? e.message : String(e) })
        )
      );
      process.exit(1);
    } finally {
      stopProgressSession();
    }
  })
  .addHelpText(
    "after",
    `\n${t(`Examples:
  ai-i18n-tools sync-ui -l de,fr
  ai-i18n-tools sync-ui --locale ja --force`)}\n`
  );

program
  .command("proofread-ui")
  .description(
    t(
      "Run extract (refresh strings.json), then proofread source-locale UI strings via the active LLM provider; writes results log under cacheDir"
    )
  )
  .option("-l, --locale <code>", t("BCP-47 locale to proofread (default: config sourceLocale)"))
  .option("--chunk <n>", t("Strings per API batch (default: 50)"), "50")
  .option("-j, --concurrency <n>", t("Max parallel batches (default: config.concurrency)"))
  .option("--dry-run", t("Print batch plan only; no API calls"), false)
  .option("--json", t("Write full JSON report to stdout (human output uses stderr)"), false)
  .option(
    "--ui-block <selector>",
    t(
      "UI block to run: zero-based index, description, or strings.json path (default: every block with sourceRoots)"
    )
  )
  .action(async (_a, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const g = cmd.optsWithGlobals() as { verbose?: boolean };
    const o = cmd.opts() as {
      locale?: string;
      chunk?: string;
      concurrency?: string;
      dryRun?: boolean;
      json?: boolean;
      uiBlock?: string;
    };
    try {
      const result = await runProofreadUI(config, {
        cwd: projectRoot,
        locale: o.locale,
        uiBlock: o.uiBlock,
        chunkSize: parsePositiveInt("Chunk (--chunk)", o.chunk ?? "50"),
        concurrency:
          o.concurrency !== undefined
            ? parsePositiveInt("Concurrency (-j)", o.concurrency)
            : undefined,
        dryRun: Boolean(o.dryRun),
        verbose: Boolean(g.verbose),
        json: Boolean(o.json),
      });
      if (result.exitWithError) {
        console.error(
          chalk.red(t("Error: [proofread-ui] {{error}}", { error: result.exitWithError }))
        );
        process.exit(1);
      }
    } catch (e) {
      console.error(
        chalk.red(
          t("Error: [proofread-ui] {{error}}", {
            error: e instanceof Error ? e.message : String(e),
          })
        )
      );
      process.exit(1);
    }
  });

program
  .command("check-markdown")
  .description(
    t(
      "Scan documentation markdown for unpaired emphasis / unclosed inline code; print path:line issues; refresh SQLite markdown_source_issues (use --no-cache to skip DB)"
    )
  )
  .option(
    "-p, --path <path>",
    t(
      "Only check files under this path (project-relative or absolute); same idea as translate-docs --path"
    )
  )
  .option("-f, --file <path>", t("Same as --path"))
  .option("--json", t("Write JSON report to stdout (human lines go to stderr)"), false)
  .option("--no-cache", t("Do not read or write the translation cache database"), false)
  .action(async (_a, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const g = cmd.optsWithGlobals() as { verbose?: boolean };
    const o = cmd.opts() as { path?: string; file?: string; json?: boolean; noCache?: boolean };
    warnIfCliPathOrFileNotFound(projectRoot, { path: o.path, file: o.file });
    const pathFilter = normalizePathFilterForProjectRoot(
      projectRoot,
      resolveCliPathOrFile({ path: o.path, file: o.file })
    );
    try {
      const { exitCode } = await runCheckMarkdown({
        cwd: projectRoot,
        config,
        pathFilter,
        json: Boolean(o.json),
        noCache: negatedCliOptionSet(cmd, "cache"),
        verbose: Boolean(g.verbose),
      });
      process.exit(exitCode);
    } catch (e) {
      console.error(
        chalk.red(
          t("Error: [check-markdown] {{error}}", {
            error: e instanceof Error ? e.message : String(e),
          })
        )
      );
      process.exit(1);
    }
  });

program
  .command("export-ui-xliff")
  .description(
    t(
      "Export UI strings from strings.json to XLIFF 2.0 (one .xliff per target locale); -l/--locale <codes> selects targets (comma-separated; optional)"
    )
  )
  .option(
    "-l, --locale <codes>",
    t("Target locales (comma-separated); default: ui-languages.json or config.targetLocales")
  )
  .option(
    "-o, --output-dir <path>",
    t("Output directory for .xliff files (default: same directory as strings.json)")
  )
  .option(
    "--untranslated-only",
    t("Include only units that have no translation for the target locale"),
    false
  )
  .option("--dry-run", t("Print paths that would be written without writing files"), false)
  .option(
    "--ui-block <selector>",
    t(
      "UI block to run: zero-based index, description, or strings.json path (default: every block with sourceRoots)"
    )
  )
  .action((_a, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const o = cmd.opts() as {
      locale?: string;
      outputDir?: string;
      untranslatedOnly?: boolean;
      dryRun?: boolean;
      uiBlock?: string;
    };
    try {
      runExportUIXliff(config, {
        cwd: projectRoot,
        locales: o.locale ?? null,
        outputDir: o.outputDir,
        untranslatedOnly: Boolean(o.untranslatedOnly),
        dryRun: Boolean(o.dryRun),
        uiBlock: o.uiBlock,
      });
    } catch (e) {
      console.error(
        chalk.red(
          t("Error: [export-ui-xliff] {{error}}", {
            error: e instanceof Error ? e.message : String(e),
          })
        )
      );
      process.exit(1);
    }
  })
  .addHelpText(
    "after",
    `\n${t(`Examples:
  ai-i18n-tools export-ui-xliff -l de,fr
  ai-i18n-tools export-ui-xliff --locale ja --untranslated-only --dry-run`)}\n`
  );

program
  .command("sync")
  .description(
    t(
      "Extract UI strings (if enabled), then translate UI / SVG (if features.translateSVG + svg) / docs unless skipped with --no-*; -l/--locale <codes> applies to UI, SVG, and docs targets (comma-separated; optional)"
    )
  )
  .option(
    "-l, --locale <codes>",
    t(
      "Target locales for translate-ui, translate-svg, and translate-docs steps, comma-separated (optional; defaults from config / ui-languages.json)"
    )
  )
  .option(
    "-p, --path <path>",
    t("Only translate files under this path (docs/SVG); project-relative or absolute")
  )
  .option("-f, --file <path>", t("Same as --path"))
  .option("--dry-run", t("No writes / no API"), false)
  .option(
    "--force",
    t("Docs: clear file tracking and ignore segment cache (not combinable with --force-update)"),
    false
  )
  .option(
    "--force-update",
    t("Docs: re-process even when file tracking matches; segment cache still applies"),
    false
  )
  .option(
    "--check-cache",
    t("Re-validate cached segments even when file tracking matches, for every locale"),
    false
  )
  .option(
    "--recheck-glossary-warnings",
    t(
      "Re-translate markdown segments cached with a glossary label warning. Unflagged segments stay cached"
    ),
    false
  )
  .option("--no-ui", t("Skip UI strings translation"), false)
  .option(
    "--ui-block <selector>",
    t(
      "UI block for the UI phase: zero-based index, description, or strings.json path (default: every block with sourceRoots)"
    )
  )
  .option(
    "--no-svg",
    t("Skip SVG file translation (when features.translateSVG and config.svg)"),
    false
  )
  .option(
    "--no-docs",
    t("Skip translate-docs (markdown, MDX, Astro, Docusaurus catalog JSON)"),
    false
  )
  .option("--no-json", t("Skip generic json[] translation (translate-json)"), false)
  .option(
    "-j, --concurrency <n>",
    t("Max parallel target locales for translate steps (default: config)")
  )
  .option(
    "-b, --batch-concurrency <n>",
    t("Max parallel batch API calls per file for docs (default: config)")
  )
  .option(
    "--emphasis-placeholders",
    t(
      "Mask markdown emphasis delimiters (**, *, _, ~~) as placeholders before translation for all locales (unless docs[].emphasisPlaceholders overrides); CJK/RTL use this by default when flag is omitted"
    ),
    false
  )
  .option(
    "--no-emphasis-placeholders",
    t(
      "Do not mask markdown emphasis (overrides CJK/RTL default and --emphasis-placeholders when not contradicted by docs[].emphasisPlaceholders)"
    ),
    false
  )
  .action(async (_a, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const syncOpts = cmd.opts() as {
      force?: boolean;
      forceUpdate?: boolean;
    };
    const noDocs = negatedCliOptionSet(cmd, "docs");
    const noJson = negatedCliOptionSet(cmd, "json");
    if (!noDocs && syncOpts.force && syncOpts.forceUpdate) {
      console.error(
        chalk.red(
          "\n" +
            t("Error: Use either --force or --force-update, not both.") +
            "\n" +
            t("   --force: docs ignore segment cache and clear file tracking.") +
            "\n" +
            t(
              "   --force-update: docs re-run when file tracking would skip; segment cache still applies."
            ) +
            "\n"
        )
      );
      cmd.outputHelp();
      process.exit(1);
    }
    const noUi = negatedCliOptionSet(cmd, "ui");
    const noSvg = negatedCliOptionSet(cmd, "svg");
    const g = cmd.optsWithGlobals() as { writeLogs?: boolean | string };
    const cacheDir = path.join(projectRoot, config.cacheDir);
    const logPath = activateWriteLogs(g.writeLogs, cacheDir, "sync");
    let uiLocales: string[];
    let translateOpts: TranslateRunOptions;
    try {
      ({ uiLocales, translateOpts } = buildTranslateOpts(cmd, config, projectRoot, logPath));
    } catch (e) {
      console.error(
        chalk.red(t("Error: {{error}}", { error: e instanceof Error ? e.message : String(e) }))
      );
      process.exit(1);
    }
    const localeOpt = cmd.opts() as { locale?: string };
    const svgLocales = resolveLocalesForSvg(config, projectRoot, localeOpt.locale ?? null);
    try {
      await withTranslationProgress(cmd, logPath, () =>
        runSyncPipeline({
          config,
          projectRoot,
          uiLocales,
          svgLocales,
          translateOpts,
          noUi,
          noSvg,
          noDocs,
          noJson,
          uiBlock: (cmd.opts() as { uiBlock?: string }).uiBlock,
          localeFilter: localeOpt.locale,
        })
      );
    } catch (e) {
      if (exitIfRunInterrupted(e)) {
        return;
      }
      process.exit(1);
    }
  })
  .addHelpText(
    "after",
    `\n${t(`Examples:
  ai-i18n-tools sync -l de,fr
  ai-i18n-tools sync --locale ja --no-svg --dry-run
  ai-i18n-tools sync --no-docs --path docs/tutorial
  ai-i18n-tools sync --no-json`)}\n`
  );

const DEFAULT_STATUS_MAX_COLUMNS = 9;
/** Default `--max-columns` for `statistics` only (narrower matrices than `status` markdown tables). */
const DEFAULT_STATISTICS_MAX_COLUMNS = 6;

program
  .command("status")
  .description(t("Show UI string coverage and markdown translation status vs cache / output files"))
  .option(
    "--max-columns <n>",
    t("Max locale columns per markdown status table"),
    (v: string) => {
      const n = parseInt(String(v), 10);
      if (!Number.isFinite(n) || n < 1) {
        throw new InvalidArgumentError(t("Must be a positive integer."));
      }
      return n;
    },
    DEFAULT_STATUS_MAX_COLUMNS
  )
  .action((opts: { maxColumns: number }, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const cache = new TranslationCache(path.join(projectRoot, config.cacheDir));
    const locales = getDocumentationTargetLocaleCodes(config);
    const maxColumns = opts.maxColumns;

    const padVis = (s: string, width: number): string => {
      const visLen = visWidth(s);
      return s + " ".repeat(Math.max(0, width - visLen));
    };

    const printMarkdownTableChunk = (chunkLocales: string[], rows: string[][]) => {
      const headers = [t("File"), ...chunkLocales];
      const colW = Math.max(12, ...rows.map((r) => visWidth(r[0]!)), 8);
      const localeColW = Math.max(
        4,
        ...chunkLocales.map((l) => displayWidth(l)),
        ...rows.flatMap((r) => r.slice(1).map((c) => visWidth(String(c))))
      );
      const sep = (cols: string[]) => cols.join(" | ");
      console.log(
        sep(
          headers.map((h, i) =>
            i === 0 ? padVis(chalk.bold(h), colW) : padVis(chalk.bold(h), localeColW)
          )
        )
      );
      console.log(
        sep(
          headers.map((_, i) =>
            i === 0 ? chalk.bold("-".repeat(colW)) : chalk.bold("-".repeat(localeColW))
          )
        )
      );
      for (const r of rows) {
        console.log(
          sep(r.map((c, i) => (i === 0 ? padVis(String(c), colW) : padVis(String(c), localeColW))))
        );
      }
      console.log();
    };

    const printMarkdownTablesChunked = (rows: string[][]) => {
      const nLocales = locales.length;
      const chunkSize = maxColumns;
      if (nLocales === 0) {
        printMarkdownTableChunk(
          [],
          rows.map((r) => [r[0]!])
        );
        return;
      }
      const numChunks = Math.ceil(nLocales / chunkSize);
      const showChunkLabels = numChunks > 1;
      for (let start = 0; start < nLocales; start += chunkSize) {
        const end = Math.min(start + chunkSize, nLocales);
        const chunkLocales = locales.slice(start, end);
        const slicedRows = rows.map((r) => [r[0]!, ...r.slice(1 + start, 1 + end)]);
        if (showChunkLabels) {
          console.log(
            chalk.gray(
              t("Locales {{start}}–{{end}} of {{total}}", {
                start: start + 1,
                end,
                total: nLocales,
              })
            )
          );
        }
        printMarkdownTableChunk(chunkLocales, slicedRows);
      }
    };

    const uiStatusBlocks = config.ui
      .map((block, index) => ({
        block,
        index,
        stringsPath: resolveStringsJsonPath(block, projectRoot),
      }))
      .filter(
        (item) =>
          item.block.sourceRoots.some((root) => root.trim().length > 0) ||
          fs.existsSync(item.stringsPath)
      );
    for (const { block, index, stringsPath } of uiStatusBlocks) {
      let stringsData: Record<string, unknown> = {};
      try {
        stringsData = JSON.parse(fs.readFileSync(stringsPath, "utf8")) as Record<string, unknown>;
      } catch {
        console.log(chalk.red("\nWarning: Could not read strings.json: " + stringsPath));
      }

      const keys = Object.keys(stringsData);
      const total = keys.length;

      if (total > 0) {
        const uiLocales = resolveLocalesForUiBlock(config, block, projectRoot);

        const plainKeys = keys.filter((k) => !isPluralStringsEntry(stringsData[k] as never));
        const pluralKeys = keys.filter((k) => isPluralStringsEntry(stringsData[k] as never));

        const uiHeaders = [
          chalk.bold(t("Locale")),
          chalk.bold(t("Translated")),
          chalk.bold(t("Missing")),
          chalk.bold(t("Placeholder issues")),
          chalk.bold(t("Total")),
        ];
        const placeholderStyle = block.uiExtractor?.placeholderStyle ?? "default";
        const placeholderIssueRows = (subset: string[], loc: string): number => {
          let count = 0;
          for (const key of subset) {
            const row = stringsData[key];
            if (!row || typeof row !== "object") {
              continue;
            }
            const record = row as Record<string, unknown>;
            const source = typeof record.source === "string" ? record.source : "";
            const translated = record.translated;
            if (!translated || typeof translated !== "object" || Array.isArray(translated)) {
              continue;
            }
            const value = (translated as Record<string, unknown>)[loc];
            const messages = translationValuePlaceholderMessages(
              source,
              value,
              placeholderStyle,
              record.zeroDigit === true,
              pluralReferenceFormsFromRow(source, record.pluralSource)
            );
            if (messages.length > 0) {
              count++;
            }
          }
          return count;
        };

        const printUiSubset = (sectionTitle: string, subsetKeys: string[]) => {
          console.log(chalk.bold(sectionTitle));
          const n = subsetKeys.length;
          if (n === 0) {
            console.log(chalk.gray(`  ${t("(none)")}\n`));
            return;
          }
          const pct = (num: number) => Math.round((num / n) * 100);
          const uiRows: string[][] = [];
          for (const loc of uiLocales) {
            const translated = subsetKeys.filter((k) =>
              uiStringsEntryTranslatedForLocale(stringsData[k], loc)
            ).length;
            const missing = n - translated;
            const placeholderIssues = placeholderIssueRows(subsetKeys, loc);
            const translatedCell =
              chalk.green(String(translated)) + " " + chalk.gray(`${pct(translated)}%`);
            const missingCell =
              missing > 0
                ? chalk.yellow(String(missing)) + " " + chalk.gray(`${pct(missing)}%`)
                : chalk.green(String(missing)) + " " + chalk.gray(`${pct(missing)}%`);
            const placeholderCell =
              placeholderIssues > 0
                ? chalk.yellow(String(placeholderIssues))
                : chalk.green(String(placeholderIssues));
            uiRows.push([loc, translatedCell, missingCell, placeholderCell, String(n)]);
          }

          const localeColW = Math.max(
            6,
            visWidth(uiHeaders[0]!),
            ...uiLocales.map((l) => displayWidth(l))
          );
          const wTranslated = Math.max(
            visWidth(uiHeaders[1]!),
            ...uiRows.map((r) => visWidth(r[1]!))
          );
          const wMissing = Math.max(visWidth(uiHeaders[2]!), ...uiRows.map((r) => visWidth(r[2]!)));
          const wPlaceholders = Math.max(
            visWidth(uiHeaders[3]!),
            ...uiRows.map((r) => visWidth(r[3]!))
          );
          const wTotal = Math.max(visWidth(uiHeaders[4]!), ...uiRows.map((r) => visWidth(r[4]!)));
          const uiSep = (cols: string[]) => cols.join(" | ");

          console.log(
            uiSep([
              padVis(uiHeaders[0]!, localeColW),
              padVis(uiHeaders[1]!, wTranslated),
              padVis(uiHeaders[2]!, wMissing),
              padVis(uiHeaders[3]!, wPlaceholders),
              padVis(uiHeaders[4]!, wTotal),
            ])
          );
          console.log(
            uiSep([
              chalk.bold("-".repeat(localeColW)),
              chalk.bold("-".repeat(wTranslated)),
              chalk.bold("-".repeat(wMissing)),
              chalk.bold("-".repeat(wPlaceholders)),
              chalk.bold("-".repeat(wTotal)),
            ])
          );
          for (const r of uiRows) {
            console.log(
              uiSep([
                padVis(r[0]!, localeColW),
                padVis(r[1]!, wTranslated),
                padVis(r[2]!, wMissing),
                padVis(r[3]!, wPlaceholders),
                padVis(r[4]!, wTotal),
              ])
            );
          }
          console.log();
        };

        console.log("");
        printHeading(`${t("UI strings status")} — ${formatUiBlockLabel(index, block)}`);
        console.log(chalk.gray(`(${stringsPath})\n`));
        printUiSubset(t("Plain UI strings"), plainKeys);
        printUiSubset(t("Plural UI string groups"), pluralKeys);
      }
    }

    console.log("");
    printHeading(t("Translation status (markdown)"));
    console.log(
      chalk.gray(t("Legend: ")) +
        chalk.green("✓") +
        chalk.gray(t(" up to date  ")) +
        chalk.yellow("●") +
        chalk.gray(t(" stale or missing  ")) +
        chalk.gray("-") +
        chalk.gray(t(" not generated  ")) +
        chalk.red("?") +
        chalk.gray(t(" source read error"))
    );
    for (let bi = 0; bi < config.docs.length; bi++) {
      const block = config.docs[bi]!;
      const view = toDocTranslateConfig(config, block);
      const md = filterIgnored(
        filterFumadocsDotMarkdownSources(
          collectFilesByExtension(block.contentPaths, [".md", ".mdx"], projectRoot),
          view,
          config
        ),
        projectRoot
      );
      if (md.length === 0) {
        continue;
      }
      const desc =
        typeof block.description === "string" && block.description.trim()
          ? ` — ${block.description.trim()}`
          : "";
      if (config.docs.length > 1 || desc) {
        console.log("\n" + chalk.bold(`docs[${bi}]`) + `${desc} ` + `(${block.outputDir})` + "\n");
      }
      const rows: string[][] = [];
      for (const rel of md) {
        const abs = path.join(projectRoot, rel);
        const trackKey = documentationFileTrackingKey(bi, rel);
        let srcHash = "";
        try {
          srcHash = hashFileContent(fs.readFileSync(abs, "utf8"));
        } catch {
          rows.push([rel, ...locales.map(() => chalk.red("?"))]);
          continue;
        }
        const cells = locales.map((loc) => {
          const out = resolveTranslatedOutputPath(view, projectRoot, loc, rel, "markdown");
          const tracked = cache.getFileHash(trackKey, loc);
          if (!fs.existsSync(out)) {
            return chalk.gray("-");
          }
          if (tracked === srcHash) {
            return chalk.green("✓");
          }
          return chalk.yellow("●");
        });
        rows.push([rel, ...cells]);
      }
      printMarkdownTablesChunked(rows);
    }

    if (config.features.translateJson && config.json.length > 0) {
      const jsonLocales = getJsonTargetLocaleCodes(config);
      console.log("");
      printHeading(t("Translation status (json[])"));
      console.log(
        chalk.gray(t("Legend: ")) +
          chalk.green("✓") +
          chalk.gray(t(" up to date  ")) +
          chalk.yellow("●") +
          chalk.gray(t(" stale or missing  ")) +
          chalk.gray("-") +
          chalk.gray(t(" not generated  ")) +
          chalk.red("?") +
          chalk.gray(t(" source read error"))
      );
      for (let bi = 0; bi < config.json.length; bi++) {
        const block = config.json[bi]!;
        const files = resolveContentPathEntries(block.contentPaths, {
          projectRoot,
          extensions: [".json"],
        });
        if (files.length === 0) {
          continue;
        }
        const desc =
          typeof block.description === "string" && block.description.trim()
            ? ` — ${block.description.trim()}`
            : "";
        console.log(
          "\n" + chalk.bold(`json[${bi}]`) + `${desc} ` + `(${block.outputPathTemplate})` + "\n"
        );
        const rows: string[][] = [];
        for (const rel of files) {
          const abs = path.join(projectRoot, rel);
          const trackKey = jsonBlockFileTrackingKey(bi, rel);
          let srcHash = "";
          try {
            srcHash = hashFileContent(fs.readFileSync(abs, "utf8"));
          } catch {
            rows.push([rel, ...jsonLocales.map(() => chalk.red("?"))]);
            continue;
          }
          const cells = jsonLocales.map((loc) => {
            const out = expandJsonBlockOutputPath(block.outputPathTemplate, projectRoot, loc, rel);
            const tracked = cache.getFileHash(trackKey, loc);
            if (!fs.existsSync(out)) {
              return chalk.gray("-");
            }
            if (tracked === srcHash) {
              return chalk.green("✓");
            }
            return chalk.yellow("●");
          });
          rows.push([rel, ...cells]);
        }
        const nLocales = jsonLocales.length;
        const chunkSize = maxColumns;
        if (nLocales === 0) {
          printMarkdownTableChunk(
            [],
            rows.map((r) => [r[0]!])
          );
        } else {
          const numChunks = Math.ceil(nLocales / chunkSize);
          const showChunkLabels = numChunks > 1;
          for (let start = 0; start < nLocales; start += chunkSize) {
            const end = Math.min(start + chunkSize, nLocales);
            const chunkLocales = jsonLocales.slice(start, end);
            const slicedRows = rows.map((r) => [r[0]!, ...r.slice(1 + start, 1 + end)]);
            if (showChunkLabels) {
              console.log(
                chalk.gray(
                  t("Locales {{start}}–{{end}} of {{total}}", {
                    start: start + 1,
                    end,
                    total: nLocales,
                  })
                )
              );
            }
            printMarkdownTableChunk(chunkLocales, slicedRows);
          }
        }
      }
    }

    cache.close();
  });

program
  .command("statistics")
  .description(
    t(
      "Show documentation cache and strings.json statistics (same aggregates as Translation Dashboard → Statistics)"
    )
  )
  .option(
    "--max-columns <n>",
    t("Max locale columns per model × locale table"),
    (v: string) => {
      const n = parseInt(String(v), 10);
      if (!Number.isFinite(n) || n < 1) {
        throw new InvalidArgumentError(t("Must be a positive integer."));
      }
      return n;
    },
    DEFAULT_STATISTICS_MAX_COLUMNS
  )
  .action((opts: { maxColumns: number }, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const chunkSize = opts.maxColumns;

    const cacheDir = path.join(projectRoot, config.cacheDir);
    const cache = new TranslationCache(cacheDir);

    const glossaryPath = config.glossary?.userGlossary
      ? path.join(projectRoot, config.glossary.userGlossary)
      : null;

    const padVis = (s: string, width: number): string => {
      const visLen = visWidth(s);
      return s + " ".repeat(Math.max(0, width - visLen));
    };

    const pctPart = (count: number, total: number): string => {
      if (total === 0) return "—";
      return `${((100 * count) / total).toFixed(1)}%`;
    };

    /** Same slicing pattern as `status` `printMarkdownTablesChunked`: multiple tables when locales exceed chunk size. */
    function runChunkedLocaleTables(
      locales: string[],
      printChunk: (chunkLocales: string[]) => void
    ): void {
      const nLocales = locales.length;
      if (nLocales === 0) {
        return;
      }
      const numChunks = Math.ceil(nLocales / chunkSize);
      const showChunkLabels = numChunks > 1;
      for (let start = 0; start < nLocales; start += chunkSize) {
        const end = Math.min(start + chunkSize, nLocales);
        const chunkLocales = locales.slice(start, end);
        if (showChunkLabels) {
          console.log(
            chalk.gray(
              t("Locales {{start}}–{{end}} of {{total}}", {
                start: start + 1,
                end,
                total: nLocales,
              })
            )
          );
        }
        printChunk(chunkLocales);
      }
    }

    const { cache: c, glossary: gl } = computeProjectStats({
      cache,
      stringsPath: null,
      glossaryPath,
      sourceLocale: config.sourceLocale,
      targetLocales: config.targetLocales,
    });

    const uiCatalogs = config.ui
      .map((block, index) => ({
        block,
        index,
        stringsPath: resolveStringsJsonPath(block, projectRoot),
      }))
      .filter(
        (item) =>
          item.block.sourceRoots.some((root) => root.trim().length > 0) ||
          fs.existsSync(item.stringsPath)
      );
    for (const catalog of uiCatalogs) {
      const stringsPath = catalog.stringsPath;
      const ui = computeProjectStats({
        cache,
        stringsPath,
        glossaryPath: null,
        sourceLocale: config.sourceLocale,
        targetLocales: effectiveUiTargetLocales(config, catalog.block),
      }).uiStrings;

      console.log("");
      printHeading(
        `${t("UI strings (strings.json)")} — ${formatUiBlockLabel(catalog.index, catalog.block)}`
      );
      console.log(chalk.gray(`(${stringsPath})\n`));

      if (!ui.available) {
        console.log(chalk.gray(`${t("strings.json not configured or missing.")}\n`));
      } else {
        console.log(
          chalk.gray(
            `${t("{{total}} entries ({{plain}} plain, {{plural}} plural)", {
              total: ui.totalEntries,
              plain: ui.plainTotal,
              plural: ui.pluralTotal,
            })}\n`
          )
        );
        const uiCardLabelW = 22;
        const uiCardLines: [string, string][] = [
          [t("Plain entries"), String(ui.plainTotal)],
          [t("Plural groups"), String(ui.pluralTotal)],
        ];
        for (const [label, val] of uiCardLines) {
          console.log(`${padVis(`${label}:`, uiCardLabelW)} ${val}`);
        }
        console.log();

        const totalUiModelUsage = ui.byModel.reduce((sum, r) => sum + r.count, 0);
        const uiModelHeaders = [
          chalk.bold(t("Model")),
          chalk.bold(t("Entries")),
          chalk.bold(t("% of total")),
        ];
        const uiModelRows: string[][] = ui.byModel.map((row) => [
          row.model,
          String(row.count),
          totalUiModelUsage === 0 ? "—" : `${pctPart(row.count, totalUiModelUsage)}`,
        ]);
        const wUiModel = Math.max(
          visWidth(uiModelHeaders[0]!),
          ...uiModelRows.map((r) => visWidth(r[0]!)),
          5
        );
        const wUiEnt = Math.max(
          visWidth(uiModelHeaders[1]!),
          ...uiModelRows.map((r) => visWidth(r[1]!)),
          8
        );
        const wUiPct = Math.max(
          visWidth(uiModelHeaders[2]!),
          ...uiModelRows.map((r) => visWidth(r[2]!)),
          10
        );
        const uiSep = (cols: string[]) => cols.join(" | ");
        console.log(chalk.bold(t("By model")));
        console.log(
          uiSep([
            padVis(uiModelHeaders[0]!, wUiModel),
            padVis(uiModelHeaders[1]!, wUiEnt),
            padVis(uiModelHeaders[2]!, wUiPct),
          ])
        );
        console.log(
          uiSep([
            chalk.bold("-".repeat(wUiModel)),
            chalk.bold("-".repeat(wUiEnt)),
            chalk.bold("-".repeat(wUiPct)),
          ])
        );
        for (const r of uiModelRows) {
          console.log(
            uiSep([padVis(r[0]!, wUiModel), padVis(r[1]!, wUiEnt), padVis(r[2]!, wUiPct)])
          );
        }
        console.log(
          uiSep([
            padVis(chalk.bold(t("Total")), wUiModel),
            padVis(String(totalUiModelUsage), wUiEnt),
            padVis(totalUiModelUsage === 0 ? "—" : "100.0%", wUiPct),
          ])
        );
        console.log();

        const uiMlMap = new Map<string, number>();
        for (const r of ui.byModelLocale) {
          uiMlMap.set(`${r.model}\0${r.locale}`, r.count);
        }
        const uiCatalogTotal = uiModelShareDenominator(ui);
        const uiLocTotals = new Map(
          ui.modelLocales.map((locale) => [locale, uiCatalogTotal] as const)
        );

        const printUiMatrixChunk = (chunkLocales: string[]) => {
          const headers = [chalk.bold(t("Model")), ...chunkLocales.map((loc) => chalk.bold(loc))];
          const colWidths = headers.map((h, i) =>
            Math.max(
              visWidth(h),
              ...ui.byModel.map((mRow) => {
                if (i === 0) return visWidth(mRow.model);
                const cnt = uiMlMap.get(`${mRow.model}\0${chunkLocales[i - 1]!}`) ?? 0;
                const tot = uiLocTotals.get(chunkLocales[i - 1]!) ?? 0;
                const cell = cnt === 0 ? "—" : `${cnt} (${pctPart(cnt, tot)})`;
                return visWidth(cell);
              })
            )
          );
          const sep = (cols: string[]) =>
            cols.map((cell, i) => padVis(cell, colWidths[i]!)).join(" | ");
          console.log(sep(headers.map((h) => String(h))));
          console.log(sep(headers.map((_, i) => chalk.bold("-".repeat(colWidths[i]!)))));
          for (const mRow of ui.byModel) {
            const cells = [mRow.model];
            for (const loc of chunkLocales) {
              const cnt = uiMlMap.get(`${mRow.model}\0${loc}`) ?? 0;
              const tot = uiLocTotals.get(loc) ?? 0;
              cells.push(
                cnt === 0 ? chalk.gray("—") : `${cnt} ${chalk.gray(`(${pctPart(cnt, tot)})`)}`
              );
            }
            console.log(sep(cells));
          }
          console.log();
        };

        const uiLocalesList = ui.modelLocales;
        if (uiLocalesList.length === 0) {
          console.log(chalk.bold(t("By model and locale")));
          console.log(chalk.gray(`  ${t("(no locale rows)")}\n`));
        } else {
          console.log(chalk.bold(t("By model and locale")));
          runChunkedLocaleTables(uiLocalesList, printUiMatrixChunk);
        }
      }
    }

    console.log("");
    printHeading(t("Documentation cache"));
    console.log(chalk.gray(`(${cacheDir})\n`));

    const docCardLabelW = 22;
    const docLines: [string, string][] = [
      [t("Total segments"), String(c.totalSegments)],
      [t("Stale"), String(c.staleSegments)],
      [t("Active"), String(c.activeSegments)],
      [t("Tracked files"), String(c.totalFiles)],
      [t("Unique filepaths"), String(c.uniqueFilepaths)],
      [t("Models used"), String(c.byModel.length)],
      [t("Glossary entries"), gl.available ? String(gl.totalTerms) : "0"],
    ];
    for (const [label, val] of docLines) {
      console.log(`${padVis(`${label}:`, docCardLabelW)} ${val}`);
    }
    console.log();

    const docModelHeaders = [
      chalk.bold(t("Model")),
      chalk.bold(t("Segments")),
      chalk.bold(t("% of total")),
    ];
    const docModelRows: string[][] = c.byModel.map((row) => [
      row.model,
      String(row.count),
      c.totalSegments === 0 ? "—" : `${pctPart(row.count, c.totalSegments)}`,
    ]);
    const wDocModel = Math.max(
      visWidth(docModelHeaders[0]!),
      ...docModelRows.map((r) => visWidth(r[0]!)),
      5
    );
    const wDocSeg = Math.max(
      visWidth(docModelHeaders[1]!),
      ...docModelRows.map((r) => visWidth(r[1]!)),
      9
    );
    const wDocPct = Math.max(
      visWidth(docModelHeaders[2]!),
      ...docModelRows.map((r) => visWidth(r[2]!)),
      10
    );
    const docSep = (cols: string[]) => cols.join(" | ");
    console.log(chalk.bold(t("By model")));
    console.log(
      docSep([
        padVis(docModelHeaders[0]!, wDocModel),
        padVis(docModelHeaders[1]!, wDocSeg),
        padVis(docModelHeaders[2]!, wDocPct),
      ])
    );
    console.log(
      docSep([
        chalk.bold("-".repeat(wDocModel)),
        chalk.bold("-".repeat(wDocSeg)),
        chalk.bold("-".repeat(wDocPct)),
      ])
    );
    for (const r of docModelRows) {
      console.log(
        docSep([padVis(r[0]!, wDocModel), padVis(r[1]!, wDocSeg), padVis(r[2]!, wDocPct)])
      );
    }
    console.log(
      docSep([
        padVis(chalk.bold(t("Total")), wDocModel),
        padVis(String(c.totalSegments), wDocSeg),
        padVis(c.totalSegments === 0 ? "—" : "100.0%", wDocPct),
      ])
    );
    console.log();

    const mlMap = new Map<string, number>();
    for (const r of c.byModelLocale) {
      mlMap.set(`${r.model}\0${r.locale}`, r.count);
    }
    const cacheLocTotals = new Map(c.byLocale.map((row) => [row.locale, row.total] as const));

    const printDocMatrixChunk = (chunkLocales: string[]) => {
      const headers = [chalk.bold(t("Model")), ...chunkLocales.map((loc) => chalk.bold(loc))];
      const colWidths = headers.map((h, i) =>
        Math.max(
          visWidth(h),
          ...c.byModel.map((mRow) => {
            if (i === 0) return visWidth(mRow.model);
            const cnt = mlMap.get(`${mRow.model}\0${chunkLocales[i - 1]!}`) ?? 0;
            const tot = cacheLocTotals.get(chunkLocales[i - 1]!) ?? 0;
            const cell = cnt === 0 ? "—" : `${cnt} (${pctPart(cnt, tot)})`;
            return visWidth(cell);
          })
        )
      );
      const sep = (cols: string[]) =>
        cols.map((cell, i) => padVis(cell, colWidths[i]!)).join(" | ");
      console.log(sep(headers.map((h) => String(h))));
      console.log(sep(headers.map((_, i) => chalk.bold("-".repeat(colWidths[i]!)))));
      for (const mRow of c.byModel) {
        const cells = [mRow.model];
        for (const loc of chunkLocales) {
          const cnt = mlMap.get(`${mRow.model}\0${loc}`) ?? 0;
          const tot = cacheLocTotals.get(loc) ?? 0;
          cells.push(
            cnt === 0 ? chalk.gray("—") : `${cnt} ${chalk.gray(`(${pctPart(cnt, tot)})`)}`
          );
        }
        console.log(sep(cells));
      }
      console.log();
    };

    const cacheLocales = c.byLocale.map((r) => r.locale);
    if (cacheLocales.length === 0) {
      console.log(chalk.bold(t("By model and locale")));
      console.log(chalk.gray(`  ${t("(no locale rows)")}\n`));
    } else {
      console.log(chalk.bold(t("By model and locale")));
      runChunkedLocaleTables(cacheLocales, printDocMatrixChunk);
    }

    cache.close();
  });

program
  .command("usage")
  .description(
    t(
      "Show recorded model API-call statistics and costs (same aggregates as Translation Dashboard → Usage & costs)"
    )
  )
  .option(
    "--since <when>",
    t(
      "Only usage since a date (YYYY-MM-DD) or window (30m, 1h, 6h, 12h, 24h, 7d, 30d, 1mo, 2mo, 3mo)"
    )
  )
  .option("--provider <name>", t("Filter by LLM provider key"))
  .option("--model <id>", t("Filter by model id"))
  .option("--operation <name>", t("Filter by operation (translate-docs, translate-ui, …)"))
  .option("-l, --locale <code>", t("Filter by locale"))
  .option("--outcome <kind>", t("Filter by outcome (accepted or discarded)"))
  .option("--clear", t("Delete recorded usage (detail rows and monthly totals)"))
  .option(
    "--older-than <when>",
    t("With --clear, delete usage older than a calendar window (1mo, 2mo, 3mo, 6mo, 1y, or all)")
  )
  .option("--dry-run", t("With --clear, report how many rows would be deleted without deleting"))
  .action(
    async (
      opts: {
        since?: string;
        provider?: string;
        model?: string;
        operation?: string;
        locale?: string;
        outcome?: string;
        clear?: boolean;
        olderThan?: string;
        dryRun?: boolean;
      },
      cmd
    ): Promise<void> => {
      const { configFlag, cwd, providerOverride } = withConfig(cmd);
      const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
      const outcomeRaw = opts.outcome?.trim();
      if (outcomeRaw && outcomeRaw !== "accepted" && outcomeRaw !== "discarded") {
        console.error(chalk.red(t("--outcome must be accepted or discarded.")));
        process.exit(1);
      }
      if (opts.olderThan !== undefined && !opts.clear) {
        console.error(chalk.red(t("--older-than requires --clear.")));
        process.exit(1);
      }
      await runUsage(config, projectRoot, {
        since: opts.since,
        provider: opts.provider,
        model: opts.model,
        operation: opts.operation,
        locale: opts.locale,
        outcome: outcomeRaw === "accepted" || outcomeRaw === "discarded" ? outcomeRaw : undefined,
        clear: Boolean(opts.clear),
        olderThan: opts.olderThan,
        dryRun: Boolean(opts.dryRun),
      });
    }
  );

program
  .command("cleanup")
  .description(
    t(
      "Clear the markdown_source_issues table, then run sync --force-update (extract, UI, SVG, docs) so it repopulates with only currently-configured docs; then clean stale segment rows (null last_hit_at / empty filepath), remove orphaned file_tracking keys, translation rows, and translation_failures when resolved paths are missing on disk, and drop cache rows for locales absent from config (SQLite; does not delete generated files — use purge-locale for that)"
    )
  )
  .option("--dry-run", t("Show only"), false)
  .option(
    "--backup <path>",
    t("Write a SQLite backup to <path> before modifications (no backup is made unless this is set)")
  )
  .action(async (opts: { dryRun?: boolean; backup?: string }, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config: loaded, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);

    const dryTag = opts.dryRun ? t(" (dry-run)") : "";
    const g = cmd.optsWithGlobals() as {
      verbose?: boolean;
      writeLogs?: boolean | string;
      debugFailed?: boolean;
    };
    const cacheDir = path.join(projectRoot, loaded.cacheDir);
    const logPath = activateWriteLogs(g.writeLogs, cacheDir, "cleanup");
    const { uiLocales, translateOpts } = buildCleanupSyncTranslateOpts(
      loaded,
      projectRoot,
      logPath,
      g,
      Boolean(opts.dryRun)
    );
    const svgLocales = resolveLocalesForSvg(loaded, projectRoot, null);
    printRunHeader({
      command: t("Cleanup"),
      scope: t("sync, then cache prune"),
      dryRun: Boolean(opts.dryRun),
    });

    activateTranslationProgress(cmd, logPath);
    try {
      // Clear markdown_source_issues up front so the sync --force-update below repopulates only the
      // currently-configured docs. This drops rows for files that were renamed, deleted, or removed
      // from `docs[].contentPaths` (a scan never revisits them, so they could otherwise linger
      // forever); anything not re-scanned can be rebuilt later with `check-markdown`.
      getProgressSession()?.beginPhase(t("Cache preparation"), {
        id: "cleanup-prepare",
        activity: t("clearing markdown source issues"),
      });
      {
        const preCache = new TranslationCache(cacheDir);
        try {
          const clearedMarkdownIssues = preCache.clearAllMarkdownIssues(Boolean(opts.dryRun));
          logPhaseDetail(
            t(
              "[cleanup] cleared markdown_source_issues before sync (repopulated by sync / check-markdown): {{count}}",
              { count: clearedMarkdownIssues }
            ) + dryTag
          );
          getProgressSession()?.endPhase({
            outcome: opts.dryRun ? "preview" : "done",
            detail: t("{{count}} markdown issue rows cleared", {
              count: clearedMarkdownIssues,
            }),
          });
        } finally {
          preCache.close();
        }
      }

      logPhaseDetail(t("[cleanup] Running sync --force-update first…"));
      try {
        await runSyncPipeline({
          config: loaded,
          projectRoot,
          uiLocales,
          svgLocales,
          translateOpts,
          noUi: false,
          noSvg: false,
          noDocs: false,
          noJson: false,
        });
      } catch (e) {
        if (exitIfRunInterrupted(e)) {
          return;
        }
        process.exit(1);
      }

      getProgressSession()?.beginPhase(t("Cache pruning"), {
        id: "cleanup-prune",
        activity: t("removing stale and orphaned cache rows"),
      });
      const cache = new TranslationCache(cacheDir);
      try {
        const shouldBackup = !opts.dryRun && Boolean(opts.backup);
        if (shouldBackup && opts.backup) {
          const backupPath = path.resolve(cwd, opts.backup);
          await cache.backupTo(backupPath);
          logPhaseDetail(t("[cleanup] Backup → {{path}}", { path: backupPath }));
        }

        const { count, deletedRows } = cache.cleanupStaleTranslations(Boolean(opts.dryRun));
        logPhaseDetail(t("[cleanup] stale: {{count}} rows", { plurals: true, count }) + dryTag);
        if (opts.dryRun && deletedRows.length) {
          logPhaseDetail(
            deletedRows
              .slice(0, 20)
              .map((r) => `  ${r.source_hash} ${r.locale}`)
              .join("\n")
          );
        }

        const prunedTracking = cache.pruneOrphanedFileTrackingByDisk(
          projectRoot,
          Boolean(opts.dryRun)
        );
        logPhaseDetail(
          t("[cleanup] orphaned file_tracking (missing on disk): {{count}}", {
            count: prunedTracking,
          }) + dryTag
        );

        let orphanTranslations = 0;
        for (const fp of cache.getUniqueFilepaths()) {
          const abs = resolveCacheTrackingKeyToAbs(projectRoot, fp);
          if (!fs.existsSync(abs)) {
            if (!opts.dryRun) {
              orphanTranslations += cache.deleteTranslationsByFilepath(fp);
            } else {
              orphanTranslations += 1;
            }
          }
        }
        logPhaseDetail(
          t("[cleanup] orphaned translations (missing on disk): {{count}}", {
            count: orphanTranslations,
          }) + dryTag
        );

        const prunedFailures = cache.pruneOrphanedTranslationFailures(
          projectRoot,
          Boolean(opts.dryRun)
        );
        logPhaseDetail(
          t("[cleanup] orphaned translation_failures: {{count}}", { count: prunedFailures }) +
            dryTag
        );

        const allowedLocales = getConfiguredCacheLocales(loaded);
        const prunedLocales = cache.pruneUnconfiguredLocales(allowedLocales, Boolean(opts.dryRun));
        logPhaseDetail(
          t("[cleanup] unconfigured locales (absent from config): {{count}} rows{{locales}}", {
            plurals: true,
            count: prunedLocales.count,
            locales:
              prunedLocales.locales.length > 0 ? ` [${prunedLocales.locales.join(", ")}]` : "",
          }) + dryTag
        );
        if (opts.dryRun && prunedLocales.byLocale.length > 0) {
          for (const row of prunedLocales.byLocale) {
            logPhaseDetail(
              `  ${row.locale}: translations=${row.translations}, file_tracking=${row.fileTracking}, failures=${row.failures}`
            );
          }
        }

        const prunedTotal =
          count + prunedTracking + orphanTranslations + prunedFailures + prunedLocales.count;
        getProgressSession()?.endPhase({
          outcome: opts.dryRun ? "preview" : prunedTotal === 0 ? "upToDate" : "done",
          detail: t("{{count}} cache rows pruned", { count: prunedTotal }),
        });
        console.log("");
        printHeading(t("Cleanup complete"));
        const cleanupIndent = "  ";
        printDetail(t("Stale rows:"), `${count}${dryTag}`, cleanupIndent);
        printDetail(t("Orphaned file tracking:"), `${prunedTracking}${dryTag}`, cleanupIndent);
        printDetail(t("Orphaned translations:"), `${orphanTranslations}${dryTag}`, cleanupIndent);
        printDetail(t("Orphaned failures:"), `${prunedFailures}${dryTag}`, cleanupIndent);
        printDetail(t("Unconfigured locales:"), `${prunedLocales.count}${dryTag}`, cleanupIndent);
      } catch (e) {
        getProgressSession()?.failPhase(e);
        printWarn(
          t("Sync finished, but cache pruning failed: {{error}}", {
            error: e instanceof Error ? e.message : String(e),
          })
        );
        process.exitCode = 1;
      } finally {
        cache.close();
      }
    } finally {
      stopProgressSession();
    }
  });

program
  .command("clean-temp")
  .description(
    t(
      "Find `*.log` and `cache.db.backup*.sqlite` under a directory tree, print paths (like find -print), then delete after `y` or with `-f` / `--force`"
    )
  )
  .option("-r, --root <path>", t("Directory to search (default: current working directory)"), ".")
  .option("-f, --force", t("Delete matching files without prompting"), false)
  .option("--dry-run", t("Print matching paths only; do not prompt or delete"), false)
  .action(async (opts: { root?: string; dryRun?: boolean; force?: boolean }) => {
    const rootDir = path.resolve(process.cwd(), opts.root ?? ".");
    await runCleanTemp({
      rootDir,
      dryRun: Boolean(opts.dryRun),
      force: Boolean(opts.force),
    });
  });

program
  .command("purge-locale")
  .description(
    t(
      "Delete all cached translations, file_tracking, and translation_failures rows for the given locale(s), plus the generated translated documents, the per-locale flat UI file, and the locale's strings.json entries (use --keep-files to purge only the cache)"
    )
  )
  .option(
    "-l, --locale <code>",
    t("Locale to purge (repeat for multiple)"),
    (val: string, prev: string[]) => [...prev, val],
    [] as string[]
  )
  .option("--dry-run", t("Show what would be deleted; do not delete"), false)
  .option("-y, --yes", t("Skip the confirmation prompt"), false)
  .option("-f, --force", t("Alias for --yes"), false)
  .option(
    "--keep-files",
    t("Only purge the SQLite cache; leave generated files and strings.json untouched"),
    false
  )
  .option(
    "--ui-block <selector>",
    t(
      "UI block to purge: zero-based index, description, or strings.json path (default: every block with sourceRoots)"
    )
  )
  .option(
    "--backup <path>",
    t("Write a SQLite backup to <path> before deletion (no backup is made unless this is set)")
  )
  .action(
    async (
      opts: {
        locale?: string[];
        dryRun?: boolean;
        yes?: boolean;
        force?: boolean;
        keepFiles?: boolean;
        backup?: string;
        uiBlock?: string;
      },
      cmd: Command
    ) => {
      const { configFlag, cwd, providerOverride } = withConfig(cmd);
      const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);

      const locales = opts.locale ?? [];
      if (locales.length === 0) {
        console.error(
          chalk.red(t("Error: No locales provided. Pass at least one -l / --locale <code>."))
        );
        process.exit(1);
      }

      await runPurgeLocale({
        cacheDir: path.join(projectRoot, config.cacheDir),
        locales,
        dryRun: Boolean(opts.dryRun),
        force: Boolean(opts.yes || opts.force),
        keepFiles: Boolean(opts.keepFiles),
        config,
        projectRoot,
        uiBlock: opts.uiBlock,
        backupPath: opts.backup ? path.resolve(cwd, opts.backup) : undefined,
      });
    }
  );

function runDashboardCommand(_opts: { port?: string }, cmd: Command): void {
  const { configFlag, cwd, providerOverride } = withConfig(cmd);
  const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
  let activeProvider = "";
  try {
    activeProvider = resolveActiveProvider(config);
  } catch (e) {
    console.warn(
      chalk.yellow(
        t("Dashboard models tab has no active provider: {{message}}", {
          message: e instanceof Error ? e.message : String(e),
        })
      )
    );
  }
  if (activeProvider) {
    try {
      resolveApiKey(resolveProviderSettings(activeProvider, config));
    } catch (e) {
      console.error(chalk.red(`[dashboard] ${e instanceof Error ? e.message : String(e)}`));
      process.exitCode = 1;
      return;
    }
  }

  const cmdOpts = cmd.opts() as { port?: string; noOpen?: boolean };
  const port = parseInt(cmdOpts.port || String(DEFAULT_DASHBOARD_PORT), 10);
  const cache = new TranslationCache(path.join(projectRoot, config.cacheDir));
  const uiCatalogs = config.ui
    .map((block, index) => ({
      id: String(index),
      label: formatUiBlockLabel(index, block),
      stringsJsonPath: resolveStringsJsonPath(block, projectRoot),
      sourceRoots: block.sourceRoots,
      placeholderStyle: block.uiExtractor?.placeholderStyle ?? "default",
    }))
    .filter(
      (item) =>
        item.sourceRoots.some((root) => root.trim().length > 0) ||
        fs.existsSync(item.stringsJsonPath)
    )
    .map(({ id, label, stringsJsonPath, placeholderStyle }) => ({
      id,
      label,
      stringsJsonPath,
      placeholderStyle,
    }));
  const glossaryPath = config.glossary?.userGlossary
    ? path.join(projectRoot, config.glossary.userGlossary)
    : null;
  const jsonSourceBlock = config.docs.find((b) => b.docusaurusCatalogDir?.trim());

  // Resolve the dashboard's OWN UI locale (the singleton was already reinitialized with config
  // `uiLanguage` during loadConfigOrExit); ship the matching flat bundle + direction to the browser.
  const uiLocale = getUiLocale();
  let triggerShutdown: () => void = () => {};
  const app = createTranslationDashboardApp(cache, {
    cwd: projectRoot,
    stringsJsonPath: uiCatalogs[0]?.stringsJsonPath ?? null,
    uiCatalogs,
    glossaryUserPath: glossaryPath,
    sourceLocale: config.sourceLocale,
    targetLocales: config.targetLocales,
    docusaurusCatalogDir: jsonSourceBlock?.docusaurusCatalogDir?.trim() || null,
    onShutdown: () => triggerShutdown(),
    uiI18n: {
      locale: uiLocale,
      dir: uiLocaleDirection(uiLocale),
      bundle: loadUiBundle(uiLocale),
    },
    providerPricing: collectProviderPricing(config.providers),
    configPath: resolveConfigFileLocation(configFlag, cwd),
    suggestion: {
      config,
      projectRoot,
      configPath: resolveConfigFileLocation(configFlag, cwd),
      activeProvider,
      providerNames: Object.keys(config.providers),
    },
    toolVersion: version,
    checkForUpdate: async () =>
      PACKAGE_VERSION && !updateCheckDisabled()
        ? checkForUpdate({ currentVersion: PACKAGE_VERSION })
        : null,
  });

  const staticDir = resolveDashboardAppStaticDir();
  if (fs.existsSync(staticDir) || isRunningInSea()) {
    app.use(createDashboardStaticMiddleware(staticDir));
  } else {
    console.warn(t("[dashboard] Static dir missing: {{dir}}", { dir: staticDir }));
  }

  const server = http.createServer(app);
  let shuttingDown = false;
  let cacheClosed = false;
  const closeCacheOnce = (): void => {
    if (cacheClosed) {
      return;
    }
    cacheClosed = true;
    try {
      // Checkpoints the WAL and closes the connection; SQLite then removes the `-wal` / `-shm`
      // sidecars (unless another process, e.g. an IDE SQLite viewer, still holds the file open).
      cache.close();
    } catch {
      // Best-effort close before exit.
    }
  };
  const shutdown = (signal?: "SIGINT" | "SIGTERM"): void => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    const exitCode = signal === "SIGINT" ? 130 : signal === "SIGTERM" ? 143 : 0;
    // `^C` is echoed on the banner's trailing blank line; drop to the next line.
    const prefix = signal ? "\n" : "";
    console.log(chalk.yellow(`${prefix}${t("[dashboard] Shutting down…")}`));
    server.close((err) => {
      closeCacheOnce();
      process.exit(err ? 1 : exitCode);
    });
    // Force-drain lingering keep-alive connections so `server.close` can complete promptly.
    server.closeAllConnections?.();
    // Safety net: flush the cache and exit even if `server.close` never fires (stuck sockets).
    setTimeout(() => {
      closeCacheOnce();
      process.exit(exitCode);
    }, 2000).unref();
  };
  triggerShutdown = () => shutdown();
  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));

  listenTranslationDashboardServer(server, port, (actualPort) => {
    console.log("");
    console.log(chalk.green(t("[dashboard] Listening on TCP port {{port}}", { port: actualPort })));
    if (actualPort !== port) {
      console.log(
        chalk.yellow(
          t(
            "[dashboard] Requested port {{requested}} was unavailable; using port {{actual}} instead.",
            {
              requested: port,
              actual: actualPort,
            }
          )
        )
      );
    }
    const url = `http://127.0.0.1:${actualPort}/`;
    console.log("");
    printHeading(t("ai-i18n-tools Translation Dashboard"));
    printDetail(t("Running at:"), url);
    if (!cmdOpts.noOpen) {
      openBrowser(url);
    }
    console.log("");
  });
}

program
  .command("dashboard")
  .alias("dash")
  .description(
    t(
      "Launch the Translation Dashboard (local web UI: cache segments, UI strings, glossary, failures, statistics, usage)"
    )
  )
  .option("-p, --port <n>", t("Port"), String(DEFAULT_DASHBOARD_PORT))
  .option("--no-open", t("Do not open the default browser"))
  .action(runDashboardCommand);

program
  .command("editor", { hidden: true })
  .description(t("Deprecated: use 'dashboard' instead"))
  .option("-p, --port <n>", t("Port"), String(DEFAULT_DASHBOARD_PORT))
  .option("--no-open", t("Do not open the default browser"))
  .action((_opts: { port?: string }, cmd: Command) => {
    console.warn(
      chalk.yellow(t("The 'editor' command is deprecated; use 'ai-i18n-tools dashboard' instead."))
    );
    runDashboardCommand(_opts, cmd);
  });

program
  .command("generate-ui-languages")
  .description(
    t("Write ui-languages.json from sourceLocale, targetLocales, and the master catalog")
  )
  .option("--master <path>", t("Path to ui-languages-complete.json (default: bundled data file)"))
  .option("--dry-run", t("Print JSON to stdout only; do not write the output file"), false)
  .option(
    "--ui-block <selector>",
    t(
      "UI block to run: zero-based index, description, or strings.json path (default: every block with sourceRoots)"
    )
  )
  .action((opts: { master?: string; dryRun?: boolean; uiBlock?: string }, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const masterPath = opts.master
      ? path.resolve(cwd, opts.master)
      : resolveDefaultUiLanguagesMasterPath();
    if (!bundledMasterAvailable(masterPath)) {
      console.error(chalk.red(t("Master file not found: {{path}}", { path: masterPath })));
      process.exit(1);
    }
    try {
      const selected = selectUiBlocks(config, opts.uiBlock);
      if (selected.length === 0) {
        console.log(
          chalk.gray(t("No UI blocks with sourceRoots to write a language manifest for."))
        );
        return;
      }
      for (const item of selected) {
        const result = runGenerateUiLanguages(
          {
            ...config,
            targetLocales: effectiveUiTargetLocales(config, item.block),
            languagesManifestPath: effectiveUiManifestRel(config, item.block, item.index),
          },
          projectRoot,
          {
            masterPath,
            dryRun: Boolean(opts.dryRun),
          }
        );
        logGenerateUiLanguagesWarnings(result.warnings);
        printHeading(formatUiBlockLabel(item.index, item.block));
        if (opts.dryRun) {
          console.log(JSON.stringify(result.rows, null, 2));
        } else {
          console.log(
            chalk.green(
              result.rows.length === 1
                ? t("Wrote {{path}} ({{count}} row)", {
                    path: result.outPath,
                    count: result.rows.length,
                  })
                : t("Wrote {{path}} ({{count}} rows)", {
                    path: result.outPath,
                    count: result.rows.length,
                  })
            )
          );
        }
      }
    } catch (e) {
      console.error(
        chalk.red(
          t("Error: [generate-ui-languages] {{error}}", {
            error: e instanceof Error ? e.message : String(e),
          })
        )
      );
      process.exit(1);
    }
  });

program
  .command("glossary-generate")
  .description(t("Write an empty glossary-user.csv with standard headers"))
  .option(
    "-o, --output <path>",
    t("Output path (default: config glossary.userGlossary or glossary-user.csv)")
  )
  .action((opts: { output?: string }, cmd) => {
    const { configFlag, cwd, providerOverride } = withConfig(cmd);
    const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
    const out = opts.output
      ? path.resolve(cwd, opts.output)
      : path.join(projectRoot, config.glossary?.userGlossary || "glossary-user.csv");
    const header = `"Original language string","locale","Translation","Force","Context"\n`;
    if (fs.existsSync(out)) {
      console.error(t("Refusing to overwrite existing file: {{path}}", { path: out }));
      process.exit(1);
    }
    writeAtomicUtf8(out, header);
    console.log(t("Wrote {{path}}", { path: out }));
  });

function glossaryReviewCliBase(cmd: Command): {
  cwd: string;
  config: ReturnType<typeof loadConfigOrExit>["config"];
  configPath: string;
} {
  const { configFlag, cwd, providerOverride } = withConfig(cmd);
  const { config, projectRoot } = loadConfigOrExit(configFlag, cwd, providerOverride);
  return {
    cwd: projectRoot,
    config,
    configPath: resolveConfigFileLocation(configFlag, cwd),
  };
}

const glossaryReviewCmd = program
  .command("glossary-review")
  .description(t("Review, acknowledge, correct, and model-check locked UI-label warnings"));

glossaryReviewCmd
  .command("report")
  .description(t("Write the current glossary-review report"))
  .option("--json", t("Print JSON instead of Markdown"), false)
  .option("-l, --locale <code>", t("Filter by locale"))
  .option("-p, --path <path>", t("Filter by document path"))
  .option("--status <status>", t("Filter by issue or decision status"))
  .option("--snapshot", t("Also write a timestamped Markdown snapshot"), false)
  .option("--dry-run", t("Print the report without writing files"), false)
  .action(
    (
      opts: {
        json?: boolean;
        locale?: string;
        path?: string;
        status?: string;
        snapshot?: boolean;
        dryRun?: boolean;
      },
      cmd: Command
    ) => {
      const base = glossaryReviewCliBase(cmd);
      process.exitCode = runGlossaryReviewReport({ ...base, ...opts });
    }
  );

glossaryReviewCmd
  .command("check")
  .description(t("Ask a model to review open glossary-label warnings"))
  .option("--json", t("Print JSON instead of Markdown"), false)
  .option("-l, --locale <code>", t("Filter by locale"))
  .option("-p, --path <path>", t("Filter by document path"))
  .option("--dry-run", t("Count the open warnings without calling a model"), false)
  .option("--no-apply-acks", t("Leave model-confirmed false positives open"))
  .option("--apply-fixes", t("Save validated corrections suggested by the model"), false)
  .option(
    "--model <id>",
    t("Review with this model only (default: configured translationModels fallback chain)")
  )
  .action(
    async (
      opts: {
        json?: boolean;
        locale?: string;
        path?: string;
        dryRun?: boolean;
        applyAcks?: boolean;
        applyFixes?: boolean;
        model?: string;
      },
      cmd: Command
    ) => {
      const base = glossaryReviewCliBase(cmd);
      process.exitCode = await runGlossaryReviewCheck({ ...base, ...opts });
    }
  );

glossaryReviewCmd
  .command("ack")
  .description(t("Acknowledge one or more glossary-review issues"))
  .argument("<ids...>", t("Issue ids"))
  .option("--note <text>", t("Optional reason"))
  .option("--revision <n>", t("Expected glossary-review.json revision"))
  .option("--dry-run", t("Validate without writing"), false)
  .action(
    (ids: string[], opts: { note?: string; revision?: string; dryRun?: boolean }, cmd: Command) => {
      const base = glossaryReviewCliBase(cmd);
      process.exitCode = runGlossaryReviewAck({
        ...base,
        ids,
        note: opts.note,
        dryRun: opts.dryRun,
        ...(opts.revision !== undefined ? { revision: Number(opts.revision) } : {}),
      });
    }
  );

glossaryReviewCmd
  .command("fix")
  .description(t("Save an approved translation for one glossary-review segment"))
  .argument("<id>", t("Issue id"))
  .requiredOption("--text <translation>", t("Approved translation"))
  .option("--note <text>", t("Optional reason"))
  .option("--revision <n>", t("Expected glossary-review.json revision"))
  .option("--dry-run", t("Validate without writing"), false)
  .action(
    async (
      id: string,
      opts: { text: string; note?: string; revision?: string; dryRun?: boolean },
      cmd: Command
    ) => {
      const base = glossaryReviewCliBase(cmd);
      process.exitCode = await runGlossaryReviewFix({
        ...base,
        ids: [id],
        text: opts.text,
        note: opts.note,
        dryRun: opts.dryRun,
        ...(opts.revision !== undefined ? { revision: Number(opts.revision) } : {}),
      });
    }
  );

glossaryReviewCmd
  .command("undo")
  .description(t("Remove saved glossary-review decisions"))
  .argument("<ids...>", t("Decision or issue ids"))
  .option("--revision <n>", t("Expected glossary-review.json revision"))
  .option("--dry-run", t("Validate without writing"), false)
  .action((ids: string[], opts: { revision?: string; dryRun?: boolean }, cmd: Command) => {
    const base = glossaryReviewCliBase(cmd);
    process.exitCode = runGlossaryReviewUndo({
      ...base,
      ids,
      dryRun: opts.dryRun,
      ...(opts.revision !== undefined ? { revision: Number(opts.revision) } : {}),
    });
  });

glossaryReviewCmd
  .command("attach")
  .description(t("Attach a saved decision to a reviewed source segment"))
  .argument("<id>", t("Decision id"))
  .requiredOption("-p, --path <path>", t("Current document path"))
  .requiredOption("--source-hash <hash>", t("Current source hash"))
  .option("-l, --locale <code>", t("Locale"))
  .option("--revision <n>", t("Expected glossary-review.json revision"))
  .option("--dry-run", t("Validate without writing"), false)
  .action(
    (
      id: string,
      opts: {
        path: string;
        sourceHash: string;
        locale?: string;
        revision?: string;
        dryRun?: boolean;
      },
      cmd: Command
    ) => {
      const base = glossaryReviewCliBase(cmd);
      process.exitCode = runGlossaryReviewAttach({
        ...base,
        ids: [id],
        attachPath: opts.path,
        sourceHash: opts.sourceHash,
        locale: opts.locale,
        dryRun: opts.dryRun,
        ...(opts.revision !== undefined ? { revision: Number(opts.revision) } : {}),
      });
    }
  );

glossaryReviewCmd
  .command("audit")
  .description(t("Scan source files and saved glossary-review decisions"))
  .option("--json", t("Print JSON"), false)
  .action((opts: { json?: boolean }, cmd: Command) => {
    const base = glossaryReviewCliBase(cmd);
    process.exitCode = runGlossaryReviewAudit({ ...base, json: opts.json });
  });

glossaryReviewCmd
  .command("prune")
  .description(t("Preview unused glossary-review decisions"))
  .option("--yes", t("Delete the previewed decisions"), false)
  .option("--revision <n>", t("Expected glossary-review.json revision"))
  .option("--dry-run", t("Preview only"), false)
  .action((opts: { yes?: boolean; revision?: string; dryRun?: boolean }, cmd: Command) => {
    const base = glossaryReviewCliBase(cmd);
    process.exitCode = runGlossaryReviewPrune({
      ...base,
      yes: opts.yes,
      dryRun: opts.dryRun,
      ...(opts.revision !== undefined ? { revision: Number(opts.revision) } : {}),
    });
  });

const completionsCmd = program
  .command("completions")
  .alias("completion")
  .description(t("Print, install, or refresh static shell completion scripts"))
  .argument("[shell]", t("bash | zsh | fish | tcsh | ksh | powershell"))
  .action((shell: string | undefined) => {
    if (!shell) {
      console.error(
        t("Pass a shell: bash, zsh, fish, tcsh, ksh, or powershell. Or use completions install.")
      );
      process.exitCode = 1;
      return;
    }
    process.exitCode = runCompletionsPrint(program, shell);
  });

completionsCmd
  .command("install")
  .description(
    t("Write completion scripts for the current shell into the user completion directory")
  )
  .argument("[shell]", t("bash | zsh | fish | tcsh | ksh | powershell"))
  .action((shell: string | undefined) => {
    process.exitCode = runCompletionsInstall(program, shell);
  });

completionsCmd
  .command("refresh")
  .description(t("Rewrite previously installed completion scripts for this version"))
  .action(() => {
    process.exitCode = runCompletionsRefresh(program);
  });

program.addHelpText("after", ROOT_CLI_HELP_AFTER);

function isDirectCliRun(): boolean {
  if (isRunningInSea()) {
    return true;
  }
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  const resolved = path.resolve(entry);
  const base = path.basename(resolved);
  if (base === "ai-i18n-tools" || base === "ai-i18n-tools.mjs" || base === "ai-i18n-tools.exe") {
    return true;
  }
  try {
    return resolved === fileURLToPath(import.meta.url);
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    return false;
  }
}

if (isDirectCliRun()) {
  installTrailingBlankLine();
  void program.parseAsync();
}

export { program };
