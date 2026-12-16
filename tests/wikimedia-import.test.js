import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

test("imports a Wikimedia XML export with text, attribution, and namespace filtering", () => {
  const directory = mkdtempSync(join(tmpdir(), "bacon-wikimedia-"));
  try {
    const dumpPath = join(directory, "fixture.xml");
    const baseIndexPath = join(directory, "base.json");
    const outputPath = join(directory, "search-index.json");
    writeFileSync(dumpPath, `<?xml version="1.0"?>
      <mediawiki xmlns="http://www.mediawiki.org/xml/export-0.11/">
        <page><title>Offline Search</title><ns>0</ns><revision><slots><slot>
          <text>Offline search is a public local index with enough useful text for a result. [[Topic|Read this topic]] &amp; keep it private.</text>
        </slot></slots></revision></page>
        <page><title>Talk:Offline Search</title><ns>1</ns><revision><text>Ignore this page.</text></revision></page>
        <page><title>Redirected page</title><ns>0</ns><redirect title="Offline Search"/><revision><text>Ignore redirects.</text></revision></page>
      </mediawiki>`, "utf8");
    writeFileSync(baseIndexPath, JSON.stringify({
      version: 1,
      documents: [{
        title: "Existing page",
        url: "https://example.org/",
        description: "Existing",
        content: "Existing indexed content",
        keywords: [],
        queries: []
      }]
    }), "utf8");

    const result = spawnSync("python3", [
      resolve("scripts/import-wikimedia-dump.py"),
      dumpPath,
      outputPath,
      "--base-index",
      baseIndexPath
    ], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);

    const index = JSON.parse(readFileSync(outputPath, "utf8"));
    assert.equal(index.documents.length, 2);
    const article = index.documents.find(({ title }) => title === "Offline Search");
    assert.ok(article);
    assert.match(article.content, /Read this topic/);
    assert.match(article.content, /& keep it private/);
    assert.equal(article.sourceName, "Simple English Wikipedia contributors");
    assert.equal(article.license, "Creative Commons Attribution-ShareAlike 4.0");
    assert.equal(article.attributionUrl, article.url);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
