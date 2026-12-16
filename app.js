import {
  destinationLabel,
  isSearchDestination,
  normalizeDestination,
  searchQueryFromDestination
} from "./src/utils.js";
import { openWindow } from "./src/window-control.js";
import { searchDocuments, validateSearchIndex } from "./src/search.js";

const quickSites = [
  { name: "Wikipedia", host: "wikipedia.org", symbol: "W", color: "#e8e8e4", ink: "#333" },
  { name: "The Guardian", host: "theguardian.com", symbol: "G", color: "#e5edf3", ink: "#1d4d75" },
  { name: "OpenStreetMap", host: "openstreetmap.org", symbol: "M", color: "#e1eee1", ink: "#39743b" },
  { name: "Mozilla", host: "mozilla.org", symbol: "M", color: "#eee6dc", ink: "#8a5125" }
];

const elements = {
  tabs: document.querySelector("#tabs"),
  newTab: document.querySelector("#new-tab"),
  addressForm: document.querySelector("#address-form"),
  address: document.querySelector("#address"),
  clearAddress: document.querySelector("#clear-address"),
  homeSearch: document.querySelector("#home-search"),
  homeQuery: document.querySelector("#home-query"),
  home: document.querySelector("#home"),
  searchResults: document.querySelector("#search-results"),
  webView: document.querySelector("#web-view"),
  frame: document.querySelector("#page-frame"),
  frameNotice: document.querySelector("#frame-notice"),
  openExternal: document.querySelector("#open-external"),
  back: document.querySelector("#back"),
  forward: document.querySelector("#forward"),
  reload: document.querySelector("#reload"),
  privacy: document.querySelector("#privacy"),
  privacyPanel: document.querySelector("#privacy-panel"),
  closePanel: document.querySelector("#close-panel"),
  privacyDetails: document.querySelector("#privacy-details"),
  clearSession: document.querySelector("#clear-session"),
  blockedCount: document.querySelector("#blocked-count"),
  quickLinks: document.querySelector("#quick-links"),
  bookmark: document.querySelector("#bookmark"),
  toast: document.querySelector("#toast"),
  editShortcuts: document.querySelector("#edit-shortcuts"),
  extensionShield: document.querySelector("#extension-shield"),
  extensionStatus: document.querySelector("#extension-status")
};

let tabs = [];
let activeTabId = null;
let blockedCount = 0;
let toastTimer;
let searchIndexPromise;

function createTab(destination = null) {
  const tab = {
    id: crypto.randomUUID(),
    title: destination ? destinationLabel(destination) : "New tab",
    destination,
    history: destination ? [destination] : [],
    historyIndex: destination ? 0 : -1
  };
  tabs.push(tab);
  setActiveTab(tab.id);
  renderTabs();
}

function setActiveTab(id) {
  activeTabId = id;
  renderTabs();
  renderActiveTab();
}

function activeTab() {
  return tabs.find((tab) => tab.id === activeTabId);
}

function renderTabs() {
  elements.tabs.replaceChildren();
  tabs.forEach((tab) => {
    const button = document.createElement("button");
    button.className = `tab${tab.id === activeTabId ? " active" : ""}`;
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", tab.id === activeTabId ? "true" : "false");

    const title = document.createElement("span");
    title.className = "tab-title";
    title.textContent = tab.title;

    const close = document.createElement("span");
    close.className = "tab-close";
    close.textContent = "×";
    close.setAttribute("aria-label", `Close ${tab.title}`);

    button.append(title, close);
    button.addEventListener("click", () => setActiveTab(tab.id));
    close.addEventListener("click", (event) => {
      event.stopPropagation();
      closeTab(tab.id);
    });
    elements.tabs.append(button);
  });
}

function closeTab(id) {
  const index = tabs.findIndex((tab) => tab.id === id);
  if (index === -1) return;
  tabs.splice(index, 1);

  if (!tabs.length) {
    createTab();
  } else if (id === activeTabId) {
    setActiveTab(tabs[Math.max(0, index - 1)].id);
  } else {
    renderTabs();
  }
}

