import { expect, test, type Page } from "@playwright/test";

import {
  clearPreferences,
  clearSpotify,
  closeDb,
  expireSpotifyAccessToken,
  setPreferences,
  setSpotifyScope,
} from "./db";
import {
  connectThroughOAuth,
  fakeSpotifyCalls,
  holdFakeSpotify,
  releaseFakeSpotify,
  resetFakeSpotify,
  setFakeSpotifyState,
  LEGACY_SPOTIFY_SCOPES,
} from "./spotify";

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
  await connectThroughOAuth(
    page,
    spotifyRegion(page).getByRole("link", { name: "Conectar Spotify" }),
  );

  // O aviso de conexão aparece uma vez, sai da URL e não volta ao recarregar (#116).
  const notice = spotifyRegion(page).getByText("Spotify conectado com sucesso.");
  await expect(notice).toBeVisible();
  await expect(page).toHaveURL(/\/\?panel=spotify$/);
  await page.reload();
  await expect(spotifyRegion(page).getByText("Midnight City")).toBeVisible();
  await expect(notice).toHaveCount(0);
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
  const unauthPlayer = await fetch(`${baseURL}/api/spotify/player`);
  expect(unauthPlayer.status).toBe(401);
  expect(unauthPlayer.headers.get("cache-control")).toContain("no-store");
  expect(await unauthPlayer.json()).toEqual({ error: "unauthorized" });

  for (const oauthPath of ["/api/spotify/auth/start", "/api/spotify/auth/callback"]) {
    const res = await fetch(`${baseURL}${oauthPath}`, { redirect: "manual" });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toMatch(/\/login$/);
    expect(res.headers.get("cache-control")).toContain("no-store");
  }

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

type Rect = { x: number; y: number; width: number; height: number };

function intersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function insideViewport(box: Rect, width: number, height: number) {
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
}

// Com mouse, para as setas da tela entrarem na conferência onde aparecem (viewport larga,
// SPEC-64). Na estreita, não há setas, e o resto da conferência vale igual.
test.describe("geometria com mouse", () => {
  test.use({ hasTouch: false });

  for (const vp of [
    { width: 390, height: 844 },
    { width: 667, height: 375 },
    { width: 1440, height: 900 },
  ]) {
    test(`regressão geométrica e acessibilidade em ${vp.width}×${vp.height} (F01–F04)`, async ({
      page,
    }) => {
      await page.setViewportSize(vp);
      await openSpotifyPanel(page);

      const region = spotifyRegion(page);
      const settingsBox = (await page
        .getByRole("link", { name: "Configurações", exact: true })
        .boundingBox())!;
      const arrowBoxes = await page
        .getByRole("button", { name: /^(Painel anterior|Próximo painel)$/ })
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as Rect));
      // Desde a SPEC-93 não há setas de mouse: o trilho é a navegação.
      expect(arrowBoxes).toHaveLength(0);
      const hitsArrow = (box: Rect) => arrowBoxes.some((arrow) => intersects(box, arrow));
      const dotBoxes = await page
        .getByRole("button", { name: /^Ir para o painel/ })
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as Rect));

      // Estado desconectado: seta < não sobrepõe texto nem botão Conectar Spotify
      const connectBtn = region.getByRole("link", { name: "Conectar Spotify" });
      const connectBox = (await connectBtn.boundingBox())!;
      expect(hitsArrow(connectBox)).toBe(false);
      insideViewport(connectBox, vp.width, vp.height);
      expect(connectBox.width).toBeGreaterThanOrEqual(44);
      expect(connectBox.height).toBeGreaterThanOrEqual(44);

      // Conecta via OAuth -> estado padrao (playing)
      await connectBtn.click();
      await expect(region.getByText("Midnight City")).toBeVisible();

      const noHScroll = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(noHScroll).toBe(true);

      // F01: SourceStatus não colide com Configurações
      const statusBox = (await region.getByRole("status").last().boundingBox())!;
      expect(intersects(statusBox, settingsBox)).toBe(false);
      insideViewport(statusBox, vp.width, vp.height);

      // F04: capa 1:1 visível, sem distorção e sem sobreposição com controles
      const cover = region.getByRole("img", { name: /Capa de Hurry Up/ });
      const coverBox = (await cover.boundingBox())!;
      const natural = await cover.evaluate((img: HTMLImageElement) => ({
        w: img.naturalWidth,
        h: img.naturalHeight,
      }));
      expect(natural.w).toBeGreaterThan(0);
      expect(natural.h).toBeGreaterThan(0);
      expect(Math.abs(coverBox.width - coverBox.height)).toBeLessThanOrEqual(1);
      insideViewport(coverBox, vp.width, vp.height);

      // F02 & F03: todos os controles dentro do viewport, >= 44×44 px, sem colidir com pontos ou setas
      const controlNames = [
        "Aleatório",
        "Faixa anterior",
        "Pausar",
        "Próxima faixa",
        "Repetir desligado",
        "Diminuir volume",
        "Aumentar volume",
      ];
      for (const name of controlNames) {
        const btn = region.getByRole("button", { name });
        const box = (await btn.boundingBox())!;
        insideViewport(box, vp.width, vp.height);
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(hitsArrow(box)).toBe(false);
        expect(intersects(box, coverBox)).toBe(false);
        for (const dot of dotBoxes) {
          expect(intersects(box, dot)).toBe(false);
        }
      }

      // Interação real e foco por teclado
      const plusBtn = region.getByRole("button", { name: "Aumentar volume" });
      await plusBtn.focus();
      await expect(plusBtn).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(region.getByText("68%")).toBeVisible();

      // Estado vazio (204 idle): seta < não sobrepõe botão Abrir Spotify
      await setFakeSpotifyState({ playerStatus: 204 });
      await page.reload();
      const openSpotifyLink = region.getByRole("link", { name: "Abrir Spotify" });
      await expect(openSpotifyLink).toBeVisible();
      const openBox = (await openSpotifyLink.boundingBox())!;
      expect(hitsArrow(openBox)).toBe(false);
      insideViewport(openBox, vp.width, vp.height);

      // Estado erro (502): seta < não sobrepõe Tentar de novo
      await setFakeSpotifyState({ playerStatus: 502 });
      await page.reload();
      const retryBtn = region.getByRole("button", { name: "Tentar de novo" });
      await expect(retryBtn).toBeVisible();
      const retryBox = (await retryBtn.boundingBox())!;
      expect(hitsArrow(retryBox)).toBe(false);
      insideViewport(retryBox, vp.width, vp.height);
    });
  }
});

