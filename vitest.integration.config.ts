import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "server-only": path.resolve(__dirname, "./tests/mocks/server-only.ts"),
      "next/server": path.resolve(__dirname, "./node_modules/next/server.js"),
    },
  },
  test: {
    include: ["tests/integration/db/**/*.test.ts"],
    globalSetup: ["./tests/helpers/integration-global-setup.ts"],
    setupFiles: ["./tests/helpers/integration-setup.ts"],
    server: {
      deps: {
        inline: ["next-auth"],
      },
    },
    fileParallelism: false,
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
    testTimeout: 30000,
  },
});
