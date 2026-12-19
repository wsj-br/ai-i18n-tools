import fs from "fs";
import path from "path";
import { createRequire } from "node:module";
import chalk from "chalk";
import { loadConfiguredModelCatalogStatus } from "./check-models.js";
import { resolveConfigFileLocation, warnDotenvLoaded } from "./helpers.js";
import {
  cacheDirectoryIgnorePatterns,
  cacheGitignorePatterns,
  ensureProjectGitignore,
  gitignorePatternSet,
  normalizeCacheDir,
  requiredGitignorePatterns,
} from "./project-gitignore.js";
import { BUILD_TIMESTAMP_ISO, PACKAGE_VERSION } from "../build-info.generated.js";
import { TranslationCache } from "../core/cache.js";
import {
  applyEnvOverrides,
  applyProviderOverrideToRawInput,
  collectI18nBusinessRuleIssues,
  explicitFeatureFlagsFor,
  mergeWithDefaults,
  resolveTranslationModels,
} from "../core/config.js";
import {
  assertDocSystemLocaleSubpath,
  normalizeI18nConfigDocsOutput,
} from "../core/docs-output-normalize.js";
import {
  findApiKeyEnvName,
  resolveActiveProvider,
  resolveProviderSettings,
  type ResolvedProviderSettings,
} from "../core/llm-providers.js";
import { normalizeLocale } from "../core/locale-utils.js";
import { benchmarkCachePath, readBenchmarkCache } from "../core/model-benchmarks.js";
import { resolveContentPathEntries } from "../core/resolve-content-paths.js";
import { bundledMasterAvailable } from "../core/sea-assets.js";
import type { I18nConfig } from "../core/types.js";
import { i18nConfigSchema } from "../core/types.js";
import { getUiExtractorConfig } from "../core/ui-extractor-config.js";
import {
  configHasDocWork,
  configHasJsonWork,
  configHasUiWork,
  effectiveUiTargetLocales,
  resolveLocalesForUiBlock,
  resolveUiBlockPaths,
  uiBlockHasSourceRoots,
} from "../core/ui-blocks.js";
import {
  expandDocTargetLocalesInRawInput,
  expandJsonTargetLocalesInRawInput,
  expandTargetLocalesFileReferenceInRawInput,
  getDocumentationTargetLocaleCodes,
} from "../core/ui-languages.js";
import {
  isLocaleInUiLanguagesMaster,
  loadUiLanguagesMaster,
  resolveBundledUiLanguagesCompletePath,
} from "../core/ui-languages-catalog.js";
import { loadTranslationContext } from "../glossary/translation-context.js";
import { catalogPlaceholderHits } from "../core/ui-placeholder-audit.js";
import { t } from "../i18n/index.js";
import {
  TOOL_ENV_NAMES,
  apiKeyEnvNamesFromRawConfig,
  loadDotenv,
  providerApiKeyEnvNames,
  type LoadDotenvResult,
} from "../utils/load-dotenv.js";
import { displayWidth } from "../utils/table.js";

const require = createRequire(import.meta.url);

const DOC_EXTENSIONS = [".md", ".mdx", ".astro", ".html", ".htm"] as const;
const JSON_EXTENSIONS = [".json"] as const;
const DEFAULT_UI_EXTENSIONS = [".js", ".jsx", ".ts", ".tsx"];
const GITHUB_RELEASES_LATEST = "https://api.github.com/repos/wsj-br/ai-i18n-tools/releases/latest";
/** Whole doctor line, including the `  ✓  ` prefix, stays within a normal terminal width. */
const REPORT_LINE_WIDTH = 80;
const PASSING_CHECK_PREFIX = "  ✓  ";
const GITHUB_RELEASES_PAGE = "https://github.com/wsj-br/ai-i18n-tools/releases";

export type DoctorStatus = "pass" | "warn" | "fail";

/** No error. A warning uses this status unless `--strict` is set. */
export const DOCTOR_EXIT_OK = 0;
/** `--strict` found at least one warning and no error. */
export const DOCTOR_EXIT_WARNING = 1;
/** At least one error. */
export const DOCTOR_EXIT_ERROR = 2;

export function doctorExitCode(errors: number, warnings: number, strict: boolean): number {
  if (errors > 0) {
    return DOCTOR_EXIT_ERROR;
  }
  if (strict && warnings > 0) {
    return DOCTOR_EXIT_WARNING;
  }
  return DOCTOR_EXIT_OK;
}

export interface DoctorCheck {
  section: string;
  status: DoctorStatus;
  message: string;
  /** Informational pass. Printed with a dot instead of a check mark. */
  note?: boolean;
  /**
   * Environment entries printed as one wrapped list. The report breaks on these
   * items; `message` is the same list on one line for `--json`.
   */
  inlineItems?: string[];
}

export interface RunDoctorOptions {
  configFlag?: string;
  cwd: string;
  providerOverride?: string;
  local?: boolean;
  strict?: boolean;
  json?: boolean;
  /** Append missing `.gitignore` lines, then report the file. */
  fixGitignore?: boolean;
  sea?: boolean;
  execPath?: string;
  argv1?: string;
  fetchImpl?: typeof fetch;
  /**
   * Variables already read at CLI startup. `doctor` does not read the files again once an API key
   * is set, so the Environment section uses this result.
   */
  dotenvLoaded?: LoadDotenvResult;
}

export interface RunDoctorResult {
  exitCode: number;
  checks: DoctorCheck[];
}

export function describeRuntime(input: { sea: boolean; execPath: string; argv1: string }): string {
  if (input.sea) {
    return t("standalone executable {{path}}", { path: input.execPath });
  }
  return t("Node.js package {{entry}} (node {{execPath}})", {
    entry: input.argv1,
    execPath: input.execPath,
  });
}

