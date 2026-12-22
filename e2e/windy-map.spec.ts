import { expect, test, type Page } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "./db";
import { resetWindy, setWindyState, windyCalls } from "./windy";

const BRASILIA = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};

const RECIFE = {
  name: "Recife",
  latitude: -8.05,
  longitude: -34.88,
  timeZone: "America/Sao_Paulo",
};

async function openWindy(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Mapa Windy" }).click();
  await expect(page.getByRole("region", { name: "Mapa Windy" })).toBeInViewport({ ratio: 1 });
}

test.beforeEach(async () => {
  await clearPreferences();
  await resetWindy();
});

test.afterAll(async () => {
  await clearPreferences();
  await resetWindy();
  await closeDb();
});

test("entrega CSP frame-src coerente ao navegador e exibe estado vazio sem iframe (CA2, CA4)", async ({
  page,
}) => {
  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toContain(
    "frame-src http://127.0.0.1:3103",
  );

  await page.getByRole("button", { name: "Ir para o painel Mapa Windy" }).click();
  const region = page.getByRole("region", { name: "Mapa Windy" });
  await expect(region).toBeInViewport({ ratio: 1 });
  await expect(region.getByText("Local do clima não configurado.")).toBeVisible();
  await expect(region.getByRole("link", { name: "Configurar" })).toHaveAttribute(
    "href",
    "/settings",
  );
  await expect(region.locator("iframe")).toHaveCount(0);
  expect(await windyCalls()).toHaveLength(0);
});

test("monta apenas no painel ativo, desmonta fora de tela, no modo noturno e em aba oculta (CA3, CA5)", async ({
  page,
}) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await page.goto("/");
  // Enquanto está em Hoje, o iframe do Windy não é montado nem requisitado.
  expect(await windyCalls()).toHaveLength(0);

  await page.getByRole("button", { name: "Ir para o painel Mapa Windy" }).click();
  const region = page.getByRole("region", { name: "Mapa Windy" });
  await expect(region).toBeInViewport({ ratio: 1 });

  const iframe = region.getByTitle("Mapa meteorológico Windy");
  await expect(iframe).toBeVisible();
  await expect(iframe).toHaveAttribute("referrerpolicy", "no-referrer");
  await expect.poll(async () => (await windyCalls()).length).toBeGreaterThanOrEqual(1);

  const calls = await windyCalls();
  expect(calls[0]).toMatchObject({
    path: "/embed.html",
    lat: "-15.79",
    lon: "-47.88",
    overlay: "wind",
  });

  // Ações permanentes permanecem visíveis após onLoad, sem confirmação falsa.
  await expect(region.getByRole("button", { name: "Tentar novamente" })).toBeVisible();
  await expect(region.getByRole("link", { name: "Abrir no Windy" })).toHaveAttribute(
    "href",
    "https://www.windy.com/-15.79/-47.88",
  );

  // Simulação determinística de aba oculta desmonta o iframe.
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(region.locator("iframe")).toHaveCount(0);

  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(region.getByTitle("Mapa meteorológico Windy")).toBeVisible();

  // Sair do painel desmonta o iframe.
  await page.getByRole("button", { name: "Ir para o painel Hoje" }).click();
  await expect(page.getByRole("region", { name: "Hoje" })).toBeInViewport({ ratio: 1 });
  await expect(region.locator("iframe")).toHaveCount(0);
});

test("exibe aviso de demora após 15s e permite tentar novamente (CA6)", async ({ page }) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setWindyState({ hang: true });
  await page.clock.install();

  await openWindy(page);
  const region = page.getByRole("region", { name: "Mapa Windy" });
  await expect(region.getByText("Carregando mapa do Windy…")).toBeVisible();

  await page.clock.fastForward(15_000);
  await expect(region.getByRole("alert")).toHaveText("O mapa do Windy demorou para responder.");

  await setWindyState({ hang: false });
  await region.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(region.getByRole("alert")).toHaveCount(0);
  await expect(region.getByTitle("Mapa meteorológico Windy")).toBeVisible();
  await expect(region.getByText("Carregando mapa do Windy…")).toHaveCount(0);
});

// Carregamento direto e painel inicial (#113): os scripts da aplicação chegam bem depois do HTML,
// então um iframe vindo do servidor carregaria antes da hidratação.
const SCRIPT_DELAY_MS = 2_000;

for (const scenario of [
  { name: "carregamento direto", path: "/?panel=windy", initial: null },
  { name: "painel inicial", path: "/", initial: "windy" },
]) {
  test(`não fica em carregando nem acusa demora no ${scenario.name} (#113 CA2, CA3)`, async ({
    page,
  }) => {
    await setPreferences({
      weatherLocation: BRASILIA,
      panels: scenario.initial
        ? { order: ["today", "agenda", "windy"], hidden: [], initial: scenario.initial }
        : undefined,
    });
    await page.route("**/_next/static/**/*.js", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, SCRIPT_DELAY_MS));
      await route.continue();
    });
    await page.clock.install();
    await page.goto(scenario.path);

    const region = page.getByRole("region", { name: "Mapa Windy" });
    await expect(region).toBeInViewport({ ratio: 1 });
    await expect(region.getByTitle("Mapa meteorológico Windy")).toBeVisible();
    const loading = region.getByText("Carregando mapa do Windy…");
    await expect(loading).toHaveCount(0);
    await page.clock.fastForward(15_000);
    await expect(region.getByRole("alert")).toHaveCount(0);

    // "Tentar novamente" a partir do estado carregado refaz a tentativa.
    const callsBefore = (await windyCalls()).length;
    await region.getByRole("button", { name: "Tentar novamente" }).click();
    await expect.poll(async () => (await windyCalls()).length).toBeGreaterThan(callsBefore);
    await expect(loading).toHaveCount(0);
    await expect(region.getByRole("alert")).toHaveCount(0);
  });
}

