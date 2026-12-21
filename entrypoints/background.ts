import { browser } from "wxt/browser";

export default defineBackground(() => {
  // Remove persisted title-suggestion scripts from older installations.
  browser.runtime.onInstalled.addListener(() => {
    void browser.scripting.getRegisteredContentScripts().then(async (scripts) => {
      const ids = scripts
        .filter((script) => script.js?.some((file) => /(?:^|\/)(?:fill|suggest)\.js$/.test(file)))
        .map((script) => script.id);
      if (ids.length)
        await browser.scripting.unregisterContentScripts({ ids });
    }).catch((error) => {
      console.debug("KDAuto Fill legacy script cleanup unavailable", error);
    });
  });
});
