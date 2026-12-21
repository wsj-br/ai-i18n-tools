/**
 * Durable glossary-review decisions stored beside the project config.
 * The file holds acknowledgements and approved corrections only, not warning history.
 */

import crypto from "crypto";
import fs from "fs";
import path from "path";
import { z } from "zod";
import { writeAtomicUtf8 } from "../cli/helpers.js";
import { computeSegmentHash } from "../utils/hash.js";

export const GLOSSARY_REVIEW_FILENAME = "glossary-review.json";
export const GLOSSARY_REVIEW_STORE_VERSION = 1;

const termExpectationSchema = z
  .object({
    term: z.string().min(1),
    translation: z.string().min(1),
  })
  .strict();

const acknowledgementSchema = z
  .object({
    id: z.string().min(1),
    kind: z.literal("ack"),
    locale: z.string().min(1),
    relPath: z.string().min(1),
    sourceHash: z.string().min(1),
    sourceText: z.string(),
    chosenText: z.string(),
    term: z.string().min(1),
    expectedTranslation: z.string().min(1),
    note: z.string().optional(),
    updatedAt: z.string().min(1),
  })
  .strict();

const correctionSchema = z
  .object({
    id: z.string().min(1),
    kind: z.literal("fix"),
    locale: z.string().min(1),
    relPath: z.string().min(1),
    sourceHash: z.string().min(1),
    sourceText: z.string(),
    approvedText: z.string(),
    termExpectations: z.array(termExpectationSchema),
    note: z.string().optional(),
    updatedAt: z.string().min(1),
  })
  .strict();

const decisionSchema = z.discriminatedUnion("kind", [acknowledgementSchema, correctionSchema]);

const storeSchema = z
  .object({
    version: z.literal(GLOSSARY_REVIEW_STORE_VERSION),
    revision: z.number().int().nonnegative(),
    decisions: z.array(decisionSchema),
  })
  .strict();

export type GlossaryReviewTermExpectation = z.infer<typeof termExpectationSchema>;
export type GlossaryReviewAcknowledgement = z.infer<typeof acknowledgementSchema>;
export type GlossaryReviewCorrection = z.infer<typeof correctionSchema>;
export type GlossaryReviewDecision = z.infer<typeof decisionSchema>;
export type GlossaryReviewStoreFile = z.infer<typeof storeSchema>;

export class GlossaryReviewStoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GlossaryReviewStoreError";
  }
}

export function glossaryReviewStorePath(configPath: string): string {
  return path.join(path.dirname(configPath), GLOSSARY_REVIEW_FILENAME);
}

export function emptyGlossaryReviewStore(): GlossaryReviewStoreFile {
  return { version: GLOSSARY_REVIEW_STORE_VERSION, revision: 0, decisions: [] };
}

function posixRelPath(relPath: string): string {
  return relPath.replace(/\\/g, "/");
}

function shortHash(parts: readonly string[]): string {
  return crypto.createHash("sha256").update(parts.join("\0")).digest("hex").slice(0, 16);
}

/** Stable id for one missing label on one segment. */
export function glossaryReviewIssueId(args: {
  locale: string;
  relPath: string;
  sourceHash: string;
  term: string;
}): string {
  return shortHash([
    "issue",
    args.locale.trim().toLowerCase(),
    posixRelPath(args.relPath),
    args.sourceHash,
    args.term.trim().toLowerCase(),
  ]);
}

/** Stable id for one acknowledgement decision. */
export function glossaryReviewAckId(args: {
  locale: string;
  relPath: string;
  sourceHash: string;
  term: string;
}): string {
  return shortHash([
    "ack",
    args.locale.trim().toLowerCase(),
    posixRelPath(args.relPath),
    args.sourceHash,
    args.term.trim().toLowerCase(),
  ]);
}

/** Stable id for one correction of a segment in one file and locale. */
export function glossaryReviewFixId(args: {
  locale: string;
  relPath: string;
  sourceHash: string;
}): string {
  return shortHash([
    "fix",
    args.locale.trim().toLowerCase(),
    posixRelPath(args.relPath),
    args.sourceHash,
  ]);
}

export function sourceHashForText(sourceText: string): string {
  return computeSegmentHash(sourceText);
}

function sortDecisions(decisions: readonly GlossaryReviewDecision[]): GlossaryReviewDecision[] {
  return [...decisions].sort((a, b) => {
    const pathCmp = a.relPath.localeCompare(b.relPath);
    if (pathCmp !== 0) {
      return pathCmp;
    }
    const localeCmp = a.locale.localeCompare(b.locale);
    if (localeCmp !== 0) {
      return localeCmp;
    }
    const kindCmp = a.kind.localeCompare(b.kind);
    if (kindCmp !== 0) {
      return kindCmp;
    }
    return a.id.localeCompare(b.id);
  });
}

export function readGlossaryReviewStore(storePath: string): GlossaryReviewStoreFile {
  if (!fs.existsSync(storePath)) {
    return emptyGlossaryReviewStore();
  }
  let json: unknown;
  try {
    json = JSON.parse(fs.readFileSync(storePath, "utf8")) as unknown;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new GlossaryReviewStoreError(`Could not read ${storePath}: ${msg}`);
  }
  const parsed = storeSchema.safeParse(json);
  if (!parsed.success) {
    throw new GlossaryReviewStoreError(
      parsed.error.issues.map((issue) => issue.message).join("; ")
    );
  }
  return {
    ...parsed.data,
    decisions: sortDecisions(parsed.data.decisions),
  };
}

export function writeGlossaryReviewStore(
  storePath: string,
  store: GlossaryReviewStoreFile,
  expectedRevision?: number
): GlossaryReviewStoreFile {
  const current = readGlossaryReviewStore(storePath);
  if (expectedRevision !== undefined && current.revision !== expectedRevision) {
    throw new GlossaryReviewStoreError(
      `glossary-review.json changed (revision ${current.revision}, expected ${expectedRevision}). Reload and retry.`
    );
  }
  const next: GlossaryReviewStoreFile = {
    version: GLOSSARY_REVIEW_STORE_VERSION,
    revision: current.revision + 1,
    decisions: sortDecisions(store.decisions),
  };
  const parsed = storeSchema.safeParse(next);
  if (!parsed.success) {
    throw new GlossaryReviewStoreError(
      parsed.error.issues.map((issue) => issue.message).join("; ")
    );
  }
  writeAtomicUtf8(storePath, `${JSON.stringify(parsed.data, null, 2)}\n`);
  return parsed.data;
}

export function upsertDecision(
  store: GlossaryReviewStoreFile,
  decision: GlossaryReviewDecision
): GlossaryReviewStoreFile {
  const without = store.decisions.filter((item) => item.id !== decision.id);
  return { ...store, decisions: sortDecisions([...without, decision]) };
}

export function removeDecision(
  store: GlossaryReviewStoreFile,
  id: string
): { store: GlossaryReviewStoreFile; removed: boolean } {
  const next = store.decisions.filter((item) => item.id !== id);
  return { store: { ...store, decisions: next }, removed: next.length !== store.decisions.length };
}