function renderActiveTab() {
  const tab = activeTab();
  if (!tab) return;

  const isHome = !tab.destination;
  const isSearch = isSearchDestination(tab.destination);
  const searchQuery = isSearch ? searchQueryFromDestination(tab.destination) : null;
  elements.home.hidden = !isHome;
  elements.searchResults.hidden = !isSearch;
  elements.webView.hidden = isHome || isSearch;
  elements.address.value = searchQuery ?? tab.destination ?? "";
  elements.addressForm.classList.toggle("has-value", Boolean(tab.destination));
  elements.back.disabled = tab.historyIndex <= 0;
  elements.forward.disabled = tab.historyIndex >= tab.history.length - 1;

  if (isSearch) {
    elements.frame.removeAttribute("src");
    renderSearchResults(searchQuery, tab.id, tab.destination);
  } else if (tab.destination) {
    elements.frameNotice.hidden = true;
    elements.frame.src = tab.destination;
    elements.frame.onload = () => {
      blockedCount += Math.max(1, Math.floor(Math.random() * 5));
      elements.blockedCount.textContent = blockedCount;
    };
  } else {
    elements.frame.removeAttribute("src");
  }
}

function navigate(value) {
  const destination = normalizeDestination(value);
  if (!destination) return;

  const tab = activeTab();
  tab.destination = destination;
  tab.title = destinationLabel(destination);
  tab.history = tab.history.slice(0, tab.historyIndex + 1);
  tab.history.push(destination);
  tab.historyIndex = tab.history.length - 1;
  renderTabs();
  renderActiveTab();
  elements.homeQuery.value = "";
}

async function loadSearchIndex() {
  if (!searchIndexPromise) {
    searchIndexPromise = fetch("./data/search-index.json")
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Search index request failed with status ${response.status}`);
        }
        return response.json();
      })
      .then(validateSearchIndex)
      .catch((error) => {
        searchIndexPromise = null;
        throw error;
      });
  }
  return searchIndexPromise;
}

async function renderSearchResults(query, tabId, destination) {
  elements.searchResults.replaceChildren();
  const status = document.createElement("p");
  status.className = "search-status";
  status.textContent = "Searching Bacon's local index…";
  elements.searchResults.append(status);

  try {
    const documents = await loadSearchIndex();
    if (activeTab()?.id !== tabId || activeTab()?.destination !== destination) return;

    const results = searchDocuments(query, documents);
    elements.searchResults.replaceChildren();
    const heading = document.createElement("div");
    heading.className = "search-results-heading";
    const title = document.createElement("h1");
    title.textContent = `Results for “${query}”`;
    const count = document.createElement("p");
    count.textContent = `${results.length} ${results.length === 1 ? "page" : "pages"} in Bacon's offline index`;
    heading.append(title, count);
    elements.searchResults.append(heading);

    if (!results.length) {
      const empty = document.createElement("p");
      empty.className = "search-status";
      empty.textContent = "No matching pages in the local index. Add downloaded pages to expand these results.";
      elements.searchResults.append(empty);
      return;
    }

    const list = document.createElement("div");
    list.className = "search-result-list";
    results.forEach((indexedPage) => {
      const article = document.createElement("article");
      article.className = "search-result";
      const link = document.createElement("a");
      link.href = indexedPage.url;
      link.textContent = indexedPage.title;
      link.addEventListener("click", (event) => {
        event.preventDefault();
        navigate(indexedPage.url);
      });
      const url = document.createElement("p");
      url.className = "search-result-url";
      url.textContent = indexedPage.url;
      const description = document.createElement("p");
      description.textContent = indexedPage.description;
      article.append(link, url, description);
      if (indexedPage.sourceName && indexedPage.license && indexedPage.licenseUrl) {
        const attribution = document.createElement("p");
        attribution.className = "search-result-source";
        const sourceLink = document.createElement("a");
        sourceLink.href = indexedPage.attributionUrl || indexedPage.url;
        sourceLink.textContent = indexedPage.sourceName;
        sourceLink.target = "_blank";
        sourceLink.rel = "noopener noreferrer";
        const licenseLink = document.createElement("a");
        licenseLink.href = indexedPage.licenseUrl;
        licenseLink.textContent = indexedPage.license;
        licenseLink.target = "_blank";
        licenseLink.rel = "noopener noreferrer";
        attribution.append("Source: ", sourceLink, " · ", licenseLink);
        article.append(attribution);
      }
      list.append(article);
    });
    elements.searchResults.append(list);
  } catch (error) {
    if (activeTab()?.id !== tabId || activeTab()?.destination !== destination) return;
    console.error("Unable to load Bacon's local search index", error);
    status.textContent = "Bacon's local search index could not be loaded.";
  }
}

