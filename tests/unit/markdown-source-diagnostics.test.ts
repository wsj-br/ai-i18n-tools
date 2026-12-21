import { describe, expect, it } from "vitest";
import {
  collectMalformedAdmonitionIssues,
  collectMalformedAdmonitionRows,
  collectMarkdownIssuesForSegment,
  collectMarkdownSourceIssues,
  MARKDOWN_SOURCE_ISSUE_CODES,
  shouldDiagnoseMarkdownSegment,
} from "../../src/processors/markdown-source-diagnostics.js";
import type { Segment } from "../../src/core/types.js";

function S(partial: Partial<Segment> & Pick<Segment, "content" | "type" | "hash">): Segment {
  return {
    ...partial,
    id: partial.id ?? "1",
    type: partial.type,
    content: partial.content,
    hash: partial.hash,
    translatable: partial.translatable ?? true,
  };
}

describe("collectMalformedAdmonitionIssues with nested fences", () => {
  it("ignores admonition syntax inside a 4-backtick fence that holds a 3-backtick fence", () => {
    const md = ["````md", "```python", "x = 1", "```", ":::note", "````", "", "Done."].join("\n");
    expect(collectMalformedAdmonitionIssues(md)).toEqual([]);
  });
});

describe("collectMarkdownSourceIssues", () => {
  it("flags unpaired ** pattern like Translate**", () => {
    const md = `- Translate** - convert text.\n- **Rewrite** - rephrase.`;
    const issues = collectMarkdownSourceIssues(md, { segmentStartLine: 10 });
    const unpaired = issues.filter((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.UNPAIRED_EMPHASIS);
    expect(unpaired.length).toBeGreaterThan(0);
    expect(unpaired.some((i) => i.line1 >= 10)).toBe(true);
  });

  it("passes balanced strong", () => {
    const issues = collectMarkdownSourceIssues("Use **bold** here.", { segmentStartLine: 1 });
    expect(issues.filter((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.UNPAIRED_EMPHASIS)).toEqual(
      []
    );
  });

  it("detects unclosed inline code", () => {
    const issues = collectMarkdownSourceIssues("broken `span", { segmentStartLine: 5 });
    const u = issues.filter((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.UNCLOSED_INLINE_CODE);
    expect(u.length).toBeGreaterThan(0);
    expect(u[0]?.line1).toBe(5);
  });

  it("does not flag **Bare** `code` **more** as a structural issue", () => {
    const issues = collectMarkdownSourceIssues(
      "**Bare** `ai-i18n-tools` **in the terminal** — more text.",
      { segmentStartLine: 83 }
    );
    expect(issues).toEqual([]);
  });

  it("flags ** around a markdown link, not bold only inside link text", () => {
    const bad = collectMarkdownSourceIssues("See **[home](https://example.com)**.", {
      segmentStartLine: 1,
    });
    expect(bad.some((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.STRONG_OUTSIDE_LINK)).toBe(true);
    expect(
      bad.find((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.STRONG_OUTSIDE_LINK)?.message
    ).toContain("[**text**](url)");

    const ok = collectMarkdownSourceIssues("See [**home**](https://example.com).", {
      segmentStartLine: 1,
    });
    expect(ok.filter((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.STRONG_OUTSIDE_LINK)).toEqual(
      []
    );
  });

  it("parses link destination with nested parentheses", () => {
    const issues = collectMarkdownSourceIssues("**[a](https://example.com/path(1)ok)** tail", {
      segmentStartLine: 1,
    });
    expect(issues.some((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.STRONG_OUTSIDE_LINK)).toBe(
      true
    );
  });

  it("does not treat * inside MDX `{/* … */}` comments as markdown emphasis", () => {
    const md = `{/*
  Fixture * asterisk
*/}`;
    const issues = collectMarkdownSourceIssues(md);
    expect(issues.filter((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.UNPAIRED_EMPHASIS)).toEqual(
      []
    );
  });

  it("does not treat `/*` `*/` on a heading line as emphasis when used for MDX heading ids", () => {
    const md = "### MDX heading {/* #my-explicit-id */}";
    const issues = collectMarkdownSourceIssues(md);
    expect(issues.filter((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.UNPAIRED_EMPHASIS)).toEqual(
      []
    );
  });

  it("does not treat * inside HTML comments as emphasis", () => {
    const md = "See <!-- * not emphasis --> after.";
    const issues = collectMarkdownSourceIssues(md);
    expect(issues.filter((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.UNPAIRED_EMPHASIS)).toEqual(
      []
    );
  });

  it("does not treat _ inside HTML id anchors as emphasis", () => {
    const md = '<a id="sidebar-labels-_metats"></a>\n## Sidebar labels (`_meta.ts`)';
    const issues = collectMarkdownSourceIssues(md, { segmentStartLine: 76 });
    expect(issues.filter((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.UNPAIRED_EMPHASIS)).toEqual(
      []
    );
  });

  it("still flags unpaired _ in prose after HTML id anchors are neutralized", () => {
    const md = '<a id="ok"></a> broken _emphasis';
    const issues = collectMarkdownSourceIssues(md);
    expect(
      issues.filter((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.UNPAIRED_EMPHASIS).length
    ).toBe(1);
  });

  it("does not treat `}}` after a raw {{ in <code v-pre> as an unclosed code span", () => {
    const samples = [
      "Placeholders stay in .NET form: `{0}`, `{0,-10}`, `{0:C}`. `%` is ordinary text, so a translation such as `10% off` is not a printf token. Doubled braces (<code v-pre>{{</code> and `}}`) are literal braces and must be copied unchanged.",
      "`ui-dotnet` sets `uiExtractor.placeholderStyle` to `dotnet`. That style keeps `{0}`, `{0,-10}`, `{0:C}`, and `{0,-10:C}`. `%` is ordinary text, so a translation such as `10% e 20%` is not treated as a printf token. Doubled braces (<code v-pre>{{</code> and `}}`) are literal braces and must be copied unchanged. `{name}` is an error at extract time.",
    ];
    for (const md of samples) {
      const issues = collectMarkdownSourceIssues(md);
      expect(
        issues.filter((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.UNCLOSED_INLINE_CODE)
      ).toEqual([]);
    }
  });

  it("still flags strong wrapping a link between a raw {{ and a later code span", () => {
    const issues = collectMarkdownSourceIssues(
      "(<code v-pre>{{</code> **[home](https://example.com)** and `}}`)",
      { segmentStartLine: 1 }
    );
    expect(issues.some((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.STRONG_OUTSIDE_LINK)).toBe(
      true
    );
    expect(
      issues.filter((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.UNCLOSED_INLINE_CODE)
    ).toEqual([]);
  });

  it("still flags a backtick left open after a closed placeholder", () => {
    const issues = collectMarkdownSourceIssues("See {{TOKEN}} then `open");
    const unclosed = issues.filter(
      (i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.UNCLOSED_INLINE_CODE
    );
    expect(unclosed).toEqual([
      expect.objectContaining({
        code: MARKDOWN_SOURCE_ISSUE_CODES.UNCLOSED_INLINE_CODE,
        line1: 1,
      }),
    ]);
  });

  it("skips closed {{placeholder}} spans before scanning for strong-outside-link", () => {
    const issues = collectMarkdownSourceIssues("{{TOKEN}} **[link](https://x.test)**", {
      segmentStartLine: 1,
    });
    expect(issues.some((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.STRONG_OUTSIDE_LINK)).toBe(
      true
    );
  });

  it("does not treat escaped link openers as links", () => {
    const issues = collectMarkdownSourceIssues(String.raw`\**[not a link](https://x.test)**`, {
      segmentStartLine: 1,
    });
    expect(
      issues.filter((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.STRONG_OUTSIDE_LINK)
    ).toEqual([]);
  });
});

describe("shouldDiagnoseMarkdownSegment", () => {
  it("returns true for paragraph", () => {
    expect(shouldDiagnoseMarkdownSegment(S({ type: "paragraph", content: "x", hash: "h" }))).toBe(
      true
    );
  });

  it("returns false for code", () => {
    expect(
      shouldDiagnoseMarkdownSegment(
        S({ type: "code", content: "```\nx\n```", hash: "c", translatable: false })
      )
    ).toBe(false);
  });

  it("returns true for heading and admonition segments", () => {
    expect(shouldDiagnoseMarkdownSegment(S({ type: "heading", content: "# T", hash: "h" }))).toBe(
      true
    );
    expect(
      shouldDiagnoseMarkdownSegment(
        S({ type: "admonition", content: ":::note\nx\n:::", hash: "a" })
      )
    ).toBe(true);
  });

  it("returns false when translatable is false", () => {
    expect(
      shouldDiagnoseMarkdownSegment(
        S({ type: "paragraph", content: "x", hash: "p", translatable: false })
      )
    ).toBe(false);
  });
});

describe("collectMarkdownIssuesForSegment", () => {
  it("maps issues to cache rows for translatable markdown segments", () => {
    const seg = S({
      type: "paragraph",
      content: "broken `code",
      hash: "hash-1",
      startLine: 20,
    });
    const rows = collectMarkdownIssuesForSegment(seg, "doc-block:0:guide.md");
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]).toMatchObject({
      filepath: "doc-block:0:guide.md",
      sourceHash: "hash-1",
      issueCode: MARKDOWN_SOURCE_ISSUE_CODES.UNCLOSED_INLINE_CODE,
      startLine: 20,
    });
    expect(rows[0]?.detail).toMatch(/Unclosed inline code/);
  });

  it("returns no rows for non-markdown segment types", () => {
    const seg = S({
      type: "code",
      content: "broken `code",
      hash: "hash-2",
      translatable: false,
    });
    expect(collectMarkdownIssuesForSegment(seg, "x.md")).toEqual([]);
  });
});

describe("collectMalformedAdmonitionIssues", () => {
  it("flags an unclosed admonition opener at the opener line", () => {
    const md = "Intro.\n\n:::note\nBody without a closing fence.";
    const issues = collectMalformedAdmonitionIssues(md);
    expect(issues).toEqual([
      expect.objectContaining({
        code: MARKDOWN_SOURCE_ISSUE_CODES.ADMONITION_UNCLOSED,
        line1: 3,
      }),
    ]);
  });

  it("flags a stray closing fence with no matching opener", () => {
    const md = "Some text.\n\n:::";
    const issues = collectMalformedAdmonitionIssues(md);
    expect(issues).toEqual([
      expect.objectContaining({
        code: MARKDOWN_SOURCE_ISSUE_CODES.ADMONITION_UNEXPECTED_CLOSE,
        line1: 3,
      }),
    ]);
  });

  it("flags an unterminated bracketed title", () => {
    const md = ":::note[Title without closing bracket\n\nBody\n\n:::";
    const issues = collectMalformedAdmonitionIssues(md);
    expect(
      issues.some((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.ADMONITION_UNTERMINATED_TITLE)
    ).toBe(true);
    // The opener still counts toward balance, so it should NOT also report UNCLOSED.
    expect(issues.some((i) => i.code === MARKDOWN_SOURCE_ISSUE_CODES.ADMONITION_UNCLOSED)).toBe(
      false
    );
  });

  it("accepts Pandoc, MyST, VitePress details, and GitHub alert blocks", () => {
    const samples = [
      "::: {.note}\nBody of the div.\n:::",
      ":::{caution} Watch out\nBody.\n:::",
      "::: details Click to expand\nHidden.\n:::",
      "> [!NOTE]\n> Official GitHub alert.\n",
      "> [!WARNING] Custom title\n> Still a blockquote, not a colon fence.\n",
    ];
    for (const md of samples) {
      expect(collectMalformedAdmonitionIssues(md)).toEqual([]);
    }
  });

  it("accepts a MkDocs admonition and flags a missing type or unclosed title", () => {
    const ok = [
      '!!! note "Optional title"',
      "",
      "    Indented body.",
      "",
      '??? warning "Careful"',
      "",
      "    Hidden.",
      "",
      "???+ tip",
      "",
      "    Shown.",
    ].join("\n");
    expect(collectMalformedAdmonitionIssues(ok)).toEqual([]);

    const missing = collectMalformedAdmonitionIssues("Intro\n\n!!!\n\n???+\n");
    expect(missing.map((i) => i.code)).toEqual([
      MARKDOWN_SOURCE_ISSUE_CODES.ADMONITION_MISSING_TYPE,
      MARKDOWN_SOURCE_ISSUE_CODES.ADMONITION_MISSING_TYPE,
    ]);
    expect(missing.map((i) => i.line1)).toEqual([3, 5]);

    const openQuote = collectMalformedAdmonitionIssues('!!! note "No closing quote\n\n    Body.');
    expect(openQuote).toEqual([
      expect.objectContaining({
        code: MARKDOWN_SOURCE_ISSUE_CODES.ADMONITION_UNTERMINATED_TITLE,
        line1: 1,
      }),
    ]);
  });

  it("accepts a VitePress container with a space before the type and title", () => {
    const md = [
      "::: tip Disclaimer",
      "Product names belong to their owners.",
      "",
      "Wording may be imprecise.",
      ":::",
    ].join("\n");
    expect(collectMalformedAdmonitionIssues(md)).toEqual([]);
  });

  it("accepts aligned indentation, lists, and blockquotes, and flags a shifted closer", () => {
    const aligned = [
      ["::: info Title", "Body.", ":::"].join("\n"),
      [" ::: info Title", " Body.", " :::"].join("\n"),
      ["  ::: info Title", "  Body.", "  :::"].join("\n"),
      ["   ::: info Title", "   Body.", "   :::"].join("\n"),
      ["> ::: info Title", "> Body.", "> :::"].join("\n"),
      ["- item", "", "  ::: info Title", "  Body.", "  :::"].join("\n"),
      ["- outer", "  - inner", "", "    ::: info Title", "    Body.", "    :::"].join("\n"),
      ["::: tip T", "Body.", "::::"].join("\n"),
      ["::: note", "```md", "::: tip", "x", ":::", "```", "Done.", ":::"].join("\n"),
    ];
    for (const md of aligned) {
      expect(collectMalformedAdmonitionIssues(md)).toEqual([]);
    }

    const shifted = ["::: info External Benchmark Sources", "Scores.", "", "- item", "  :::"].join(
      "\n"
    );
    expect(collectMalformedAdmonitionIssues(shifted)).toEqual([
      expect.objectContaining({
        code: MARKDOWN_SOURCE_ISSUE_CODES.ADMONITION_UNCLOSED,
        line1: 1,
      }),
    ]);

    const dedented = ["  ::: info Title", "  Body.", ":::"].join("\n");
    expect(collectMalformedAdmonitionIssues(dedented).map((issue) => issue.code)).toEqual([
      MARKDOWN_SOURCE_ISSUE_CODES.ADMONITION_UNCLOSED,
      MARKDOWN_SOURCE_ISSUE_CODES.ADMONITION_UNEXPECTED_CLOSE,
    ]);

    const shortClose = [":::: tip T", "Body.", ":::", "After."].join("\n");
    expect(collectMalformedAdmonitionIssues(shortClose)).toEqual([
      expect.objectContaining({
        code: MARKDOWN_SOURCE_ISSUE_CODES.ADMONITION_UNCLOSED,
        line1: 1,
      }),
    ]);
  });

  it("passes a well-formed nested admonition block", () => {
    const md = [
      ":::::info[Parent]",
      "",
      "Parent body.",
      "",
      "::::danger[Child]",
      "",
      "Child body.",
      "",
      ":::tip[Deep Child]",
      "",
      "Deep body.",
      "",
      ":::",
      "",
      "::::",
      "",
      ":::::",
    ].join("\n");
    expect(collectMalformedAdmonitionIssues(md)).toEqual([]);
  });

  it("does not flag :::-like lines inside a fenced code block", () => {
    const md = "```md\n:::note\nNot a real admonition\n:::\n```\n\nReal prose.";
    expect(collectMalformedAdmonitionIssues(md)).toEqual([]);
  });

  it("ignores admonition-like content inside YAML frontmatter", () => {
    const md = "---\ntitle: x\n---\n\nBody.";
    expect(collectMalformedAdmonitionIssues(md)).toEqual([]);
  });
});

describe("collectMalformedAdmonitionRows", () => {
  it("maps file-level issues to cache rows with a deterministic synthetic hash", () => {
    const md = ":::note\nNo close.";
    const rows = collectMalformedAdmonitionRows(md, "doc-block:0:guide.md");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      filepath: "doc-block:0:guide.md",
      issueCode: MARKDOWN_SOURCE_ISSUE_CODES.ADMONITION_UNCLOSED,
      startLine: 1,
    });
    expect(rows[0]?.sourceHash).toMatch(/^admonition:/);
    // Stable across runs.
    expect(collectMalformedAdmonitionRows(md, "doc-block:0:guide.md")[0]?.sourceHash).toBe(
      rows[0]?.sourceHash
    );
  });
});
