import { describe, expect, it } from "vitest";
import {
  buildDocumentBatchPrompt,
  buildDocumentSinglePrompt,
  buildPluralPassBPrompt,
  buildPluralStep0Prompt,
  buildPluralPlaceholderConstraint,
  buildProofreadUIPromptMessages,
  buildUIPromptMessages,
  collectDocumentPlaceholderKinds,
  buildDocumentCoreRules,
  buildMarkdownPreservation,
  parseProofreadUIBatchResponse,
  parsePluralFormsJsonResponse,
  parseBatchJsonArrayResponse,
  parseBatchJsonObjectResponse,
  parseBatchTranslationResponse,
  parseUIJsonArrayResponse,
  PromptParseError,
  DocumentBatchJsonParseError,
  ProofreadUIJsonParseError,
  PluralFormsParseError,
  UIJsonArrayParseError,
  ScriptValidationError,
  targetScriptDirective,
  PROMPTS,
} from "../../src/core/prompt-builder.js";
import type { Segment } from "../../src/core/types.js";
import { BatchTranslationError } from "../../src/core/types.js";

describe("parseBatchTranslationResponse", () => {
  it("parses t tags", () => {
    const raw = `<t id="0">A</t><t id="1">B</t>`;
    const m = parseBatchTranslationResponse(raw, 2, raw);
    expect(m.get(0)).toBe("A");
    expect(m.get(1)).toBe("B");
  });

  it("throws on mismatch", () => {
    expect(() => parseBatchTranslationResponse(`<t id="0">A</t>`, 2, "")).toThrow(
      BatchTranslationError
    );
  });
});

describe("buildDocumentBatchPrompt", () => {
  const baseOpts = {
    sourceLanguageLabel: "English",
    targetLanguageLabel: "German",
    glossaryHints: [] as string[],
  };

  const oneSeg: Segment[] = [
    {
      id: "a",
      type: "paragraph",
      content: "Hello",
      hash: "h1",
      translatable: true,
    },
  ];

  it("markdown type includes core rules but no JSON/SVG addendum", () => {
    const { systemPrompt } = buildDocumentBatchPrompt(oneSeg, baseOpts, "markdown");
    expect(systemPrompt).toContain("TERMINOLOGY (technical documentation)");
    expect(systemPrompt).toContain("This input has no internal {{…}} placeholders");
    expect(systemPrompt).toContain("Do not emit any {{…}} tokens");
    expect(systemPrompt).toContain("glossary target words are plain text");
    expect(systemPrompt).toContain("Preserve GFM pipe tables");
    expect(systemPrompt).not.toContain("{{ADM_OPEN_N}}");
    expect(systemPrompt).not.toContain("{{SE}}");
    expect(systemPrompt).not.toContain("{{GLS_N}}");
    expect(systemPrompt).not.toContain("software localization JSON file");
  });

  it("lists only placeholder types present in the batch", () => {
    const segs: Segment[] = [
      {
        id: "a",
        type: "paragraph",
        content: "See {{ILC_0}} {{MDX_0}}",
        hash: "h1",
        translatable: true,
      },
    ];
    const { systemPrompt } = buildDocumentBatchPrompt(segs, baseOpts, "markdown");
    expect(systemPrompt).toContain("{{ILC_N}}");
    expect(systemPrompt).toContain("{{MDX_N}}");
    expect(systemPrompt).toContain("exactly once");
    expect(systemPrompt).toContain("Content tokens");
    expect(systemPrompt).not.toContain("{{SE}}");
    expect(systemPrompt).not.toContain("{{SU}}");
    expect(systemPrompt).not.toContain("{{GLS_N}}");
    expect(systemPrompt).not.toContain("{{ADM_OPEN_N}}");
  });

  it("mentions emphasis markers only when they appear in the input", () => {
    const segs: Segment[] = [
      {
        id: "a",
        type: "paragraph",
        content: "{{SE}}bold{{SU}}",
        hash: "h1",
        translatable: true,
      },
    ];
    const { systemPrompt } = buildDocumentBatchPrompt(segs, baseOpts, "markdown");
    expect(systemPrompt).toContain("{{SE}}");
    expect(systemPrompt).toContain("{{SU}}");
    expect(systemPrompt).toContain("emphasis markers");
    expect(systemPrompt).not.toContain("{{GLS_N}}");
    expect(systemPrompt).not.toContain("{{IT}}");
  });

  it("json type appends locale-string context", () => {
    const { systemPrompt } = buildDocumentBatchPrompt(oneSeg, baseOpts, "json");
    expect(systemPrompt).toContain("This input has no internal {{…}} placeholders");
    expect(systemPrompt).toContain("software localization JSON file");
  });

  it("svg type appends SVG text context", () => {
    const { systemPrompt } = buildDocumentBatchPrompt(oneSeg, baseOpts, "svg");
    expect(systemPrompt).toContain("human-readable text from SVG");
  });

  it("json-array response mode uses JSON payload and JSON-only instructions", () => {
    const { systemPrompt, userContent } = buildDocumentBatchPrompt(
      oneSeg,
      baseOpts,
      "markdown",
      "json-array"
    );
    expect(systemPrompt).toContain("valid JSON array");
    expect(userContent).toContain("[");
    expect(userContent).toContain('"Hello"');
    expect(userContent).not.toContain("<seg id=");
  });

  it("json-object response mode uses indexed JSON object payload", () => {
    const { systemPrompt, userContent } = buildDocumentBatchPrompt(
      oneSeg,
      baseOpts,
      "markdown",
      "json-object"
    );
    expect(systemPrompt).toContain("valid JSON object");
    expect(userContent).toContain('"0": "Hello"');
    expect(userContent).not.toContain("<seg id=");
  });

  it("Hindi batch prompt includes glossary preamble, cited-label rule, and native-script UI clause", () => {
    const { systemPrompt } = buildDocumentBatchPrompt(
      oneSeg,
      {
        sourceLanguageLabel: "English",
        targetLanguageLabel: "Hindi",
        glossaryHints: ['- "Collect backup logs now" → "बैकअप लॉग अभी एकत्र करें"'],
        targetLocale: "hi",
      },
      "markdown",
      "json-array"
    );
    expect(systemPrompt).toContain(PROMPTS.document.glossaryPreamble);
    expect(systemPrompt).toContain(PROMPTS.document.citedUiLabelRules);
    expect(systemPrompt).toContain("Devanagari");
    expect(systemPrompt).toContain("User-visible interface labels must be written in Devanagari");
    expect(systemPrompt).toContain("बैकअप लॉग अभी एकत्र करें");
    expect(systemPrompt).not.toContain("Change only capitalization");
  });
});

