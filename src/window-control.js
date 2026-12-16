export async function openWindow(windows, url, windowOpen) {
  if (!windows?.create) {
    return openPopupWindow(url, windowOpen);
  }

  try {
    await windows.create({
      url,
      incognito: true,
      focused: true
    });
    return "incognito";
  } catch (incognitoError) {
    try {
      await windows.create({
        url,
        incognito: false,
        focused: true
      });
      return "window";
    } catch (windowError) {
      try {
        return openPopupWindow(url, windowOpen);
      } catch (popupError) {
        throw new AggregateError(
          [incognitoError, windowError, popupError],
          "Unable to create an incognito, regular, or popup window"
        );
      }
    }
  }
}

function openPopupWindow(url, windowOpen) {
  if (!windowOpen) throw new Error("Popup window API unavailable");

  const popup = windowOpen(url, "_blank", "popup,width=1200,height=800");
  if (!popup) throw new Error("Popup window was blocked");
  return "popup";
}
