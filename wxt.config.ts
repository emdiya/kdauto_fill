import { defineConfig } from "wxt";
export default defineConfig({
  manifest: ({ browser }) => ({
    name: "KDAuto Fill",
    author: "KD Digital",
    description:
      "Detect fields and complete web forms with local profiles and site templates.",
    permissions: ["activeTab", "storage", "scripting"],
    optional_host_permissions: ["https://*/*", "http://*/*"],
    ...(browser === "firefox"
      ? {
          browser_specific_settings: {
            gecko: {
              id: "kdfill@kd-digital.local",
              strict_min_version: "128.0",
            },
          },
        }
      : {}),
  }),
});
