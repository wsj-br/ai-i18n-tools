import { describe, expect, it } from "vitest";
import {
  extractDocumentBraceTokens,
  findBoundedBraceTokenEnd,
} from "../../src/core/document-placeholder-types.js";
import { extractUiPlaceholderTokens, scanUiPlaceholders } from "../../src/core/ui-placeholders.js";
import { protectBoldWrappedInlineCode } from "../../src/processors/bold-code-placeholders.js";
import { protectInlineCodeSpans } from "../../src/processors/inline-code-placeholders.js";
import { PlaceholderHandler } from "../../src/processors/placeholder-handler.js";
import {
  collectPostRestorePlaceholderErrors,
  collectPreRestorePlaceholderErrors,
  compareIdentTokenSequences,
} from "../../src/processors/placeholder-integrity.js";
import { protectMdx, restoreMdx } from "../../src/processors/mdx-placeholders.js";
import { validateDocTranslatePair } from "../../src/processors/validator.js";
import {
  canonicalizeGeneratedBraceTokens,
  quarantineReservedBraceLiterals,
} from "../../src/processors/reserved-brace-literals.js";

describe("bounded Markdown brace tokens", () => {
  it("does not let an unmatched opener swallow a later code span", () => {
    const src = "See {{ then `code` and {{name}} end";
    const { ilcMap, protected: protectedText } = protectInlineCodeSpans(src);
    expect(ilcMap).toEqual(["`code`"]);
    expect(protectedText).toContain("{{ILC_0}}");
    expect(protectedText).toContain("{{name}}");
    expect(findBoundedBraceTokenEnd(src, 4)).toBe(-1);
  });

  it("does not pair a leftover opener with a later closing-brace code span", () => {
    const src = "See {{ then `}}` leftover";
    const { ilcMap } = protectInlineCodeSpans(src);
    expect(ilcMap).toEqual(["`}}`"]);
  });

  it("protects bold-wrapped code after a leftover opener", () => {
    const src = "A {{ opener with **`x`** and }} closer";
    const { boldCodeMap } = protectBoldWrappedInlineCode(src);
    expect(boldCodeMap).toEqual(["**`x`**"]);
  });

  it("keeps the two .NET literal-brace sentences out of the token inventory", () => {
    const a =
      "Doubled braces (<code v-pre>{{</code> and `}}`) are literal braces and must be copied unchanged.";
    const b =
      "Placeholders stay in .NET form: `{0}`, `{0,-10}`, `{0:C}`. `%` is ordinary text, so a translation such as `10% off` is not a printf token. Doubled braces (<code v-pre>{{</code> and `}}`) are literal braces and must be copied unchanged.";
    expect(extractDocumentBraceTokens(a)).toEqual([]);
    expect(extractDocumentBraceTokens(b)).toEqual([]);
  });

  it("still extracts Unicode and multiword invented wrappers", () => {
    expect(extractDocumentBraceTokens("la {{Configuración}} cifrada")).toEqual([
      "{{Configuración}}",
    ]);
    expect(extractDocumentBraceTokens("les {{Clés API}}")).toEqual(["{{Clés API}}"]);
  });

  it("treats prose value={{ns:key}} as a token and skips a real JSX object literal", () => {
    expect(extractDocumentBraceTokens("Set value={{ns:key}}.")).toEqual(["{{ns:key}}"]);
    expect(extractDocumentBraceTokens('<Comp config={{ label: "Hola" }} />')).toEqual([]);
  });
});

