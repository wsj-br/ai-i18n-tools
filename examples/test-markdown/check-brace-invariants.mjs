#!/usr/bin/env node
/**
 * Assert brace-handling invariants on translated stress-test output.
 * Does not hardcode translated prose: only code spans, literal braces,
 * placeholder counts, and link destinations.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const exampleDir = path.dirname(fileURLToPath(import.meta.url));
const sourcePath = path.join(exampleDir, "test-markdown-stress-test.md");
const outDir = path.join(exampleDir, "translated-docs");

const LINK_DEST_RE = /\]\(([^)]+)\)/g;
const MARKUP_IN_BRACE_INNER_RE = /[<>`]/;

function tokens(text) {
  const out = [];
  const re = /\{\{([^{}\r\n]*)\}\}/g;
  let match;
  while ((match = re.exec(text)) !== null) {
    const inner = match[1] ?? "";
    if (MARKUP_IN_BRACE_INNER_RE.test(inner)) {
      continue;
    }
    out.push(match[0]);
  }
  return out;
}

function counts(list) {
  const map = new Map();
  for (const item of list) {
    map.set(item, (map.get(item) ?? 0) + 1);
  }
  return map;
}

function readRun(text, start, marker) {
  let i = start;
  while (i < text.length && text[i] === marker) {
    i++;
  }
  return i - start;
}

function inlineCode(text) {
  const spans = [];
  let i = 0;
  while (i < text.length) {
    if (text[i] !== "`") {
      i++;
      continue;
    }
    const tickCount = readRun(text, i, "`");
    let j = i + tickCount;
    let end = -1;
    while (j < text.length) {
      if (text[j] !== "`") {
        j++;
        continue;
      }
      const run = readRun(text, j, "`");
      if (run === tickCount) {
        end = j + tickCount;
        break;
      }
      j += run;
    }
    if (end === -1) {
      i += tickCount;
      continue;
    }
    spans.push(text.slice(i, end));
    i = end;
  }
  return spans;
}

function linkDestinations(text) {
  return [...text.matchAll(LINK_DEST_RE)].map((m) => m[1]).sort();
}

/**
 * This fixture writes flat output under `translated-docs/`, so the pipeline
 * prepends `../` to non-http destinations. Absolute http(s) URLs stay unchanged.
 * @param {string} dest
 */
function expectedTranslatedDestination(dest) {
  if (/^(?:https?:|mailto:)/iu.test(dest) || dest.startsWith("//") || dest.startsWith("#")) {
    return dest;
  }
  return `../${dest.replace(/^\.\//u, "")}`;
}

function fail(message) {
  console.error(`brace invariants: ${message}`);
  process.exitCode = 1;
}

function checkPair(source, translated, label) {
  const sourceTokens = counts(tokens(source));
  const translatedTokens = counts(tokens(translated));
  for (const [token, expected] of sourceTokens) {
    const actual = translatedTokens.get(token) ?? 0;
    if (actual !== expected) {
      fail(`${label}: expected ${expected} ${token}, got ${actual}`);
    }
  }
  for (const token of translatedTokens.keys()) {
    if (!sourceTokens.has(token)) {
      fail(`${label}: invented token ${token}`);
    }
  }

  const sourceCode = inlineCode(source);
  const translatedCode = new Set(inlineCode(translated));
  for (const span of sourceCode) {
    if (!translatedCode.has(span)) {
      fail(`${label}: missing inline code ${span}`);
    }
  }

  const sourceLinks = linkDestinations(source).map(expectedTranslatedDestination);
  const translatedLinks = linkDestinations(translated);
  if (sourceLinks.join("\0") !== translatedLinks.join("\0")) {
    fail(
      `${label}: link destinations changed (expected ${JSON.stringify(sourceLinks)}, got ${JSON.stringify(translatedLinks)})`
    );
  }

  if (source.includes("<code>{{</code>") && source.includes("`}}`")) {
    if (!translated.includes("<code>{{</code>") || !translated.includes("`}}`")) {
      fail(`${label}: literal brace markup was not preserved`);
    }
  }
  if (source.includes("`{{URL_0}}`") && !translated.includes("`{{URL_0}}`")) {
    fail(`${label}: reserved-looking inline code {{URL_0}} was rewritten`);
  }
  if (source.includes("{{ name }}") && !translated.includes("{{ name }}")) {
    fail(`${label}: author spacing in {{ name }} was not preserved`);
  }
  if (source.includes("{{…}}") && !translated.includes("{{…}}")) {
    fail(`${label}: Unicode ellipsis example {{…}} was not preserved`);
  }
}

function main() {
  if (!fs.existsSync(sourcePath) || !fs.existsSync(outDir)) {
    fail("stress fixture or translated-docs is missing");
    return;
  }
  const source = fs.readFileSync(sourcePath, "utf8");
  const outputs = fs
    .readdirSync(outDir)
    .filter((name) => name.startsWith("test-markdown-stress-test.") && name.endsWith(".md"));
  if (outputs.length === 0) {
    fail("no translated stress-test files found");
    return;
  }
  for (const name of outputs) {
    checkPair(source, fs.readFileSync(path.join(outDir, name), "utf8"), name);
  }
  if (process.exitCode) {
    return;
  }
  console.log(`brace invariants: ${outputs.length} translated stress-test file(s) OK`);
}

main();