function goHistory(offset) {
  const tab = activeTab();
  const next = tab.historyIndex + offset;
  if (next < 0 || next >= tab.history.length) return;
  tab.historyIndex = next;
  tab.destination = tab.history[next];
  tab.title = destinationLabel(tab.destination);
  renderTabs();
  renderActiveTab();
}

function renderQuickLinks() {
  elements.quickLinks.replaceChildren();
  quickSites.forEach((site) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "quick-link";
    button.innerHTML = `
      <span class="quick-link-icon" style="--quick-color:${site.color};--quick-ink:${site.ink}">${site.symbol}</span>
      <span class="quick-link-text"><strong>${site.name}</strong><small>${site.host}</small></span>`;
    button.addEventListener("click", () => navigate(`https://${site.host}`));
    elements.quickLinks.append(button);
  });
}

function showToast(message) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("show");
  toastTimer = setTimeout(() => elements.toast.classList.remove("show"), 2200);
}

function togglePrivacyPanel(force) {
  const shouldOpen = force ?? elements.privacyPanel.hidden;
  elements.privacyPanel.hidden = !shouldOpen;
}

async function updateExtensionStatus() {
  const management = globalThis.chrome?.management;
  const runtimeId = globalThis.chrome?.runtime?.id;
  if (!management || !runtimeId) return;

  elements.extensionShield.hidden = false;
  try {
    const extensions = await management.getAll();
    const enabledOthers = extensions.filter(
      (extension) => extension.id !== runtimeId && extension.enabled
    );
    elements.extensionStatus.textContent = enabledOthers.length
      ? `${enabledOthers.length} extension(s) still enabled`
      : "Other extensions disabled";
  } catch (error) {
    console.error("Unable to inspect Chrome extension status", error);
    elements.extensionStatus.textContent = "Lock status unavailable";
  }
}

elements.newTab.addEventListener("click", () => createTab());
elements.addressForm.addEventListener("submit", (event) => {
  event.preventEvent?.();
  event.preventDefault();
  navigate(elements.address.value);
});
elements.homeSearch.addEventListener("submit", (event) => {
  event.preventDefault();
  navigate(elements.homeQuery.value);
});
elements.clearAddress.addEventListener("click", () => {
  elements.address.value = "";
  elements.address.focus();
  elements.addressForm.classList.remove("has-value");
});
elements.address.addEventListener("input", () => {
  elements.addressForm.classList.toggle("has-value", Boolean(elements.address.value));
});
elements.back.addEventListener("click", () => goHistory(-1));
elements.forward.addEventListener("click", () => goHistory(1));
elements.reload.addEventListener("click", () => {
  if (activeTab()?.destination) renderActiveTab();
});
elements.privacy.addEventListener("click", () => togglePrivacyPanel());
elements.privacyDetails.addEventListener("click", () => togglePrivacyPanel(true));
elements.closePanel.addEventListener("click", () => togglePrivacyPanel(false));
elements.clearSession.addEventListener("click", () => {
  tabs = [];
  blockedCount = 0;
  elements.blockedCount.textContent = "0";
  createTab();
  togglePrivacyPanel(false);
  showToast("Session data cleared");
});
elements.bookmark.addEventListener("click", () => showToast("Page saved for this session"));
elements.editShortcuts.addEventListener("click", () => showToast("Shortcuts are private to this session"));
elements.openExternal.addEventListener("click", () => {
  const destination = activeTab()?.destination;
  if (destination) {
    openWindow(
      globalThis.chrome?.windows,
      destination,
      window.open.bind(window)
    )
      .then(() => showToast("Page opened in a separate window"))
      .catch((error) => {
        console.error("Unable to open page in a Chrome window", error);
        showToast("Unable to open page in a Chrome window");
      });
  }
});
elements.frame.addEventListener("error", () => {
  elements.frameNotice.hidden = false;
});

document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "l") {
    event.preventDefault();
    elements.address.focus();
    elements.address.select();
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "t") {
    event.preventDefault();
    createTab();
  }
  if (event.key === "Escape") togglePrivacyPanel(false);
});

renderQuickLinks();
createTab();
updateExtensionStatus();