export function describeInstalledVersion(latestRelease = false): string {
  const version = PACKAGE_VERSION || "0.0.0";
  const build = BUILD_TIMESTAMP_ISO.trim() !== "" ? BUILD_TIMESTAMP_ISO.trim() : "unknown";
  const label = `${version} - ${build}`;
  if (latestRelease) {
    return t("version {{version}} (latest release)", { version: label });
  }
  return t("version {{version}}", { version: label });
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

/**
 * Provider keys the config file names. `undefined` when it leaves both `providers` and the legacy
 * `openrouter` block unset, so the built-in OpenRouter default is the configured provider.
 */
function providerNamesWrittenInConfig(raw: unknown): ReadonlySet<string> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return undefined;
  }
  const record = raw as Record<string, unknown>;
  const names = new Set<string>();
  let declared = false;
  const providers = record.providers;
  if (providers && typeof providers === "object" && !Array.isArray(providers)) {
    declared = true;
    for (const name of Object.keys(providers)) {
      names.add(name);
    }
  }
  if (record.openrouter !== undefined) {
    declared = true;
    names.add("openrouter");
  }
  return declared ? names : undefined;
}

/**
 * `mergeWithDefaults` deep-merges `providers`, so the default `openrouter` entry stays beside any
 * provider the file actually names. Drop those extras before doctor reports the provider list.
 */
function removeProvidersNotWrittenInConfig(
  merged: { providers?: unknown },
  declared: ReadonlySet<string>
): void {
  const providers = merged.providers;
  if (!providers || typeof providers !== "object" || Array.isArray(providers)) {
    return;
  }
  for (const name of Object.keys(providers)) {
    if (!declared.has(name)) {
      delete (providers as Record<string, unknown>)[name];
    }
  }
}

function supportedEnvNames(config: I18nConfig | null): string[] {
  const names = [...providerApiKeyEnvNames(), ...TOOL_ENV_NAMES];
  if (config) {
    for (const entry of Object.values(config.providers)) {
      const custom = entry.apiKeyEnv?.trim();
      if (custom) {
        names.push(custom);
      }
    }
  }
  return [...new Set(names)];
}

function secretEnvNames(config: I18nConfig | null): Set<string> {
  const names = new Set(providerApiKeyEnvNames());
  if (config) {
    for (const entry of Object.values(config.providers)) {
      const custom = entry.apiKeyEnv?.trim();
      if (custom) {
        names.add(custom);
      }
    }
  }
  return names;
}

function pipelineNeedsLlm(config: I18nConfig): boolean {
  const src = normalizeLocale(config.sourceLocale);
  const svgNeedsApi =
    config.features.translateSVG &&
    Boolean(config.svg) &&
    getDocumentationTargetLocaleCodes(config).some((locale) => normalizeLocale(locale) !== src);
  return (
    (config.features.translateUIStrings && configHasUiWork(config)) ||
    (config.features.translateDocs && configHasDocWork(config)) ||
    (config.features.translateJson && configHasJsonWork(config)) ||
    svgNeedsApi
  );
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function staticOutputDir(template: string): string | null {
  const norm = template.trim().replace(/\\/g, "/");
  if (!norm) {
    return null;
  }
  const brace = norm.indexOf("{");
  if (brace === -1) {
    const dir = path.posix.dirname(norm);
    return !dir || dir === "." ? null : dir;
  }
  const before = norm.slice(0, brace).replace(/\/+$/, "");
  return !before || before === "." ? null : before;
}

function hasScannableFile(abs: string, extensions: readonly string[]): boolean {
  const extSet = new Set(extensions.map((ext) => ext.toLowerCase()));
  const matches = (file: string): boolean => extSet.has(path.extname(file).toLowerCase());
  let stat: fs.Stats;
  try {
    stat = fs.statSync(abs);
  } catch {
    return false;
  }
  if (stat.isFile()) {
    return matches(abs);
  }
  if (!stat.isDirectory()) {
    return false;
  }
  const stack = [abs];
  while (stack.length > 0) {
    const dir = stack.pop()!;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile() && matches(full)) {
        return true;
      }
    }
  }
  return false;
}

