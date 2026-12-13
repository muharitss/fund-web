import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "mobile-375",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 375, height: 667 },
      },
      testIgnore: ["**/admin-moderation.spec.ts"],
    },
    {
      name: "mobile-430",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 430, height: 932 },
      },
      testIgnore: ["**/admin-moderation.spec.ts"],
    },
    {
      name: "desktop-admin",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
      },
      testMatch: [
        "**/admin-moderation.spec.ts",
        "**/navigation-layout-a11y.spec.ts",
      ],
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    env: {
      MIDTRANS_SERVER_KEY: "",
      NEXT_PUBLIC_MIDTRANS_CLIENT_KEY: "",
      AI_PROVIDER: "none",
    },
  },
});
