import { defineConfig } from "@playwright/test";

import { AUTH_FILE } from "./e2e/test-user";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  testDir: "./e2e/telas",
  testIgnore: [],
  reporter: "list",
  projects: [
    { name: "setup", testDir: "./e2e", testMatch: /db\.setup\.ts/ },
    { name: "auth", testDir: "./e2e", testMatch: /auth\.setup\.ts/, dependencies: ["setup"] },
    {
      name: "celular",
      use: {
        ...base.use,
        browserName: "chromium",
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
        storageState: AUTH_FILE,
      },
      dependencies: ["auth"],
    },
    {
      name: "computador",
      use: {
        ...base.use,
        browserName: "chromium",
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
        storageState: AUTH_FILE,
      },
      dependencies: ["auth"],
    },
  ],
});
