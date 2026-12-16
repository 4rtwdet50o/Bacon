#!/usr/bin/env python3
"""Import a Wikimedia current-content XML export into Bacon's local search index."""

import argparse
import bz2
import gzip
import json
import random
import re
import xml.etree.ElementTree as ET
from datetime import date
from pathlib import Path
from urllib.parse import quote


SOURCE_NAME = "Simple English Wikipedia contributors"
LICENSE_NAME = "Creative Commons Attribution-ShareAlike 4.0"
LICENSE_URL = "https://creativecommons.org/licenses/by-sa/4.0/"
ATTRIBUTION_URL = "https://simple.wikipedia.org/wiki/"


def local_name(tag):
    return tag.rsplit("}", 1)[-1]


def child_text(element, name):
    for child in element.iter():
        if local_name(child.tag) == name and child.text:
            return child.text
    return ""


def plain_text(wikitext):
    text = re.sub(r"<!--.*?-->", " ", wikitext, flags=re.DOTALL)
    text = re.sub(r"<ref\b[^>]*>.*?</ref\s*>", " ", text, flags=re.IGNORECASE | re.DOTALL)
    text = re.sub(r"<ref\b[^>]*/\s*>", " ", text, flags=re.IGNORECASE)
    text = re.sub(r"<nowiki\b[^>]*>.*?</nowiki\s*>", " ", text, flags=re.IGNORECASE | re.DOTALL)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\{\|.*?\|\}", " ", text, flags=re.DOTALL)

    while True:
        simplified = re.sub(r"\{\{[^{}]*\}\}", " ", text)
        if simplified == text:
            break
        text = simplified

    text = re.sub(r"\[\[(?:File|Image|Category):[^\]]*\]\]", " ", text, flags=re.IGNORECASE)
    text = re.sub(
        r"\[\[([^\]|]+)\|([^\]]+)\]\]",
        lambda match: match.group(2).rsplit("|", 1)[-1],
        text,
    )
    text = re.sub(r"\[\[([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"\[(?:https?://\S+)\s+([^\]]+)\]", r"\1", text)
    text = re.sub(r"\[https?://[^\]]+\]", " ", text)
    text = re.sub(r"'{2,5}", "", text)
    text = re.sub(r"^\s*=+.*?=+\s*$", " ", text, flags=re.MULTILINE)
    text = re.sub(r"^\s*[*#;:]+\s*", "", text, flags=re.MULTILINE)
    text = re.sub(r"\[\[Category:[^\]]+\]\]", " ", text, flags=re.IGNORECASE)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def open_dump(path):
    if path.suffix == ".bz2":
        return bz2.open(path, "rb")
    if path.suffix == ".gz":
        return gzip.open(path, "rb")
    return path.open("rb")


def article_document(title, wikitext, max_content_chars):
    content = plain_text(wikitext)[:max_content_chars]
    if len(content) < 80:
        return None

    url = ATTRIBUTION_URL + quote(title.replace(" ", "_"), safe="/:_()")
    return {
        "title": title,
        "url": url,
        "description": content[:240],
        "content": content,
        "keywords": [],
        "queries": [],
        "sourceName": SOURCE_NAME,
        "license": LICENSE_NAME,
        "licenseUrl": LICENSE_URL,
        "attributionUrl": url,
    }


def sample_articles(dump_path, max_pages, max_content_chars, seed):
    generator = random.Random(seed)
    sample = []
    seen = 0
    with open_dump(dump_path) as source:
        for _, element in ET.iterparse(source, events=("end",)):
            if local_name(element.tag) != "page":
                continue

            fields = {local_name(child.tag): child for child in element}
            title = (fields.get("title").text or "").strip() if fields.get("title") is not None else ""
            namespace = (fields.get("ns").text or "").strip() if fields.get("ns") is not None else ""
            if (not title or namespace != "0"
                    or any(local_name(child.tag) == "redirect" for child in element)):
                element.clear()
                continue

            selected_slot = None
            if len(sample) < max_pages:
                selected_slot = len(sample)
            else:
                replacement = generator.randrange(seen + 1)
                if replacement < max_pages:
                    selected_slot = replacement

            seen += 1
            if selected_slot is not None:
                wikitext = child_text(element, "text")
                document = article_document(title, wikitext, max_content_chars)
                if document is not None:
                    if selected_slot == len(sample):
                        sample.append(document)
                    else:
                        sample[selected_slot] = document

            element.clear()

    sample.sort(key=lambda document: document["title"].casefold())
    return sample, seen


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dump", type=Path, help="Downloaded Wikimedia XML, .bz2, or .gz export")
    parser.add_argument("output", type=Path, help="Output Bacon search-index.json path")
    parser.add_argument("--base-index", type=Path, help="Existing Bacon index to merge")
    parser.add_argument("--max-pages", type=int, default=5000, help="Maximum uniformly sampled articles")
    parser.add_argument("--max-content-chars", type=int, default=3000)
    parser.add_argument("--seed", type=int, default=42, help="Stable reservoir-sampling seed")
    parser.add_argument("--snapshot", help="Snapshot date for source metadata (defaults to the date in the dump filename)")
    args = parser.parse_args()

    if args.max_pages < 1 or args.max_content_chars < 80:
        parser.error("--max-pages must be positive and --max-content-chars must be at least 80")
    if not args.dump.is_file():
        parser.error(f"Wikimedia dump not found: {args.dump}")

    documents, eligible_count = sample_articles(
        args.dump, args.max_pages, args.max_content_chars, args.seed
    )
    if not documents:
        raise ValueError("No eligible main-namespace articles were found in the dump")

    base_documents = []
    if args.base_index:
        base_index = json.loads(args.base_index.read_text(encoding="utf-8"))
        if not isinstance(base_index.get("documents"), list):
            raise ValueError("Base index must contain a documents array")
        base_documents = base_index["documents"]

    merged_documents = {document["url"]: document for document in base_documents}
    for document in documents:
        merged_documents[document["url"]] = document

    filename_date = re.search(r"\d{4}-\d{2}-\d{2}", args.dump.name)
    output = {
        "version": 1,
        "generatedAt": date.today().isoformat(),
        "source": {
            "name": SOURCE_NAME,
            "snapshot": args.snapshot or (filename_date.group(0) if filename_date else "unspecified"),
            "license": LICENSE_NAME,
            "licenseUrl": LICENSE_URL,
            "attribution": "Article titles link to their source pages; preserve this attribution and license notice when redistributing indexed text.",
        },
        "documents": list(merged_documents.values()),
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(output, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    print(
        f"Indexed {len(documents)} of {eligible_count} eligible articles "
        f"({len(base_documents)} existing records) into {args.output}"
    )


if __name__ == "__main__":
    main()
