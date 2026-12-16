import test from "node:test";
import assert from "node:assert/strict";
import { openWindow } from "../src/window-control.js";

test("opens a URL in an incognito window without a tab fallback", async () => {
  const calls = [];
  const windows = {
    create: async (options) => {
      calls.push(options);
    }
  };

  assert.equal(await openWindow(windows, "https://example.com"), "incognito");
  assert.deepEqual(calls, [{
    url: "https://example.com",
    incognito: true,
    focused: true
  }]);
});

test("falls back to a regular Chrome window instead of a tab", async () => {
  const calls = [];
  const windows = {
    create: async (options) => {
      calls.push(options);
      if (options.incognito) throw new Error("incognito unavailable");
    }
  };

  assert.equal(await openWindow(windows, "https://example.com"), "window");
  assert.deepEqual(calls, [
    { url: "https://example.com", incognito: true, focused: true },
    { url: "https://example.com", incognito: false, focused: true }
  ]);
});

test("reports failure when Chrome cannot create either window", async () => {
  const windows = {
    create: async () => {
      throw new Error("windows unavailable");
    }
  };

  await assert.rejects(
    openWindow(windows, "https://example.com"),
    /Unable to create/
  );
});

test("opens a popup window when Chrome window APIs are unavailable", async () => {
  const calls = [];
  const windowOpen = (url, target, features) => {
    calls.push({ url, target, features });
    return {};
  };

  assert.equal(
    await openWindow(undefined, "https://example.com", windowOpen),
    "popup"
  );
  assert.deepEqual(calls, [{
    url: "https://example.com",
    target: "_blank",
    features: "popup,width=1200,height=800"
  }]);
});
