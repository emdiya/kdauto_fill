import { browser } from "wxt/browser";
import { page } from "../utils/fields";
import { matchField } from "../utils/matching";
import type { Profile } from "../utils/profiles";

export default defineContentScript({
  // The popup registers only sites explicitly enabled by the user.
  matches: [],
  registration: "runtime",
  main(ctx) {
    const state = globalThis as typeof globalThis & { kdAutoStop?: () => void };
    state.kdAutoStop?.();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let running = false;
    const origin = location.origin;
    const autoKey = "auto:" + origin;
    const mapKey = "site:" + origin;
    async function run() {
      if (stopped || running) return;
      running = true;
      try {
        const raw = await browser.storage.local.get([
          autoKey,
          mapKey,
          "profiles",
          "idx",
        ]);
        if (stopped || !raw[autoKey] || location.origin !== origin) return;
        const profiles = raw.profiles as Profile[] | undefined;
        const profile = profiles?.[Number(raw.idx) || 0] || profiles?.[0];
        if (!profile) return;
        const mappings = (raw[mapKey] || {}) as Record<string, string>;
        const { fields } = page(origin, null, false, false);
        const values = Object.fromEntries(
          fields.map((field) => {
            const name = matchField(field, profile, mappings);
            const item = profile.items.find((item) => item.name === name);
            return [field.id, item?.value || ""];
          }),
        );
        page(origin, values, false, false);
      } catch (error) {
        console.debug("KDAuto Fill automatic filling unavailable", error);
      } finally {
        running = false;
      }
    }
    function schedule() {
      if (stopped) return;
      if (timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        void run();
      }, 250);
    }
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "hidden",
        "style",
        "class",
        "disabled",
        "readonly",
        "name",
        "id",
        "autocomplete",
        "aria-hidden",
      ],
    });
    const changed = (_changes: unknown, area: string) => {
      if (area === "local") schedule();
    };
    browser.storage.onChanged.addListener(changed);
    state.kdAutoStop = () => {
      stopped = true;
      clearTimeout(timer);
      observer.disconnect();
      browser.storage.onChanged.removeListener(changed);
    };
    ctx.onInvalidated(state.kdAutoStop);
    schedule();
  },
});
