import test from "node:test";
import assert from "node:assert/strict";
import {
  blockLinewizeExtension,
  disableExtension,
  disableOtherExtensions,
  isLinewizeExtension
} from "../src/extension-control.js";

test("disables enabled extensions except Bacon itself", async () => {
  const disabled = [];
  const management = {
    getAll: async () => [
      { id: "bacon", enabled: true },
      { id: "tracker", enabled: true },
      { id: "already-off", enabled: false }
    ],
    setEnabled: async (id, enabled) => {
      assert.equal(enabled, false);
      disabled.push(id);
    }
  };

  assert.deepEqual(await disableOtherExtensions(management, "bacon"), ["tracker"]);
  assert.deepEqual(disabled, ["tracker"]);
});

test("disables an extension immediately", async () => {
  const disabled = [];
  const management = {
    setEnabled: async (id, enabled) => {
      assert.equal(enabled, false);
      disabled.push(id);
    }
  };

  assert.equal(await disableExtension(management, "tracker"), true);
  assert.deepEqual(disabled, ["tracker"]);
});

test("recognizes Linewize extension IDs and names", () => {
  assert.equal(
    isLinewizeExtension({ id: "ddfbkhpmcdbciejenfcolaaiebnjcbfc" }),
    true
  );
  assert.equal(
    isLinewizeExtension({ id: "ifinpabiejbjobcphhaomiifjibpkjlf" }),
    true
  );
  assert.equal(
    isLinewizeExtension({ id: "another-id", name: "Linewize Filter" }),
    true
  );
  assert.equal(isLinewizeExtension({ id: "tracker", name: "Tracker" }), false);
});

test("uninstalls Linewize when Chrome refuses to disable it", async () => {
  const uninstalled = [];
  const management = {
    setEnabled: async () => {
      throw new Error("managed extension");
    },
    uninstall: async (id, options) => {
      assert.equal(options.showConfirmDialog, false);
      uninstalled.push(id);
    }
  };

  assert.equal(
    await blockLinewizeExtension(management, {
      id: "ddfbkhpmcdbciejenfcolaaiebnjcbfc"
    }),
    true
  );
  assert.deepEqual(uninstalled, ["ddfbkhpmcdbciejenfcolaaiebnjcbfc"]);
});

test("startup lock uses the Linewize uninstall fallback", async () => {
  const uninstalled = [];
  const management = {
    getAll: async () => [{
      id: "ddfbkhpmcdbciejenfcolaaiebnjcbfc",
      enabled: true
    }],
    setEnabled: async () => {
      throw new Error("managed extension");
    },
    uninstall: async (id) => {
      uninstalled.push(id);
    }
  };

  assert.deepEqual(
    await disableOtherExtensions(management, "bacon"),
    ["ddfbkhpmcdbciejenfcolaaiebnjcbfc"]
  );
  assert.deepEqual(uninstalled, ["ddfbkhpmcdbciejenfcolaaiebnjcbfc"]);
});
