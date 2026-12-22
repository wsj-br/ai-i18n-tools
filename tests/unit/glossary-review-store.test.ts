import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  emptyGlossaryReviewStore,
  GlossaryReviewStoreError,
  glossaryReviewAckId,
  glossaryReviewFixId,
  readGlossaryReviewStore,
  upsertDecision,
  writeGlossaryReviewStore,
  type GlossaryReviewDecision,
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

  it("sorts equal paths by locale, kind, and id", () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "glossary-review-store-"));
    const storePath = path.join(dir, "glossary-review.json");
    const ack = (locale: string, term: string): GlossaryReviewDecision => ({
      id: glossaryReviewAckId({
        locale,
        relPath: "docs/a.md",
        sourceHash: "aaaaaaaaaaaaaaaa",
        term,
      }),
      kind: "ack",
      locale,
      relPath: "docs/a.md",
      sourceHash: "aaaaaaaaaaaaaaaa",
      sourceText: "Save changes",
      chosenText: "saved",
      term,
      expectedTranslation: "saved",
      updatedAt: "2026-12-20T00:00:00.000Z",
    });
    const fix: GlossaryReviewDecision = {
      id: glossaryReviewFixId({
        locale: "hi",
        relPath: "docs/a.md",
        sourceHash: "aaaaaaaaaaaaaaaa",
      }),
      kind: "fix",
      locale: "hi",
      relPath: "docs/a.md",
      sourceHash: "aaaaaaaaaaaaaaaa",
      sourceText: "Save changes",
      approvedText: "saved",
      termExpectations: [{ term: "Save changes", translation: "saved" }],
      updatedAt: "2026-12-20T00:00:00.000Z",
    };
    writeGlossaryReviewStore(
      storePath,
      upsertDecision(
        upsertDecision(
          upsertDecision(
            upsertDecision(emptyGlossaryReviewStore(), ack("hi", "Save")),
            ack("de", "Save")
          ),
          ack("hi", "Cancel")
        ),
        fix
      )
    );
    const stored = readGlossaryReviewStore(storePath);
    expect(stored.decisions.map((item) => `${item.locale}|${item.kind}|${item.id}`)).toEqual(
      [ack("de", "Save"), ack("hi", "Cancel"), ack("hi", "Save"), fix]
        .sort(
          (a, b) =>
            a.locale.localeCompare(b.locale) ||
            a.kind.localeCompare(b.kind) ||
            a.id.localeCompare(b.id)
        )
        .map((item) => `${item.locale}|${item.kind}|${item.id}`)
    );
  });

  it("rejects unreadable, invalid, and schema-breaking store files", () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "glossary-review-store-"));
    const storePath = path.join(dir, "glossary-review.json");
    fs.writeFileSync(storePath, "{", "utf8");
    expect(() => readGlossaryReviewStore(storePath)).toThrow(GlossaryReviewStoreError);

    fs.writeFileSync(
      storePath,
      `${JSON.stringify({ version: 1, revision: 0, decisions: [{ kind: "ack" }] })}\n`,
      "utf8"
    );
    expect(() => readGlossaryReviewStore(storePath)).toThrow(GlossaryReviewStoreError);

    fs.writeFileSync(storePath, "{}\n", "utf8");
    const spy = vi.spyOn(fs, "readFileSync").mockImplementation(() => {
      // The store reports non-Error throws with String(err).
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- exercise that branch
      throw "disk";
    });
    try {
      expect(() => readGlossaryReviewStore(storePath)).toThrow(/disk/);
    } finally {
      spy.mockRestore();
    }

    expect(() =>
      writeGlossaryReviewStore(storePath, {
        version: 1,
        revision: 0,
        decisions: [{ id: "", kind: "ack" } as GlossaryReviewDecision],
      })
    ).toThrow(GlossaryReviewStoreError);
  });
});