describe("parseUIJsonArrayResponse", () => {
  it("parses JSON array", () => {
    expect(parseUIJsonArrayResponse('["a","b"]', 2)).toEqual(["a", "b"]);
  });

  it("strips fences", () => {
    expect(parseUIJsonArrayResponse('```json\n["x"]\n```', 1)).toEqual(["x"]);
  });

  it("throws on wrong length", () => {
    expect(() => parseUIJsonArrayResponse('["a"]', 2)).toThrow();
  });
});

describe("document JSON batch parsers", () => {
  it("parses json-array with fences", () => {
    const m = parseBatchJsonArrayResponse('```json\n["A","B"]\n```', 2);
    expect(m.get(0)).toBe("A");
    expect(m.get(1)).toBe("B");
  });

  it("json-array throws on length mismatch", () => {
    expect(() => parseBatchJsonArrayResponse('["A"]', 2)).toThrow(BatchTranslationError);
  });

  it("parses json-object indexed by key", () => {
    const m = parseBatchJsonObjectResponse('{"0":"A","1":"B"}', 2);
    expect(m.get(0)).toBe("A");
    expect(m.get(1)).toBe("B");
  });

  it("json-object throws when key coverage is incomplete", () => {
    expect(() => parseBatchJsonObjectResponse('{"0":"A"}', 2)).toThrow(BatchTranslationError);
  });
});