test("estados ativos de aleatório/repetir e aviso de volume indisponível", async ({ page }) => {
  await setFakeSpotifyState({
    isPlaying: true,
    shuffleState: false,
    repeatState: "off",
    supportsVolume: false,
    volumePercent: null,
  });

  await openSpotifyPanel(page);
  await connectThroughOAuth(
    page,
    spotifyRegion(page).getByRole("link", { name: "Conectar Spotify" }),
  );
  const region = spotifyRegion(page);

  await expect(region.getByText("Volume indisponível")).toBeVisible();

  const shuffleBtn = region.getByRole("button", { name: "Aleatório" });
  await expect(shuffleBtn).toHaveAttribute("aria-pressed", "false");
  await shuffleBtn.click();
  await expect(shuffleBtn).toHaveAttribute("aria-pressed", "true");

  const repeatOffBtn = region.getByRole("button", { name: "Repetir desligado" });
  await expect(repeatOffBtn).toHaveAttribute("aria-pressed", "false");
  await repeatOffBtn.click();
  const repeatContextBtn = region.getByRole("button", { name: "Repetir tudo" });
  await expect(repeatContextBtn).toHaveAttribute("aria-pressed", "true");
  await repeatContextBtn.click();
  const repeatTrackBtn = region.getByRole("button", { name: "Repetir faixa" });
  await expect(repeatTrackBtn).toHaveAttribute("aria-pressed", "true");
});

test("replay no callback OAuth redireciona com expired sem chamar /api/token (CA2, CA9)", async ({
  page,
}) => {
  await openSpotifyPanel(page);
  await connectThroughOAuth(
    page,
    spotifyRegion(page).getByRole("link", { name: "Conectar Spotify" }),
  );

  const callsBefore = await fakeSpotifyCalls();
  const tokenCallsBefore = callsBefore.filter((c) => c.path === "/api/token").length;
  expect(tokenCallsBefore).toBe(1);

  const replayRes = await page.request.get("/api/spotify/auth/callback?code=fake&state=replayed", {
    maxRedirects: 0,
  });
  expect(replayRes.status()).toBe(302);
  expect(replayRes.headers()["location"]).toContain("spotify=expired");
  expect(replayRes.headers()["cache-control"]).toContain("no-store");

  const callsAfter = await fakeSpotifyCalls();
  expect(callsAfter.filter((c) => c.path === "/api/token")).toHaveLength(1);
});

test("aba oculta suspende polling do painel Spotify (CA8, CA9)", async ({ page }) => {
  await openSpotifyPanel(page);
  await spotifyRegion(page).getByRole("link", { name: "Conectar Spotify" }).click();
  await expect(spotifyRegion(page).getByText("Midnight City")).toBeVisible();

  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });

  const callsAtHide = (await fakeSpotifyCalls()).filter((c) => c.path === "/v1/me/player").length;
  await page.waitForTimeout(5500);
  const callsAfterHide = (await fakeSpotifyCalls()).filter(
    (c) => c.path === "/v1/me/player",
  ).length;
  expect(callsAfterHide).toBe(callsAtHide);
});