function readUserVersion(dbFile: string): number | null {
  try {
    const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");
    const db = new DatabaseSync(dbFile, { readOnly: true });
    try {
      const row = db.prepare("PRAGMA user_version").get() as { user_version: number };
      return row.user_version;
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

export async function runDoctor(options: RunDoctorOptions): Promise<RunDoctorResult> {
  const checks: DoctorCheck[] = [];
  const section = {
    config: t("Config"),
    locales: t("Locales"),
    pipelines: t("Pipelines"),
    cache: t("Cache"),
    provider: t("Provider"),
    environment: t("Environment"),
    git: t("Git"),
  };

  const pass = (name: string, message: string, note = false, inlineItems?: string[]): void => {
    checks.push({
      section: name,
      status: "pass",
      message,
      ...(note ? { note: true } : {}),
      ...(inlineItems !== undefined && inlineItems.length > 0 ? { inlineItems } : {}),
    });
  };
  const warn = (name: string, message: string): void => {
    checks.push({ section: name, status: "warn", message });
  };
  const fail = (name: string, message: string): void => {
    checks.push({ section: name, status: "fail", message });
  };
  const finish = (): RunDoctorResult => {
    const passed = checks.filter((check) => check.status === "pass").length;
    const warnings = checks.filter((check) => check.status === "warn").length;
    const errors = checks.filter((check) => check.status === "fail").length;
    const exitCode = doctorExitCode(errors, warnings, options.strict === true);
    const summary = t("Summary: {{passed}} passed, {{warnings}} warnings, {{errors}} errors", {
      passed,
      warnings,
      errors,
    });
    if (options.json === true) {
      console.log(
        JSON.stringify(
          {
            ok: exitCode === 0,
            errorCount: errors,
            warningCount: warnings,
            checks: checks.map((check) => {
              const { inlineItems: _inlineItems, ...reportCheck } = check;
              return reportCheck;
            }),
          },
          null,
          2
        )
      );
    } else {
      printReport(checks, summary);
    }
    return { exitCode, checks };
  };

  let configPath: string;
  try {
    configPath = resolveConfigFileLocation(options.configFlag, options.cwd);
  } catch (e) {
    fail(section.config, errorMessage(e));
    return finish();
  }
  const projectRoot = path.dirname(configPath);
  const shownConfig = path.relative(options.cwd, configPath) || path.basename(configPath);
  pass(section.config, shownConfig);

  let json: unknown;
  try {
    json = JSON.parse(fs.readFileSync(configPath, "utf8")) as unknown;
  } catch (e) {
    fail(section.config, t("Invalid JSON: {{message}}", { message: errorMessage(e) }));
    return finish();
  }
  pass(section.config, t("JSON syntax"));
  const loadedNow = loadDotenv(projectRoot, { extraNames: apiKeyEnvNamesFromRawConfig(json) });
  warnDotenvLoaded(loadedNow);
  const dotenvLoaded =
    loadedNow.loaded.length > 0 || loadedNow.errors.length > 0
      ? loadedNow
      : (options.dotenvLoaded ?? loadedNow);

  const merged = mergeWithDefaults(json);
  const declaredProviders = providerNamesWrittenInConfig(json);
  if (declaredProviders) {
    removeProvidersNotWrittenInConfig(merged, declaredProviders);
  }
  if (options.providerOverride) {
    try {
      applyProviderOverrideToRawInput(merged, options.providerOverride);
    } catch (e) {
      fail(section.config, errorMessage(e));
    }
  }
  for (const expand of [
    expandTargetLocalesFileReferenceInRawInput,
    expandDocTargetLocalesInRawInput,
    expandJsonTargetLocalesInRawInput,
  ]) {
    try {
      expand(merged, projectRoot);
    } catch (e) {
      fail(section.config, errorMessage(e));
    }
  }

  const parsed = i18nConfigSchema.safeParse(merged);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const issuePath = issue.path.join(".") || "(root)";
      fail(section.config, `${issuePath}: ${issue.message}`);
    }
    return finish();
  }
  pass(section.config, t("schema"));

  let config = normalizeI18nConfigDocsOutput(parsed.data);
  try {
    assertDocSystemLocaleSubpath(config);
  } catch (e) {
    fail(section.config, errorMessage(e));
  }
  const explicit = explicitFeatureFlagsFor(merged);
  config = applyEnvOverrides(config);
  const ruleIssues = collectI18nBusinessRuleIssues(config, explicit);
  if (ruleIssues.length === 0) {
    pass(section.config, t("business rules"));
  } else {
    for (const issue of ruleIssues) {
      fail(section.config, issue.message);
    }
  }

  pass(
    section.config,
    describeRuntime({
      sea: options.sea === true,
      execPath: options.execPath ?? process.execPath,
      argv1: options.argv1 ?? process.argv[1] ?? process.execPath,
    })
  );
  const release = await checkRelease(options);
  pass(section.config, describeInstalledVersion(release.latest));
  if (release.message) {
    if (release.status === "warn") {
      warn(section.config, release.message);
    } else {
      pass(section.config, release.message, release.note === true);
    }
  }

  checkLocales(config, pass, warn, fail, section.locales);
  checkPipelines(config, projectRoot, ruleIssues, pass, warn, fail, section.pipelines);
  checkCache(config, projectRoot, pass, warn, section.cache);
  await checkProviders(
    config,
    projectRoot,
    options,
    ruleIssues,
    pass,
    warn,
    fail,
    section.provider
  );
  checkGitignore(config, projectRoot, options.fixGitignore === true, pass, warn, section.git);
  checkEnvironment(config, pass, warn, section.environment, dotenvLoaded);

  return finish();
}

interface ReleaseCheck {
  /** Installed version matches the latest GitHub release. */
  latest: boolean;
  message?: string;
  status?: "pass" | "warn";
  note?: boolean;
}

async function checkRelease(options: RunDoctorOptions): Promise<ReleaseCheck> {
  if (options.local === true) {
    return {
      latest: false,
      status: "pass",
      note: true,
      message: t("GitHub release was not checked"),
    };
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    const response = await fetchImpl(GITHUB_RELEASES_LATEST, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "ai-i18n-tools",
      },
      signal: AbortSignal.timeout(10_000),
    });
    const raw = await response.text();
    if (!response.ok) {
      return {
        latest: false,
        status: "warn",
        message: t("Could not read the latest GitHub release (HTTP {{status}})", {
          status: response.status,
        }),
      };
    }
    const body = JSON.parse(raw) as { tag_name?: unknown };
    if (typeof body.tag_name !== "string" || body.tag_name.trim() === "") {
      return {
        latest: false,
        status: "warn",
        message: t("GitHub releases response did not include a tag"),
      };
    }
    const tag = body.tag_name.trim();
    const installed = PACKAGE_VERSION || "0.0.0";
    const compared = compareRelease(installed, tag);
    if (compared === null) {
      return {
        latest: false,
        status: "warn",
        message: t("Could not compare installed version {{installed}} with {{tag}}", {
          installed,
          tag,
        }),
      };
    }
    if (compared === 0) {
      return { latest: true };
    }
    if (compared > 0) {
      return {
        latest: false,
        status: "pass",
        note: true,
        message: t("installed {{installed}} is newer than the latest release {{tag}}", {
          installed,
          tag,
        }),
      };
    }
    const remote = tag.replace(/^v/i, "");
    return {
      latest: false,
      status: "warn",
      message: t("upgrade available: {{remote}} (installed {{installed}}) {{url}}", {
        remote,
        installed,
        url: GITHUB_RELEASES_PAGE,
      }),
    };
  } catch (e) {
    return {
      latest: false,
      status: "warn",
      message: t("Could not read the latest GitHub release: {{message}}", {
        message: errorMessage(e),
      }),
    };
  }
}

function checkLocales(
  config: I18nConfig,
  pass: (section: string, message: string, note?: boolean) => void,
  warn: (section: string, message: string) => void,
  fail: (section: string, message: string) => void,
  section: string
): void {
  pass(section, t("sourceLocale {{locale}}", { locale: config.sourceLocale }));
  const targets = config.targetLocales.join(", ");
  pass(section, t("targetLocales {{locales}}", { locales: targets || t("(none)") }));

  const codes = new Set<string>([config.sourceLocale, ...config.targetLocales]);
  for (const block of config.ui) {
    for (const locale of block.targetLocales ?? []) {
      codes.add(locale);
    }
  }
  for (const block of config.docs) {
    for (const locale of block.targetLocales ?? []) {
      codes.add(locale);
    }
  }
  for (const block of config.json) {
    for (const locale of block.targetLocales ?? []) {
      codes.add(locale);
    }
  }

  const masterPath = resolveBundledUiLanguagesCompletePath();
  if (!bundledMasterAvailable(masterPath)) {
    warn(section, t("Bundled UI language catalog is not available"));
    return;
  }
  const master = loadUiLanguagesMaster(masterPath);
  for (const code of codes) {
    if (!isLocaleInUiLanguagesMaster(code, master)) {
      warn(section, t("{{locale}} is not in the bundled UI language catalog", { locale: code }));
    }
  }

  if (config.features.translateUIStrings) {
    config.ui.forEach((block, index) => {
      if (!uiBlockHasSourceRoots(block)) {
        return;
      }
      if (effectiveUiTargetLocales(config, block).length === 0) {
        return;
      }
      if (resolveLocalesForUiBlock(config, block, process.cwd()).length > 0) {
        return;
      }
      fail(
        section,
        t(
          "ui[{{index}}] has no target locales after excluding sourceLocale. Set targetLocales or ui[{{index}}].targetLocales.",
          { index }
        )
      );
    });
  }
}

