import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "server-only": path.resolve(__dirname, "./tests/mocks/server-only.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    exclude: ["tests/integration/db/**", "tests/e2e/**", "node_modules/**"],
    testTimeout: 15000,
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: [
        "src/lib/utils/**/*.ts",
        "src/lib/validations/**/*.ts",
        "src/lib/auth/password.ts",
        "src/lib/auth/guards.ts",
        "src/lib/security/**/*.ts",
        "src/features/zakat/calculators/**/*.ts",
        "src/features/programs/utils/**/*.ts",
        "src/features/payments/services/**/*.ts",
        "src/features/ledger/services/**/*.ts",
        "src/features/ai-assistant/services/**/*.ts",
      ],
      exclude: ["**/*.d.ts", "src/features/**/actions/**"],
      thresholds: {
        lines: 70,
        functions: 70,
        statements: 70,
      },
    },
  },
});
