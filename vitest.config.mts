import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Fora da condição `react-server`, o `server-only` lança erro: nos testes, vira um
      // módulo vazio (ADR 0006).
      "server-only": fileURLToPath(new URL("./src/test/empty-module.ts", import.meta.url)),
    },
  },
  test: {
    projects: [
      {
        // Testes unitários e de componente, sem banco.
        extends: true,
        test: {
          name: "unit",
          environment: "jsdom",
          include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
          exclude: ["**/*.db.test.ts"],
        },
      },
      {
        // Testes contra o Postgres real (skopia_test), com as migrações aplicadas antes.
        extends: true,
        test: {
          name: "db",
          environment: "node",
          include: ["src/**/*.db.test.ts"],
          globalSetup: ["src/test/db-global-setup.ts"],
          // Os arquivos dividem o mesmo banco e limpam as tabelas: um de cada vez.
          fileParallelism: false,
        },
      },
    ],
  },
});