function checkPipelines(
  config: I18nConfig,
  projectRoot: string,
  ruleIssues: { message: string }[],
  pass: (section: string, message: string, note?: boolean) => void,
  warn: (section: string, message: string) => void,
  fail: (section: string, message: string) => void,
  section: string
): void {
  const ruleText = ruleIssues.map((issue) => issue.message).join("\n");
  if (config.features.translateUIStrings || config.ui.some(uiBlockHasSourceRoots)) {
    config.ui.forEach((block, index) => {
      const interested = config.features.translateUIStrings || uiBlockHasSourceRoots(block);
      if (!interested) {
        return;
      }
      const extensions = getUiExtractorConfig(block)?.extensions ?? DEFAULT_UI_EXTENSIONS;
      if (config.features.translateUIStrings || uiBlockHasSourceRoots(block)) {
        for (const root of block.sourceRoots) {
          const abs = path.resolve(projectRoot, root);
          if (!fs.existsSync(abs)) {
            fail(
              section,
              t("ui[{{index}}] sourceRoots {{path}} does not exist", { index, path: root })
            );
            continue;
          }
          if (!hasScannableFile(abs, extensions)) {
            warn(
              section,
              t("ui[{{index}}] sourceRoots {{path}} has no scannable files", { index, path: root })
            );
            continue;
          }
          pass(section, t("ui[{{index}}] sourceRoots {{path}}", { index, path: root }));
        }
      }
      const paths = resolveUiBlockPaths(config, block, index, projectRoot);
      reportJsonFile(
        paths.stringsJson,
        t("ui[{{index}}] strings.json", { index }),
        "keys",
        pass,
        warn,
        section
      );
      if (fs.existsSync(paths.stringsJson)) {
        try {
          const doc = JSON.parse(fs.readFileSync(paths.stringsJson, "utf8")) as Record<
            string,
            unknown
          >;
          const locales = resolveLocalesForUiBlock(config, block, projectRoot);
          const hits = catalogPlaceholderHits(
            doc,
            locales,
            block.uiExtractor?.placeholderStyle ?? "default"
          );
          if (hits.length === 0) {
            pass(section, t("ui[{{index}}] catalog placeholders", { index }));
          } else {
            const example = hits[0]!;
            warn(
              section,
              t(
                "ui[{{index}}] catalog has {{count}} translations with a renamed, dropped, or rewritten placeholder. Example ({{locale}}): {{issue}}",
                {
                  plurals: true,
                  index,
                  count: hits.length,
                  locale: example.locale,
                  issue: example.messages[0] ?? "",
                }
              )
            );
          }
        } catch (e) {
          warn(
            section,
            t("ui[{{index}}] catalog placeholders could not be checked: {{message}}", {
              index,
              message: errorMessage(e),
            })
          );
        }
      }
      reportJsonFile(
        paths.languagesManifest,
        t("ui[{{index}}] ui-languages.json", { index }),
        "entries",
        pass,
        warn,
        section
      );
      if (block.flatOutput !== false) {
        reportOutputDir(
          projectRoot,
          block.flatOutputDir,
          t("ui[{{index}}] flatOutputDir", { index }),
          pass,
          fail,
          section
        );
      }
      if (block.gettext) {
        reportOutputDir(
          projectRoot,
          block.gettext.outputDir,
          t("ui[{{index}}] gettext outputDir", { index }),
          pass,
          fail,
          section
        );
      }
      if (block.resx) {
        reportOutputDir(
          projectRoot,
          block.resx.outputDir,
          t("ui[{{index}}] resx outputDir", { index }),
          pass,
          fail,
          section
        );
        for (const locale of effectiveUiTargetLocales(config, block)) {
          if (!/^[A-Za-z]{2,8}([_-][A-Za-z0-9]{1,8})*$/.test(locale.trim())) {
            warn(
              section,
              t("ui[{{index}}] resx locale {{locale}} is not a .NET culture name", {
                index,
                locale,
              })
            );
          }
        }
      }
      const packageJson =
        block.uiExtractor?.packageJsonPath ?? block.reactExtractor?.packageJsonPath;
      if (packageJson) {
        reportInputFile(
          projectRoot,
          packageJson,
          t("ui[{{index}}] packageJsonPath", { index }),
          pass,
          fail,
          section
        );
      }
      const pyproject =
        block.uiExtractor?.pyprojectTomlPath ?? block.reactExtractor?.pyprojectTomlPath;
      if (pyproject) {
        reportInputFile(
          projectRoot,
          pyproject,
          t("ui[{{index}}] pyprojectTomlPath", { index }),
          pass,
          fail,
          section
        );
      }
    });
  }

  if (config.features.translateDocs) {
    config.docs.forEach((block, index) => {
      if (
        block.contentPaths.length > 0 &&
        !ruleText.includes("docs[].contentPaths must be non-empty")
      ) {
        reportContentPaths(
          projectRoot,
          block.contentPaths,
          [...DOC_EXTENSIONS],
          t("docs[{{index}}] contentPaths", { index }),
          pass,
          fail,
          section
        );
      }
      reportOutputDir(
        projectRoot,
        block.outputDir,
        t("docs[{{index}}] outputDir", { index }),
        pass,
        fail,
        section
      );
      if (block.docusaurusCatalogDir) {
        reportInputFile(
          projectRoot,
          block.docusaurusCatalogDir,
          t("docs[{{index}}] docusaurusCatalogDir", { index }),
          pass,
          fail,
          section
        );
      }
      if (block.nextraDictionaryPath) {
        reportInputFile(
          projectRoot,
          block.nextraDictionaryPath,
          t("docs[{{index}}] nextraDictionaryPath", { index }),
          pass,
          fail,
          section
        );
      }
      const fumadocs = block.docsOutput.fumadocsUiCatalog?.sourcePath;
      if (fumadocs) {
        reportInputFile(
          projectRoot,
          fumadocs,
          t("docs[{{index}}] fumadocsUiCatalog.sourcePath", { index }),
          pass,
          fail,
          section
        );
      }
      const vitepress = block.docsOutput.vitepressThemeCatalog?.configPath;
      if (vitepress) {
        reportInputFile(
          projectRoot,
          vitepress,
          t("docs[{{index}}] vitepressThemeCatalog.configPath", { index }),
          pass,
          fail,
          section
        );
      }
    });
  }

  if (config.features.translateJson) {
    config.json.forEach((block, index) => {
      if (block.contentPaths.length > 0) {
        reportContentPaths(
          projectRoot,
          block.contentPaths,
          [...JSON_EXTENSIONS],
          t("json[{{index}}] contentPaths", { index }),
          pass,
          fail,
          section
        );
      }
      const outDir = staticOutputDir(block.outputPathTemplate);
      if (outDir) {
        reportOutputDir(
          projectRoot,
          outDir,
          t("json[{{index}}] outputPathTemplate", { index }),
          pass,
          fail,
          section
        );
      }
    });
  }

  if (config.features.translateSVG && config.svg) {
    for (const source of config.svg.sourcePath) {
      reportInputFile(
        projectRoot,
        source,
        t("svg sourcePath {{path}}", { path: source }),
        pass,
        fail,
        section
      );
    }
    reportOutputDir(projectRoot, config.svg.outputDir, t("svg outputDir"), pass, fail, section);
  }

  reportOutputDir(projectRoot, config.cacheDir, t("cacheDir"), pass, fail, section);

  const contextFiles = config.glossary?.contextFiles ?? [];
  for (const file of contextFiles) {
    try {
      loadTranslationContext({
        cwd: projectRoot,
        files: [file],
        maxChars: config.glossary?.contextMaxChars,
      });
      pass(section, t("glossary.contextFiles {{path}}", { path: file }));
    } catch (e) {
      fail(section, errorMessage(e));
    }
  }
  const userGlossary = config.glossary?.userGlossary?.trim();
  if (userGlossary) {
    const abs = path.resolve(projectRoot, userGlossary);
    if (fs.existsSync(abs)) {
      pass(section, t("glossary.userGlossary {{path}}", { path: userGlossary }));
    } else {
      warn(
        section,
        t("glossary.userGlossary {{path}} is missing; glossary hints are skipped", {
          path: userGlossary,
        })
      );
    }
  }
}

