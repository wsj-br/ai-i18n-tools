import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import matter from "@11ty/gray-matter";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { expandJsonBlockOutputPath } from "../../src/cli/translate-json-run.js";
import {
  initConfigTemplates,
  parseI18nConfig,
  toDocTranslateConfig,
} from "../../src/core/config.js";
import { resolveDocumentationOutputPath, toPosix } from "../../src/core/output-paths.js";

const root = path.resolve(import.meta.dirname, "../..");
const skills = path.join(root, "skills");
const shared = "ai-i18n-tools";
const names = fs
  .readdirSync(skills, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const files = fs.globSync("**/*.md", { cwd: skills });
const read = (file: string) => fs.readFileSync(path.join(skills, file), "utf8");
const skill = (name: string) => read(`${name}/SKILL.md`);
const reference = (name: string) => read(`${shared}/references/${name}.md`);

const metadata = z.object({
  name: z
    .string()
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().min(1).max(1024),
  "disable-model-invocation": z.boolean().optional(),
});

function cli(cwd: string, ...args: string[]) {
  return execFileSync(
    process.execPath,
    [path.join(root, "bin/ai-i18n-tools.mjs"), "-L", "en-GB", ...args],
    {
      encoding: "utf8",
      cwd,
      env: { ...process.env, NO_COLOR: "1" },
    }
  );
}

describe("published consumer skills", () => {
  it.each(names)("%s has valid metadata and is discoverable", (name) => {
    const { data, content } = matter(skill(name));
    const fields = metadata.parse(data);
    expect(fields.name).toBe(name);
    expect(fields["disable-model-invocation"] ?? false).toBe(name !== shared);
    if (name === shared) return;
    expect(content).toContain(`(../${shared}/SKILL.md)`);
    expect(skill(shared)).toContain(`\`${name}\``);
  });

  it("lists all workflows in both installation guides and includes the shared dependency", () => {
    const workflows = names.filter((name) => name !== shared).sort();
    for (const guide of ["guide/coding-agent-skill", "ai-i18n-tools-context"]) {
      const doc = fs.readFileSync(path.join(root, `docs/${guide}.md`), "utf8");
      const listed = Array.from(doc.matchAll(/^\| `\/(ai-i18n-[\w-]+)` \|/gm), (m) => m[1]);
      expect(listed.sort(), guide).toEqual(workflows);
      for (const [example] of doc.matchAll(/^npx skills add .* --skill .+$/gm)) {
        expect(example.split(/\s+/)).toContain(shared);
      }
    }
  });

  it.each(files)("%s resolves local links and section anchors within the shipped tree", (file) => {
    for (const [, href] of read(file).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (href.startsWith("https://")) continue;
      const [relative, fragment] = href.split("#");
      const target = relative ? path.join(path.dirname(file), relative) : file;
      expect(files, href).toContain(target);
      if (!fragment) continue;
      const headings = Array.from(read(target).matchAll(/^#{1,6} (.+)$/gm), (m) =>
        m[1]
          .trim()
          .toLowerCase()
          .replace(/[^\w -]/g, "")
          .replace(/ /g, "-")
      );
      expect(headings, href).toContain(fragment);
    }
  });

  it("checks documented commands and template names against the built CLI", () => {
    const help = cli(os.tmpdir(), "--help");
    const initHelp = cli(os.tmpdir(), "init", "--help");
    const commands = new Set(Array.from(help.matchAll(/^ {2}([a-z][\w-]+)\b/gm), (m) => m[1]));
    const templates = new Set(
      initHelp
        .split("--template")[1]
        .split("(default:")[0]
        .match(/\b(?:ui|docs)-[\w-]+/g)
    );
    for (const file of files) {
      const text = read(file);
      for (const [, command] of text.matchAll(
        /(?:^|`)ai-i18n-tools (?:-c <path> )?([a-z][\w-]*)/gm
      )) {
        expect(commands, file).toContain(command);
      }
      for (const [, template] of text.matchAll(/(?:`|-t )((?:ui|docs)-[\w-]+)(?=`| )/g)) {
        expect(templates, file).toContain(template);
      }
    }
  });
});

describe("consumer workflow examples", () => {
  it("keeps existing i18next namespaces on the standalone JSON pipeline", () => {
    const fragment = JSON.parse(reference("json").split("```json")[1].split("```")[0]);
    const config = parseI18nConfig({
      ...initConfigTemplates.uiJsonBundles(),
      ...fragment,
      providers: { openrouter: { translationModels: ["test-model"] } },
      provider: "openrouter",
    });
    expect(config.features.translateUIStrings).toBe(false);
    expect(config.features.translateJson).toBe(true);
    const output = expandJsonBlockOutputPath(
      config.json[0].outputPathTemplate,
      root,
      "de",
      "public/locales/en/common.json"
    );
    expect(toPosix(path.relative(root, output))).toBe("public/locales/de/common.json");
  });

  it("routes both Starlight source pages into the lowercase pt-br tree without enabling UI", () => {
    const section = reference("documentation").split("## Starlight")[1].split("\n## ")[0];
    const fragment = JSON.parse(section.split("```json")[1].split("```")[0]);
    const config = parseI18nConfig({
      ...initConfigTemplates.uiStarlight(),
      ...fragment,
      providers: { openrouter: { translationModels: ["test-model"] } },
      provider: "openrouter",
    });
    expect(config.features.translateUIStrings).toBe(false);
    expect(config.features.translateDocs).toBe(true);
    const block = config.docs[0];
    const view = toDocTranslateConfig(config, block);
    const outputs = block.contentPaths.map((file) =>
      toPosix(
        path.relative(
          root,
          resolveDocumentationOutputPath(view, root, config.targetLocales[0], file, "markdown")
        )
      )
    );
    expect(outputs).toEqual([
      "src/content/docs/pt-br/index.mdx",
      "src/content/docs/pt-br/guide/install.md",
    ]);
  });

  it.each([
    { heading: "Embedded JSON", helper: "I18n.cs", flat: true },
    { heading: "RESX", helper: "I18nResx.cs", flat: false },
  ])(
    "scaffolds only the $heading backend selected by the .NET skill",
    ({ heading, helper, flat }) => {
      const section = skill("ai-i18n-dotnet").split(`## ${heading}`)[1].split("\n## ")[0];
      const template = section.match(/ai-i18n-tools init -t ([\w-]+)/)?.[1];
      expect(template).toBeDefined();
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "skill-dotnet-"));
      try {
        cli(dir, "init", "-t", template, "-P", "openrouter");
        expect(fs.readdirSync(dir).filter((name) => name.endsWith(".cs"))).toEqual([helper]);
        const raw = JSON.parse(
          fs.readFileSync(path.join(dir, "ai-i18n-tools.config.json"), "utf8")
        );
        const { ui } = parseI18nConfig(raw);
        expect(ui[0].flatOutput).toBe(flat);
        expect(Boolean(ui[0].resx)).toBe(!flat);
        expect(section).toContain(helper);
        const details = reference("dotnet").split(`## ${heading}`)[1].split("\n## ")[0];
        if (!flat) {
          expect(section + details).not.toMatch(/FlatDirectory|I18nOptions|I18n\.Configure/);
        } else {
          expect(section + details).not.toContain("I18nResx");
        }
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  );
});
