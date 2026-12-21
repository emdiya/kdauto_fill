export type Field = {
  id: string;
  label: string;
  key: string;
  keys?: string[];
  type?: string;
  placeholder?: string;
  min?: string;
  max?: string;
  step?: string;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  options?: { value: string; label: string }[];
};
export function page(
  origin: string,
  values: Record<string, string> | null,
  suggest = false,
  stopSuggestions = true,
) {
  if (location.origin !== origin) throw Error("Page changed");
  const fields: Field[] = [];
  const normalize = (s: string) =>
    s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const aliases: Record<string, string> = {
    givenname: "firstname",
    familyname: "lastname",
    name: "fullname",
    tel: "phone",
    phonenumber: "phone",
    mobile: "phone",
    mobilenumber: "phone",
    telephone: "phone",
    surname: "lastname",
    forename: "firstname",
    emailaddress: "email",
    organization: "company",
    streetaddress: "address",
    addressline1: "address",
    addresslevel2: "city",
    zipcode: "zip",
    postalcode: "zip",
    countryname: "country",
  };
  let filled = 0;
  const state = globalThis as typeof globalThis & {
    kdProfileStop?: () => void;
  };
  if (stopSuggestions) state.kdProfileStop?.();
  const controller = new AbortController();
  const hint = document.createElement("div");
  const close = () => hint.remove();
  if (suggest) {
    hint.style.cssText =
      "position:fixed;z-index:2147483647;pointer-events:none;background:#172442;color:white;padding:8px 12px;border-radius:8px;font:13px system-ui";
    hint.textContent = "KDAuto Fill  ·  Tab to complete  ·  Esc to dismiss";
    state.kdProfileStop = () => {
      controller.abort();
      close();
    };
    const stop = state.kdProfileStop;
    setTimeout(stop, 300000);
    window.addEventListener("scroll", close, {
      capture: true,
      signal: controller.signal,
    });
    window.addEventListener("pagehide", stop, {
      once: true,
      signal: controller.signal,
    });
  }
  const controls = document.querySelectorAll<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  >("input,textarea,select");
  for (const [position, el] of controls.entries()) {
    if (
      ![
        "text",
        "email",
        "url",
        "tel",
        "number",
        "date",
        "datetime-local",
        "month",
        "time",
        "textarea",
        "select-one",
      ].includes(el.type) ||
      el.matches(":disabled,[readonly],[aria-hidden=true]") ||
      el.closest("[inert],[hidden],[aria-hidden=true]") ||
      !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) ||
      !el.getClientRects().length
    )
      continue;
    const ac = (el.getAttribute("autocomplete") || "").split(" ").pop() || "";
    const label = (
      el.labels?.[0]?.textContent ||
      el.getAttribute("aria-label") ||
      document.getElementById(el.getAttribute("aria-labelledby") || "")
        ?.textContent ||
      el.getAttribute("placeholder") ||
      el.name ||
      el.id ||
      ac ||
      `Field ${position + 1}`
    )
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 90);
    if (
      !label ||
      /password|passcode|secret|token|credit|card|cc-|cvc|cvv|otp|one.time|security.code|social.security|ssn|iban|routing|bank.account|captcha|pin\b/i.test(
        [label, ac, el.name, el.id].join(" "),
      )
    )
      continue;
    const hints = [
      ac && !["on", "off"].includes(ac) ? ac : "",
      label,
      el.name,
      el.id,
      el.getAttribute("placeholder") || "",
      el.type === "email" ? "email" : el.type === "tel" ? "phone" : "",
    ];
    const keys = [
      ...new Set(
        hints.filter(Boolean).map((hint) => {
          const raw = normalize(
            hint.replace(/\([^)]*\)/g, "").replace(/\brequired\b/gi, ""),
          );
          return Object.hasOwn(aliases, raw) ? aliases[raw]! : raw;
        }),
      ),
    ];
    const key = keys[0] || "";
    const id = JSON.stringify([position, el.name, el.id, label, el.type]);
    if (el.value.trim()) continue;
    fields.push({
      id,
      label,
      key,
      keys,
      type: el.type,
      placeholder: el.getAttribute("placeholder") || "",
      min: el.getAttribute("min") || "",
      max: el.getAttribute("max") || "",
      step: el.getAttribute("step") || "",
      minLength: el instanceof HTMLSelectElement ? -1 : el.minLength,
      maxLength: el instanceof HTMLSelectElement ? -1 : el.maxLength,
      pattern: el.getAttribute("pattern") || "",
      ...(el instanceof HTMLSelectElement
        ? {
            options: Array.from(el.options)
              .filter(
                (option) =>
                  option.value &&
                  !option.disabled &&
                  !option.closest("optgroup[disabled]") &&
                  !option.hidden,
              )
              .map((option) => ({
                value: option.value,
                label: option.text.trim(),
              })),
          }
        : {}),
    });
    if (!values || !Object.hasOwn(values, id) || !values[id]) continue;
    let value = values[id];
    if (el instanceof HTMLSelectElement) {
      const option = Array.from(el.options).find(
        (o) =>
          !o.disabled &&
          !o.closest("optgroup[disabled]") &&
          [o.text, o.value].some(
            (v) => v.toLowerCase() === value.toLowerCase(),
          ),
      );
      if (!option) continue;
      value = option.value;
    } else if (el.maxLength >= 0 && value.length > el.maxLength) continue;
    const proto =
      el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : el instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
    const apply = () => {
      const previous = el.value;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")!.set!;
      setter.call(el, value);
      if (el.value !== value || !el.validity.valid) {
        setter.call(el, previous);
        return;
      }
      for (const type of ["input", "change"])
        el.dispatchEvent(new Event(type, { bubbles: true }));
      if (el.value === value) filled++;
    };
    if (!suggest) {
      apply();
      continue;
    }
    const options = { signal: controller.signal };
    const eligible = () =>
      el.isConnected &&
      document.activeElement === el &&
      !el.matches(":disabled,[readonly]") &&
      el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
      el.type === originalType &&
      value.toLowerCase().startsWith(el.value.toLowerCase()) &&
      value !== el.value;
    const originalType = el.type;
    const show = () => {
      close();
      if (!eligible()) return;
      const rect = el.getBoundingClientRect();
      hint.style.top =
        Math.max(0, Math.min(innerHeight - 40, rect.bottom + 4)) + "px";
      hint.style.left =
        Math.max(0, Math.min(innerWidth - 280, rect.left)) + "px";
      document.body.append(hint);
    };
    el.addEventListener("focus", show, options);
    el.addEventListener("input", show, options);
    el.addEventListener("blur", close, options);
    el.addEventListener(
      "keydown",
      (event: Event) => {
        const e = event as KeyboardEvent;
        if (e.key === "Escape") close();
        if (
          e.isTrusted &&
          e.key === "Tab" &&
          !e.shiftKey &&
          hint.isConnected &&
          eligible()
        ) {
          close();
          apply();
        }
      },
      options,
    );
  }
  return { fields, filled };
}