function reportContentPaths(
  projectRoot: string,
  entries: string[],
  extensions: string[],
  label: string,
  pass: (section: string, message: string, note?: boolean) => void,
  fail: (section: string, message: string) => void,
  section: string
): void {
  let files = 0;
  let failed = false;
  for (const entry of entries) {
    try {
      files += resolveContentPathEntries([entry], { projectRoot, extensions }).length;
    } catch (e) {
      failed = true;
      fail(section, errorMessage(e));
    }
  }
  if (!failed) {
    pass(section, t("{{label}} ({{count}} files)", { label, count: files }));
  }
}

function reportInputFile(
  projectRoot: string,
  relPath: string,
  label: string,
  pass: (section: string, message: string, note?: boolean) => void,
  fail: (section: string, message: string) => void,
  section: string
): void {
  const abs = path.resolve(projectRoot, relPath);
  if (fs.existsSync(abs)) {
    pass(section, t("{{label}} {{path}}", { label, path: relPath }));
    return;
  }
  fail(section, t("{{label}} {{path}} does not exist", { label, path: relPath }));
}

function reportOutputDir(
  projectRoot: string,
  relPath: string,
  label: string,
  pass: (section: string, message: string, note?: boolean) => void,
  fail: (section: string, message: string) => void,
  section: string
): void {
  const abs = path.resolve(projectRoot, relPath);
  if (!fs.existsSync(abs)) {
    pass(section, t("{{label}} {{path}} (created on first run)", { label, path: relPath }), true);
    return;
  }
  let stat: fs.Stats;
  try {
    stat = fs.statSync(abs);
  } catch (e) {
    fail(
      section,
      t("{{label}} {{path}} could not be read: {{message}}", {
        label,
        path: relPath,
        message: errorMessage(e),
      })
    );
    return;
  }
  if (!stat.isDirectory()) {
    fail(section, t("{{label}} {{path}} is not a directory", { label, path: relPath }));
    return;
  }
  try {
    fs.accessSync(abs, fs.constants.W_OK);
  } catch {
    fail(section, t("{{label}} {{path}} is not writable", { label, path: relPath }));
    return;
  }
  pass(section, t("{{label}} {{path}} exists", { label, path: relPath }));
}

function reportJsonFile(
  absPath: string,
  label: string,
  unit: "keys" | "entries",
  pass: (section: string, message: string, note?: boolean) => void,
  warn: (section: string, message: string) => void,
  section: string
): void {
  if (!fs.existsSync(absPath)) {
    const createdBy = unit === "keys" ? "extract" : "extract / generate-ui-languages";
    pass(section, t("{{label}} is missing; {{createdBy}} creates it", { label, createdBy }), true);
    return;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(absPath, "utf8")) as unknown;
    const count = Array.isArray(parsed)
      ? parsed.length
      : parsed && typeof parsed === "object"
        ? Object.keys(parsed).length
        : null;
    if (count === null) {
      warn(section, t("{{label}} is not a JSON object or array", { label }));
      return;
    }
    pass(
      section,
      unit === "keys"
        ? t("{{label}} ({{count}} keys)", { label, count })
        : t("{{label}} ({{count}} entries)", { label, count })
    );
  } catch (e) {
    warn(
      section,
      t("{{label}} could not be read: {{message}}", { label, message: errorMessage(e) })
    );
  }
}

