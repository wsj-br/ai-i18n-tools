import { describe, expect, it } from "vitest";
import { RESX_CONTEXT_SEPARATOR } from "../../src/core/resx-codec.js";
import {
  findResxNamedKeyUsages,
  legacyNamedResxKeys,
  renderNamedKeySection,
  upsertNamedKeySection,
} from "../../src/extractors/resx-named-key-usages.js";

describe("named resx key suggestions", () => {
  it("maps a property to T() and leaves the call site unchanged", () => {
    const keys = legacyNamedResxKeys([
      { name: "LoginButton", value: "Sign in" },
      { name: "Sign in", value: "Sign in" },
      { name: "Icon", value: "AAAA", type: "System.Drawing.Bitmap" },
    ]);
    expect([...keys.entries()]).toEqual([["LoginButton", "Sign in"]]);
    const source = "button.Text = Resources.LoginButton;\n";
    const found = findResxNamedKeyUsages(source, "MainWindow.axaml.cs", keys);
    expect(found).toEqual([
      {
        file: "MainWindow.axaml.cs",
        line: 1,
        expression: "Resources.LoginButton",
        source: "Sign in",
        replacement: 'T("Sign in")',
      },
    ]);
    const section = renderNamedKeySection(found);
    expect(section).toContain('- MainWindow.axaml.cs:1 Resources.LoginButton → T("Sign in")');
    const report = upsertNamedKeySection("# migrate-dotnet-i18n\n\nNo unsafe calls.\n", section);
    expect(report).toContain("Resources.LoginButton");
    const again = upsertNamedKeySection(report, section);
    expect(again.split("Named resource keys").length).toBe(2);
  });

  it("skips typed, empty, non-identifier, context, and plural names", () => {
    const keys = legacyNamedResxKeys([
      { name: "  ", value: "Sign in" },
      { name: "LoginButton", value: "   " },
      { name: "1Bad", value: "Nope" },
      { name: `menu${RESX_CONTEXT_SEPARATOR}Open`, value: "Open" },
      { name: "Count[one]", value: "1 item" },
      { name: "Count[other]", value: "{0} items" },
      { name: "Audio", value: "clip", mimetype: "audio/wav" },
      { name: "Ok", value: "OK" },
    ]);
    expect([...keys.entries()]).toEqual([["Ok", "OK"]]);
  });

  it("returns no usages when the key map is empty", () => {
    expect(findResxNamedKeyUsages("Resources.LoginButton", "a.cs", new Map())).toEqual([]);
  });

  it("skips comments, unmatched strings, and character literals", () => {
    const keys = legacyNamedResxKeys([{ name: "LoginButton", value: "Sign in" }]);
    const source = [
      "// Resources.LoginButton",
      "/* Resources.LoginButton */",
      "<!-- Resources.LoginButton -->",
      'var other = "NotAKey";',
      "var ch = 'x';",
      "var slash = '/';",
      "Resources.LoginButton",
    ].join("\n");
    const found = findResxNamedKeyUsages(source, "View.cs", keys);
    expect(found).toHaveLength(1);
    expect(found[0]?.expression).toBe("Resources.LoginButton");
    expect(found[0]?.line).toBe(7);
  });

  it("finds a quoted legacy name and a name after an unclosed comment", () => {
    const keys = legacyNamedResxKeys([{ name: "LoginButton", value: 'Say "hi"' }]);
    const quoted = findResxNamedKeyUsages('var x = "LoginButton";', "a.cs", keys);
    expect(quoted).toEqual([
      expect.objectContaining({
        expression: '"LoginButton"',
        replacement: 'T("Say \\"hi\\"")',
      }),
    ]);
    expect(findResxNamedKeyUsages("/* never closed LoginButton", "a.cs", keys)).toEqual([]);
    expect(findResxNamedKeyUsages("// trailing LoginButton", "a.cs", keys)).toEqual([]);
    expect(findResxNamedKeyUsages("<!-- never closed LoginButton", "a.cs", keys)).toEqual([]);
  });

  it("reads escaped quotes inside a string and an unterminated string", () => {
    const keys = legacyNamedResxKeys([{ name: "LoginButton", value: "Sign in" }]);
    expect(findResxNamedKeyUsages('var x = "LoginButton\\', "a.cs", keys)[0]?.expression).toBe(
      '"LoginButton"'
    );
    expect(
      findResxNamedKeyUsages('var x = "LoginButton\nResources.LoginButton', "a.cs", keys)
    ).toEqual([
      expect.objectContaining({
        expression: '"LoginButton"',
        line: 1,
      }),
      expect.objectContaining({
        expression: "Resources.LoginButton",
        line: 2,
      }),
    ]);
    expect(findResxNamedKeyUsages('var x = "Say \\"LoginButton\\"";', "a.cs", keys)).toEqual([]);
  });

  it("walks dotted names with spaces and stops at a non-identifier prefix", () => {
    const keys = legacyNamedResxKeys([{ name: "LoginButton", value: "Sign in" }]);
    expect(findResxNamedKeyUsages("Resources . LoginButton", "a.cs", keys)[0]?.expression).toBe(
      "Resources.LoginButton"
    );
    expect(findResxNamedKeyUsages("1.LoginButton", "a.cs", keys)[0]?.expression).toBe(
      "LoginButton"
    );
    expect(findResxNamedKeyUsages(".LoginButton", "a.cs", keys)[0]?.expression).toBe("LoginButton");
  });

  it("sorts suggestions and reports an empty section", () => {
    const empty = renderNamedKeySection([]);
    expect(empty).toContain("No named resx keys were found in source.");
    const section = renderNamedKeySection([
      {
        file: "b.cs",
        line: 2,
        expression: "B.Key",
        source: "B",
        replacement: 'T("B")',
      },
      {
        file: "a.cs",
        line: 9,
        expression: "Z.Key",
        source: "Z",
        replacement: 'T("Z")',
      },
      {
        file: "a.cs",
        line: 1,
        expression: "M.Key",
        source: "M",
        replacement: 'T("M")',
      },
      {
        file: "a.cs",
        line: 1,
        expression: "A.Key",
        source: "A",
        replacement: 'T("A")',
      },
    ]);
    const lines = section.split("\n").filter((line) => line.startsWith("- "));
    expect(lines).toEqual([
      '- a.cs:1 A.Key → T("A")',
      '- a.cs:1 M.Key → T("M")',
      '- a.cs:9 Z.Key → T("Z")',
      '- b.cs:2 B.Key → T("B")',
    ]);
  });

  it("appends a section when the report has no markers", () => {
    const section = renderNamedKeySection([]);
    const report = upsertNamedKeySection("plain report", section);
    expect(report.startsWith("plain report\n\n")).toBe(true);
    expect(report).toContain("Named resource keys");
  });
});
