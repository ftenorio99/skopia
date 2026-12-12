import { defineConfig, devices } from "@playwright/test";

import { GITHUB_API_URL, GITHUB_PORT, GITHUB_TOKEN } from "./e2e/github";
import { KAIRO_PORT, KAIRO_TOKEN, KAIRO_URL } from "./e2e/kairo";
import { OPEN_METEO_PORT, OPEN_METEO_URL } from "./e2e/open-meteo";
import {
  SPOTIFY_CLIENT_ID,
  SPOTIFY_CLIENT_SECRET,
  SPOTIFY_PORT,
  SPOTIFY_TEST_ENCRYPTION_KEY,
  SPOTIFY_URL,
} from "./e2e/spotify";
import { AUTH_FILE } from "./e2e/test-user";
import { WINDY_EMBED_URL, WINDY_PORT } from "./e2e/windy";

// Porta própria, para não conflitar com o `make dev` na 3000 (ADR 0003).
const PORT = 3100;
const baseURL = `http://127.0.0.1:${PORT}`;

const e2eDatabaseUrl = process.env.E2E_DATABASE_URL;
if (!e2eDatabaseUrl) {
  throw new Error("E2E_DATABASE_URL não definida: copie .env.example para .env");
}

export default defineConfig({
  testDir: "e2e",
  testIgnore: "**/telas/**",
  // Todos os testes dividem o mesmo banco e o mesmo usuário: um de cada vez.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  forbidOnly: !!process.env.CI,
  reporter: [
    // Divide a suíte entre as máquinas do `--shard` em rodízio (#106); sem `--shard`, não faz nada.
    ["./e2e/shard-reporter.ts"],
    ["html", { open: "never" }],
    ["list"],
    // No CI, cada parte também grava um blob, que o job `e2e` junta num relatório só.
    ...(process.env.CI ? [["blob"] as const] : []),
  ],
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    // Cria e migra o banco skopia_e2e e cria o usuário de teste (e2e/db.setup.ts).
    { name: "setup", testMatch: /db\.setup\.ts/ },
    // Faz login uma vez e salva a sessão (e2e/auth.setup.ts).
    { name: "auth", testMatch: /auth\.setup\.ts/, dependencies: ["setup"] },
    {
      name: "chromium",
      // Celular deitado, o alvo de tela do PRD, com toque.
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 667, height: 375 },
        hasTouch: true,
        storageState: AUTH_FILE,
      },
      dependencies: ["auth"],
    },
  ],
  webServer: [
    // Kairo falso, no lugar da API real (SPEC-15).
    {
      command: "node e2e/fake-kairo.ts",
      port: KAIRO_PORT,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        FAKE_KAIRO_PORT: String(KAIRO_PORT),
        FAKE_KAIRO_TOKEN: KAIRO_TOKEN,
      },
    },
    // Open-Meteo falso, no lugar da API real (SPEC-24).
    {
      command: "node e2e/fake-open-meteo.ts",
      port: OPEN_METEO_PORT,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        FAKE_OPEN_METEO_PORT: String(OPEN_METEO_PORT),
      },
    },
    // Spotify falso, no lugar da API real (SPEC-39).
    {
      command: "node e2e/fake-spotify.ts",
      port: SPOTIFY_PORT,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        FAKE_SPOTIFY_PORT: String(SPOTIFY_PORT),
      },
    },
    // Windy falso, no lugar do embed real (SPEC-41).
    {
      command: "node e2e/fake-windy.ts",
      port: WINDY_PORT,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        FAKE_WINDY_PORT: String(WINDY_PORT),
      },
    },
    // GitHub falso, no lugar da API GraphQL real (SPEC-85).
    {
      command: "node e2e/fake-github.ts",
      port: GITHUB_PORT,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        FAKE_GITHUB_PORT: String(GITHUB_PORT),
        FAKE_GITHUB_TOKEN: GITHUB_TOKEN,
      },
    },
    // Build de produção, como recomenda a doc do Next. Nunca reaproveita um servidor já de pé:
    // ele poderia estar ligado ao banco de desenvolvimento.
    {
      command: `pnpm build && pnpm start --port ${PORT}`,
      // Espera a porta, não uma rota: o banco skopia_e2e só é preparado pelo projeto `setup`,
      // que roda depois de o servidor subir.
      port: PORT,
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        DATABASE_URL: e2eDatabaseUrl,
        BETTER_AUTH_URL: baseURL,
        // Sempre o kairo falso, mesmo com um kairo configurado no .env.
        KAIRO_API_URL: KAIRO_URL,
        KAIRO_API_TOKEN: KAIRO_TOKEN,
        // Sempre o Open-Meteo falso, mesmo com a API pública configurada no .env.
        OPEN_METEO_URL,
        // Sempre o Spotify falso em loopback apenas no processo E2E.
        SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS: "1",
        SPOTIFY_CLIENT_ID,
        SPOTIFY_CLIENT_SECRET,
        SPOTIFY_REDIRECT_URI: `${baseURL}/api/spotify/auth/callback`,
        SPOTIFY_TOKEN_ENCRYPTION_KEY: SPOTIFY_TEST_ENCRYPTION_KEY,
        SPOTIFY_ACCOUNTS_URL: SPOTIFY_URL,
        SPOTIFY_API_URL: SPOTIFY_URL,
        // Sempre o Windy falso em ambiente de teste controlado (SPEC-41).
        E2E_TEST: "1",
        WINDY_EMBED_URL,
        // Sempre o GitHub falso, mesmo com um token configurado no .env (SPEC-85).
        GITHUB_API_URL,
        GITHUB_READ_TOKEN: GITHUB_TOKEN,
      },
    },
  ],
});