function checkCache(
  config: I18nConfig,
  projectRoot: string,
  pass: (section: string, message: string, note?: boolean) => void,
  warn: (section: string, message: string) => void,
  section: string
): void {
  const cacheDir = path.resolve(projectRoot, config.cacheDir);
  const dbFile = path.join(cacheDir, "cache.db");
  if (!fs.existsSync(dbFile)) {
    pass(section, t("no cache database yet"), true);
  } else {
    const beforeVersion = readUserVersion(dbFile);
    let cache: TranslationCache | undefined;
    try {
      cache = new TranslationCache(cacheDir, { readOnly: true });
      const stats = cache.getStats();
      const detail = cache.getDetailedStats();
      const api = cache.getApiCallStats();
      const lastRow = cache.listApiCalls({ limit: 1 }).rows[0];
      const last = lastRow?.created_at ?? api.byMonth[0]?.month ?? "";
      if (stats.totalSegments === 0 && stats.totalFiles === 0 && api.summary.calls === 0) {
        pass(section, t("cache database is empty"), true);
      } else {
        pass(section, path.relative(projectRoot, dbFile) || dbFile, true);
        if (last) {
          pass(section, t("last API call {{when}}", { when: last }), true);
        }
        pass(
          section,
          t("tracked files {{files}} ({{rows}} file×locale rows)", {
            files: detail.uniqueFilepaths,
            rows: stats.totalFiles,
          }),
          true
        );
        pass(section, t("translation segments {{count}}", { count: stats.totalSegments }), true);
        pass(section, t("API calls {{count}}", { count: api.summary.calls }), true);
      }
    } catch (e) {
      warn(
        section,
        t("Could not read the cache database: {{message}}", { message: errorMessage(e) })
      );
    } finally {
      cache?.close();
    }
    const afterVersion = readUserVersion(dbFile);
    if (beforeVersion !== null && afterVersion !== null && beforeVersion !== afterVersion) {
      warn(section, t("Reading the cache changed its schema version"));
    }
  }

  const benchPath = benchmarkCachePath(projectRoot, config.cacheDir);
  if (!fs.existsSync(benchPath)) {
    pass(section, t("benchmark-scores.json is absent (suggest-models downloads it)"), true);
    return;
  }
  try {
    const cache = readBenchmarkCache(benchPath);
    if (!cache) {
      warn(section, t("benchmark-scores.json could not be read"));
      return;
    }
    const fetched = [
      cache.sources.languagebench.fetchedAt,
      cache.sources.arena.fetchedAt,
      cache.sources.modelsDev.fetchedAt,
    ].filter((value): value is string => typeof value === "string" && value.trim() !== "");
    fetched.sort();
    const newest = fetched.length > 0 ? fetched[fetched.length - 1]! : "";
    pass(
      section,
      t(
        "benchmark-scores.json: languagebench {{languagebench}}, arena {{arena}}, models.dev {{modelsDev}}{{fetched}}",
        {
          languagebench: Object.keys(cache.languagebench.models).length,
          arena: cache.arena.models.length,
          modelsDev: Object.keys(cache.modelsDev.pricing).length,
          fetched: newest ? t(" (fetched {{when}})", { when: newest.slice(0, 10) }) : "",
        }
      ),
      true
    );
  } catch (e) {
    warn(section, errorMessage(e));
  }
}

function missingApiKeyDetail(projectRoot: string, keyName: string): string {
  const envFile = fs.existsSync(path.join(projectRoot, ".env"));
  const envLocalFile = fs.existsSync(path.join(projectRoot, ".env.local"));
  if (envFile && envLocalFile) {
    return t("{{key}} is not set (.env and .env.local are present but the variable is unset)", {
      key: keyName,
    });
  }
  if (envFile) {
    return t("{{key}} is not set (.env is present but the variable is unset)", { key: keyName });
  }
  if (envLocalFile) {
    return t("{{key}} is not set (.env.local is present but the variable is unset)", {
      key: keyName,
    });
  }
  return t("{{key}} is not set", { key: keyName });
}

async function checkProviders(
  config: I18nConfig,
  projectRoot: string,
  options: RunDoctorOptions,
  ruleIssues: { message: string }[],
  pass: (section: string, message: string, note?: boolean) => void,
  warn: (section: string, message: string) => void,
  fail: (section: string, message: string) => void,
  section: string
): Promise<void> {
  let active = "";
  try {
    active = resolveActiveProvider(config);
  } catch (e) {
    fail(section, errorMessage(e));
  }

  const needsLlm = pipelineNeedsLlm(config);
  let activeSettings: ResolvedProviderSettings | undefined;
  for (const name of Object.keys(config.providers)) {
    let settings: ResolvedProviderSettings;
    try {
      settings = resolveProviderSettings(name, config);
    } catch (e) {
      fail(section, errorMessage(e));
      continue;
    }
    const isActive = name === active;
    if (isActive) {
      activeSettings = settings;
    }
    const configuredKeyName = findApiKeyEnvName(settings);
    const keyName = configuredKeyName ?? settings.apiKeyEnv ?? "";
    const keySet = configuredKeyName !== undefined;
    const details: string[] = [];
    if (isActive) {
      details.push(t("active"));
    }
    if (!settings.requiresApiKey) {
      details.push(t("API key is not required"));
    } else if (keySet) {
      details.push(t("{{key}} is set", { key: keyName }));
    } else {
      details.push(
        isActive
          ? missingApiKeyDetail(projectRoot, keyName)
          : t("{{key}} is not set", { key: keyName })
      );
    }
    if (settings.baseUrl) {
      details.push(t("baseUrl {{url}}", { url: settings.baseUrl }));
    }
    const message = t("{{name}} ({{details}})", { name, details: details.join(", ") });
    if (isActive && needsLlm && settings.requiresApiKey && !keySet) {
      fail(section, message);
    } else {
      pass(section, message, !isActive);
    }
  }

  const models = active ? resolveTranslationModels(config) : [];
  if (active) {
    const modelsAlreadyReported = ruleIssues.some((issue) =>
      issue.message.includes("translationModels")
    );
    if (models.length === 0 && needsLlm && !modelsAlreadyReported) {
      fail(section, t("providers.{{provider}}.translationModels is empty", { provider: active }));
    } else if (!modelsAlreadyReported) {
      pass(section, translationModelsConfiguredMessage(active, models.length));
    }
  }

  const keyMissing = activeSettings?.requiresApiKey === true && !findApiKeyEnvName(activeSettings);
  if (options.local === true) {
    pass(section, t("provider catalog was not checked"), true);
    return;
  }
  if (!needsLlm || keyMissing || models.length === 0) {
    return;
  }
  const status = await loadConfiguredModelCatalogStatus(config, {
    xTitle: "ai-i18n-tools doctor",
    projectRoot,
    fetchImpl: options.fetchImpl,
  });
  if (status.error) {
    fail(section, status.error);
    return;
  }
  const total = status.configured.length;
  const hasCatalogProblem =
    status.missing.length > 0 ||
    status.expired.length > 0 ||
    status.unserved.length > 0 ||
    status.providerCheckErrors.length > 0;
  if (hasCatalogProblem) {
    if (status.missing.length > 0) {
      fail(
        section,
        modelsMissingFromCatalogMessage(
          active,
          status.missing.map((item) => item.id),
          total
        )
      );
    }
    if (status.expired.length > 0) {
      fail(section, modelsExpiredInCatalogMessage(active, status.expired, total));
    }
    if (status.unserved.length > 0) {
      fail(section, modelsUnservedMessage(active, status.unserved, total));
    }
    if (status.providerCheckErrors.length > 0) {
      fail(section, providerCheckErrorsMessage(status.providerCheckErrors));
    }
    return;
  }
  pass(section, modelsValidInCatalogMessage(active, total));
}