test("429 bloqueia comandos subsequentes e next com erro não repete automaticamente (CA6, CA7, CA9)", async ({
  page,
}) => {
  await openSpotifyPanel(page);
  await spotifyRegion(page).getByRole("link", { name: "Conectar Spotify" }).click();
  await expect(spotifyRegion(page).getByText("Midnight City")).toBeVisible();

  await setFakeSpotifyState({ commandStatus: 502 });
  await spotifyRegion(page).getByRole("button", { name: "Próxima faixa" }).click();
  await expect(spotifyRegion(page).getByRole("alert")).toBeVisible();

  const callsAfterError = await fakeSpotifyCalls();
  expect(callsAfterError.filter((c) => c.path === "/v1/me/player/next")).toHaveLength(1);

  await setFakeSpotifyState({ playerStatus: 429, retryAfter: "2", commandStatus: 204 });
  await page.reload();
  await page.getByRole("button", { name: "Ir para o painel Spotify" }).click();
  await expect(spotifyRegion(page).getByText(/aguarde/i)).toBeVisible();

  const callsBeforeBlocked = await fakeSpotifyCalls();
  const blockedCmd = await page.request.post("/api/spotify/player/command", {
    headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:3100" },
    data: { action: "next" },
  });
  expect(blockedCmd.status()).toBe(429);
  expect(blockedCmd.headers()["retry-after"]).toBeTruthy();
  const callsAfterBlocked = await fakeSpotifyCalls();
  expect(callsAfterBlocked).toHaveLength(callsBeforeBlocked.length);
  await page.waitForTimeout(2100);
});

// Catálogo e Spotify Connect (SPEC-40).
const playlistPath = "/v1/me/playlists";
const devicePath = "/v1/me/player/devices";
const playPath = "/v1/me/player/play";
const transferPath = "/v1/me/player";

async function connectSpotify(page: Page) {
  await openSpotifyPanel(page);
  await connectThroughOAuth(
    page,
    spotifyRegion(page).getByRole("link", { name: "Conectar Spotify" }),
  );
  await expect(spotifyRegion(page).getByRole("button", { name: "Playlists" })).toBeVisible();
}

