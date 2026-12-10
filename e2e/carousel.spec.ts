import { expect, test, type Locator, type Page } from "@playwright/test";

import { clearPreferences, closeDb } from "./db";

// Testes de ponta a ponta do carrossel (SPEC-7), logados, em 667 x 375 px com toque. As setas da
// tela só aparecem com mouse (SPEC-64): os testes que as usam rodam sem toque, onde o Chromium
// responde `(hover: hover) and (pointer: fine)`.

const TITLES = [
  "Hoje",
  "Agenda",
  "Tarefas",
  "Clima",
  "Produtividade",
  "Spotify",
  "Mapa Windy",
  "Atenção",
];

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
  await expect(page.getByRole("link", { name: "Configurações", exact: true })).toBeVisible();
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

test.describe("com mouse", () => {
  test.use({ hasTouch: false });

  test("as setas da tela navegam", async ({ page }) => {
    await page.getByRole("button", { name: "Próximo painel" }).click();
    await expectCurrent(page, 1);
    await page.getByRole("button", { name: "Painel anterior" }).click();
    await expectCurrent(page, 0);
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

  test("as setas ficam desabilitadas nas pontas", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Painel anterior" })).toBeDisabled();
    await page.getByRole("button", { name: "Ir para o painel Atenção" }).click();
    await expectCurrent(page, 7);
    await expect(page.getByRole("button", { name: "Próximo painel" })).toBeDisabled();
  });
});

test("tocar no terceiro ponto mostra o painel Tarefas", async ({ page }) => {
  await page.getByRole("button", { name: "Ir para o painel Tarefas" }).click();
  await expectCurrent(page, 2);
  // O título do painel Tarefas é só para leitores de tela (SPEC-15): quem aparece são os filtros.
  await expect(panel(page, 2).getByRole("heading", { name: "Tarefas" })).toBeAttached();
  await expect(page.getByRole("button", { name: /^Próximas/ })).toBeInViewport();
});

test("para nas duas pontas", async ({ page }) => {
  await page.keyboard.press("ArrowLeft");
  await swipe(panel(page, 0), 200);
  await expectCurrent(page, 0);

  await page.getByRole("button", { name: "Ir para o painel Atenção" }).click();
  await expectCurrent(page, 7);
  await page.keyboard.press("ArrowRight");
  await swipe(panel(page, 7), -200);
  await expectCurrent(page, 7);
});

type Box = { x: number; y: number; width: number; height: number };

function overlaps(a: Box, b: Box): boolean {
  return !(
    a.x + a.width <= b.x ||
    b.x + b.width <= a.x ||
    a.y + a.height <= b.y ||
    b.y + b.height <= a.y
  );
}

test.describe("isolamento de falhas por painel (SPEC-50)", () => {
  // Com mouse, para as setas da tela entrarem na conferência de sobreposição (SPEC-64).
  test.use({ hasTouch: false });

  test("isola falha no painel Clima, registra no console, respeita layout 667x375, navega e recupera sem recarregar (CA1, CA2, CA3, CA4, CA6, CA8)", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/?panel=weather&e2eFailPanel=weather");
    await expectCurrent(page, 3);

    // Marca a instância atual da página para provar que a recuperação não recarrega o documento.
    await page.evaluate(() => {
      (window as unknown as { __skopiaNoReload?: string }).__skopiaNoReload = "alive";
    });

    const weatherPanel = panel(page, 3);
    const alert = weatherPanel.getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("Clima");
    await expect(alert).toContainText("Erro ao exibir este painel.");
    await expect(alert).toContainText("Os outros painéis continuam funcionando normalmente.");
    await expect(alert).not.toContainText("Falha simulada E2E");
    await expect(alert).not.toContainText("E2EPanelFault");

    await expect
      .poll(() =>
        consoleErrors.some(
          (line) => line.includes("PanelErrorBoundary") && line.includes("weather"),
        ),
      )
      .toBe(true);

    // CA8: sem overflow, botão >= 44x44 px e cartão sem sobrepor setas, pontos nem Configurações.
    const sizes = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
    }));
    expect(sizes.scrollWidth).toBeLessThanOrEqual(sizes.innerWidth);
    expect(sizes.scrollHeight).toBeLessThanOrEqual(sizes.innerHeight);

    const retryButton = weatherPanel.getByRole("button", { name: "Tentar novamente" });
    const retryBox = await retryButton.boundingBox();
    expect(retryBox).not.toBeNull();
    expect(retryBox!.width).toBeGreaterThanOrEqual(44);
    expect(retryBox!.height).toBeGreaterThanOrEqual(44);

    const cardBox = await alert.boundingBox();
    const prevArrowBox = await page.getByRole("button", { name: "Painel anterior" }).boundingBox();
    const nextArrowBox = await page.getByRole("button", { name: "Próximo painel" }).boundingBox();
    const settingsBox = await page
      .getByRole("link", { name: "Configurações", exact: true })
      .boundingBox();
    const weatherDotBox = await page
      .getByRole("button", { name: "Ir para o painel Clima" })
      .boundingBox();

    expect(cardBox).not.toBeNull();
    expect(overlaps(cardBox!, prevArrowBox!)).toBe(false);
    expect(overlaps(cardBox!, nextArrowBox!)).toBe(false);
    expect(overlaps(cardBox!, settingsBox!)).toBe(false);
    expect(overlaps(cardBox!, weatherDotBox!)).toBe(false);

    // CA6: navegação intacta por setas, teclado, swipe e pontos, além do link Configurações.
    await expect(page.getByRole("link", { name: "Configurações", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Painel anterior" }).click();
    await expectCurrent(page, 2);
    await expect(panel(page, 2).getByRole("button", { name: /^Próximas/ })).toBeInViewport();

    await page.getByRole("button", { name: "Ir para o painel Hoje" }).click();
    await expectCurrent(page, 0);
    await expect(page.getByRole("heading", { name: "Hoje" })).toBeVisible();

    await swipe(panel(page, 0), -200);
    await expectCurrent(page, 1);

    await page.keyboard.press("ArrowRight");
    await expectCurrent(page, 2);
    await page.keyboard.press("ArrowRight");
    await expectCurrent(page, 3);

    // CA4: Tentar novamente recupera o painel Clima sem recarregar a página.
    await retryButton.click();
    await expect(alert).toBeHidden();
    await expect(weatherPanel.getByText("Local do clima não configurado.")).toBeVisible();

    const marker = await page.evaluate(
      () => (window as unknown as { __skopiaNoReload?: string }).__skopiaNoReload,
    );
    expect(marker).toBe("alive");
  });

  test("mantém fallback estável em falha persistente com cliques repetidos (CA5)", async ({
    page,
  }) => {
    await page.goto("/?panel=weather&e2eFailPanel=weather&e2eFailMode=always");
    await expectCurrent(page, 3);

    const weatherPanel = panel(page, 3);
    const alert = weatherPanel.getByRole("alert");
    const retryButton = weatherPanel.getByRole("button", { name: "Tentar novamente" });

    await expect(alert).toBeVisible();
    await retryButton.click();
    await expect(alert).toBeVisible();
    await retryButton.click();
    await expect(alert).toBeVisible();

    // Navegação continua operável após múltiplas tentativas falhas.
    await page.getByRole("button", { name: "Ir para o painel Hoje" }).click();
    await expectCurrent(page, 0);
    await expect(page.getByRole("heading", { name: "Hoje" })).toBeVisible();
  });

  test("ignora valores vazios ou maliciosos em e2eFailPanel sem derrubar painéis nem injetar script (CA9)", async ({
    page,
  }) => {
    let dialogOpened = false;
    page.on("dialog", async (dialog) => {
      dialogOpened = true;
      await dialog.dismiss();
    });

    await page.goto("/?e2eFailPanel=");
    await expectCurrent(page, 0);
    await expect(page.getByRole("heading", { name: "Hoje" })).toBeVisible();
    await expect(page.getByText("Erro ao exibir este painel.")).toHaveCount(0);
    await expect(panel(page, 0).getByRole("alert")).toHaveCount(0);

    await page.goto("/?e2eFailPanel=%3Cscript%3Ealert(1)%3C%2Fscript%3E");
    await expectCurrent(page, 0);
    await expect(page.getByRole("heading", { name: "Hoje" })).toBeVisible();
    await expect(page.getByText("Erro ao exibir este painel.")).toHaveCount(0);
    await expect(panel(page, 0).getByRole("alert")).toHaveCount(0);
    expect(dialogOpened).toBe(false);
  });

  test("bloqueia /?e2eFailPanel=weather sem sessão ou com cookie inválido (CA10)", async ({
    playwright,
    baseURL,
  }) => {
    const anonymous = await playwright.request.newContext({
      baseURL,
      storageState: { cookies: [], origins: [] },
    });
    try {
      const noSession = await anonymous.get("/?e2eFailPanel=weather", { maxRedirects: 0 });
      expect(noSession.status()).toBe(307);
      expect(noSession.headers()["location"]).toContain("/login");

      const invalidSession = await anonymous.get("/?e2eFailPanel=weather", {
        maxRedirects: 0,
        headers: { Cookie: "better-auth.session_token=token-invalido-expirado" },
      });
      expect(invalidSession.status()).toBe(307);
      expect(invalidSession.headers()["location"]).toContain("/login");
    } finally {
      await anonymous.dispose();
    }
  });
});
