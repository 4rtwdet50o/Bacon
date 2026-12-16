function normalizeText(value) {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function tokenize(value) {
  return normalizeText(value).match(/[\p{L}\p{N}]+/gu) || [];
}

function countOccurrences(text, term) {
  return text.split(term).length - 1;
}

export function searchDocuments(query, documents, limit = 20) {
  const normalizedQuery = normalizeText(query.trim());
  const terms = [...new Set(tokenize(query))];
  if (!normalizedQuery || !terms.length) return [];

  return documents
    .map((document, position) => {
      const title = normalizeText(document.title);
      const description = normalizeText(document.description || "");
      const content = normalizeText(document.content || "");
      const url = normalizeText(document.url);
      const keywords = normalizeText((document.keywords || []).join(" "));
      const queries = normalizeText((document.queries || []).join(" "));
      const searchableText = `${title} ${description} ${content} ${url} ${keywords} ${queries}`;

      if (!terms.every((term) => searchableText.includes(term))) {
        return null;
      }

      let score = 0;
      for (const term of terms) {
        if (title.includes(term)) score += 12;
        if (description.includes(term)) score += 6;
        if (keywords.includes(term)) score += 5;
        if (queries.includes(term)) score += 8;
        if (url.includes(term)) score += 3;
        score += Math.min(countOccurrences(content, term), 4);
      }
      if (title.includes(normalizedQuery)) score += 10;
      if (description.includes(normalizedQuery)) score += 4;

      return { document, position, score };
    })
    .filter(Boolean)
    .sort((left, right) => right.score - left.score || left.position - right.position)
    .slice(0, limit)
    .map(({ document }) => document);
}

export function validateSearchIndex(index) {
  if (!index || !Array.isArray(index.documents)) {
    throw new Error("Search index must contain a documents array");
  }

  for (const [position, document] of index.documents.entries()) {
    if (!document
      || typeof document.title !== "string"
      || typeof document.url !== "string"
      || typeof document.description !== "string"
      || typeof document.content !== "string"
      || !Array.isArray(document.keywords)
      || !document.keywords.every((keyword) => typeof keyword === "string")
      || !Array.isArray(document.queries)
      || !document.queries.every((query) => typeof query === "string")
      || (document.sourceName !== undefined && typeof document.sourceName !== "string")
      || (document.license !== undefined && typeof document.license !== "string")
      || (document.licenseUrl !== undefined && typeof document.licenseUrl !== "string")
      || (document.attributionUrl !== undefined && typeof document.attributionUrl !== "string")) {
      throw new Error(`Search index document ${position + 1} is invalid`);
    }

    try {
      const url = new URL(document.url);
      if (!["http:", "https:"].includes(url.protocol)) {
        throw new Error("unsupported URL protocol");
      }
      for (const metadataUrl of [document.licenseUrl, document.attributionUrl]) {
        if (metadataUrl === undefined) continue;
        const parsedMetadataUrl = new URL(metadataUrl);
        if (!["http:", "https:"].includes(parsedMetadataUrl.protocol)) {
          throw new Error("unsupported metadata URL protocol");
        }
      }
    } catch {
      throw new Error(`Search index document ${position + 1} has an invalid URL`);
    }
  }

  return index.documents;
}
