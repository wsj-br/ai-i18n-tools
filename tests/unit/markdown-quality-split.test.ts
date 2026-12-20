import { describe, expect, it, vi } from "vitest";
import { splitSegmentForQualityRetry } from "../../src/extractors/markdown-quality-split.js";

const THREE_ITEM_LIST = [
  "1. **Rephrase…** — click **Rephrase…** above the output.",
  "2. **Word alternatives** — select one or more words in the output, then right-click.",
  "3. **Costs** — each **Rephrase…** click uses the model again.",
].join("\n");

describe("splitSegmentForQualityRetry", () => {
  it("splits a 3-item numbered list in half at depth 0", () => {
    const parts = splitSegmentForQualityRetry(THREE_ITEM_LIST, "paragraph", 0, 3);
    expect(parts).toHaveLength(2);
    expect(parts![0]).toContain("1. **Rephrase");
    expect(parts![0]).toContain("2. **Word alternatives");
    expect(parts![1]).toContain("3. **Costs");
  });

  it("splits to single list items at depth 1", () => {
    const parts = splitSegmentForQualityRetry(THREE_ITEM_LIST, "paragraph", 1, 3);
    expect(parts).toHaveLength(3);
    expect(parts![0]).toMatch(/^1\./);
    expect(parts![1]).toMatch(/^2\./);
    expect(parts![2]).toMatch(/^3\./);
  });

  it("returns null when depth exceeds maxDepth", () => {
    expect(splitSegmentForQualityRetry(THREE_ITEM_LIST, "paragraph", 3, 3)).toBeNull();
  });

  it("returns null for non-splittable segment types", () => {
    expect(splitSegmentForQualityRetry("**bold**", "code", 0, 3)).toBeNull();
  });

  it("returns null for atomic short single-line content", () => {
    expect(splitSegmentForQualityRetry("**Save**", "paragraph", 0, 3)).toBeNull();
  });

  it("splits dense paragraph by char midpoint at depth 0", () => {
    const body = Array.from({ length: 30 }, (_, i) => `Line ${i}: some **bold** text here.`).join(
      "\n"
    );
    const parts = splitSegmentForQualityRetry(body, "paragraph", 0, 3);
    expect(parts).not.toBeNull();
    expect(parts!.length).toBeGreaterThanOrEqual(2);
    expect(parts!.join("\n")).toBe(body);
  });

  it("splits heading and admonition segment types", () => {
    expect(splitSegmentForQualityRetry(THREE_ITEM_LIST, "heading", 0, 3)).toHaveLength(2);
    expect(splitSegmentForQualityRetry(THREE_ITEM_LIST, "admonition", 0, 3)).toHaveLength(2);
  });

  it("returns null for empty or whitespace-only content", () => {
    expect(splitSegmentForQualityRetry("", "paragraph", 0, 3)).toBeNull();
    expect(splitSegmentForQualityRetry("   \n  \n", "paragraph", 0, 3)).toBeNull();
  });

  it("returns null at the maxDepth boundary even with splittable content", () => {
    expect(splitSegmentForQualityRetry(THREE_ITEM_LIST, "paragraph", 5, 5)).toBeNull();
  });

  it("splits to single list items at depth 2 and beyond", () => {
    const parts = splitSegmentForQualityRetry(THREE_ITEM_LIST, "paragraph", 2, 5);
    expect(parts).not.toBeNull();
    expect(parts!.length).toBeGreaterThanOrEqual(2);
    expect(parts![0]).toMatch(/^1\./);
  });

  it("falls back to the line midpoint for a multi-line non-list paragraph", () => {
    const body = ["First short line.", "Second short line.", "Third short line."].join("\n");
    const parts = splitSegmentForQualityRetry(body, "paragraph", 0, 3);
    expect(parts).not.toBeNull();
    expect(parts!.length).toBeGreaterThanOrEqual(2);
    expect(parts!.join("\n")).toContain("First short line.");
    expect(parts!.join("\n")).toContain("Third short line.");
  });

  it("splits a long single line via the char midpoint and preserves all words", () => {
    // Single line > 160 chars (char-midpoint floor) but <= 200 (so dense-paragraph
    // splitting does not pre-split it), so the char-midpoint fallback handles it.
    const body = Array.from({ length: 28 }, (_, i) => `word${i}`).join(" ");
    expect(body).not.toContain("\n");
    expect(body.length).toBeGreaterThan(160);
    expect(body.length).toBeLessThanOrEqual(200);
    const parts = splitSegmentForQualityRetry(body, "paragraph", 0, 3);
    expect(parts).toHaveLength(2);
    expect(parts!.join(" ")).toBe(body);
  });

  it("does not tear a fenced sample when splitting an admonition", () => {
    const body = [
      "::: tip",
      "Intro sentence that is long enough to pass the split gate and then some more words here.",
      "",
      "```js",
      "const value = 1;",
      "const other = 2;",
      "```",
      "",
      "Closing sentence that is also long enough to sit on the other side of a midpoint split.",
      ":::",
    ].join("\n");
    const parts = splitSegmentForQualityRetry(body, "admonition", 0, 3);
    expect(parts).not.toBeNull();
    const owner = parts!.filter((part) => part.includes("const value"));
    expect(owner).toHaveLength(1);
    expect(owner[0]).toContain("```js");
    expect(owner[0]).toContain("const other = 2;");
    expect(owner[0]).toMatch(/```(?:\n|$)/);
  });

  it("returns null for a single line over the split gate but under the char-split floor", () => {
    // One line, length in (MIN_SPLITTABLE_CHARS, MIN_SPLITTABLE_CHARS*2]: passes the
    // "can split" gate but is too short for the char-midpoint fallback (<= 160 chars).
    const body = Array.from({ length: 20 }, (_, i) => `word${i}`).join(" ");
    expect(body).not.toContain("\n");
    expect(body.length).toBeGreaterThan(80);
    expect(body.length).toBeLessThanOrEqual(160);
    expect(splitSegmentForQualityRetry(body, "paragraph", 0, 3)).toBeNull();
  });

  it("snaps a midpoint split out of a fenced sample and an unclosed fence", () => {
    const closed = [
      "Lead-in sentence that is long enough to sit before the sample block here.",
      "```js",
      "const a = 1;",
      "const b = 2;",
      "const c = 3;",
      "```",
      "Trailing sentence that is long enough to sit after the sample block here.",
    ].join("\n");
    const parts = splitSegmentForQualityRetry(closed, "paragraph", 0, 3);
    expect(parts).not.toBeNull();
    const owner = parts!.filter((part) => part.includes("const a"));
    expect(owner).toHaveLength(1);
    expect(owner[0]).toContain("```js");

    const unclosed = [
      "Lead-in sentence that is long enough to sit before the sample block here.",
      "```js",
      "const a = 1;",
      "const b = 2;",
      "const c = 3;",
    ].join("\n");
    const openParts = splitSegmentForQualityRetry(unclosed, "paragraph", 0, 3);
    expect(openParts).not.toBeNull();
  });

  it("splits a long line on an em dash, hyphen, or later space", () => {
    const dash = `${"word ".repeat(18)}— ${"tail ".repeat(18)}`.trim();
    expect(dash.length).toBeGreaterThan(160);
    const dashParts = splitSegmentForQualityRetry(dash, "paragraph", 0, 3);
    expect(dashParts).toHaveLength(2);

    const hyphen = `${"aaaa".repeat(22)}-${"bbbb".repeat(22)}`;
    expect(hyphen.length).toBeGreaterThan(160);
    const hyphenParts = splitSegmentForQualityRetry(hyphen, "paragraph", 0, 3);
    expect(hyphenParts).not.toBeNull();
  });

  it("snaps a line split to the fence start when nothing remains after the closer", () => {
    const body = [
      "Lead-in sentence that is long enough to sit before the sample block here.",
      "```js",
      "const a = 1;",
      "const b = 2;",
      "const c = 3;",
      "const d = 4;",
      "```",
    ].join("\n");
    const parts = splitSegmentForQualityRetry(body, "paragraph", 0, 3);
    expect(parts).not.toBeNull();
    expect(parts!.join("\n")).toContain("const d = 4;");
  });

  it("snaps an unclosed fence split back to the opener", () => {
    const body = [
      "Lead-in sentence that is long enough to sit before the sample block here.",
      "```js",
      "const a = 1;",
      "const b = 2;",
      "const c = 3;",
      "const d = 4;",
    ].join("\n");
    const parts = splitSegmentForQualityRetry(body, "paragraph", 0, 3);
    expect(parts).not.toBeNull();
  });

  it("splits a long line with no nearby break and a later space", () => {
    const noBreak = "x".repeat(201);
    const noBreakParts = splitSegmentForQualityRetry(noBreak, "paragraph", 0, 3);
    expect(noBreakParts).toHaveLength(2);
    expect(noBreakParts!.join("")).toBe(noBreak);

    const laterSpace = `${"x".repeat(120)} ${"y".repeat(80)}`;
    const laterParts = splitSegmentForQualityRetry(laterSpace, "paragraph", 0, 3);
    expect(laterParts).toHaveLength(2);
    expect(laterParts!.join(" ")).toBe(laterSpace);
  });

  it("snaps a character split out of a closing fence line", () => {
    const body = [
      "Lead-in sentence that is long enough to sit before the sample block here and keep going.",
      "```js",
      "const value = 1;",
      "```",
      "Closing sentence that is also long enough to sit on the other side of a midpoint split.",
    ].join("\n");
    const padded = `${body}\n${"word ".repeat(20)}`;
    const parts = splitSegmentForQualityRetry(padded, "paragraph", 2, 5);
    expect(parts).not.toBeNull();
  });

  it("opens a fence while character-splitting a long single line", () => {
    const body = `\`\`\`${"x".repeat(200)}`;
    const parts = splitSegmentForQualityRetry(body, "paragraph", 0, 3);
    expect(parts).toHaveLength(2);
    expect(parts!.join("")).toBe(body);
  });

  it("character-splits a long line that has blank surrounding lines", () => {
    const core = "z".repeat(201);
    const body = `\n\n${core}\n\n`;
    const parts = splitSegmentForQualityRetry(body, "paragraph", 0, 3);
    expect(parts).not.toBeNull();
    expect(parts!.join("")).toContain(core.slice(0, 20));
  });

  it("treats missing split lines as empty during a quality split", () => {
    const body = `${"word ".repeat(20)}\n${"tail ".repeat(20)}`.trim();
    const originalSplit = String.prototype.split.bind(String.prototype);
    let splits = 0;
    const split = vi.spyOn(String.prototype, "split").mockImplementation(function (
      this: string,
      separator: unknown,
      limit?: number
    ) {
      const lines = originalSplit.call(this, separator as string, limit);
      if (separator === "\n" && String(this) === body) {
        splits++;
        if (splits >= 4) {
          return [undefined as unknown as string, ...lines];
        }
      }
      return lines;
    });
    try {
      const parts = splitSegmentForQualityRetry(body, "paragraph", 0, 3);
      expect(parts).not.toBeNull();
    } finally {
      split.mockRestore();
    }
  });

  it("splits a depth-1 non-list paragraph", () => {
    const body = Array.from(
      { length: 12 },
      (_, i) => `Line ${i} has enough words to split later.`
    ).join("\n");
    const parts = splitSegmentForQualityRetry(body, "paragraph", 1, 3);
    expect(parts).not.toBeNull();
    expect(parts!.length).toBeGreaterThanOrEqual(2);
  });
});
