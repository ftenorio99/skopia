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
    const settingsBox = (await page.getByRole("link", { name: "Configurações" }).boundingBox())!;
    const prevArrowBox = (await page
      .getByRole("button", { name: "Painel anterior" })
      .boundingBox())!;
    const dotBoxes = await page
      .getByRole("button", { name: /^Ir para o painel/ })
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as Rect));

    // Estado desconectado: seta < não sobrepõe texto nem botão Conectar Spotify
    const connectBtn = region.getByRole("link", { name: "Conectar Spotify" });
    const connectBox = (await connectBtn.boundingBox())!;
    expect(intersects(connectBox, prevArrowBox)).toBe(false);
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
      expect(intersects(box, prevArrowBox)).toBe(false);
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
    expect(intersects(openBox, prevArrowBox)).toBe(false);
    insideViewport(openBox, vp.width, vp.height);

    // Estado erro (502): seta < não sobrepõe Tentar de novo
    await setFakeSpotifyState({ playerStatus: 502 });
    await page.reload();
    const retryBtn = region.getByRole("button", { name: "Tentar de novo" });
    await expect(retryBtn).toBeVisible();
    const retryBox = (await retryBtn.boundingBox())!;
    expect(intersects(retryBox, prevArrowBox)).toBe(false);
    insideViewport(retryBox, vp.width, vp.height);
  });
}

test("estados ativos de aleatório/repetir e aviso de volume indisponível", async ({ page }) => {
  await setFakeSpotifyState({
    isPlaying: true,
    shuffleState: false,
    repeatState: "off",
    supportsVolume: false,
    volumePercent: null,
  });

  await openSpotifyPanel(page);
  await spotifyRegion(page).getByRole("link", { name: "Conectar Spotify" }).click();
  await expect(page).toHaveURL(/\/\?panel=spotify&spotify=connected/);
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
  await spotifyRegion(page).getByRole("link", { name: "Conectar Spotify" }).click();
  await expect(page).toHaveURL(/\/\?panel=spotify&spotify=connected/);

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
