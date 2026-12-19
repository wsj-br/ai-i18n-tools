import { describe, expect, it } from "vitest";
import {
  indexUiPluralForms,
  pluralAxisCount,
  resolveUiPluralText,
  selectUiPluralForm,
} from "../../src/i18n/ui-plurals.js";

const SOURCE = "[cleanup] stale: {{count}} rows";

function bundleFor(forms: Record<string, string>): Record<string, string> {
  return {
    a1b2c3d4_original: SOURCE,
    ...forms,
  };
}

describe("selectUiPluralForm", () => {
  it("uses English one and other", () => {
    expect(selectUiPluralForm("en-GB", 0)).toBe("other");
    expect(selectUiPluralForm("en-GB", 1)).toBe("one");
    expect(selectUiPluralForm("en-GB", 2)).toBe("other");
  });

  it("uses Polish few and many", () => {
    expect(selectUiPluralForm("pl", 1)).toBe("one");
    expect(selectUiPluralForm("pl", 2)).toBe("few");
    expect(selectUiPluralForm("pl", 5)).toBe("many");
  });
});

describe("pluralAxisCount", () => {
  it("prefers count, then a single other numeric placeholder", () => {
    expect(pluralAxisCount("{{count}} rows", { count: 3 })).toBe(3);
    expect(pluralAxisCount("Deleted {{deleted}} translations.", { deleted: 1 })).toBe(1);
    expect(pluralAxisCount("{{count}} rows and {{files}} files", { files: 4, count: 2 })).toBe(2);
  });
});

describe("resolveUiPluralText", () => {
  const forms = indexUiPluralForms(
    bundleFor({
      a1b2c3d4_one: "[cleanup] stale: {{count}} row",
      a1b2c3d4_other: "[cleanup] stale: {{count}} rows",
    })
  );

  it("selects the category for the active locale", () => {
    expect(resolveUiPluralText(SOURCE, { plurals: true, count: 1 }, "en-GB", forms)).toBe(
      "[cleanup] stale: {{count}} row"
    );
    expect(resolveUiPluralText(SOURCE, { plurals: true, count: 0 }, "en-GB", forms)).toBe(
      "[cleanup] stale: {{count}} rows"
    );
  });

  it("falls back to other, then to the source", () => {
    const otherOnly = indexUiPluralForms(
      bundleFor({ a1b2c3d4_other: "[cleanup] stale: {{count}} rows" })
    );
    expect(resolveUiPluralText(SOURCE, { plurals: true, count: 1 }, "en-GB", otherOnly)).toBe(
      "[cleanup] stale: {{count}} rows"
    );
    expect(resolveUiPluralText(SOURCE, { plurals: true, count: 1 }, "en-GB", new Map())).toBe(
      SOURCE
    );
  });
});
