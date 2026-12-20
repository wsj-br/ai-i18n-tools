import { describe, expect, it } from "vitest";
import {
  applyFrontmatterFieldTranslations,
  collectTranslatableFrontmatterFields,
  decodeFrontmatterShell,
  encodeFrontmatterShell,
  resolveFrontmatterFieldAllowList,
} from "../../src/extractors/frontmatter-fields.js";

describe("frontmatter-fields", () => {
  it("collects VitePress home hero and feature fields", () => {
    const data = {
      layout: "home",
      hero: {
        name: "ai-i18n-tools",
        text: "Translate apps and docs with any LLM",
        tagline: "No lock-in.",
        actions: [
          { theme: "brand", text: "Get started", link: "/guide/quick-start" },
          { theme: "alt", text: "GitHub", link: "https://github.com/wsj-br/ai-i18n-tools" },
        ],
      },
      features: [
        { icon: "🌐", title: "UI strings", details: "Extract t() calls." },
        { icon: "📄", title: "Documents", details: "Translate Markdown pages." },
      ],
    };
    const fields = collectTranslatableFrontmatterFields(data);
    expect(fields.map((f) => f.path)).toEqual([
      "hero.name",
      "hero.text",
      "hero.tagline",
      "hero.actions.0.text",
      "hero.actions.1.text",
      "features.0.title",
      "features.0.details",
      "features.1.title",
      "features.1.details",
    ]);
  });

  it("collects Starlight and Docusaurus prose fields", () => {
    const data = {
      title: "Quick Start",
      description: "Get started fast.",
      sidebar: { order: 1, label: "Start here" },
      sidebar_label: "Legacy label",
      pagination_label: "Prev page",
      keywords: ["i18n", "docs"],
      hero: {
        title: "Hero title",
        tagline: "Hero tagline",
        image: { alt: "Screenshot", file: "./x.png" },
        actions: [{ text: "Read docs", link: "/docs" }],
      },
      prev: "Previous",
      next: { label: "Next page", link: "/next" },
      slug: "quick-start",
    };
    const fields = collectTranslatableFrontmatterFields(data);
    expect(fields.map((f) => f.path)).toEqual([
      "title",
      "description",
      "sidebar_label",
      "pagination_label",
      "sidebar.label",
      "keywords.0",
      "keywords.1",
      "hero.title",
      "hero.tagline",
      "hero.image.alt",
      "hero.actions.0.text",
      "prev",
      "next.label",
    ]);
  });

  it("respects custom allow-list paths", () => {
    const data = { title: "T", description: "D", sidebar: { order: 2 } };
    const fields = collectTranslatableFrontmatterFields(data, ["title"]);
    expect(fields).toEqual([{ path: "title", value: "T" }]);
  });

  it("encodes shell and applies field translations", () => {
    const data = {
      title: "Hello",
      sidebar: { order: 1 },
    };
    const shell = decodeFrontmatterShell(encodeFrontmatterShell(data));
    applyFrontmatterFieldTranslations(shell, [{ path: "title", value: "Bonjour" }]);
    expect(shell.title).toBe("Bonjour");
    expect((shell.sidebar as { order: number }).order).toBe(1);
  });

  it("resolveFrontmatterFieldAllowList maps config shapes", () => {
    expect(resolveFrontmatterFieldAllowList(undefined)).toBeNull();
    expect(resolveFrontmatterFieldAllowList(true)).toBeNull();
    expect(resolveFrontmatterFieldAllowList(false)).toEqual([]);
    expect(resolveFrontmatterFieldAllowList(["title"])).toEqual(["title"]);
    expect(resolveFrontmatterFieldAllowList(undefined, false)).toEqual([]);
  });

  it("skips non-record hero, actions, and features, and rejects bad shells", () => {
    expect(collectTranslatableFrontmatterFields({ hero: "nope" })).toEqual([]);
    expect(
      collectTranslatableFrontmatterFields({
        hero: { actions: ["x", { text: "Go" }] },
        features: ["x", { title: "T" }],
      }).map((f) => f.path)
    ).toEqual(["hero.actions.1.text", "features.1.title"]);
    expect(() => decodeFrontmatterShell("not-a-shell")).toThrow(/Invalid front matter/);
    expect(() =>
      decodeFrontmatterShell(encodeFrontmatterShell([] as unknown as Record<string, unknown>))
    ).toThrow(/must decode to an object/);
  });

  it("applies translations through arrays and ignores a broken path", () => {
    const target: Record<string, unknown> = {
      keywords: ["a", "b"],
      hero: { actions: [{ text: "Go" }] },
      plain: "x",
    };
    applyFrontmatterFieldTranslations(target, [
      { path: "keywords.0", value: "A" },
      { path: "hero.actions.0.text", value: "Los" },
      { path: "plain.nested", value: "nope" },
    ]);
    expect(target.keywords).toEqual(["A", "b"]);
    expect((target.hero as { actions: Array<{ text: string }> }).actions[0]?.text).toBe("Los");
    expect(target.plain).toBe("x");
  });
});