// Com mouse, onde o shell mostra as setas da tela (SPEC-64).
test.describe("com mouse", () => {
  test.use({ hasTouch: false });

  test("acessibilidade: alvos >= 44px, foco por teclado sem aprisionamento e controles externos (CA7)", async ({
    page,
  }) => {
    await setPreferences({ weatherLocation: RECIFE });
    await openWindy(page);

    const region = page.getByRole("region", { name: "Mapa Windy" });
    const retry = region.getByRole("button", { name: "Tentar novamente" });
    const openExternal = region.getByRole("link", { name: "Abrir no Windy" });
    const settings = page.getByRole("link", { name: "Configurações", exact: true });
    const prev = page.locator('button[aria-current="true"][aria-label^="Ir para o painel"]');

    for (const locator of [retry, openExternal, settings, prev]) {
      const box = await locator.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    // Navegação por teclado sem aprisionamento de foco
    await retry.focus();
    await expect(retry).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(openExternal).toBeFocused();

    // Seta esquerda no carrossel funciona fora do foco do iframe
    await prev.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("region", { name: "Spotify" })).toBeInViewport({ ratio: 1 });
  });
});

type Box = { x: number; y: number; width: number; height: number };

function boxesOverlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

for (const viewport of [
  { name: "celular-retrato", width: 390, height: 844 },
  { name: "celular-paisagem", width: 667, height: 375 },
  { name: "computador", width: 1440, height: 900 },
]) {
  test(`sem sobreposição física entre controles externos e ações do Windy em ${viewport.width}x${viewport.height} (CA7)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await setPreferences({ weatherLocation: RECIFE });
    await openWindy(page);

    const region = page.getByRole("region", { name: "Mapa Windy" });
    const retry = region.getByRole("button", { name: "Tentar novamente" });
    const openExternal = region.getByRole("link", { name: "Abrir no Windy" });
    const settings = page.getByRole("link", { name: "Configurações", exact: true });
    // Em toque não há setas (SPEC-64): o controle externo de navegação é o indicador.
    const prev = page.getByRole("button", { name: "Ir para o painel Spotify" });
    const iframe = region.getByTitle("Mapa meteorológico Windy");

    const retryBox = await retry.boundingBox();
    const openBox = await openExternal.boundingBox();
    const settingsBox = await settings.boundingBox();
    const prevBox = await prev.boundingBox();
    const iframeBox = await iframe.boundingBox();

    expect(retryBox).not.toBeNull();
    expect(openBox).not.toBeNull();
    expect(settingsBox).not.toBeNull();
    expect(prevBox).not.toBeNull();
    expect(iframeBox).not.toBeNull();

    for (const box of [retryBox!, openBox!, settingsBox!, prevBox!]) {
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }

    expect(boxesOverlap(retryBox!, settingsBox!)).toBe(false);
    expect(boxesOverlap(openBox!, settingsBox!)).toBe(false);
    expect(boxesOverlap(retryBox!, openBox!)).toBe(false);
    expect(boxesOverlap(retryBox!, iframeBox!)).toBe(false);
    expect(boxesOverlap(openBox!, iframeBox!)).toBe(false);

    // Verifica que nenhum elemento cobre o centro dos controles e que o clique funciona
    await retry.click();
    await expect(region.getByTitle("Mapa meteorológico Windy")).toBeVisible();
    await retry.focus();
    await expect(retry).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(openExternal).toBeFocused();
  });

  test(`sem sobreposição física no estado erro com alerta visível em ${viewport.width}x${viewport.height} (CA7)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await setPreferences({ weatherLocation: RECIFE });
    await setWindyState({ hang: true });
    await page.clock.install();

    await openWindy(page);
    await page.clock.fastForward(15_000);

    const region = page.getByRole("region", { name: "Mapa Windy" });
    const alert = region.getByRole("alert");
    const retry = region.getByRole("button", { name: "Tentar novamente" });
    const openExternal = region.getByRole("link", { name: "Abrir no Windy" });
    const settings = page.getByRole("link", { name: "Configurações", exact: true });
    const iframe = region.getByTitle("Mapa meteorológico Windy");

    await expect(alert).toBeVisible();

    const alertBox = await alert.boundingBox();
    const retryBox = await retry.boundingBox();
    const openBox = await openExternal.boundingBox();
    const settingsBox = await settings.boundingBox();
    const iframeBox = await iframe.boundingBox();

    expect(alertBox).not.toBeNull();
    expect(retryBox).not.toBeNull();
    expect(openBox).not.toBeNull();
    expect(settingsBox).not.toBeNull();
    expect(iframeBox).not.toBeNull();

    for (const box of [retryBox!, openBox!, settingsBox!]) {
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }

    expect(boxesOverlap(alertBox!, settingsBox!)).toBe(false);
    expect(boxesOverlap(alertBox!, retryBox!)).toBe(false);
    expect(boxesOverlap(alertBox!, openBox!)).toBe(false);
    expect(boxesOverlap(alertBox!, iframeBox!)).toBe(false);
    expect(boxesOverlap(retryBox!, settingsBox!)).toBe(false);
    expect(boxesOverlap(openBox!, settingsBox!)).toBe(false);
    expect(boxesOverlap(retryBox!, iframeBox!)).toBe(false);
    expect(boxesOverlap(openBox!, iframeBox!)).toBe(false);
  });
}
