import { expect, test, type Page, type TestInfo } from "@playwright/test";

import {
  clearPreferences,
  clearSpotify,
  closeDb,
  setPreferences,
  setSpotifyScope,
  type StoredPreferences,
} from "../db";
import {
  connectThroughOAuth,
  LEGACY_SPOTIFY_SCOPES,
  resetFakeSpotify,
  setFakeSpotifyState,
  type FakeSpotifyState,
} from "../spotify";

// Capturas do painel Spotify no Cabine v2 (SPEC-66): três identidades, dois temas, pausado,
// controles ligados, sem volume, sem capa, paisagem, o máximo, os estados sem reprodução e os
// diálogos de playlists e dispositivos da SPEC-40 (`make screenshots`).

async function shot(page: Page, testInfo: TestInfo, state: string, screen = "spotify") {
  await page.screenshot({
    path: `screenshots/${screen}--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

// O mesmo aparelho deitado: 844 × 390 no celular; 667 × 375 (iPhone 8 deitado) no computador.
async function landscape(page: Page, testInfo: TestInfo) {
  await page.setViewportSize(
    testInfo.project.name === "celular" ? { width: 844, height: 390 } : { width: 667, height: 375 },
  );
}

function region(page: Page) {
  return page.getByRole("region", { name: "Spotify" });
}

async function openPanel(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Spotify" }).click();
  // O trilho anima por 300 ms: espera o painel inteiro na janela antes da captura.
  await expect(region(page)).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => document.fonts.ready);
}

// Conecta pelo OAuth falso e, sem o aviso de retorno, reabre o painel. Com `keepNotice`, para o
// relógio da página com o aviso na tela (ele some em 8 s).
async function connected(page: Page, { keepNotice = false } = {}) {
  await openPanel(page);
  if (keepNotice) await page.clock.install();
  await connectThroughOAuth(page, region(page).getByRole("link", { name: "Conectar Spotify" }));
  if (!keepNotice) {
    await openPanel(page);
    return;
  }
  await expect(region(page).getByTestId("spotify-title")).toBeVisible();
  await expect(region(page).getByText("Spotify conectado com sucesso.")).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
}

async function playing(
  page: Page,
  preferences: StoredPreferences = {},
  fake: FakeSpotifyState = {},
) {
  await setPreferences(preferences);
  await setFakeSpotifyState(fake);
  await connected(page);
  await expect(region(page).getByTestId("spotify-title")).toBeVisible();
  // A capa (data: URL) já carregada antes da captura.
  await page.waitForFunction(() =>
    [...document.querySelectorAll("section[aria-label=Spotify] img")].every(
      (image) => (image as HTMLImageElement).complete,
    ),
  );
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

for (const [state, preferences] of [
  ["padrao", {}],
  ["precision", { identity: "precision" }],
  ["ambient", { identity: "ambient" }],
  ["tema-claro", { theme: "light" }],
  ["tema-claro-precision", { theme: "light", identity: "precision" }],
  ["tema-claro-ambient", { theme: "light", identity: "ambient" }],
] as const) {
  test(`spotify ${state}`, async ({ page }, testInfo) => {
    await playing(page, preferences);
    await shot(page, testInfo, state);
  });
}

for (const [state, preferences] of [
  ["paisagem", {}],
  ["paisagem-precision", { identity: "precision" }],
  ["paisagem-ambient", { identity: "ambient" }],
] as const) {
  test(`spotify ${state}`, async ({ page }, testInfo) => {
    await landscape(page, testInfo);
    await playing(page, preferences);
    await shot(page, testInfo, state);
  });
}

test("spotify pausado", async ({ page }, testInfo) => {
  await playing(page, {}, { isPlaying: false });
  await expect(region(page).getByRole("button", { name: "Tocar" })).toBeVisible();
  await shot(page, testInfo, "pausado");
});

test("spotify ligados", async ({ page }, testInfo) => {
  await playing(page, {}, { shuffleState: true, repeatState: "track" });
  await expect(region(page).getByRole("button", { name: "Repetir faixa" })).toBeVisible();
  await shot(page, testInfo, "ligados");
});

test("spotify sem-volume", async ({ page }, testInfo) => {
  await playing(page, {}, { supportsVolume: false, volumePercent: null });
  await expect(region(page).getByText("Volume indisponível")).toBeVisible();
  await shot(page, testInfo, "sem-volume");
});

test("spotify sem-capa", async ({ page }, testInfo) => {
  await playing(page, {}, { albumArt: false });
  await shot(page, testInfo, "sem-capa");
});

// Pior caso (a): título e artistas longos, dispositivo com nome longo, sem volume, falha de
// comando e o aviso de retorno do OAuth, deitado.
test("spotify maximo", async ({ page }, testInfo) => {
  await landscape(page, testInfo);
  await setFakeSpotifyState({
    trackName: "Uma faixa com um título bem comprido que não cabe numa linha só do painel",
    artistNames: ["Artista Número Um", "Artista Número Dois", "Artista Número Três"],
    devices: [
      {
        id: "device-1",
        name: "Caixa de som da sala de estar do apartamento",
        is_restricted: false,
      },
    ],
    supportsVolume: false,
    volumePercent: null,
  });
  await connected(page, { keepNotice: true });
  await setFakeSpotifyState({
    trackName: "Uma faixa com um título bem comprido que não cabe numa linha só do painel",
    artistNames: ["Artista Número Um", "Artista Número Dois", "Artista Número Três"],
    devices: [
      {
        id: "device-1",
        name: "Caixa de som da sala de estar do apartamento",
        is_restricted: false,
      },
    ],
    supportsVolume: false,
    volumePercent: null,
    commandStatus: 502,
  });
  await region(page).getByRole("button", { name: "Próxima faixa" }).click();
  await expect(region(page).getByRole("alert")).toBeVisible();
  await expect(region(page).getByText("Spotify conectado com sucesso.")).toBeVisible();
  await shot(page, testInfo, "maximo");
});

test("spotify desconectado", async ({ page }, testInfo) => {
  await openPanel(page);
  await expect(region(page).getByRole("link", { name: "Conectar Spotify" })).toBeVisible();
  await shot(page, testInfo, "desconectado");
});

test("spotify vazio", async ({ page }, testInfo) => {
  await connected(page);
  await setFakeSpotifyState({ playerStatus: 204 });
  await openPanel(page);
  await expect(region(page).getByRole("link", { name: "Abrir Spotify" })).toBeVisible();
  await shot(page, testInfo, "vazio");
});

test("spotify erro", async ({ page }, testInfo) => {
  await connected(page);
  await setFakeSpotifyState({ playerStatus: 502 });
  await openPanel(page);
  await expect(region(page).getByText("Spotify temporariamente indisponível.")).toBeVisible();
  await shot(page, testInfo, "erro");
});

test("spotify limite", async ({ page }, testInfo) => {
  await connected(page);
  await setFakeSpotifyState({ playerStatus: 429, retryAfter: "2" });
  await openPanel(page);
  await expect(region(page).getByText(/Limite de requisições do Spotify/)).toBeVisible();
  await shot(page, testInfo, "limite");
  // O servidor respeita a espera do Spotify: o próximo teste começa depois dela.
  await page.waitForTimeout(2_500);
});

test("spotify autorizacao-expirada", async ({ page }, testInfo) => {
  await connected(page);
  await setFakeSpotifyState({ playerStatus: 401, tokenStatus: 400 });
  await openPanel(page);
  await expect(region(page).getByRole("link", { name: "Reconectar Spotify" })).toBeVisible();
  await shot(page, testInfo, "autorizacao-expirada");
});

test("spotify sessao-expirada", async ({ page }, testInfo) => {
  await playing(page);
  await page.context().clearCookies();
  await expect(region(page).getByRole("link", { name: "Entrar novamente" })).toBeVisible({
    timeout: 15_000,
  });
  await shot(page, testInfo, "sessao-expirada");
});

async function library(page: Page, title: "Playlists" | "Dispositivos") {
  await region(page).getByRole("button", { name: title, exact: true }).click();
  return page.getByRole("dialog", { name: title });
}

for (const identity of ["precision", "ambient"] as const) {
  test(`spotify-playlists: padrao-${identity}`, async ({ page }, info) => {
    await setPreferences({ identity });
    await connected(page);
    const dialog = await library(page, "Playlists");
    await expect(
      dialog.getByRole("button", { name: "Tocar Minha playlist privada" }),
    ).toBeVisible();
    await shot(page, info, `padrao-${identity}`, "spotify-playlists");
  });

  test(`spotify-dispositivos: padrao-${identity}`, async ({ page }, info) => {
    await setPreferences({ identity });
    await connected(page);
    const dialog = await library(page, "Dispositivos");
    await expect(dialog.getByRole("button", { name: "Transferir para Sala" })).toBeEnabled();
    await shot(page, info, `padrao-${identity}`, "spotify-dispositivos");
  });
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
