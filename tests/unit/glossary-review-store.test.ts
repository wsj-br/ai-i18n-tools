import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";
import {
  emptyGlossaryReviewStore,
  glossaryReviewAckId,
  readGlossaryReviewStore,
  upsertDecision,
  writeGlossaryReviewStore,
} from "../../src/glossary/glossary-review-store.js";

describe("glossary review store", () => {
  let dir: string | undefined;

  afterEach(() => {
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
      dir = undefined;
    }
  });

  it("writes decisions in stable order and rejects a stale revision", () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "glossary-review-store-"));
    const storePath = path.join(dir, "glossary-review.json");
    const first = writeGlossaryReviewStore(
      storePath,
      upsertDecision(emptyGlossaryReviewStore(), {
        id: glossaryReviewAckId({
          locale: "hi",
          relPath: "docs/b.md",
          sourceHash: "bbbbbbbbbbbbbbbb",
          term: "Save changes",
        }),
        kind: "ack",
        locale: "hi",
        relPath: "docs/b.md",
        sourceHash: "bbbbbbbbbbbbbbbb",
        sourceText: "b",
        chosenText: "b-hi",
        term: "Save changes",
        expectedTranslation: "परिवर्तन सहेजें",
        updatedAt: "2026-12-20T00:00:00.000Z",
      })
    );
    expect(first.revision).toBe(1);
    writeGlossaryReviewStore(
      storePath,
      upsertDecision(readGlossaryReviewStore(storePath), {
        id: glossaryReviewAckId({
          locale: "hi",
          relPath: "docs/a.md",
          sourceHash: "aaaaaaaaaaaaaaaa",
          term: "Save changes",
        }),
        kind: "ack",
        locale: "hi",
        relPath: "docs/a.md",
        sourceHash: "aaaaaaaaaaaaaaaa",
        sourceText: "a",
        chosenText: "a-hi",
        term: "Save changes",
        expectedTranslation: "परिवर्तन सहेजें",
        updatedAt: "2026-12-20T00:00:00.000Z",
      }),
      1
    );
    const stored = readGlossaryReviewStore(storePath);
    expect(stored.decisions.map((item) => item.relPath)).toEqual(["docs/a.md", "docs/b.md"]);
    expect(() => writeGlossaryReviewStore(storePath, stored, 1)).toThrow(/revision/);
  });
});
