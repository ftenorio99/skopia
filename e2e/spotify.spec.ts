import { expect, test, type Page } from "@playwright/test";

import { clearPreferences, clearSpotify, closeDb } from "./db";
import { fakeSpotifyCalls, resetFakeSpotify, setFakeSpotifyState } from "./spotify";

// Testes de ponta a ponta do Spotify (SPEC-39), logados, em 667 x 375 px com toque.

function spotifyRegion(page: Page) {
  return page.getByRole("region", { name: "Spotify" });
}

async function openSpotifyPanel(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Spotify" }).click();
  await expect(spotifyRegion(page)).toBeInViewport({ ratio: 1 });
}

test.beforeEach(async () => {
  await clearPreferences();
  await clearSpotify();
  await resetFakeSpotify();
});

test.afterAll(async () => {
  await clearPreferences();
  await clearSpotify();
  await closeDb();
});

test("OAuth pelo painel conecta, exibe faixa e controles de volume 63±5 e desconecta em /settings (CA1, CA2, CA5, CA7)", async ({
  page,
}) => {
  await openSpotifyPanel(page);

  await expect(spotifyRegion(page).getByRole("link", { name: "Conectar Spotify" })).toBeVisible();
  await spotifyRegion(page).getByRole("link", { name: "Conectar Spotify" }).click();

  await expect(page).toHaveURL(/\/\?panel=spotify&spotify=connected/);
  await expect(spotifyRegion(page).getByText("Midnight City")).toBeVisible();
  await expect(spotifyRegion(page).getByText("63%")).toBeVisible();

  await spotifyRegion(page).getByRole("button", { name: "Aumentar volume" }).click();
  await expect(spotifyRegion(page).getByText("68%")).toBeVisible();

  await page.goto("/settings");
  await page.getByRole("button", { name: "Desconectar Spotify" }).click();
  await page.getByRole("button", { name: "Confirmar desconexão" }).click();
  await expect(page.getByText("Tokens locais removidos com sucesso.")).toBeVisible();
  await expect(page.getByRole("link", { name: "spotify.com/account/apps" })).toBeVisible();
});

test("OAuth cancelado em /settings retorna para /settings com estado cancelado (CA2)", async ({
  page,
}) => {
  await setFakeSpotifyState({ authorizeOutcome: "deny" });
  await page.goto("/settings");
  await page.getByRole("link", { name: "Conectar Spotify" }).click();
  await expect(page).toHaveURL(/\/settings\?spotify=cancelled/);
  await expect(page.getByText("Autorização do Spotify cancelada.")).toBeVisible();
});

test("204 No Content exibe estado idle com link Abrir Spotify (CA6)", async ({ page }) => {
  await openSpotifyPanel(page);
  await spotifyRegion(page).getByRole("link", { name: "Conectar Spotify" }).click();
  await expect(spotifyRegion(page).getByText("Midnight City")).toBeVisible();

  await setFakeSpotifyState({ playerStatus: 204 });
  await page.reload();
  await page.getByRole("button", { name: "Ir para o painel Spotify" }).click();
  const link = spotifyRegion(page).getByRole("link", { name: "Abrir Spotify" });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "https://open.spotify.com");
});

test("casos adversariais: sem sessão (401), CSRF Origin inválido (403) e origin OAuth inválido (400) (CA5, CA9)", async ({
  page,
  baseURL,
}) => {
  const unauth = await fetch(`${baseURL}/api/spotify/player`);
  expect(unauth.status).toBe(401);
  expect(await unauth.json()).toEqual({ error: "unauthorized" });

  const badOrigin = await page.request.post("/api/spotify/player/command", {
    headers: {
      "Content-Type": "application/json",
      Origin: "https://evil.example",
    },
    data: { action: "next" },
  });
  expect(badOrigin.status()).toBe(403);
  expect(await badOrigin.json()).toEqual({ error: "forbidden_origin" });

  const badStart = await page.request.get("/api/spotify/auth/start?origin=https://evil.example");
  expect(badStart.status()).toBe(400);

  const calls = await fakeSpotifyCalls();
  expect(calls).toHaveLength(0);
});
