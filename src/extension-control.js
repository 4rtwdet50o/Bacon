const LINEWIZE_EXTENSION_IDS = new Set([
  "ddfbkhpmcdbciejenfcolaaiebnjcbfc",
  "ifinpabiejbjobcphhaomiifjibpkjlf"
]);

export function isLinewizeExtension(extension) {
  return LINEWIZE_EXTENSION_IDS.has(extension.id)
    || Boolean(extension.name?.toLowerCase().includes("linewize"));
}

export async function disableExtension(management, extensionId) {
  try {
    await management.setEnabled(extensionId, false);
    return true;
  } catch (error) {
    console.error(`Unable to disable Chrome extension ${extensionId}`, error);
    return false;
  }
}

export async function blockLinewizeExtension(management, extension) {
  if (await disableExtension(management, extension.id)) return true;

  try {
    await management.uninstall(extension.id, { showConfirmDialog: false });
    return true;
  } catch (error) {
    console.error(`Unable to uninstall Chrome extension ${extension.id}`, error);
    return false;
  }
}

export async function disableExtensionInfo(management, extension) {
  if (isLinewizeExtension(extension)) {
    return blockLinewizeExtension(management, extension);
  }
  return disableExtension(management, extension.id);
}

export async function disableOtherExtensions(management, currentExtensionId) {
  const extensions = await management.getAll();
  const disabled = [];

  for (const extension of extensions) {
    if (extension.id === currentExtensionId || !extension.enabled) continue;
    if (await disableExtensionInfo(management, extension)) disabled.push(extension.id);
  }

  return disabled;
}
