# Bacon Private Browser

A dependency-free, privacy-first browser interface for the web. Bacon keeps tab and
navigation state in memory, searches a bundled local index without forwarding queries
to a search provider, and offers session cleanup and tracker protection controls.

Search only returns pages present in the local index; Bacon does not store or upload
queries to a search provider. Opening a result still visits that result's website.

## Run

```bash
npm start
```

Open `http://localhost:4173`. Use `Ctrl/Cmd + L` to focus the address bar and
`Ctrl/Cmd + T` to open a private tab.

## Publish a hosted demo

GitHub Pages can serve the static browser interface and local search index at
https://4rtwdet50o.github.io/Bacon/. Before the first deployment, enable it in the
repository's **Settings → Pages → Build and deployment → Source → GitHub Actions**.
Then run **Deploy Bacon to GitHub Pages** from the Actions tab; later pushes to
`main` deploy automatically. The deployment includes the browser app and search
index, not the raw Wikimedia source dump.

The hosted site is a web demo. To replace Chrome's New Tab page or use the extension
controls, load the repository as an unpacked Chrome extension.

## Test

```bash
npm test
```

## Add downloaded pages to local search

Save pages as HTML files under a folder such as `downloads/`, and create
`downloads/manifest.json`. Each entry maps a file (relative to the manifest) to its
canonical URL:

```json
[
  {
    "file": "pages/example.html",
    "url": "https://example.org/",
    "keywords": ["example", "reference"],
    "queries": ["example lookup", "reference page"]
  }
]
```

`keywords` and `queries` are optional local search terms associated with a page.
They are bundled as index metadata; Bacon does not record users' searches.

From the repository root, generate the index:

```bash
python3 scripts/build-search-index.py downloads/manifest.json data/search-index.json
```

The generated index is bundled with Bacon and searched locally. Download only pages
you are permitted to archive, and keep the index refreshed as pages change. There is
no search-history database: queries remain in the current tab's in-memory state only.
This starter implementation does not crawl the web or provide web-wide coverage.

## Wikimedia starter corpus

For a broader but still manageable offline corpus, Bacon uses the **Simple English
Wikipedia current-content export**. It is an educational, English-language wiki with
article text that is licensed CC BY-SA 4.0. This is a monthly snapshot, not a live
feed or a general web index. Its article content should be redistributed only with
the required attribution and share-alike terms; result entries retain a link to the
source article and license.

The downloaded archive is kept out of Git at
`data/downloads/simplewiki-2026-12-01-p1p1292683.xml.bz2`. To download the same
official snapshot again:

```bash
mkdir -p data/downloads
curl -fL --user-agent "BaconPrivateBrowser/1.0 (Wikimedia public-dump download)" \
  -o data/downloads/simplewiki-2026-12-01-p1p1292683.xml.bz2 \
  https://dumps.wikimedia.org/other/mediawiki_content_current/simplewiki/2026-12-01/xml/bzip2/simplewiki-2026-12-01-p1p1292683.xml.bz2
```

Wikimedia listed this compressed export at about 490 MB. This snapshot contains
286,887 main-namespace, non-redirect articles. Import a deterministic sample of
5,000 into the browser's local index (the source dump itself is much larger than the
browser-ready index):

```bash
python3 scripts/import-wikimedia-dump.py \
  data/downloads/simplewiki-2026-12-01-p1p1292683.xml.bz2 \
  data/search-index.json \
  --base-index data/search-index.json \
  --max-pages 5000
```

The official SHA-256 for this snapshot is
`9f91274df5e51092fa0740229e1d351e709ba87b23d93cffaa59e6b2245f7f3e`. Verify the
download before importing with:

```bash
echo "9f91274df5e51092fa0740229e1d351e709ba87b23d93cffaa59e6b2245f7f3e  data/downloads/simplewiki-2026-12-01-p1p1292683.xml.bz2" | sha256sum --check -
```

The source metadata and article links are shown with results. For other possible
corpora, [Wikimedia's current-content exports](https://dumps.wikimedia.org/other/mediawiki_content_current/)
are more suitable for a small offline index than [Common Crawl](https://commoncrawl.org/overview),
whose archive contains petabytes of crawled data and is intended for cloud-scale
processing. The [Internet Archive](https://archive.org/developers/) also offers
website captures, but its Wayback archive is not a simple bulk-download search
dataset, and capture availability and reuse rights vary by page.

Wikimedia's older XML backup dumps are scheduled to sunset in January 2027; use the
current-content export format above for new imports.

> Some websites prohibit iframe embedding. Bacon detects the resulting blank
> view and offers a separate private-window action.

## Chrome extension lock

A hosted web page cannot disable Chrome extensions. To enforce the extension
lock, load Bacon as an unpacked Chrome extension:

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked** and select this repository folder.
4. Open a new tab.

The extension replaces Chrome's New Tab page and uses the `management` API to
disable every other installed extension. Newly installed or re-enabled
extensions are disabled immediately. Chrome does not provide an API to prevent
an extension from being installed, but Bacon prevents it from remaining enabled
and interfering with the browser. Known Linewize extension IDs are explicitly
recognized and, if Chrome refuses to disable them, Bacon attempts to uninstall
them. Chrome may prevent a protected system extension from being disabled;
Bacon reports any such failure in the browser console.
