#!/usr/bin/env python3
"""Build Bacon's local search index from a manifest of downloaded HTML pages."""

import argparse
import json
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse


IGNORED_TAGS = {"script", "style", "noscript", "svg", "template"}


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title_parts = []
        self.text_parts = []
        self.description = ""
        self._in_title = False
        self._ignored_depth = 0

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "title":
            self._in_title = True
        elif tag == "meta" and attributes.get("name", "").lower() == "description":
            self.description = attributes.get("content", "")
        elif tag in IGNORED_TAGS:
            self._ignored_depth += 1

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False
        elif tag in IGNORED_TAGS and self._ignored_depth:
            self._ignored_depth -= 1

    def handle_data(self, data):
        text = " ".join(data.split())
        if not text:
            return
        if self._in_title:
            self.title_parts.append(text)
        if not self._ignored_depth:
            self.text_parts.append(text)


def build_document(root, entry):
    source = (root / entry["file"]).resolve()
    if not source.is_relative_to(root.resolve()):
        raise ValueError(f"Page path escapes the manifest directory: {entry['file']}")
    if not source.is_file():
        raise ValueError(f"Downloaded page not found: {source}")

    url = entry["url"]
    if urlparse(url).scheme not in {"http", "https"} or not urlparse(url).netloc:
        raise ValueError(f"Expected an http(s) URL for {entry['file']}: {url}")

    parser = PageParser()
    parser.feed(source.read_text(encoding="utf-8", errors="replace"))
    title = " ".join(parser.title_parts).strip() or entry.get("title", "").strip()
    content = " ".join(parser.text_parts)
    description = entry.get("description", "").strip() or parser.description.strip()
    if not title:
        title = urlparse(url).netloc

    return {
        "title": title,
        "url": url,
        "description": description or content[:240],
        "content": content,
        "keywords": entry.get("keywords", []),
        "queries": entry.get("queries", []),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path, help="JSON file listing downloaded pages")
    parser.add_argument("output", type=Path, help="Output search-index.json path")
    args = parser.parse_args()

    manifest_path = args.manifest.resolve()
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if not isinstance(manifest, list):
        raise ValueError("Manifest must be a JSON array")

    documents = [build_document(manifest_path.parent, entry) for entry in manifest]
    index = {
        "version": 1,
        "generatedAt": date.today().isoformat(),
        "documents": documents,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(index, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Indexed {len(documents)} page(s) into {args.output}")


if __name__ == "__main__":
    main()
