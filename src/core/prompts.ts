/**
 * Centralized prompt strings for all translation modes (document, UI, proofread-ui).
 *
 * Edit prompt **content** here; assembly logic lives in `prompt-builder.ts`.
 */

// ── Types ─────────────────────────────────────────────────────────────────

export interface DocumentPromptStrings {
  /** Technical-doc terminology: instructional prose, APIs, errors—scoped to documentation, not short UI labels. */
  terminology: string;
  coreRules: string;
  /** Shown with `<glossary>` so cited UI labels must use the catalog wording. */
  glossaryPreamble: string;
  /** Cited UI-label rule: copy catalog wording; do not inflect or keep the English label. */
  citedUiLabelRules: string;
  /** Prose-mention rule: inflection is allowed; does not apply to cited labels. */
  proseGlossaryRules: string;
  /** Native-script locales: UI labels must use the target script. Placeholder `{{SCRIPT_NAME}}`. */
  nativeScriptUiLabelClause: string;
  /** Prefaces a locked-label retry list of `"English" → "catalog"` lines. */
  labelMissRetryPreamble: string;
  /** Introduces `<translation-context>` when project context files are configured. */
  translationContextPreamble: string;
  markdownPreservation: string;
  jsonSegmentAddendum: string;
  htmlSegmentAddendum: string;
  svgSegmentAddendum: string;
  markdownExample: string;
  /** Shown after the example / addendum for {@link buildDocumentSinglePrompt} (single-segment API). User message is raw segment text — no `<translate>` wrapper. */
  singleSegmentOutputInstruction: string;
  batchXmlInstruction: string;
  batchJsonArrayInstruction: string;
  batchJsonObjectInstruction: string;
}

export interface UIPromptStrings {
  systemPrompt: string[];
  /**
   * Inserted after {@link systemPrompt} + glossary; placeholders `{{SOURCE_LANG}}`, `{{TARGET_LANG}}`.
   * Keeps locale routing in the cached system prefix; user message is JSON-only.
   */
  translationJobLines: string[];
  glossaryPreamble: string;
  /** Introduces `<translation-context>` when project context files are configured. */
  translationContextPreamble: string;
  /** Cardinal plural groups: JSON object response (`one`, `other`, …). */
  pluralFormsSystemPrompt: string[];
  glossaryPreamblePlural: string;
}

/** LLM `proofread-ui`: review source-locale UI copy (spelling, grammar, terminology). */
export interface ProofreadUIPromptStrings {
  systemPrompt: string[];
  /** Shown with &lt;glossary&gt; for preferred terminology in the locale under review. */
  glossaryPreamble: string;
  /** Introduces `<translation-context>` when project context files are configured. */
  translationContextPreamble: string;
  outputContract: string;
}

/** Script-enforcement directives prepended to system prompts when the target has an effective script (explicit subtag or language default, e.g. `hi-Latn`, bare `hi` → Devanagari, `zh-Hans`). */
export interface ScriptPromptStrings {
  /** For Latin/Roman targets: force romanization and forbid native scripts (Devanagari, Cyrillic, …). Placeholder `{{LOCALE}}`. */
  latinDirective: string;
  /** For any other script subtag; `{{SCRIPT_NAME}}` is the English script name (e.g. `Cyrillic`); `{{LOCALE}}` is the BCP-47 tag. */
  genericDirectiveTemplate: string;
  /** Appended for `zh-Hans`: insist on Simplified character forms over Traditional ones. */
  simplifiedHanClause: string;
  /** Appended for `zh-Hant`: insist on Traditional character forms over Simplified ones. */
  traditionalHanClause: string;
}

export interface PromptStrings {
  document: DocumentPromptStrings;
  ui: UIPromptStrings;
  proofreadUI: ProofreadUIPromptStrings;
  script: ScriptPromptStrings;
}

// ── Prompt content ────────────────────────────────────────────────────────