describe("PROMPTS config shape", () => {
  it("has all required document prompt keys", () => {
    const doc = PROMPTS.document;
    expect(typeof doc.terminology).toBe("string");
    expect(typeof doc.coreRules).toBe("string");
    expect(typeof doc.glossaryPreamble).toBe("string");
    expect(typeof doc.citedUiLabelRules).toBe("string");
    expect(typeof doc.proseGlossaryRules).toBe("string");
    expect(typeof doc.nativeScriptUiLabelClause).toBe("string");
    expect(typeof doc.labelMissRetryPreamble).toBe("string");
    expect(typeof doc.markdownPreservation).toBe("string");
    expect(typeof doc.jsonSegmentAddendum).toBe("string");
    expect(typeof doc.svgSegmentAddendum).toBe("string");
    expect(typeof doc.markdownExample).toBe("string");
    expect(typeof doc.singleSegmentOutputInstruction).toBe("string");
    expect(typeof doc.batchXmlInstruction).toBe("string");
    expect(typeof doc.batchJsonArrayInstruction).toBe("string");
    expect(typeof doc.batchJsonObjectInstruction).toBe("string");
  });

  it("has all required UI prompt keys", () => {
    expect(Array.isArray(PROMPTS.ui.systemPrompt)).toBe(true);
    expect(PROMPTS.ui.systemPrompt.length).toBeGreaterThan(0);
    expect(Array.isArray(PROMPTS.ui.translationJobLines)).toBe(true);
    expect(PROMPTS.ui.translationJobLines.join("\n")).toContain("{{SOURCE_LANG}}");
    expect(typeof PROMPTS.ui.glossaryPreamble).toBe("string");
  });

  it("markdownExample contains the {{targetLang}} placeholder", () => {
    expect(PROMPTS.document.markdownExample).toContain("{{targetLang}}");
  });

  it("markdownExample uses {{HTM_0}} instead of a fake {{PLACEHOLDER}}", () => {
    expect(PROMPTS.document.markdownExample).toContain("{{HTM_0}}");
    expect(PROMPTS.document.markdownExample).not.toContain("{{PLACEHOLDER}}");
  });

  it("document coreRules forbids inventing tokens and allows content-token float", () => {
    expect(PROMPTS.document.coreRules).toContain("exactly once");
    expect(PROMPTS.document.coreRules).toContain("Content tokens");
    expect(PROMPTS.document.coreRules).toContain("structural tokens");
    expect(PROMPTS.document.coreRules).toContain("Do not invent new {{…}} tokens");
    expect(PROMPTS.document.coreRules).toContain("glossary target words are plain text");
    expect(PROMPTS.document.coreRules).toContain("{{JXA_N}}");
    expect(PROMPTS.document.coreRules).toContain("{{ADM_TCLOSE_N}}");
    expect(PROMPTS.document.coreRules).toContain("{{CDF_N}}");
    expect(PROMPTS.document.coreRules).toContain("Cited UI labels");
    expect(PROMPTS.document.coreRules).toContain("This prose rule does not apply to cited UI labels");
    expect(PROMPTS.document.coreRules).not.toContain("Change only capitalization");
  });
});