describe("reserved marker ownership", () => {
  it("does not restore a documented {{URL_0}} inside inline code to the link destination", async () => {
    const src = "Compare `{{URL_0}}` and [link](example.md).";
    const handler = new PlaceholderHandler();
    const state = handler.protectForTranslation(src, { emphasis: false });
    expect(state.ilcMap.some((span) => span.includes("{{URL_0}}") || span.includes("SRCLIT"))).toBe(
      true
    );
    expect(state.urlMap).toEqual(["example.md"]);
    const restored = handler.restoreAfterTranslation(state.text, state);
    expect(restored).toBe(src);
    expect(restored).toContain("`{{URL_0}}`");
    expect(restored).toContain("[link](example.md)");
    const quality = await validateDocTranslatePair(
      {
        id: "1",
        type: "paragraph",
        content: src,
        hash: "h",
        translatable: true,
      },
      restored
    );
    expect(quality.ok).toBe(true);
  });

  it("quarantines reserved-looking source tokens before masking", () => {
    const q = quarantineReservedBraceLiterals("Keep `{{URL_0}}` and {{GLS_0}}.");
    expect(q.literals).toEqual(["{{URL_0}}", "{{GLS_0}}"]);
    expect(q.text).toBe("Keep `{{SRCLIT_0}}` and {{SRCLIT_1}}.");
  });

  it("preserves author interpolation spelling, including inner spaces", () => {
    expect(compareIdentTokenSequences("Hello {{ name }}", "Hallo {{ name }}")).toBeNull();
    expect(compareIdentTokenSequences("Hello {{ name }}", "Hallo {{name}}")).toMatch(
      /inventory mismatch/
    );
    expect(
      collectPostRestorePlaceholderErrors("Hello {{ name }}", "Hallo {{name}}").length
    ).toBeGreaterThan(0);
  });

  it("normalizes generated aliases before restore", () => {
    expect(canonicalizeGeneratedBraceTokens("See {{ URL-0 }} and {{name}}")).toBe(
      "See {{URL_0}} and {{name}}"
    );
  });

  it("fails when a source token is dropped after restore", () => {
    expect(
      collectPostRestorePlaceholderErrors("Keep {{count}}", "Mantener").length
    ).toBeGreaterThan(0);
  });
});

describe("JSX appendix ownership", () => {
  it("rejects a missing appendix id before restore", () => {
    const src = '<TabItem label="Hello {{count}}">x</TabItem>';
    const protectedMdx = protectMdx(src);
    expect(protectedMdx.jsxAttributeMap?.length).toBeGreaterThan(0);
    const errs = collectPreRestorePlaceholderErrors(
      {
        text: protectedMdx.protected,
        jsxAttributeText: protectedMdx.jsxAttributeText,
        jsxAttributeMap: protectedMdx.jsxAttributeMap,
      },
      protectedMdx.protected
    );
    expect(errs.some((e) => e.includes("JSX attribute appendix"))).toBe(true);
  });

  it("escapes quotes in a translated JSX label", () => {
    const src = '<TabItem label="Say hello">x</TabItem>';
    const protectedMdx = protectMdx(src);
    const translated = `${protectedMdx.protected}\n||JXA0: Dites "bonjour"||`;
    const restored = restoreMdx(translated, protectedMdx.mdxMap, protectedMdx.jsxAttributeMap);
    expect(restored).toContain('label="Dites \\"bonjour\\""');
    expect(restored).not.toContain('label="Dites "bonjour""');
  });
});

describe("UI mustache recovery", () => {
  it("recovers a valid token after a stray opener", () => {
    expect(extractUiPlaceholderTokens("First {{ then {{name}}")).toEqual(["{{name}}"]);
    expect(scanUiPlaceholders("First {{ then {{name}}").map((t) => t.raw)).toEqual(["{{name}}"]);
  });

  it("does not treat malformed doubled braces as a Python field", () => {
    expect(extractUiPlaceholderTokens("Broken {{name}")).toEqual([]);
    expect(extractUiPlaceholderTokens("Keep {name} and {{name}}")).toEqual(["{name}", "{{name}}"]);
  });

  it("keeps spaced, hyphenated, and dotted i18next keys", () => {
    expect(extractUiPlaceholderTokens("Hi {{ user-name }} and {{ns:key}}")).toEqual([
      "{{ user-name }}",
      "{{ns:key}}",
    ]);
  });
});