async function openLibrary(page: Page, name: "Playlists" | "Dispositivos") {
  await spotifyRegion(page).getByRole("button", { name, exact: true }).click();
  const dialog = page.getByRole("dialog", { name });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function callsTo(path: string, method = "GET") {
  return (await fakeSpotifyCalls()).filter((call) => call.path === path && call.method === method);
}

test("SPEC-40 CA1/CA8: listas paginadas, repetição de uma página e lista vazia", async ({
  page,
}) => {
  const first = { id: "PrivateMix1", name: "Minha playlist privada" };
  const other = { id: "OtherMix2", name: "Outra playlist" };
  const last = { id: "LastMix3", name: "Última playlist" };
  const continuation = "https://example.invalid/untrusted";
  await setFakeSpotifyState({
    playlists: { 0: { items: [first], next: continuation }, 20: { status: 502 } },
  });
  await connectSpotify(page);
  expect(await callsTo(playlistPath)).toHaveLength(0);
  const dialog = await openLibrary(page, "Playlists");

  await expect(
    dialog.getByRole("link", { name: "Abrir Minha playlist privada no Spotify" }),
  ).toHaveAttribute("href", "https://open.spotify.com/playlist/PrivateMix1");
  await expect(dialog.locator("svg")).toBeVisible();
  await expect.poll(() => callsTo(playlistPath)).toHaveLength(1);

  await dialog.getByRole("button", { name: "Carregar mais" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Spotify temporariamente indisponível.");
  await expect(dialog.getByText(first.name)).toBeVisible();
  await setFakeSpotifyState({
    playlists: {
      20: { items: [first, other], next: continuation },
      40: { items: [], next: continuation },
      60: { items: [last] },
    },
  });
  await dialog.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(dialog.getByRole("listitem")).toHaveText([
    /Minha playlist privada/,
    /Outra playlist/,
  ]);
  await dialog.getByRole("button", { name: "Carregar mais" }).click();
  await expect.poll(() => callsTo(playlistPath)).toHaveLength(4);
  await expect(dialog.getByRole("listitem")).toHaveCount(2);
  await dialog.getByRole("button", { name: "Carregar mais" }).click();
  await expect(dialog.getByText(last.name)).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Carregar mais" })).toHaveCount(0);
  expect(
    (await callsTo(playlistPath)).map((call) => new URLSearchParams(call.query).get("offset")),
  ).toEqual(["0", "20", "20", "40", "60"]);

  await dialog.getByRole("button", { name: "Fechar" }).click();
  await setFakeSpotifyState({ playlists: {} });
  await openLibrary(page, "Playlists");
  await expect(dialog.getByRole("status")).toHaveText("Nenhuma playlist encontrada.");
});

test("SPEC-40 CA2: toca diretamente no ativo ou no destino escolhido e cancela sem enviar", async ({
  page,
}) => {
  await connectSpotify(page);
  let dialog = await openLibrary(page, "Playlists");
  await dialog.getByRole("button", { name: "Tocar Minha playlist privada" }).click();
  await expect(dialog).toHaveCount(0);
  expect(await callsTo(playPath, "PUT")).toEqual([
    expect.objectContaining({
      query: "?device_id=device-1",
      body: { context_uri: "spotify:playlist:PrivateMix1" },
    }),
  ]);

  await setFakeSpotifyState({ playerStatus: 204 });
  await page.reload();
  await expect(spotifyRegion(page).getByRole("link", { name: "Abrir Spotify" })).toBeVisible();
  dialog = await openLibrary(page, "Playlists");
  await dialog.getByRole("button", { name: "Tocar Minha playlist privada" }).click();
  const selector = page.getByRole("dialog", { name: "Escolher dispositivo" });
  await expect(selector.getByRole("button", { name: "Tocar em Mesa" })).toBeEnabled();
  await selector.getByRole("button", { name: "Voltar" }).click();
  await expect(dialog.getByRole("button", { name: "Tocar Minha playlist privada" })).toBeVisible();
  expect(await callsTo(playPath, "PUT")).toHaveLength(1);
  await dialog.getByRole("button", { name: "Tocar Minha playlist privada" }).click();
  await selector.getByRole("button", { name: "Tocar em Sala" }).click();
  await expect(selector).toHaveCount(0);
  expect(await callsTo(playPath, "PUT")).toHaveLength(2);
  expect((await callsTo(playPath, "PUT")).at(-1)).toMatchObject({
    query: "?device_id=device-2",
    body: { context_uri: "spotify:playlist:PrivateMix1" },
  });
  expect(await callsTo(transferPath, "PUT")).toHaveLength(0);
});

for (const isPlaying of [true, false]) {
  test(`SPEC-40 CA3: transferência confirmada com música ${isPlaying ? "tocando" : "pausada"}`, async ({
    page,
  }) => {
    await setFakeSpotifyState({ isPlaying, delayActiveDevice: true });
    await connectSpotify(page);
    const dialog = await openLibrary(page, "Dispositivos");
    await expect(dialog.getByText("Ativo", { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Transferir para Mesa" })).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Transferir para Convidado" })).toBeDisabled();
    await expect(
      dialog.getByRole("button", { name: "Transferir para Sem identificação" }),
    ).toBeDisabled();
    await dialog.getByRole("button", { name: "Transferir para Sala" }).click();
    await expect(dialog.getByText("Aguardando confirmação do dispositivo.")).toBeVisible();
    await expect.poll(() => callsTo(devicePath)).toHaveLength(2);
    await expect(dialog.getByRole("button", { name: "Transferir para Mesa" })).toBeDisabled();
    expect(await callsTo(transferPath, "PUT")).toEqual([
      expect.objectContaining({
        body: { device_ids: ["device-2"], play: false },
      }),
    ]);

    await setFakeSpotifyState({ isPlaying, activeDeviceId: "device-2" });
    await dialog.getByRole("button", { name: "Atualizar dispositivos" }).click();
    await expect(dialog.getByText("Reprodução transferida.")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Transferir para Sala" })).toBeDisabled();
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await expect(
      spotifyRegion(page).getByRole("button", {
        name: isPlaying ? "Pausar" : "Tocar",
        exact: true,
      }),
    ).toBeEnabled();

    await setFakeSpotifyState({ devices: [] });
    await openLibrary(page, "Dispositivos");
    await expect(dialog.getByRole("status")).toHaveText(/Abra o Spotify em um aparelho disponível/);
  });
}

test("SPEC-40 CA4: reconexão parcial, omitida ou recusada preserva o Spotify antigo", async ({
  page,
}) => {
  await connectSpotify(page);
  await setSpotifyScope(LEGACY_SPOTIFY_SCOPES);
  for (const [state, notice] of [
    [{ tokenScope: LEGACY_SPOTIFY_SCOPES }, "scope_required"],
    [{ tokenScope: null }, "scope_required"],
    [{ authorizeOutcome: "deny" }, "cancelled"],
  ] as const) {
    await setFakeSpotifyState(state);
    const dialog = await openLibrary(page, "Playlists");
    const reconnect = dialog.getByRole("link", { name: "Reconectar Spotify" });
    await expect(reconnect).toBeVisible();
    await reconnect.click();
    await expect(page).toHaveURL(new RegExp(`spotify=${notice}`));
    await expect(spotifyRegion(page).getByRole("button", { name: "Pausar" })).toBeEnabled();
    const devices = await openLibrary(page, "Dispositivos");
    await expect(devices.getByRole("button", { name: "Transferir para Sala" })).toBeEnabled();
    await devices.getByRole("button", { name: "Fechar" }).click();
  }
  expect(await callsTo(playlistPath)).toHaveLength(0);

  await setFakeSpotifyState({});
  const dialog = await openLibrary(page, "Playlists");
  await connectThroughOAuth(page, dialog.getByRole("link", { name: "Reconectar Spotify" }));
  expect(await callsTo(playlistPath)).toHaveLength(0);
  await openLibrary(page, "Playlists");
  await expect(dialog.getByText("Minha playlist privada")).toBeVisible();
  const authorizations = await callsTo("/authorize");
  expect(new URLSearchParams(authorizations.at(-1)?.query).get("scope")).toContain(
    "playlist-read-private",
  );
});

test("SPEC-40 CA5/CA6/CA8: sessão, origem, entradas inválidas, bytes e limites de offset", async ({
  page,
  baseURL,
}) => {
  const paths = [
    "/api/spotify/playlists",
    "/api/spotify/player/devices",
    "/api/spotify/player/command",
  ];
  for (const [index, path] of paths.entries()) {
    const response = await fetch(`${baseURL}${path}`, index === 2 ? { method: "POST" } : undefined);
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toEqual({ error: "unauthorized" });
  }
  expect(await fakeSpotifyCalls()).toHaveLength(0);
  await connectSpotify(page);
  const headers = { "Content-Type": "application/json", Origin: baseURL ?? "" };
  const body = JSON.stringify({ action: "transfer_playback", deviceId: "device-2" });
  const invalidOrigin = await page.request.post(paths[2], {
    data: body,
    headers: { ...headers, Origin: "https://invalid.example" },
  });
  expect(invalidOrigin.status()).toBe(403);
  for (const data of [
    "",
    "{}",
    '{"action":"transfer_playback","deviceId":""}',
    '{"action":"transfer_playback","deviceId":" abc"}',
    '{"action":"play_playlist","playlistId":"bad/id","deviceId":"good"}',
    body.padEnd(1025),
  ]) {
    const response = await page.request.post(paths[2], { data, headers });
    expect(response.status()).toBe(400);
  }
  expect(await callsTo(transferPath, "PUT")).toHaveLength(0);
  expect((await page.request.post(paths[2], { data: body.padEnd(1024), headers })).status()).toBe(
    200,
  );

  for (const query of [
    "offset=-1",
    "offset=100001",
    "offset=",
    "offset=1.5",
    "offset=0&offset=20",
  ]) {
    expect((await page.request.get(`${paths[0]}?${query}`)).status()).toBe(400);
  }
  expect(await callsTo(playlistPath)).toHaveLength(0);
  expect((await page.request.get(paths[0])).status()).toBe(200);
  expect((await page.request.get(`${paths[0]}?offset=100000`)).status()).toBe(200);
  expect((await callsTo(playlistPath)).map((call) => call.query)).toEqual([
    "?limit=20&offset=0",
    "?limit=20&offset=100000",
  ]);
});

test("SPEC-40 CA5/CA7: trava compartilhada e recuperação de destino indisponível", async ({
  page,
}) => {
  await connectSpotify(page);
  const underlying = await spotifyRegion(page)
    .getByRole("button", { name: "Próxima faixa" })
    .elementHandle();
  const dialog = await openLibrary(page, "Playlists");
  const play = dialog.getByRole("button", { name: "Tocar Minha playlist privada" });
  await expect(play).toBeEnabled();

  await setFakeSpotifyState({ commandStatus: 404 });
  await holdFakeSpotify(playPath);
  try {
    await play.evaluate((button, other) => {
      (button as HTMLButtonElement).click();
      (other as HTMLButtonElement).click();
      (button as HTMLButtonElement).click();
    }, underlying);
    await expect.poll(() => callsTo(playPath, "PUT")).toHaveLength(1);
    expect(await callsTo("/v1/me/player/next", "POST")).toHaveLength(0);
    await expect(play).toBeDisabled();
  } finally {
    await releaseFakeSpotify(playPath);
  }
  await expect(dialog.getByRole("alert")).toHaveText("Playlist ou dispositivo indisponível.");
  await expect(dialog.getByRole("button", { name: "Atualizar playlists" })).toBeEnabled();
  await setFakeSpotifyState({});
  await dialog.getByRole("button", { name: "Atualizar playlists" }).click();
  await expect(play).toBeEnabled();
  expect(await callsTo(playPath, "PUT")).toHaveLength(1);

  await dialog.getByRole("button", { name: "Fechar" }).click();
  await setFakeSpotifyState({ devicesStatus: 403 });
  const devices = await openLibrary(page, "Dispositivos");
  await expect(devices.getByRole("alert")).toHaveText(/Conta ou dispositivo restrito/);
  await setFakeSpotifyState({ devicesStatus: 401, tokenStatus: 400 });
  await devices.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(devices.getByRole("link", { name: "Reconectar Spotify" })).toBeVisible();
});

test("SPEC-40 CA10: encerra listas e descarta a resposta ao ocultar a aba ou trocar de painel", async ({
  page,
}) => {
  await connectSpotify(page);
  for (const change of ["hide", "panel"]) {
    await holdFakeSpotify(playlistPath);
    try {
      const prior = (await callsTo(playlistPath)).length;
      const dialog = await openLibrary(page, "Playlists");
      await expect(dialog.getByRole("status")).toHaveText("Carregando playlists…");
      await expect.poll(() => callsTo(playlistPath)).toHaveLength(prior + 1);
      await page.evaluate((mode) => {
        if (mode === "hide") {
          Object.defineProperty(document, "visibilityState", {
            value: "hidden",
            configurable: true,
          });
          document.dispatchEvent(new Event("visibilitychange"));
        } else {
          document
            .querySelector<HTMLButtonElement>(
              'button[aria-label^="Ir para o painel Produtividade"]',
            )
            ?.click();
        }
      }, change);
      await expect(dialog).toHaveCount(0);
      await releaseFakeSpotify(playlistPath);
      if (change === "hide") {
        await page.evaluate(() => {
          Reflect.deleteProperty(document, "visibilityState");
          document.dispatchEvent(new Event("visibilitychange"));
        });
      }
      await expect(dialog).toHaveCount(0);
      expect(await callsTo(playlistPath)).toHaveLength(prior + 1);
    } finally {
      await releaseFakeSpotify(playlistPath);
    }
  }
});

for (const viewport of [
  { width: 667, height: 375 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`SPEC-40 CA11: geometria e foco em ${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await connectSpotify(page);
    for (const name of ["Playlists", "Dispositivos"] as const) {
      const dialog = await openLibrary(page, name);
      await expect(dialog.locator("li").first()).toBeVisible();
      insideViewport((await dialog.boundingBox())!, viewport.width, viewport.height);
      const controls = dialog.getByRole("button").or(dialog.getByRole("link"));
      for (const control of await controls.all()) {
        const bounds = await control.boundingBox();
        expect(bounds?.width).toBeGreaterThanOrEqual(44);
        expect(bounds?.height).toBeGreaterThanOrEqual(44);
      }
      await page.keyboard.press("ArrowLeft");
      await expect(dialog).toBeVisible();
      for (let step = 0; step < 8; step += 1) {
        await page.keyboard.press("Tab");
        expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
      }
      await page.keyboard.press("Shift+Tab");
      expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(spotifyRegion(page).getByRole("button", { name, exact: true })).toBeFocused();
    }
  });
}

test("SPEC-40 CA9: 429 de playlists bloqueia as demais chamadas sem reenvio", async ({
  page,
  baseURL,
}) => {
  await connectSpotify(page);
  await setFakeSpotifyState({ playlists: { 0: { status: 429 } }, retryAfter: "2" });
  const dialog = await openLibrary(page, "Playlists");
  await expect(dialog.getByRole("alert")).toHaveText(/Aguarde 2 s/);
  const responses = await Promise.all([
    page.request.get("/api/spotify/player/devices"),
    page.request.post("/api/spotify/player/command", {
      data: { action: "transfer_playback", deviceId: "device-2" },
      headers: { Origin: baseURL ?? "" },
    }),
  ]);
  for (const response of responses) {
    expect(response.status()).toBe(429);
    expect(response.headers()["retry-after"]).toBeTruthy();
  }
  expect(await callsTo(devicePath)).toHaveLength(0);
  expect(await callsTo(transferPath, "PUT")).toHaveLength(0);
  await setFakeSpotifyState({});
  await expect
    .poll(async () => (await page.request.get("/api/spotify/player/devices")).status())
    .toBe(200);
});

test("SPEC-40 CA2: retrato obsoleto com ID pede escolha, e fechar não toca", async ({ page }) => {
  await page.clock.install();
  await connectSpotify(page);
  const held = Promise.withResolvers<void>();
  await page.route("**/api/spotify/player", async (route) => {
    await held.promise;
    await route.continue().catch(() => {});
  });
  try {
    await page.clock.fastForward(31_000);
    await expect(spotifyRegion(page).getByText("Midnight City")).toBeVisible();
    await expect(spotifyRegion(page).getByText(/Desatualizado/)).toBeVisible();
    const dialog = await openLibrary(page, "Playlists");
    await dialog.getByRole("button", { name: "Tocar Minha playlist privada" }).click();
    const selector = page.getByRole("dialog", { name: "Escolher dispositivo" });
    await expect(selector.getByRole("button", { name: "Tocar em Sala" })).toBeEnabled();
    await selector.getByRole("button", { name: "Fechar" }).click();
    await expect(selector).toHaveCount(0);
    expect(await callsTo(playPath, "PUT")).toHaveLength(0);
  } finally {
    held.resolve();
  }
});

test("SPEC-40 CA5: a perda da sessão do Skopia oferece login", async ({ page }) => {
  await connectSpotify(page);
  await page.context().clearCookies();
  await spotifyRegion(page).getByRole("button", { name: "Próxima faixa" }).click();
  const login = spotifyRegion(page).getByRole("link", { name: "Entrar novamente", exact: true });
  await expect(login).toHaveAttribute("href", "/login");
  expect(await callsTo("/v1/me/player/next", "POST")).toHaveLength(0);
});

test("SPEC-40 CA5: a reconexão continua visível após polling confirmar a desconexão", async ({
  page,
}) => {
  await page.clock.install();
  await connectSpotify(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await setFakeSpotifyState({ devicesStatus: 401, tokenStatus: 400 });
  const dialog = await openLibrary(page, "Dispositivos");
  await expect(dialog.getByRole("link", { name: "Reconectar Spotify" })).toBeVisible();
  const readsBeforeClose = (await callsTo(transferPath)).length;
  await dialog.getByRole("button", { name: "Fechar" }).click();
  const region = spotifyRegion(page);
  await expect(region.getByRole("link", { name: "Reconectar Spotify" })).toBeVisible();
  await expect(region.getByRole("status").last()).toHaveText("Sem autorização");
  await expect(region.getByRole("button", { name: "Próxima faixa" })).toHaveCount(0);
  expect(await callsTo(transferPath)).toHaveLength(readsBeforeClose);

  const disconnected = page.waitForResponse(
    async (response) =>
      response.url().endsWith("/api/spotify/player") &&
      response.status() === 200 &&
      (await response.json()).status === "disconnected",
  );
  await page.clock.fastForward(5000);
  await disconnected;
  await expect(region.getByRole("link", { name: "Reconectar Spotify" })).toBeVisible();
});

test("SPEC-40 CA7: resposta truncada após o envio mantém o efeito sem confirmação", async ({
  page,
}) => {
  await connectSpotify(page);
  await page.route("**/api/spotify/player/command", async (route) => {
    const server = await route.fetch();
    expect(server.status()).toBe(200);
    await route.fulfill({ response: server, body: "{" });
  });
  const dialog = await openLibrary(page, "Playlists");
  await dialog.getByRole("button", { name: "Tocar Minha playlist privada" }).click();
  await expect(dialog.getByRole("alert")).toHaveText(/Não foi possível confirmar o comando/);
  expect(await callsTo(playPath, "PUT")).toHaveLength(1);
  await expect(dialog.getByRole("button", { name: "Atualizar playlists" })).toBeEnabled();
});

test("SPEC-40 CA7: transferências com falha mantêm a lista e não repetem o comando", async ({
  page,
}) => {
  await connectSpotify(page);
  const dialog = await openLibrary(page, "Dispositivos");
  const transfer = dialog.getByRole("button", { name: "Transferir para Sala" });
  for (const [index, status] of [404, 403, 502, 429].entries()) {
    await setFakeSpotifyState({ commandStatus: status, retryAfter: "1" });
    await transfer.click();
    const expected = {
      404: /Dispositivo indisponível/,
      403: /Conta ou dispositivo restrito/,
      502: /temporariamente indisponível/,
      429: /Aguarde 1 s/,
    }[status];
    await expect(dialog.getByRole("alert")).toHaveText(expected!);
    expect(await callsTo(transferPath, "PUT")).toHaveLength(index + 1);
    await setFakeSpotifyState({});
    if (status === 429) {
      await expect
        .poll(async () => (await page.request.get("/api/spotify/player/devices")).status())
        .toBe(200);
    }
    await dialog.getByRole("button", { name: "Atualizar dispositivos" }).click();
    await expect(transfer).toBeEnabled();
  }
});

test("SPEC-40 CA7: timeout de reprodução mantém o diálogo e envia uma vez", async ({ page }) => {
  await connectSpotify(page);
  const dialog = await openLibrary(page, "Playlists");
  await holdFakeSpotify(playPath);
  try {
    await dialog.getByRole("button", { name: "Tocar Minha playlist privada" }).click();
    await expect(dialog.getByRole("alert")).toHaveText(/temporariamente indisponível/, {
      timeout: 8000,
    });
    expect(await callsTo(playPath, "PUT")).toHaveLength(1);
    await expect(dialog.getByRole("button", { name: "Atualizar playlists" })).toBeEnabled();
  } finally {
    await releaseFakeSpotify(playPath);
  }
});

test("SPEC-40 CA9: renovação 429 preserva retrato, exibe espera e bloqueia novas chamadas", async ({
  page,
}) => {
  await page.clock.install();
  await connectSpotify(page);
  await expireSpotifyAccessToken();
  await setFakeSpotifyState({ tokenStatus: 429, retryAfter: "2" });
  await page.clock.fastForward(5000);
  const region = spotifyRegion(page);
  await expect(region.getByText("Midnight City")).toBeVisible();
  await expect(
    region.getByText(/Limite de requisições do Spotify atingido. Aguarde 2 s./),
  ).toBeVisible();
  expect(await callsTo("/api/token", "POST")).toHaveLength(2);
  const before = (await callsTo(transferPath)).length;
  await region.getByRole("button", { name: "Tentar de novo" }).click();
  expect((await page.request.get("/api/spotify/playlists")).status()).toBe(429);
  expect(await callsTo("/api/token", "POST")).toHaveLength(2);
  expect(await callsTo(transferPath)).toHaveLength(before);

  await setFakeSpotifyState({});
  await expect
    .poll(async () => (await page.request.get("/api/spotify/player/devices")).status())
    .toBe(200);
  await region.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(region.getByText(/Limite de requisições do Spotify/)).toHaveCount(0);
});

test("SPEC-40 CA10: modo noturno fecha a lista com resposta em voo", async ({ page }) => {
  const nightBoundary = await page.evaluate(() => new Date(2026, 0, 15, 21, 59, 40).getTime());
  await page.clock.install({ time: nightBoundary });
  await setPreferences({ nightMode: { enabled: true, start: "22:00", end: "06:00" } });
  await connectSpotify(page);
  await holdFakeSpotify(playlistPath);
  try {
    const dialog = await openLibrary(page, "Playlists");
    await expect.poll(() => callsTo(playlistPath)).toHaveLength(1);
    await page.clock.fastForward(25_000);
    await expect(page.getByRole("region", { name: "Modo noturno" })).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await releaseFakeSpotify(playlistPath);
    expect(await callsTo(playlistPath)).toHaveLength(1);
  } finally {
    await releaseFakeSpotify(playlistPath);
  }
});

test("SPEC-40 CA11: lista longa respeita bordas seguras assimétricas e isola gestos", async ({
  page,
}) => {
  await setFakeSpotifyState({
    playlists: {
      0: {
        items: Array.from({ length: 15 }, (_, index) => ({
          id: `Mix${index}`,
          name: `Playlist ${index}`,
        })),
      },
    },
  });
  await connectSpotify(page);
  const dialog = await openLibrary(page, "Playlists");
  await expect(dialog.getByText("Playlist 0", { exact: true })).toBeVisible();
  const result = await dialog.evaluate((node) => {
    node.style.setProperty("--dialog-top", "12px");
    node.style.setProperty("--dialog-bottom", "43px");
    node.style.setProperty("--dialog-left", "21px");
    node.style.setProperty("--dialog-right", "12px");
    const { left, right, top, bottom } = node.getBoundingClientRect();
    const touch = (clientX: number) =>
      new Touch({ identifier: 0, target: node, clientX, clientY: 110 });
    node.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [touch(110)] }));
    node.dispatchEvent(new TouchEvent("touchend", { bubbles: true, changedTouches: [touch(290)] }));
    return { left, top, right: innerWidth - right, bottom: innerHeight - bottom };
  });
  expect(result.left).toBeGreaterThanOrEqual(21);
  expect(result.right).toBeGreaterThanOrEqual(12);
  expect(result.top).toBeGreaterThanOrEqual(12);
  expect(result.bottom).toBeGreaterThanOrEqual(43);
  await expect(dialog).toBeVisible();
});