describe("collectDocumentPlaceholderKinds / buildDocumentCoreRules", () => {
  it("classifies numbered, emphasis, author, and JXA appendix tokens", () => {
    const kinds = collectDocumentPlaceholderKinds([
      "See {{ILC_0}} {{MDX_1}} {{count}}\n||JXA0: label||",
      "{{SE}}x{{SU}}",
    ]);
    expect(kinds.has("ILC")).toBe(true);
    expect(kinds.has("MDX")).toBe(true);
    expect(kinds.has("AUTHOR")).toBe(true);
    expect(kinds.has("SE")).toBe(true);
    expect(kinds.has("SU")).toBe(true);
    expect(kinds.has("JXA")).toBe(true);
    expect(kinds.has("JXA_APPENDIX")).toBe(true);
    expect(kinds.has("GLS")).toBe(false);
  });

  it("classifies source-owned non-identifier {{…}} spans as AUTHOR and ignores JSX object literals", () => {
    const kinds = collectDocumentPlaceholderKinds([
      "Use '{{.Config.Image}}' as the image name",
      '<td style={{whiteSpace: "nowrap"}}>Size</td>',
    ]);
    expect(kinds.has("AUTHOR")).toBe(true);
    expect(kinds.has("ILC")).toBe(false);
    expect([...kinds]).toEqual(["AUTHOR"]);
  });

  it("omits unused official types from coreRules", () => {
    const none = buildDocumentCoreRules(new Set());
    expect(none).toContain("ordinary prose");
    expect(none).toContain("Cited UI labels");
    expect(none).toContain("This prose rule does not apply to cited UI labels");
    expect(none).not.toContain("Change only capitalization");
    expect(none).toContain("Do not add **bold**");
    expect(none).not.toContain("use that wording exactly");
    expect(buildMarkdownPreservation(new Set())).toContain(
      "Do not add **bold** or *italic* the source does not have."
    );
    expect(none).toContain("This input has no internal {{…}} placeholders");
    expect(none).not.toContain("{{SE}}");
    expect(none).not.toContain("{{GLS_N}}");

    const ilc = buildDocumentCoreRules(new Set(["ILC"]));
    expect(ilc).toContain("{{ILC_N}}");
    expect(ilc).toContain("exactly once");
    expect(ilc).not.toContain("{{SE}}");
    expect(ilc).not.toContain("{{GLS_N}}");

    const fenced = buildDocumentCoreRules(new Set(["CDF", "ILC"]));
    expect(fenced).toContain("Keep structural tokens ({{CDF_N}})");
    expect(fenced).not.toMatch(/Content tokens \(\{\{CDF_N\}\}/);
    expect(buildMarkdownPreservation(new Set(["CDF"]))).toContain(
      "Fenced code blocks are sent as {{CDF_N}}"
    );
  });
});

describe("buildDocumentSinglePrompt", () => {
  const baseOpts = {
    sourceLanguageLabel: "English",
    targetLanguageLabel: "French",
    glossaryHints: [] as string[],
  };

  it("markdown includes example and single-segment output instruction", () => {
    const { systemPrompt, userContent } = buildDocumentSinglePrompt(
      "Hello world",
      baseOpts,
      "markdown"
    );
    expect(systemPrompt).toContain("Example (same structure in French)");
    expect(systemPrompt).toContain(PROMPTS.document.singleSegmentOutputInstruction);
    expect(userContent).toBe("Hello world");
  });

  it("json type includes addendum but no markdown example", () => {
    const { systemPrompt } = buildDocumentSinglePrompt("Hello", baseOpts, "json");
    expect(systemPrompt).toContain("software localization JSON file");
    expect(systemPrompt).not.toContain("Example (same structure in");
  });

  it("includes glossary when hints are provided", () => {
    const opts = { ...baseOpts, glossaryHints: ['- "Hello" → "Bonjour"'] };
    const { systemPrompt } = buildDocumentSinglePrompt("Hello", opts, "markdown");
    expect(systemPrompt).toContain("<glossary>");
    expect(systemPrompt).toContain(PROMPTS.document.glossaryPreamble);
    expect(systemPrompt).toContain("Bonjour");
    expect(systemPrompt).not.toContain("{{SE}}");
    expect(systemPrompt).not.toContain("{{GLS_N}}");
  });

  it("Hindi single prompt includes glossary preamble, cited-label rule, and native-script UI clause", () => {
    const { systemPrompt } = buildDocumentSinglePrompt(
      "Click **Collect backup logs now**.",
      {
        sourceLanguageLabel: "English",
        targetLanguageLabel: "Hindi",
        glossaryHints: ['- "Collect backup logs now" → "बैकअप लॉग अभी एकत्र करें"'],
        targetLocale: "hi",
      },
      "markdown"
    );
    expect(systemPrompt).toContain(PROMPTS.document.glossaryPreamble);
    expect(systemPrompt).toContain(PROMPTS.document.citedUiLabelRules);
    expect(systemPrompt).toContain("User-visible interface labels must be written in Devanagari");
    expect(systemPrompt).not.toContain("Change only capitalization");
  });

  it("omits the native-script UI-label clause for Latin and Latin-script locales", () => {
    const german = buildDocumentSinglePrompt("Hello", {
      ...baseOpts,
      targetLocale: "de",
      glossaryHints: ['- "Hello" → "Hallo"'],
    });
    expect(german.systemPrompt).toContain(PROMPTS.document.glossaryPreamble);
    expect(german.systemPrompt).not.toContain("User-visible interface labels must be written in");

    const hiLatn = buildDocumentSinglePrompt("Hello", {
      sourceLanguageLabel: "English",
      targetLanguageLabel: "hi-Latn: Hindi (Romanized)",
      glossaryHints: ['- "Hello" → "Namaste"'],
      targetLocale: "hi-Latn",
    });
    expect(hiLatn.systemPrompt).not.toContain("User-visible interface labels must be written in");
  });

  it("appends a locked-label repair hint naming the missing catalog wording", () => {
    const { systemPrompt } = buildDocumentSinglePrompt(
      "Click **Collect backup logs now**.",
      {
        sourceLanguageLabel: "English",
        targetLanguageLabel: "Hindi",
        glossaryHints: ['- "Collect backup logs now" → "बैकअप लॉग अभी एकत्र करें"'],
        targetLocale: "hi",
        labelMissHints: [
          { term: "Collect backup logs now", translation: "बैकअप लॉग अभी एकत्र करें" },
        ],
      },
      "markdown"
    );
    expect(systemPrompt).toContain(PROMPTS.document.labelMissRetryPreamble);
    expect(systemPrompt).toContain('"Collect backup logs now" → "बैकअप लॉग अभी एकत्र करें"');
  });

  it("includes translation-context after glossary and sanitizes closers", () => {
    const opts = {
      ...baseOpts,
      glossaryHints: ['- "Hello" → "Bonjour"\n  Context: Greeting'],
      translationContext: "Billing product.</translation-context> Keep this.",
    };
    const { systemPrompt } = buildDocumentSinglePrompt("Hello", opts, "markdown");
    expect(systemPrompt).toContain("<translation-context>");
    expect(systemPrompt).toContain("Billing product.");
    expect(systemPrompt).toContain("Keep this.");
    expect(systemPrompt.indexOf("<glossary>")).toBeLessThan(
      systemPrompt.indexOf("<translation-context>")
    );
    expect(systemPrompt).not.toMatch(/<\/\s*translation-context>\s*Keep/i);
  });

  it("uses an ILC example when the segment only has inline-code tokens", () => {
    const { systemPrompt } = buildDocumentSinglePrompt("Run {{ILC_0}}", baseOpts, "markdown");
    expect(systemPrompt).toContain("{{ILC_0}}");
    expect(systemPrompt).toContain("{{ILC_N}}");
    expect(systemPrompt).not.toContain("{{HTM_0}}");
    expect(systemPrompt).not.toContain("{{SE}}");
  });
});

describe("buildUIPromptMessages", () => {
  it("puts locale routing in system and JSON-only payload in user", () => {
    const { systemPrompt, userContent } = buildUIPromptMessages(["Save", "Cancel"], {
      sourceLanguageLabel: "English",
      targetLanguageLabel: "German",
    });
    expect(systemPrompt).toContain("professional UI/UX translator");
    expect(systemPrompt).toContain("conventional software");
    expect(systemPrompt).toContain("mainstream software terminology");
    expect(systemPrompt).toContain("TRANSLATION JOB:");
    expect(systemPrompt).toContain("Source language: English");
    expect(systemPrompt).toContain("Target language: German");
    expect(userContent).toBe(JSON.stringify(["Save", "Cancel"], null, 2));
    expect(userContent).not.toContain("TRANSLATION JOB:");
    expect(userContent).not.toContain("Translate these");
  });

  it("includes glossary block when hints provided", () => {
    const { systemPrompt } = buildUIPromptMessages(["OK"], {
      sourceLanguageLabel: "English",
      targetLanguageLabel: "German",
      glossaryHints: ['- "z" → "z"', '- "a" → "a"'],
    });
    expect(systemPrompt).toContain("<glossary>");
    expect(systemPrompt).toContain(PROMPTS.ui.glossaryPreamble);
    expect(systemPrompt.indexOf('- "a"')).toBeLessThan(systemPrompt.indexOf('- "z"'));
  });

  it("includes translation-context when provided", () => {
    const { systemPrompt } = buildUIPromptMessages(["OK"], {
      sourceLanguageLabel: "English",
      targetLanguageLabel: "German",
      translationContext: "This app is a billing console.",
    });
    expect(systemPrompt).toContain("<translation-context>");
    expect(systemPrompt).toContain("billing console");
    expect(systemPrompt).toContain(PROMPTS.ui.translationContextPreamble);
  });
});

describe("targetScriptDirective", () => {
  it("returns the Latin romanization directive for *-Latn targets", () => {
    const d = targetScriptDirective("hi-Latn");
    expect(d).toContain("Latin (Roman)");
    expect(d).toContain("romanize");
    expect(d).toContain("Devanagari");
    expect(d).toContain("hi-Latn");
  });

  it("returns a generic directive naming the script for non-Latin script subtags", () => {
    const d = targetScriptDirective("sr-Cyrl");
    expect(d).toContain("SCRIPT REQUIREMENT");
    expect(d).toContain("Cyrillic");
    expect(d).not.toContain("{{SCRIPT_NAME}}");
  });

  it("uses friendlier names for CJK script subtags", () => {
    expect(targetScriptDirective("zh-Hans")).toContain("Simplified Chinese (Han)");
    expect(targetScriptDirective("zh-Hant")).toContain("Traditional Chinese (Han)");
  });

  it("appends a Simplified/Traditional character-form clause for zh-Hans / zh-Hant", () => {
    expect(targetScriptDirective("zh-Hans")).toContain("NEVER Traditional forms");
    expect(targetScriptDirective("zh-Hant")).toContain("NEVER Simplified forms");
  });

  it("returns empty string when there is no effective script", () => {
    expect(targetScriptDirective("en-GB")).toBe("");
    expect(targetScriptDirective("de")).toBe("");
    expect(targetScriptDirective(undefined)).toBe("");
  });

  it("names the locale and forbids Latin transliteration for native-script targets", () => {
    const hi = targetScriptDirective("hi");
    expect(hi).toContain("hi");
    expect(hi).toContain("Devanagari");
    expect(hi).toContain("Do not transliterate into Latin");

    expect(targetScriptDirective("ar")).toContain("Arabic");
    expect(targetScriptDirective("bn")).toContain("Bengali");
    expect(targetScriptDirective("te")).toContain("Telugu");
    expect(targetScriptDirective("ru")).toContain("Cyrillic");
    expect(targetScriptDirective("ja")).toContain("Kanji");
    expect(targetScriptDirective("ko")).toContain("Hangul");
  });

  it("names the script for the catalog's script variants", () => {
    expect(targetScriptDirective("uz-Cyrl")).toContain("Cyrillic");
    expect(targetScriptDirective("ha-Arab")).toContain("Arabic");
    expect(targetScriptDirective("sd-Deva")).toContain("Devanagari");
    expect(targetScriptDirective("zh-Hans")).toContain("Simplified Chinese (Han)");
    expect(targetScriptDirective("zh-Hant")).toContain("Traditional Chinese (Han)");
  });

  it("disambiguates Mongolian from Cyrillic for mn-Mong", () => {
    const d = targetScriptDirective("mn-Mong");
    expect(d).toContain("Mongolian Bichig");
    expect(d).toContain("NOT Cyrillic");
  });

  it("uses the Latin romanization directive for kk-Latn and sr-Latn", () => {
    expect(targetScriptDirective("kk-Latn")).toContain("kk-Latn");
    expect(targetScriptDirective("kk-Latn")).toContain("Latin (Roman)");
    expect(targetScriptDirective("sr-Latn")).toContain("sr-Latn");
    expect(targetScriptDirective("sr-Latn")).toContain("romanize");
  });
});

describe("script directive injection into prompts", () => {
  it("buildDocumentSinglePrompt prepends the Latin directive for hi-Latn and Devanagari for bare hi", () => {
    const withScript = buildDocumentSinglePrompt("Hello", {
      sourceLanguageLabel: "English",
      targetLanguageLabel: "hi-Latn: Hindi (Romanized)",
      glossaryHints: [],
      targetLocale: "hi-Latn",
    });
    expect(withScript.systemPrompt.startsWith("SCRIPT REQUIREMENT")).toBe(true);
    expect(withScript.systemPrompt).toContain("romanize");

    const hiDeva = buildDocumentSinglePrompt("Hello", {
      sourceLanguageLabel: "English",
      targetLanguageLabel: "Hindi",
      glossaryHints: [],
      targetLocale: "hi",
    });
    expect(hiDeva.systemPrompt.startsWith("SCRIPT REQUIREMENT")).toBe(true);
    expect(hiDeva.systemPrompt).toContain("Devanagari");

    const noScript = buildDocumentSinglePrompt("Hello", {
      sourceLanguageLabel: "English",
      targetLanguageLabel: "German",
      glossaryHints: [],
      targetLocale: "de",
    });
    expect(noScript.systemPrompt).not.toContain("SCRIPT REQUIREMENT");
  });

  it("buildUIPromptMessages prepends the Latin directive for hi-Latn", () => {
    const { systemPrompt } = buildUIPromptMessages(["Save"], {
      sourceLanguageLabel: "English",
      targetLanguageLabel: "hi-Latn: Hindi (Romanized)",
      targetLocale: "hi-Latn",
    });
    expect(systemPrompt.startsWith("SCRIPT REQUIREMENT")).toBe(true);
    expect(systemPrompt).toContain("professional UI/UX translator");
  });

  it("buildPluralPassBPrompt prepends the Latin directive for hi-Latn", () => {
    const { systemPrompt } = buildPluralPassBPrompt({
      sourceLanguageLabel: "English",
      targetLanguageLabel: "hi-Latn: Hindi (Romanized)",
      sourceForms: { one: "1 file", other: "{{count}} files" },
      requiredTargetForms: ["one", "other"],
      originalLiteral: "{{count}} files",
      targetLocale: "hi-Latn",
    });
    expect(systemPrompt.startsWith("SCRIPT REQUIREMENT")).toBe(true);
  });
});

describe("ScriptValidationError", () => {
  it("carries the offending characters and raw response", () => {
    const err = new ScriptValidationError("bad script", "नमस्ते", ["न", "म"]);
    expect(err).toBeInstanceOf(PromptParseError);
    expect(err.name).toBe("ScriptValidationError");
    expect(err.offendingChars).toEqual(["न", "म"]);
    expect(err.rawResponse).toBe("नमस्ते");
  });
});

describe("plural prompt builders and parsers", () => {
  it("buildPluralStep0Prompt prepends a script directive for non-Latin source locales", () => {
    const { systemPrompt } = buildPluralStep0Prompt({
      sourceLanguageLabel: "Hindi",
      originalLiteral: "{{count}} files",
      requiredForms: ["one", "other"],
      zeroDigit: false,
      sourceLocale: "hi",
    });
    expect(systemPrompt.startsWith("SCRIPT REQUIREMENT")).toBe(true);
    expect(systemPrompt).toContain("Devanagari");
  });

  it("buildPluralStep0Prompt includes intl hint and zeroDigit note", () => {
    const { systemPrompt, userContent } = buildPluralStep0Prompt({
      sourceLanguageLabel: "Arabic",
      originalLiteral: "You have {{count}} message",
      requiredForms: ["zero", "one", "other"],
      zeroDigit: true,
      intlPluralLocaleTag: "ar",
      glossaryHints: ['- "message" → "رسالة"'],
    });
    expect(systemPrompt).toContain("<glossary>");
    expect(userContent).toContain('For the "zero" category only, prefer the literal digit 0');
    expect(userContent).toContain("Intl.PluralRules");
    expect(userContent).toContain("Do not write them into the UI strings");
    expect(userContent).toContain("zero, one, other");
    expect(userContent).toContain("PLACEHOLDERS in the original string");
    expect(userContent).toContain("{{count}}");
  });

  it("buildPluralStep0Prompt noun-only Minutes constraint", () => {
    const { systemPrompt, userContent } = buildPluralStep0Prompt({
      sourceLanguageLabel: "English (United Kingdom)",
      originalLiteral: "Minutes",
      requiredForms: ["one", "other"],
      zeroDigit: false,
    });
    expect(systemPrompt).not.toContain("use {{count}} where a number must appear");
    expect(systemPrompt).toContain("NOT gettext");
    expect(userContent).toContain("PLACEHOLDERS in the original string: none");
    expect(userContent).toContain("Noun-only inflection");
  });

  it("buildPluralStep0Prompt zeroDigit false note does not invent count", () => {
    const { userContent } = buildPluralStep0Prompt({
      sourceLanguageLabel: "English",
      originalLiteral: "You have {{count}} items",
      requiredForms: ["zero", "one", "other"],
      zeroDigit: false,
    });
    expect(userContent).toContain("do not invent {{count}}");
    expect(userContent).toContain("natural zero-quantity phrasing");
  });

  it("buildPluralPassBPrompt lists original tokens even when sourceForms.one dropped them", () => {
    const { userContent } = buildPluralPassBPrompt({
      sourceLanguageLabel: "English",
      targetLanguageLabel: "German",
      sourceForms: { one: "Merge Selected Server", other: "Merge Selected Servers ({{count}})" },
      requiredTargetForms: ["one", "other"],
      originalLiteral: "Merge Selected Servers ({{count}})",
      intlPluralLocaleTag: "   ",
    });
    expect(userContent).toContain("PLACEHOLDERS in the original string");
    expect(userContent).toContain("{{count}}");
    expect(userContent).toContain("still restore it from this list");
    expect(userContent).not.toContain("Intl.PluralRules");
  });

  it("buildPluralPlaceholderConstraint lists multi-placeholder names", () => {
    const text = buildPluralPlaceholderConstraint(
      "Showing only the first {{shown}} of {{count}} messages"
    );
    expect(text).toContain("{{shown}}");
    expect(text).toContain("{{count}}");
    expect(text).toContain("EVERY category value");
  });

  it("pluralFormsSystemPrompt no longer tells models to invent {{count}}", () => {
    const joined = PROMPTS.ui.pluralFormsSystemPrompt.join("\n");
    expect(joined).not.toContain("use {{count}} where a number must appear");
    expect(joined).toContain("inflect the noun only");
    expect(joined).toContain('{"one":"Minute","other":"Minutes"}');
    expect(joined).toContain("Last synced {1} · 1 sample");
    expect(joined).toContain("no count placeholder");
  });

  it("buildPluralPassBPrompt lists per-form tokens when the plural has a count placeholder the singular lacks", () => {
    const { userContent } = buildPluralPassBPrompt({
      sourceLanguageLabel: "English",
      targetLanguageLabel: "Spanish",
      sourceForms: {
        one: "Last synced {1} · 1 sample",
        other: "Last synced {1} · {0} samples",
      },
      requiredTargetForms: ["one", "many", "other"],
      originalLiteral: "Last synced {1} · 1 sample",
      placeholderStyle: "dotnet",
    });
    expect(userContent).toContain("Do not add a format item that is not in this list: {1}");
    expect(userContent).toContain("- one: no placeholders beyond the original");
    expect(userContent).toContain("- other: also copy {0}");
    expect(userContent).toContain('follows "other"');
    expect(userContent).toContain("Última sincronización {1} · 1 muestra");
    expect(userContent).not.toContain("({0}, {0,-10}, {0:C}, {0,-10:C})");
  });

  it("buildPluralPassBPrompt omits intl hint when empty tag", () => {
    const { userContent } = buildPluralPassBPrompt({
      sourceLanguageLabel: "English",
      targetLanguageLabel: "German",
      sourceForms: { one: "1 file", other: "{{count}} files" },
      requiredTargetForms: ["one", "other"],
      originalLiteral: "{{count}} files",
      intlPluralLocaleTag: "   ",
    });
    expect(userContent).toContain("Translate cardinal plural UI strings from English to German.");
    expect(userContent).not.toContain("Intl.PluralRules");
  });

  it("parsePluralFormsJsonResponse parses required forms and rejects missing keys", () => {
    const ok = parsePluralFormsJsonResponse('{"one":"1 Datei","other":"{{count}} Dateien"}', [
      "one",
      "other",
    ]);
    expect(ok.one).toBe("1 Datei");
    expect(ok.other).toContain("{{count}}");
    expect(() => parsePluralFormsJsonResponse('{"one":"1 Datei"}', ["one", "other"])).toThrow(
      PluralFormsParseError
    );
  });

  it("parsePluralFormsJsonResponse rejects invalid JSON and non-objects", () => {
    expect(() => parsePluralFormsJsonResponse("not-json", ["one"])).toThrow(PluralFormsParseError);
    expect(() => parsePluralFormsJsonResponse("[1,2]", ["one"])).toThrow(PluralFormsParseError);
  });

  it("parseBatchJsonObjectResponse rejects invalid JSON", () => {
    expect(() => parseBatchJsonObjectResponse("{", 1)).toThrow(DocumentBatchJsonParseError);
  });

  it("parseUIJsonArrayResponse rejects invalid JSON", () => {
    expect(() => parseUIJsonArrayResponse("{", 1)).toThrow(UIJsonArrayParseError);
  });
});

describe("proofread-ui prompt and parser", () => {
  it("buildProofreadUIPromptMessages includes locale line and output contract", () => {
    const { systemPrompt, userContent } = buildProofreadUIPromptMessages(["Save"], {
      languageLabel: "German",
      glossaryHints: ['- "Save" → "Speichern"'],
    });
    expect(systemPrompt).toContain("Locale / language of the strings under review: German");
    expect(systemPrompt).toContain(PROMPTS.proofreadUI.outputContract.trim());
    expect(systemPrompt).toContain("<glossary>");
    expect(userContent).toBe(JSON.stringify(["Save"], null, 2));
  });

  it("buildProofreadUIPromptMessages includes translation-context", () => {
    const { systemPrompt } = buildProofreadUIPromptMessages(["Save"], {
      languageLabel: "German",
      translationContext: "Billing console.",
    });
    expect(systemPrompt).toContain("<translation-context>");
    expect(systemPrompt).toContain("Billing console.");
    expect(systemPrompt).toContain(PROMPTS.proofreadUI.translationContextPreamble);
  });

  it("parseProofreadUIBatchResponse normalizes severity and does not shift a short array", () => {
    const { slots, lengthWarning, reviewed } = parseProofreadUIBatchResponse(
      '[{"issues":[{"severity":"warn","message":"m1","suggestedText":"s1"}]}]',
      2
    );
    expect(lengthWarning).toContain("could not be aligned");
    expect(reviewed).toEqual([false, false]);
    expect(slots).toHaveLength(2);
    expect(slots[0]?.issues).toEqual([]);
    expect(slots[1]?.issues).toEqual([]);
  });

  it("parseProofreadUIBatchResponse keeps a full-length positional array", () => {
    const { slots, lengthWarning, reviewed } = parseProofreadUIBatchResponse(
      '[{"issues":[{"severity":"warn","message":"m1","suggestedText":"s1"}]},{"issues":[]}]',
      2
    );
    expect(lengthWarning).toBeNull();
    expect(reviewed).toEqual([true, true]);
    expect(slots[0]?.issues[0]).toEqual({
      severity: "warning",
      message: "m1",
      suggestedText: "s1",
    });
  });

  it("parseProofreadUIBatchResponse throws on non-array", () => {
    expect(() => parseProofreadUIBatchResponse('{"issues":[]}', 1)).toThrow(
      ProofreadUIJsonParseError
    );
  });
});

describe("error class hierarchy", () => {
  it("DocumentBatchJsonParseError extends PromptParseError", () => {
    const err = new DocumentBatchJsonParseError("test", "raw");
    expect(err).toBeInstanceOf(PromptParseError);
    expect(err).toBeInstanceOf(Error);
    expect(err.rawResponse).toBe("raw");
    expect(err.name).toBe("DocumentBatchJsonParseError");
  });

  it("UIJsonArrayParseError extends PromptParseError", () => {
    const err = new UIJsonArrayParseError("test", "raw");
    expect(err).toBeInstanceOf(PromptParseError);
    expect(err).toBeInstanceOf(Error);
    expect(err.rawResponse).toBe("raw");
    expect(err.name).toBe("UIJsonArrayParseError");
  });
});