function translationModelsConfiguredMessage(provider: string, count: number): string {
  return t("{{count}} translationModels configured for {{provider}}", { count, provider });
}

function modelsValidInCatalogMessage(provider: string, count: number): string {
  if (count === 1) {
    return t("the configured model is valid in {{provider}}'s catalog", { provider });
  }
  return t("all {{count}} configured models are valid in {{provider}}'s catalog", {
    count,
    provider,
  });
}

function modelsMissingFromCatalogMessage(provider: string, ids: string[], total: number): string {
  const count = ids.length;
  if (count === 1 && total === 1) {
    return t("the configured model is missing from {{provider}}'s catalog: {{id}}", {
      provider,
      id: ids[0]!,
    });
  }
  if (count === 1) {
    return t("1 of {{total}} configured models is missing from {{provider}}'s catalog: {{id}}", {
      provider,
      total,
      id: ids[0]!,
    });
  }
  const listed = ids.join(", ");
  if (count === total) {
    return t("all {{total}} configured models are missing from {{provider}}'s catalog: {{ids}}", {
      provider,
      total,
      ids: listed,
    });
  }
  return t(
    "{{count}} of {{total}} configured models are missing from {{provider}}'s catalog: {{ids}}",
    {
      provider,
      count,
      total,
      ids: listed,
    }
  );
}

function catalogExpirationDay(value: string): string {
  const trimmed = value.trim();
  const day = trimmed.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : trimmed;
}

function unservedIdLabel(item: { id: string; resolvedId: string }): string {
  if (item.resolvedId === item.id) {
    return item.id;
  }
  return `${item.id} (resolved as ${item.resolvedId})`;
}

function modelsUnservedMessage(
  provider: string,
  unserved: { id: string; resolvedId: string }[],
  total: number
): string {
  const count = unserved.length;
  const labels = unserved.map(unservedIdLabel);
  if (count === 1 && total === 1) {
    return t(
      "the configured model is listed in {{provider}}'s catalog but no provider serves it: {{id}}",
      { provider, id: labels[0]! }
    );
  }
  if (count === 1) {
    return t(
      "1 of {{total}} configured models is listed in {{provider}}'s catalog but no provider serves it: {{id}}",
      { provider, total, id: labels[0]! }
    );
  }
  const ids = labels.join(", ");
  if (count === total) {
    return t(
      "all {{total}} configured models are listed in {{provider}}'s catalog but no provider serves them: {{ids}}",
      { provider, total, ids }
    );
  }
  return t(
    "{{count}} of {{total}} configured models are listed in {{provider}}'s catalog but no provider serves them: {{ids}}",
    { provider, count, total, ids }
  );
}

function providerCheckErrorsMessage(errors: { id: string; message: string }[]): string {
  if (errors.length === 1) {
    const item = errors[0]!;
    return t("could not read OpenRouter providers for {{id}}: {{message}}", {
      id: item.id,
      message: item.message,
    });
  }
  const details = errors.map((item) => `${item.id} (${item.message})`).join(", ");
  return t("could not read OpenRouter providers for {{details}}", { details });
}

function modelsExpiredInCatalogMessage(
  provider: string,
  expired: { id: string; expirationDate: string }[],
  total: number
): string {
  const count = expired.length;
  if (count === 1 && total === 1) {
    const item = expired[0]!;
    return t(
      "the configured model is past its expiration date in {{provider}}'s catalog: {{id}} ({{date}})",
      {
        provider,
        id: item.id,
        date: catalogExpirationDay(item.expirationDate),
      }
    );
  }
  if (count === 1) {
    const item = expired[0]!;
    return t(
      "1 of {{total}} configured models is past its expiration date in {{provider}}'s catalog: {{id}} ({{date}})",
      {
        provider,
        total,
        id: item.id,
        date: catalogExpirationDay(item.expirationDate),
      }
    );
  }
  const details = expired
    .map((item) => `${item.id} (${catalogExpirationDay(item.expirationDate)})`)
    .join(", ");
  if (count === total) {
    return t(
      "all {{total}} configured models are past their expiration date in {{provider}}'s catalog: {{details}}",
      { provider, total, details }
    );
  }
  return t(
    "{{count}} of {{total}} configured models are past their expiration date in {{provider}}'s catalog: {{details}}",
    { provider, count, total, details }
  );
}

const FIX_GITIGNORE_COMMAND = "ai-i18n-tools doctor --fix-gitignore";
/** Marker written above lines that `--fix-gitignore` appends. */
const DOCTOR_GITIGNORE_COMMENT = "# ai-i18n-tools doctor fix";

function missingGitignoreMessage(
  cacheDir: string,
  patterns: string[],
  suggestFix: boolean
): string {
  const listed = patterns.join(", ");
  if (!suggestFix) {
    return t(".gitignore for {{cacheDir}} is missing {{patterns}}", {
      cacheDir,
      patterns: listed,
    });
  }
  return t(".gitignore for {{cacheDir}} is missing {{patterns}}. Run {{command}} to add them.", {
    cacheDir,
    patterns: listed,
    command: FIX_GITIGNORE_COMMAND,
  });
}

