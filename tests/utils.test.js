import test from "node:test";
import assert from "node:assert/strict";
import {
  destinationLabel,
  isSearchDestination,
  normalizeDestination,
  searchQueryFromDestination
} from "../src/utils.js";

test("normalizes full URLs", () => {
  assert.equal(normalizeDestination("https://example.com"), "https://example.com");
  assert.equal(normalizeDestination("http://localhost:8000"), "http://localhost:8000");
});

test("adds HTTPS to domain-like input", () => {
  assert.equal(normalizeDestination("example.com/path"), "https://example.com/path");
});

test("routes text input to Bacon's local search", () => {
  assert.equal(
    normalizeDestination("weather tomorrow"),
    "bacon-search:weather%20tomorrow"
  );
});

test("labels local searches and website destinations", () => {
  assert.equal(destinationLabel("bacon-search:climate%20science"), "Search: climate science");
  assert.equal(destinationLabel("https://www.example.com/path"), "example.com");
});

test("identifies local searches and decodes their query", () => {
  const destination = normalizeDestination("café & science");
  assert.equal(isSearchDestination(destination), true);
  assert.equal(searchQueryFromDestination(destination), "café & science");
  assert.equal(isSearchDestination("https://example.com"), false);
  assert.equal(searchQueryFromDestination("https://example.com"), null);
});
