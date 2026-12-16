import test from "node:test";
import assert from "node:assert/strict";
import { searchDocuments, validateSearchIndex } from "../src/search.js";

const documents = [
  {
    title: "OpenStreetMap",
    url: "https://www.openstreetmap.org/",
    description: "An editable map of the world.",
    content: "Explore roads, paths, and places.",
    keywords: ["maps", "geography"],
    queries: ["map of"]
  },
  {
    title: "Mozilla",
    url: "https://www.mozilla.org/",
    description: "Privacy tools for the web.",
    content: "Firefox is a browser focused on privacy and open web standards.",
    keywords: ["browser", "security"],
    queries: ["private browsing"]
  },
  {
    title: "A second map",
    url: "https://example.com/maps",
    description: "Reference information.",
    content: "A map and world geography.",
    keywords: ["reference"],
    queries: []
  }
];

test("searches all indexed fields and ranks title matches first", () => {
  const results = searchDocuments("map", documents);
  assert.deepEqual(results.map(({ title }) => title), ["OpenStreetMap", "A second map"]);
});

test("requires every query term and ignores empty queries", () => {
  assert.deepEqual(searchDocuments("privacy geography", documents), []);
  assert.deepEqual(searchDocuments("   ", documents), []);
  assert.deepEqual(searchDocuments("open web", documents).map(({ title }) => title), ["Mozilla"]);
  assert.deepEqual(searchDocuments("private browsing", documents).map(({ title }) => title), ["Mozilla"]);
});

test("validates the local index and rejects unsafe page protocols", () => {
  assert.deepEqual(validateSearchIndex({ documents }), documents);
  assert.throws(
    () => validateSearchIndex({
      documents: [{ ...documents[0], url: "javascript:alert(1)" }]
    }),
    /invalid URL/
  );
  assert.throws(() => validateSearchIndex({ documents: [{}] }), /document 1 is invalid/);
});
