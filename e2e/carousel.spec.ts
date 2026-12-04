import { expect, test, type Locator, type Page } from "@playwright/test";

import { clearPreferences, closeDb } from "./db";

// Testes de ponta a ponta do carrossel (SPEC-7), logados, em 667 x 375 px com toque.

const TITLES = ["Hoje", "Agenda", "Tarefas", "Clima", "Produtividade", "Spotify", "Mapa Windy"];

function panel(page: Page, position: number) {
  return page.locator(`[aria-label="${position + 1} de ${TITLES.length}: ${TITLES[position]}"]`);
}

// Confere que só o painel `position` está na janela.
async function expectCurrent(page: Page, position: number) {
  for (let other = 0; other < TITLES.length; other++) {
    if (other === position) {
      await expect(panel(page, other)).toBeInViewport({ ratio: 1 });
    } else {
      await expect(panel(page, other)).not.toBeInViewport();
    }
  }
  await expect(
    page.getByRole("button", { name: `Ir para o painel ${TITLES[position]}` }),
  ).toHaveAttribute("aria-current", "true");
}

// Gesto de um dedo por eventos de toque, como na doc do Playwright ("Emulating legacy touch
// events"): touchstart, alguns touchmove e touchend.
async function swipe(locator: Locator, deltaX: number, steps = 5) {
  const { centerX, centerY } = await locator.evaluate((target: HTMLElement) => {
    const bounds = target.getBoundingClientRect();
    return { centerX: bounds.left + bounds.width / 2, centerY: bounds.top + bounds.height / 2 };
  });

  const start = [{ identifier: 0, clientX: centerX, clientY: centerY }];
  await locator.dispatchEvent("touchstart", {
    touches: start,
    changedTouches: start,
    targetTouches: start,
  });
  for (let step = 1; step <= steps; step++) {
    const touches = [
      { identifier: 0, clientX: centerX + (deltaX * step) / steps, clientY: centerY },
    ];
    await locator.dispatchEvent("touchmove", {
      touches,
      changedTouches: touches,
      targetTouches: touches,
    });
  }
  await locator.dispatchEvent("touchend");
}

// Preferências limpas: o carrossel abre com os painéis padrão (SPEC-10).
test.beforeEach(async ({ page }) => {
  await clearPreferences();
  await page.goto("/");
});

test.afterAll(async () => {
  await closeDb();
});

test("abre no painel Hoje, um painel por tela, sem rolagem", async ({ page }) => {
  await expect(page.getByRole("region", { name: "Painéis" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hoje" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Configurações" })).toBeVisible();
  await expectCurrent(page, 0);

  const current = await panel(page, 0).boundingBox();
  expect(current).toEqual({ x: 0, y: 0, width: 667, height: 375 });

  const sizes = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
  }));
  expect(sizes.scrollWidth).toBe(sizes.innerWidth);
  expect(sizes.scrollHeight).toBe(sizes.innerHeight);
});

test("swipe para a esquerda avança e para a direita volta", async ({ page }) => {
  await swipe(panel(page, 0), -200);
  await expectCurrent(page, 1);

  await swipe(panel(page, 1), 200);
  await expectCurrent(page, 0);
});

test("as setas do teclado navegam", async ({ page }) => {
  await expect(async () => {
    await page.keyboard.press("ArrowRight");
    await expect(panel(page, 0)).not.toBeInViewport({ timeout: 500 });
  }).toPass();
  await expectCurrent(page, 1);
  await page.keyboard.press("ArrowRight");
  await expectCurrent(page, 2);
  await page.keyboard.press("ArrowLeft");
  await expectCurrent(page, 1);
});

test("as setas da tela navegam", async ({ page }) => {
  await page.getByRole("button", { name: "Próximo painel" }).click();
  await expectCurrent(page, 1);
  await page.getByRole("button", { name: "Painel anterior" }).click();
  await expectCurrent(page, 0);
});

test("tocar no terceiro ponto mostra o painel Tarefas", async ({ page }) => {
  await page.getByRole("button", { name: "Ir para o painel Tarefas" }).click();
  await expectCurrent(page, 2);
  // O título do painel Tarefas é só para leitores de tela (SPEC-15): quem aparece são os filtros.
  await expect(panel(page, 2).getByRole("heading", { name: "Tarefas" })).toBeAttached();
  await expect(page.getByRole("button", { name: /^Próximas/ })).toBeInViewport();
});

test("para nas duas pontas", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Painel anterior" })).toBeDisabled();
  await page.keyboard.press("ArrowLeft");
  await swipe(panel(page, 0), 200);
  await expectCurrent(page, 0);

  await page.getByRole("button", { name: "Ir para o painel Mapa Windy" }).click();
  await expectCurrent(page, 6);
  await expect(page.getByRole("button", { name: "Próximo painel" })).toBeDisabled();
  await page.keyboard.press("ArrowRight");
  await swipe(panel(page, 6), -200);
  await expectCurrent(page, 6);
});

test("setas e pontos têm alvo de toque de pelo menos 44 px", async ({ page }) => {
  const controls = [
    page.getByRole("button", { name: "Painel anterior" }),
    page.getByRole("button", { name: "Próximo painel" }),
    ...TITLES.map((title) => page.getByRole("button", { name: `Ir para o painel ${title}` })),
  ];
  for (const control of controls) {
    const box = await control.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
  }
});