function checkGitignore(
  config: I18nConfig,
  projectRoot: string,
  fixGitignore: boolean,
  pass: (section: string, message: string, note?: boolean, inlineItems?: string[]) => void,
  warn: (section: string, message: string) => void,
  section: string
): void {
  const cacheDir = normalizeCacheDir(config.cacheDir);
  const required = requiredGitignorePatterns(cacheDir);
  if (fixGitignore) {
    try {
      const wrote = ensureProjectGitignore(projectRoot, cacheDir, DOCTOR_GITIGNORE_COMMENT, {
        rewriteDirectoryIgnore: true,
      });
      if (wrote === "created") {
        pass(section, t("Wrote .gitignore"));
      } else if (wrote === "updated") {
        pass(section, t("Updated .gitignore"));
      }
    } catch (e) {
      warn(section, errorMessage(e));
    }
  }
  const file = path.join(projectRoot, ".gitignore");
  let text: string;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (e) {
    const code = e instanceof Error && "code" in e ? (e as NodeJS.ErrnoException).code : undefined;
    if (code === "ENOENT") {
      warn(section, missingGitignoreMessage(cacheDir, required, !fixGitignore));
      return;
    }
    warn(section, errorMessage(e));
    return;
  }
  const present = gitignorePatternSet(text);
  const missing = required.filter((pattern) => !present.has(pattern));
  if (missing.length === 0) {
    pass(section, t(".gitignore for {{cacheDir}}", { cacheDir }));
  } else {
    warn(section, missingGitignoreMessage(cacheDir, missing, !fixGitignore));
  }
  const blocking = cacheDirectoryIgnorePatterns(cacheDir).filter((pattern) => present.has(pattern));
  if (blocking.length > 0) {
    const cache = cacheGitignorePatterns(cacheDir);
    warn(
      section,
      cacheDirectoryIgnoreMessage(
        blocking.join(", "),
        cache.keepDatabase,
        cache.contents,
        !fixGitignore
      )
    );
  }
}

function cacheDirectoryIgnoreMessage(
  patterns: string,
  keep: string,
  contents: string,
  suggestFix: boolean
): string {
  if (!suggestFix) {
    return t("{{patterns}} ignores the cache directory, so {{keep}} does not keep cache.db", {
      patterns,
      keep,
    });
  }
  return t(
    "{{patterns}} ignores the cache directory, so {{keep}} does not keep cache.db. Run {{command}} to replace it with {{contents}}.",
    {
      patterns,
      keep,
      contents,
      command: FIX_GITIGNORE_COMMAND,
    }
  );
}

function checkEnvironment(
  config: I18nConfig,
  pass: (section: string, message: string, note?: boolean, inlineItems?: string[]) => void,
  warn: (section: string, message: string) => void,
  section: string,
  dotenvLoaded: LoadDotenvResult
): void {
  const fromEnv = dotenvLoaded.loaded.find((entry) => entry.file === ".env")?.names ?? [];
  const fromLocal = dotenvLoaded.loaded.find((entry) => entry.file === ".env.local")?.names ?? [];
  if (fromEnv.length > 0) {
    warn(section, t("Environment variables were not set, reading them from .env"));
  }
  if (fromLocal.length > 0) {
    warn(section, t("Environment variables were not set, reading them from .env.local"));
  }

  const secrets = secretEnvNames(config);
  const listed: string[] = [];
  for (const name of supportedEnvNames(config)) {
    const value = process.env[name]?.trim() ?? "";
    if (!value) {
      continue;
    }
    if (secrets.has(name)) {
      listed.push(name);
    } else {
      listed.push(`${name}=${value.replace(/\s+/g, " ")}`);
    }
  }
  listed.sort((left, right) =>
    environmentVariableName(left).localeCompare(environmentVariableName(right), "en")
  );
  if (listed.length === 0) {
    pass(section, t("No supported environment variables are set"), true);
    return;
  }
  const label = t("Configured variables:");
  pass(section, `${label} ${listed.join(", ")}`, false, listed);
}

function environmentVariableName(item: string): string {
  const split = item.indexOf("=");
  return split === -1 ? item : item.slice(0, split);
}

/** Wrap `label item, item, ...` so each printed line, including its indent, stays within `maxWidth`. */
function wrapLabeledItems(label: string, items: string[], maxWidth: number): string[] {
  const first = items[0];
  if (first === undefined) {
    return [];
  }
  const prefixWidth = displayWidth(PASSING_CHECK_PREFIX);
  const lines: string[] = [];
  let line = `${label} ${first}`;
  let width = prefixWidth + displayWidth(line);
  for (const item of items.slice(1)) {
    const addition = `, ${item}`;
    if (width + displayWidth(addition) > maxWidth) {
      lines.push(line);
      line = item;
      width = prefixWidth + displayWidth(item);
      continue;
    }
    line += addition;
    width += displayWidth(addition);
  }
  lines.push(line);
  return lines;
}

function printReport(checks: DoctorCheck[], summary: string): void {
  let index = 0;
  let current = "";
  while (index < checks.length) {
    const check = checks[index]!;
    if (check.section !== current) {
      current = check.section;
      console.log(chalk.bold(`\n${current}`));
    }
    if (check.inlineItems !== undefined && check.inlineItems.length > 0) {
      const [first, ...rest] = wrapLabeledItems(
        t("Configured variables:"),
        check.inlineItems,
        REPORT_LINE_WIDTH
      );
      console.log(`  ${chalk.green("✓")}  ${first ?? ""}`);
      const indent = " ".repeat(displayWidth(PASSING_CHECK_PREFIX));
      for (const line of rest) {
        console.log(`${indent}${line}`);
      }
      index += 1;
      continue;
    }
    const mark =
      check.status === "fail"
        ? chalk.red("✗")
        : check.status === "warn"
          ? chalk.yellow("⚠")
          : check.note
            ? chalk.gray("·")
            : chalk.green("✓");
    const text =
      check.status === "fail"
        ? chalk.red(check.message)
        : check.status === "warn"
          ? chalk.yellow(check.message)
          : check.message;
    console.log(`  ${mark}  ${text}`);
    index += 1;
  }
  console.log(`\n${summary}\n`);
}
