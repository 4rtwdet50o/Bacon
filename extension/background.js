import {
  disableExtensionInfo,
  disableOtherExtensions
} from "../src/extension-control.js";

function lockExtensions() {
  disableOtherExtensions(chrome.management, chrome.runtime.id).catch((error) => {
    console.error("Unable to inspect installed Chrome extensions", error);
  });
}

function disableIfNeeded(extension) {
  if (extension.id === chrome.runtime.id || !extension.enabled) return;
  disableExtensionInfo(chrome.management, extension);
}

chrome.runtime.onStartup.addListener(lockExtensions);
chrome.runtime.onInstalled.addListener(lockExtensions);
chrome.management.onInstalled.addListener(disableIfNeeded);
chrome.management.onEnabled.addListener(disableIfNeeded);

lockExtensions();
