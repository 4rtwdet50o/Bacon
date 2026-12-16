const SEARCH_DESTINATION_PREFIX = "bacon-search:";

export function normalizeDestination(value) {
  const input = value.trim();
  if (!input) return null;

  if (/^(https?:\/\/|data:text\/html)/i.test(input)) {
    return input;
  }

  if (/^(localhost|(\d{1,3}\.){3}\d{1,3})(:\d+)?(\/|$)/i.test(input)) {
    return `http://${input}`;
  }

  if (/^[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?(?:\/.*)?$/i.test(input)) {
    return `https://${input}`;
  }

  return `${SEARCH_DESTINATION_PREFIX}${encodeURIComponent(input)}`;
}

export function isSearchDestination(value) {
  return typeof value === "string" && value.startsWith(SEARCH_DESTINATION_PREFIX);
}

export function searchQueryFromDestination(value) {
  if (!isSearchDestination(value)) return null;
  try {
    return decodeURIComponent(value.slice(SEARCH_DESTINATION_PREFIX.length));
  } catch {
    return null;
  }
}

export function destinationLabel(value) {
  const query = searchQueryFromDestination(value);
  if (query !== null) return `Search: ${query}`;

  try {
    const url = new URL(value);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return "New tab";
  }
}

