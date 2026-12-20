import { describe, expect, it } from "vitest";
import {
  extractVitepressThemeCatalog,
  mergeThemeCatalogs,
} from "../../src/extractors/vitepress-theme-extractor.js";

describe("extractVitepressThemeCatalog", () => {
  it("extracts translatable strings from inline defineConfig", () => {
    const src = `import { defineConfig } from "vitepress";
export default defineConfig({
  title: "Site title",
  description: "Site description",
  themeConfig: {
    nav: [{ text: "Guide", link: "/guide/" }],
    footer: { message: "MIT", copyright: "Copyright" },
    search: { provider: "local", options: { placeholder: "Search" } },
  },
});`;
    const catalog = extractVitepressThemeCatalog(src, "config.mts");
    expect(catalog.title).toBe("Site title");
    expect(catalog.description).toBe("Site description");
    expect(catalog).toMatchObject({
      themeConfig: {
        nav: { "0": { text: "Guide" } },
        footer: { message: "MIT", copyright: "Copyright" },
        search: { options: { placeholder: "Search" } },
      },
    });
  });

  it("mergeThemeCatalogs keeps existing when extraction is empty", () => {
    const existing = { site: { title: "Existing" } };
    expect(mergeThemeCatalogs(existing, {})).toEqual(existing);
  });

  it("extracts top-level VitePress themeConfig i18n keys such as langMenuLabel", () => {
    const src = `import { defineConfig } from "vitepress";
export default defineConfig({
  themeConfig: {
    langMenuLabel: "Change language",
    darkModeSwitchTitle: "Switch to dark theme",
    nav: [{ text: "Guide", link: "/guide/" }],
  },
});`;
    const catalog = extractVitepressThemeCatalog(src, "config.mts");
    expect(catalog).toMatchObject({
      themeConfig: {
        langMenuLabel: "Change language",
        darkModeSwitchTitle: "Switch to dark theme",
        nav: { "0": { text: "Guide" } },
      },
    });
  });

  it("skips spreads, computed keys, non-config files, and string-literal keys", () => {
    const src = `import { defineConfig } from "vitepress";
const extra = { title: "Nope" };
export default defineConfig({
  ...extra,
  ["title"]: "Quoted title",
  description: "Desc",
  themeConfig: {
    nav: ["skip", { text: "Guide", link: "/guide/" }],
    footer: { message: "MIT" },
  },
});
export const other = notDefineConfig({ title: "X" });
`;
    const catalog = extractVitepressThemeCatalog(src, "config.mts");
    expect(catalog.title).toBe("Quoted title");
    expect(catalog.description).toBe("Desc");
    expect(extractVitepressThemeCatalog("export default { title: 'X' };", "plain.ts")).toEqual({});
  });
});
