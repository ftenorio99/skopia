import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { clearPreferences, clearSpotify, closeDb, setSpotifyScope } from "../db";
import { LEGACY_SPOTIFY_SCOPES, resetFakeSpotify, setFakeSpotifyState } from "../spotify";

// Capturas da tela `spotify` da SPEC-39 (`make screenshots`).

async function shot(page: Page, testInfo: TestInfo, state: string, screen = "spotify") {
  await page.screenshot({
    path: `screenshots/${screen}--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

function region(page: Page) {
  return page.getByRole("region", { name: "Spotify" });
}

async function openPanel(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Spotify" }).click();
  await expect(region(page)).toBeInViewport({ ratio: 1 });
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

test("desconectado", async ({ page }, testInfo) => {
  await openPanel(page);
  await expect(region(page).getByRole("link", { name: "Conectar Spotify" })).toBeVisible();
  await shot(page, testInfo, "desconectado");
});

test("padrao", async ({ page }, testInfo) => {
  await openPanel(page);
  await region(page).getByRole("link", { name: "Conectar Spotify" }).click();
  await expect(region(page).getByText("Midnight City")).toBeVisible();
  await shot(page, testInfo, "padrao");
});

test("vazio", async ({ page }, testInfo) => {
  await openPanel(page);
  await region(page).getByRole("link", { name: "Conectar Spotify" }).click();
  await setFakeSpotifyState({ playerStatus: 204 });
  await page.reload();
  await page.getByRole("button", { name: "Ir para o painel Spotify" }).click();
  await expect(region(page).getByRole("link", { name: "Abrir Spotify" })).toBeVisible();
  await shot(page, testInfo, "vazio");
});

test("erro", async ({ page }, testInfo) => {
  await openPanel(page);
  await region(page).getByRole("link", { name: "Conectar Spotify" }).click();
  await setFakeSpotifyState({ playerStatus: 502 });
  await page.reload();
  await page.getByRole("button", { name: "Ir para o painel Spotify" }).click();
  await expect(region(page).getByText("Spotify temporariamente indisponível.")).toBeVisible();
  await shot(page, testInfo, "erro");
});

async function connected(page: Page) {
  await openPanel(page);
  await region(page).getByRole("link", { name: "Conectar Spotify" }).click();
  await expect(page).toHaveURL(/spotify=connected/);
}

async function library(page: Page, title: "Playlists" | "Dispositivos") {
  await region(page).getByRole("button", { name: title, exact: true }).click();
  return page.getByRole("dialog", { name: title });
}

// Capturas dos diálogos da SPEC-40 nos dois projetos de telas.
test("spotify-playlists: padrao", async ({ page }, info) => {
  await connected(page);
  const dialog = await library(page, "Playlists");
  await expect(dialog.getByRole("button", { name: "Tocar Minha playlist privada" })).toBeVisible();
  await shot(page, info, "padrao", "spotify-playlists");
});

test("spotify-playlists: escolher-destino", async ({ page }, info) => {
  await setFakeSpotifyState({ playerStatus: 204 });
  await connected(page);
  const dialog = await library(page, "Playlists");
  await dialog.getByRole("button", { name: "Tocar Minha playlist privada" }).click();
  const selector = page.getByRole("dialog", { name: "Escolher dispositivo" });
  await expect(selector.getByRole("button", { name: "Tocar em Sala" })).toBeEnabled();
  await shot(page, info, "escolher-destino", "spotify-playlists");
});

test("spotify-playlists: vazio", async ({ page }, info) => {
  await setFakeSpotifyState({ playlists: {} });
  await connected(page);
  const dialog = await library(page, "Playlists");
  await expect(dialog.getByText("Nenhuma playlist encontrada.")).toBeVisible();
  await shot(page, info, "vazio", "spotify-playlists");
});

test("spotify-playlists: permissao", async ({ page }, info) => {
  await connected(page);
  await setSpotifyScope(LEGACY_SPOTIFY_SCOPES);
  const dialog = await library(page, "Playlists");
  await expect(dialog.getByRole("link", { name: "Reconectar Spotify" })).toBeVisible();
  await shot(page, info, "permissao", "spotify-playlists");
});

test("spotify-playlists: erro", async ({ page }, info) => {
  await setFakeSpotifyState({ playlists: { 0: { status: 502 } } });
  await connected(page);
  const dialog = await library(page, "Playlists");
  await expect(dialog.getByRole("alert")).toHaveText("Spotify temporariamente indisponível.");
  await shot(page, info, "erro", "spotify-playlists");
});

test("spotify-dispositivos: padrao", async ({ page }, info) => {
  await connected(page);
  const dialog = await library(page, "Dispositivos");
  await expect(dialog.getByRole("button", { name: "Transferir para Sala" })).toBeEnabled();
  await shot(page, info, "padrao", "spotify-dispositivos");
});

test("spotify-dispositivos: vazio", async ({ page }, info) => {
  await setFakeSpotifyState({ devices: [] });
  await connected(page);
  const dialog = await library(page, "Dispositivos");
  await expect(dialog.getByText(/Abra o Spotify em um aparelho disponível/)).toBeVisible();
  await shot(page, info, "vazio", "spotify-dispositivos");
});

test("spotify-dispositivos: erro", async ({ page }, info) => {
  await setFakeSpotifyState({ devicesStatus: 502 });
  await connected(page);
  const dialog = await library(page, "Dispositivos");
  await expect(dialog.getByRole("alert")).toHaveText("Spotify temporariamente indisponível.");
  await shot(page, info, "erro", "spotify-dispositivos");
});