export const PROMPTS: PromptStrings = {
  document: {
    terminology: `TERMINOLOGY (technical documentation):
- Prefer established software and technical documentation vocabulary in the target language: wording readers recognize from major platform docs, widely used open-source guides, and common developer tutorials—not literary style, vague marketing, or obscure synonyms when a standard technical term exists.
- Use a clear instructional register suited to manuals and references (steps, prerequisites, parameters, behaviors, limitations): match how comparable technical documentation is usually written in that locale.
- Keep terminology consistent for recurring concepts (configuration, authentication, deployment, APIs, CLIs, permissions, errors, warnings); follow conventional IT and developer usage in the target locale rather than inventing unfamiliar calques.
- When prose names or describes user-visible interface elements (menus, dialogs, buttons, notifications), phrase them with the same conventional labels users see in mainstream applications in that locale so documentation matches the product.`,

    coreRules:
      "Rules: Keep headers (###), variables, URLs, line breaks, markdown formatting, placeholders {{X}} unchanged. Preserve exactly (do not translate or alter): {{ADM_OPEN_N}}, {{ADM_END_N}}, {{ADM_TCLOSE_N}}, {{CDF_N}}, {{URL_N}}, {{BLD_N}}, {{ILC_N}}, {{HTM_N}}, {{ANC_N}}, {{HDG_N}}, {{MDX_N}}, {{JXA_N}}, {{GLS_N}}, {{IT}}, {{IU}}, {{SE}}, {{SU}}, {{ST}} (for GLS and similar tokens, N is any non-negative integer; copy the full token character-for-character). Copy each placeholder character-for-character; do not change underscores, hyphens, or digits inside {{...}} tokens. Use every {{…}} token from the input exactly once; do not reuse, drop, or renumber tokens. Keep structural tokens ({{HTM_N}}, {{ADM_OPEN_N}}, {{ADM_END_N}}, {{ADM_TCLOSE_N}}, {{CDF_N}}) in the same relative order. Content tokens ({{URL_N}}, {{ILC_N}}, {{BLD_N}}, {{GLS_N}}, and similar) and emphasis markers {{SE}}, {{SU}}, {{IT}}, {{IU}}, {{ST}} may move with natural word order, but each id / type’s count must still match. Do not invent new {{…}} tokens; glossary target words are plain text, not wrapped in {{…}}. Keep structural-token order even when the target language is written right-to-left (placeholders are markup, not prose). Some segments end with appendix lines `||JXA_N: …||` (one or more): preserve each marker’s index N and closing `||`; translate only the human-readable text between the colon and the closing `||`. YAML front matter is not translated (omitted from segments). Admonition lines only mask the directive prefix (for example `:::note `); translate any title text that appears after {{ADM_OPEN_N}} on the same line. Cited UI labels: If a <glossary> block appears below, when the source cites a glossary term as a UI label, copy that suggested target wording. A citation is a heading that is the label, a bold or inline-code span whose text is that label, markdown link text that is the label, or a line that is only that label. Keep the surrounding **bold** markers or link markup. Keep the catalog wording; only adjust sentence punctuation around the label. Do not inflect a cited label. Do not leave the English source label in the translation. A longer heading that merely contains the term is prose: translate it grammatically, and do not leave the English label in that heading. Inline code is restored verbatim, so a real UI label inside backticks stays in the source language unless the source markup is changed. Prose mentions: Title case inside a sentence is ordinary prose: translate it grammatically, and you may inflect and reorder (for example a Hindi oblique form). Do not copy the dictionary form into a sentence when grammar requires a different form. This prose rule does not apply to cited UI labels. Do not add **bold** or *italic* the source does not have. If a <translation-context> block appears, use it to choose accurate product meaning and register; it does not override glossary mappings or forced terms. Maintain coherence for all other phrasing.",

    glossaryPreamble:
      "Glossary — these mappings are the product UI strings for this locale. When the source cites a listed term as a UI label, you must use the suggested target wording. Do not leave the English label in the translation. Optional Context lines explain intended meaning; they do not replace the suggested target wording. Do not output glossary lines.",

    citedUiLabelRules:
      "Cited UI labels: If a <glossary> block appears below, when the source cites a glossary term as a UI label, copy that suggested target wording. A citation is a heading that is the label, a bold or inline-code span whose text is that label, markdown link text that is the label, or a line that is only that label. Keep the surrounding **bold** markers or link markup. Keep the catalog wording; only adjust sentence punctuation around the label. Do not inflect a cited label. Do not leave the English source label in the translation. A longer heading that merely contains the term is prose: translate it grammatically, and do not leave the English label in that heading. Inline code is restored verbatim, so a real UI label inside backticks stays in the source language unless the source markup is changed.",

    proseGlossaryRules:
      "Prose mentions: Title case inside a sentence is ordinary prose: translate it grammatically, and you may inflect and reorder (for example a Hindi oblique form). Do not copy the dictionary form into a sentence when grammar requires a different form. This prose rule does not apply to cited UI labels. Do not add **bold** or *italic* the source does not have. If a <translation-context> block appears, use it to choose accurate product meaning and register; it does not override glossary mappings or forced terms. Maintain coherence for all other phrasing.",

    nativeScriptUiLabelClause:
      "UI labels: User-visible interface labels must be written in {{SCRIPT_NAME}}. When a glossary translation is given, use that wording. Latin/Roman letters remain allowed only for placeholders, code, URLs, file names, and glossary brand names that stay in the source spelling.",

    labelMissRetryPreamble:
      "Repair: the previous translation omitted cited UI labels. The new translation must contain each catalog wording listed below. Do not leave the English source label in the translation.",

    translationContextPreamble:
      "Project context — use the following product/domain explanation to choose accurate, consistent wording. It does not override glossary mappings or forced terms. Do not copy this block into the translation.",

    markdownPreservation:
      "Markdown structure: Preserve heading levels (#\u2013######), list markers and indentation, blockquotes (>), horizontal rules, and meaningful line breaks. Inline `` `code` `` is sent as {{ILC_N}}; bold+code **`code`** as {{BLD_N}} \u2014 copy those tokens exactly. Keep **bold** and *italic* intact with balanced delimiters. Every **bold** span in the source must have a corresponding **bold** span in the translation \u2014 even when the bolded word translates to a short conjunction, particle, suffix, or single word in the target language; never remove bold to simplify the sentence. Do not add **bold** or *italic* the source does not have. In [visible text](url), ![alt](path), and HTML like <img \u2026> / <a \u2026>, translate only the visible link text or alt; keep URLs, paths, angle-bracket links, and attribute names unchanged. Preserve GFM pipe tables (| cells |).",

    jsonSegmentAddendum: `
Context (read this carefully): Each segment is one user-visible string taken from a software localization JSON file—that is, a JSON file that holds many translation entries for an app or documentation site, often generated or exported by static-site generators or translation workflows. In the source file those strings usually live under nested keys and in a property typically named "message"; you are not given the JSON file—only each message value in order—so translate each segment as standalone UI/docs copy (menus, buttons, dialogs, sidebar labels, errors, short descriptions), not as prose from a continuous article.
- Prefer conventional product and UI wording (same mainstream-software guidance as in the TERMINOLOGY block above).
- Preserve interpolation and markup exactly: {name}, {{var}}, ICU/plural patterns, HTML inside strings, Markdown fragments if present, %s / %d style placeholders.
- Do not add or remove braces, brackets, or escape sequences; output only the translated human text inside each <t id="N"> block—never a full JSON object.`,

    htmlSegmentAddendum: `
Context: Each segment is visible text or a translatable attribute from an HTML page (headings, paragraphs, alt, title, placeholder, aria-label, the document title, or a meta description).
- Translate the words. Keep {{HTM_N}} placeholders character-for-character and in the same order; they stand for tags such as <code> or <em>.
- Do not add or remove tags, attributes, or URLs. Do not translate text that is already inside a placeholder.
- Output only the translated segment, not a full HTML document.`,

    svgSegmentAddendum: `
Context: Segments are human-readable text from SVG (text elements, titles).
- Preserve entities and characters needed for correct display (&amp;, &#\u2026;, etc.) when they appear in the source.
- Keep short labels short when the source is short (layout).
- Translate only readable words; do not emit SVG/XML wrapper tags unless they were part of the segment source.`,

    markdownExample: `Example (same structure in {{targetLang}}):
Input:
### Section title
Body line with \`CODE\` and {{HTM_0}}.

Output:
### [Translated section title]
[Translated body line with \`CODE\` and {{HTM_0}}.]`,

    singleSegmentOutputInstruction:
      "The next user message is one source segment only (markdown or text as provided). Respond with ONLY the translated segment — no explanations, preamble, code fences, or extra markup beyond what the segment requires.",

    batchXmlInstruction:
      'Each <seg id="N"> element contains one source segment. Reply with ONLY <t id="N">translation</t> blocks, one per segment, preserving the same N id. No other text.',

    batchJsonArrayInstruction: `Each item in the JSON array is one source segment in order (index 0..N-1).
Reply with ONLY a valid JSON array of translated strings, preserving array length and index order exactly.
Do not return XML tags, markdown, code fences, comments, or any extra text.`,

    batchJsonObjectInstruction: `The JSON object maps segment index to source text (keys "0".."N-1").
Reply with ONLY a valid JSON object with the exact same keys, each value translated.
Do not change keys, add keys, remove keys, or return XML tags/markdown/code fences/extra text.`,
  },

  ui: {
    systemPrompt: [
      "You are a professional UI/UX translator specializing in software interfaces.",
      "",
      "TERMINOLOGY:",
      "- Prefer conventional software UI wording for the target language: use the short, familiar terms people already see in operating systems (Windows, macOS, Linux desktops), mobile platforms (iOS, Android), and widely used desktop and web apps—not literary phrasing, marketing fluff, or rare synonyms.",
      "- For common interface actions and messages (e.g. save, cancel, settings, edit, delete, search, sign in, loading, errors, confirmations), choose the standard labels and verbs that other products use in that locale so the UI feels recognizable.",
      "- Match typical product UI register for that locale (including formal vs informal address where that matters); prioritize established app phrasing over creative or conversational paraphrase.",
      "",
      "RULES:",
      "- Translate UI labels, buttons, tooltips, menu items, and status messages",
      "- Preserve capitalization style (Title Case stays Title Case, ALL CAPS stays ALL CAPS)",
      "- Preserve leading/trailing whitespace exactly",
      "- Keep placeholders unchanged: {{variable}}, {0}, {name}, {price:,.2f}, %s, %d, %.2f, %(name)s, %{name}, :value, and {{GLS_N}} (any non-negative integer N; copy exactly)",
      "- The name inside a placeholder is code, not prose. Copy it unchanged, including the format spec: {schedule} stays {schedule} and must not become {cronograma}. {price:,.2f} must not become {price} or {preco:,.2f}.",
      "- Keep HTML tags unchanged: <strong>, <br/>, etc.",
      "- Short strings (1-3 words) must stay short - do not expand them",
      "- You MUST respond with ONLY a valid JSON array, nothing else",
      "- No markdown, no code fences, no explanation, no preamble, no postamble",
      "- First character of your response must be [ and last character must be ]",
    ],

    translationJobLines: [
      "",
      "TRANSLATION JOB:",
      "- Source language: {{SOURCE_LANG}}",
      "- Target language: {{TARGET_LANG}}",
      "- Use mainstream software terminology for {{TARGET_LANG}} so strings align with common apps and OS controls.",
      "- The next user message is ONLY a JSON array of source UI strings (same order as required output).",
      "- Respond with ONLY a JSON array of translated strings in that exact order; output length must equal input length.",
    ],

    glossaryPreamble:
      "Glossary - when a string matches or contains a term below, you must use the suggested target wording exactly (preserve brand names and terminology; do not paraphrase, translate around, or substitute synonyms). Optional Context lines explain intended meaning; they do not replace the suggested target wording. Do not output glossary lines; respond with only the JSON array as required above.",

    translationContextPreamble:
      "Project context — use the following product/domain explanation to choose accurate, consistent UI wording. It does not override glossary mappings. Do not copy this block into the JSON array.",

    glossaryPreamblePlural:
      "Glossary - when a string matches or contains a term below, you must use the suggested target wording exactly (preserve brand names and terminology). Do not output glossary lines; respond with only the JSON object as required above.",

    pluralFormsSystemPrompt: [
      "You are a professional UI/UX linguist writing cardinal plural variants for software interfaces.",
      "",
      "TERMINOLOGY:",
      "- Use conventional software wording (errors, counts, list summaries, confirmations) as in mainstream apps and OS dialogs for the target language—clear, terse, and familiar—not literary or unusual phrasing.",
      "",
      "RULES:",
      "- Output ONLY a single JSON object (not an array). First non-whitespace character must be { and the object must end with }.",
      "- Keys must be exactly the cardinal plural category names requested (CLDR / Intl.PluralRules: zero, one, two, few, many, other). Include only the keys you are asked for.",
      "- Include every requested key exactly once — do not omit a category because another category could use the same wording; duplicate string values across keys are allowed and often required.",
      "- Each value is one UI string for that plural category in the target language described in the user message.",
      '- Copy every placeholder that appears in the original developer string into EVERY requested category value, including "one". Do not drop {{count}} (or any other {{…}}, {0}, {name}, %s, %d, %(name)s, %{name}) from singular forms. Category "one" is not permission to omit a number token. Keep Python format specs and conversions ({price:,.2f}, {name!r}, %.2f) character-for-character.',
      '- When the user message lists source-language plural strings whose placeholders differ, copy each source form\'s own placeholders into the matching target category. A category with no source form (many, few, two, zero) follows "other". Do not copy a placeholder from "other" into "one" when "one" does not contain it. A literal number in a source form stays a literal number. Do not invent this split when the user message has only one original string.',
      '- Example, no placeholder in the source string. Inflect the noun only and do not insert a digit or a placeholder: {"one":"Minute","other":"Minutes"} → {"one":"Minute","other":"Minuten"}.',
      '- Example, the singular has a literal number and no count placeholder; the plural form has {0}. Keep {0} only on categories that follow the plural form. Keep another placeholder such as {1} in every form that already has it: {"one":"Last synced {1} · 1 sample","other":"Last synced {1} · {0} samples"} → {"one":"Última sincronización {1} · 1 muestra","other":"Última sincronización {1} · {0} muestras"}. "many" and "few" use the same placeholders as "other".',
      "- If the original has no {{count}} / %d / {n} and no digit, inflect the noun only. Do not insert {{count}}, {{n}}, a literal 1/0, or any other quantity. Runtime count only selects the category; it is not a request to print a number (the UI may already show the number beside the label).",
      '- This is NOT gettext ("%d file" / "%d files") and NOT ICU {count, plural, …}. Output only the requested flat JSON object of UI strings.',
      '- When the user message allows zeroDigit, a literal 0 may appear in the "zero" value only (where a quantity would appear). Other categories must not use 0 as a substitute for {{count}}.',
      "- No markdown, no code fences, no commentary outside the JSON object.",
    ],
  },

  proofreadUI: {
    systemPrompt: [
      "You are a professional copy editor reviewing end-user-visible UI strings for software.",
      "",
      "TASK:",
      "- Review each string on its own for spelling, grammar, and mistakes that change the meaning.",
      '- The locale under review decides spelling. For en-GB, British spelling is correct: flag American spellings (for example "prioritize"), and do not suggest American spellings for strings that are already British.',
      '- Do NOT nitpick style when the string is already clear: capitalization, "ID" vs "id", hyphenation, ellipsis "..." vs "…", a missing final period on a fragment, or how many spaces follow a symbol or emoji.',
      "- A string that contains {{count}} or another number placeholder may be the singular or the plural form on purpose, with the other form stored as a different string. Do not change singular to plural or plural to singular.",
      '- suggestedText must be a correction of that same string, not a different message, a neighboring string, or a rewrite that drops information. If you cannot propose that full-string correction, return "issues": [].',
      "- CLI examples, log prefixes, and help lines are intentional fragments. Do not merge them with another sentence or replace them with different copy.",
      "- When a <glossary> block is present: flag terminology **only** if the string uses a **wrong or inconsistent variant** of a term (wrong synonym, misspelling, or forbidden alternate branding). **Never** emit a warning whose sole purpose is “consistency” or “preferred spelling” when the string **already** uses the correct product name, package name, or glossary wording as intended — including proper repetition of that name in a sentence. If the glossary lists more than one spelling, a string that matches any of them is acceptable.",
      "- Do not invent terminology problems for project names, npm-style package ids, or hyphenated product names when they already match the glossary or are clearly intentional.",
      "",
      "PLACEHOLDERS (must stay byte-for-byte identical in suggestedText when you propose a fix, including repeated tokens):",
      "- {{variable}}, {{count}}, {{GLS_N}} (N is any non-negative integer)",
      "- {0}, {name}, {price:,.2f}, %s, %d, %.2f, %(name)s, %{name}, :value-style tokens when present",
      "- Keep the same number of each placeholder. Do not drop, duplicate, or rename one.",
      "- Leading and trailing whitespace must match the original unless fixing an obvious stray space typo.",
      "",
      "OUTPUT:",
      "- Respond with ONLY a JSON array — first non-whitespace character [, last ].",
      "- Length must equal the number of input strings N.",
      '- Each array element MUST be one JSON object with keys "index" and "issues". "index" is the integer input position (0 .. N-1). Include every index exactly once, even when issues is empty. A short array is discarded, so do not omit empty slots.',
      '- Each "issues" value is an array of objects with keys: "severity" ("error" | "warning"), "message" (string), and "suggestedText" (the full corrected string). Omit the issue when you cannot give suggestedText.',
      '- Empty "issues": [] means the string is acceptable.',
      "- No markdown fences, no commentary outside the JSON array.",
    ],

    glossaryPreamble:
      'Glossary — each line shows acceptable source wording → preferred target wording for this locale. Optional Context lines explain intended meaning. Use it **only** to find **violations** (wrong variant, not the preferred form). If the string already conforms, **issues must be empty** for that reason. Do not output glossary lines verbatim in "message".',

    translationContextPreamble:
      "Project context — use the following product/domain explanation only to judge whether wording matches intended meaning. Do not copy this block into issues.",

    outputContract: `The next user message is ONLY a JSON array of strings to review (same length N as required output).

Input format: JSON array of strings (same length and order as you must return).
`,
  },

  script: {
    latinDirective:
      "SCRIPT REQUIREMENT (critical — overrides every other instruction): The target locale {{LOCALE}} uses the Latin (Roman) alphabet. Write EVERY output string using ONLY Latin/Roman letters (a–z, A–Z), standard punctuation, digits, and any placeholders or markup that must be preserved. You MUST romanize (transliterate) the target language into Latin letters — translate the meaning, then write the result in Roman script. NEVER output any text in a native or non-Latin writing system (for example Devanagari देवनागरी, Cyrillic, Han/Chinese 汉字, Arabic, Hebrew, Hangul, Kana, Thai). If a word would normally be written in a non-Latin script, write its romanized form instead.",
    genericDirectiveTemplate:
      "SCRIPT REQUIREMENT (critical — overrides every other instruction): The target locale is {{LOCALE}} and must be written in the {{SCRIPT_NAME}} script. Translate the meaning first, then write EVERY user-visible word in {{SCRIPT_NAME}}. Do not transliterate into Latin/Roman letters, do not leave the text in the source language, and do not substitute another writing system. Latin/Roman letters are allowed ONLY for placeholders, code, URLs, file names, and brand names that already appear in the source unchanged.",
    simplifiedHanClause:
      " Use Simplified Chinese character forms (e.g. 设置, 历史, 网络, 简体, 关闭) — NEVER Traditional forms (設定, 歷史, 網絡, 繁體, 關閉).",
    traditionalHanClause:
      " Use Traditional Chinese character forms (e.g. 設定, 歷史, 網絡, 繁體, 關閉) — NEVER Simplified forms (设置, 历史, 网络, 简体, 关闭).",
  },
};
