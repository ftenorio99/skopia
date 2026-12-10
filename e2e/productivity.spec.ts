import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";

import {
  clearPreferences,
  clearProductivity,
  closeDb,
  createOtherUser,
  getPomodoroDurations,
  getPreferenceRows,
  getTimerRow,
  setPreferences,
  setTimerRow,
} from "./db";
import { AUTH_FILE } from "./test-user";

// Painel Produtividade (SPEC-37), logado, em 667 x 375 px com toque. As contagens são gravadas
// direto no banco com o `endsAt` relativo ao relógio desta máquina, a mesma do servidor, para
// não esperar minutos reais. O `page.clock` só adianta os ciclos de atualização do runtime.

const MIN = 60_000;
const ACTION_ERROR = "Não foi possível salvar a ação. Tente de novo.";

function region(page: Page) {
  return page.getByRole("region", { name: "Produtividade" });
}

function clock(page: Page) {
  return region(page)
    .getByRole("tabpanel")
    .getByText(/^\d{2,3}:\d{2}$/);
}

function button(page: Page, name: string | RegExp) {
  return region(page).getByRole("button", { name, exact: typeof name === "string" });
}

function tab(page: Page, name: "Pomodoro" | "Timer") {
  return region(page).getByRole("tab", { name: new RegExp(`^${name}`) });
}

// Depois de gravar um estado direto no banco (como se outro aparelho tivesse mudado), recarrega
// sem o cache de leitura, que só seria trocado no próximo ciclo de 10 s.
async function reopenWithoutCache(page: Page) {
  await page.evaluate(() => localStorage.clear());
  await openPanel(page);
}

async function openPanel(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  // O trilho anima por 300 ms: espera o painel inteiro na janela.
  await expect(region(page)).toBeInViewport({ ratio: 1 });
  await expect(region(page).getByRole("tablist")).toBeVisible();
}

function toSeconds(text: string | null) {
  const [minutes, seconds] = (text ?? "").split(":").map(Number);
  return minutes * 60 + seconds;
}

// O tempo na tela fica a no máximo `tolerance` segundos de `expected`.
async function expectClockNear(page: Page, expected: number, tolerance = 2) {
  await expect
    .poll(async () => Math.abs(toSeconds(await clock(page).textContent()) - expected))
    .toBeLessThanOrEqual(tolerance);
}

async function expectMinTarget(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
  expect(box?.width).toBeGreaterThanOrEqual(44);
}

async function secondDevice(browser: Browser) {
  const context = await browser.newContext({
    storageState: AUTH_FILE,
    viewport: { width: 667, height: 375 },
    hasTouch: true,
  });
  return { context, page: await context.newPage() };
}

test.beforeEach(async () => {
  await clearPreferences();
  await clearProductivity();
});

test.afterAll(async () => {
  await clearPreferences();
  await clearProductivity();
  await closeDb();
});

test.describe("carrossel e configurações (CA11)", () => {
  test("aparece no fim para quem salvou a ordem sem ele e pode ser inicial ou oculto", async ({
    page,
  }) => {
    await setPreferences({
      panels: { order: ["tasks", "today", "agenda", "weather"], hidden: [], initial: "today" },
    });
    await page.goto("/");
    const dots = page.getByRole("button", { name: /^Ir para o painel/ });
    await expect(dots).toHaveCount(8);
    await expect(dots.nth(4)).toHaveAccessibleName("Ir para o painel Produtividade");
    await expect(dots.nth(5)).toHaveAccessibleName("Ir para o painel Spotify");
    await expect(dots.nth(6)).toHaveAccessibleName("Ir para o painel Mapa Windy");
    await expect(dots.last()).toHaveAccessibleName("Ir para o painel Atenção");

    await page.goto("/settings");
    await page.getByRole("button", { name: "Subir Produtividade" }).click();
    await page.getByRole("radio", { name: "Produtividade inicial" }).check();
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Preferências salvas." }),
    ).toBeVisible();
    await page.goto("/");
    await expect(region(page)).toBeInViewport({ ratio: 1 });
    await expect(dots.nth(3)).toHaveAccessibleName("Ir para o painel Produtividade");

    await page.goto("/settings");
    await page.getByRole("radio", { name: "Hoje inicial" }).check();
    await page.getByRole("checkbox", { name: "Produtividade visível" }).uncheck();
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Preferências salvas." }),
    ).toBeVisible();
    await page.goto("/");
    await expect(dots).toHaveCount(7);
    await expect(page.getByRole("button", { name: "Ir para o painel Produtividade" })).toHaveCount(
      0,
    );
  });
});

test.describe("pomodoro", () => {
  test("iniciar, pausar, recarregar, continuar, reiniciar e trocar de fase (CA12)", async ({
    page,
  }) => {
    await openPanel(page);
    await expect(clock(page)).toHaveText("25:00");
    await button(page, "Iniciar").click();
    await expect(button(page, "Pausar")).toBeVisible();
    await expectClockNear(page, 25 * 60);
    await expect.poll(async () => toSeconds(await clock(page).textContent())).toBeLessThan(25 * 60);

    await button(page, "Pausar").click();
    await expect(region(page).getByText("Pausado")).toBeVisible();
    const paused = await clock(page).textContent();
    expect((await getTimerRow("pomodoro"))?.status).toBe("paused");

    await page.reload();
    await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
    await expect(clock(page)).toHaveText(paused!);
    await expect(button(page, "Continuar")).toBeVisible();

    await button(page, "Continuar").click();
    await expect(button(page, "Pausar")).toBeVisible();
    await button(page, "Reiniciar").click();
    await expect(clock(page)).toHaveText("25:00");
    await expect(region(page).getByText("0 sessões")).toBeVisible();

    await button(page, "Iniciar").click();
    await expect(button(page, "Pausar")).toBeVisible();
    await button(page, /^Pausa curta/).click();
    await expect(clock(page)).toHaveText("05:00");
    await expect(button(page, "Iniciar")).toBeVisible();
    await expect(button(page, /^Pausa curta/)).toHaveAttribute("aria-pressed", "true");
    expect(await getTimerRow("pomodoro")).toMatchObject({ mode: "short-break", status: "idle" });
  });

  test("recarregar com a contagem rodando mostra o restante certo (CA13)", async ({ page }) => {
    const endsAt = new Date(Date.now() + 12 * MIN + 34_000);
    await setTimerRow({
      kind: "pomodoro",
      mode: "focus",
      status: "running",
      durationMs: 25 * MIN,
      endsAt,
      completedFocus: 2,
    });
    await openPanel(page);
    await expectClockNear(page, Math.ceil((endsAt.getTime() - Date.now()) / 1000), 1);
    await page.reload();
    await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
    await expectClockNear(page, Math.ceil((endsAt.getTime() - Date.now()) / 1000), 1);
    await expect(button(page, "Pausar")).toBeVisible();
  });

  test("fase concluída com tudo fechado conta uma vez só (CA16)", async ({ page, browser }) => {
    const done = {
      kind: "pomodoro",
      mode: "focus",
      status: "running",
      durationMs: 25 * MIN,
      endsAt: new Date(Date.now() - MIN),
      completedFocus: 3,
    };
    await setTimerRow(done);
    await openPanel(page);
    await expect(clock(page)).toHaveText("00:00");
    await expect(region(page).getByText("Concluído")).toBeVisible();
    await expect(region(page).getByText("4 sessões")).toBeVisible();
    await expect(button(page, "Próxima fase")).toBeVisible();
    await expect(button(page, "Dispensar")).toBeVisible();

    await page.reload();
    const other = await secondDevice(browser);
    await openPanel(other.page);
    await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
    await expect(region(page).getByText("4 sessões")).toBeVisible();
    await expect(region(other.page).getByText("4 sessões")).toBeVisible();
    expect((await getTimerRow("pomodoro"))?.completedFocus).toBe(4);
    await other.context.close();

    await button(page, "Próxima fase").click();
    await expect(region(page).locator("p", { hasText: /^Pausa longa$/ })).toBeVisible();
    await expectClockNear(page, 15 * 60);
    expect(await getTimerRow("pomodoro")).toMatchObject({
      mode: "long-break",
      status: "running",
      completedFocus: 4,
    });

    await setTimerRow(done);
    await reopenWithoutCache(page);
    await button(page, "Dispensar").click();
    await expect(clock(page)).toHaveText("25:00");
    await expect(button(page, "Iniciar")).toBeVisible();
    expect(await getTimerRow("pomodoro")).toMatchObject({
      mode: "focus",
      status: "idle",
      completedFocus: 4,
    });
  });

  test("ao chegar a zero com o painel aberto, conclui e nada começa sozinho (CA17)", async ({
    page,
  }) => {
    await page.clock.install();
    await setTimerRow({
      kind: "pomodoro",
      mode: "focus",
      status: "running",
      durationMs: 25 * MIN,
      endsAt: new Date(Date.now() + 3000),
      completedFocus: 3,
    });
    await openPanel(page);
    await expect(region(page).getByText("Concluído")).toBeVisible({ timeout: 10_000 });
    await expect(clock(page)).toHaveText("00:00");
    await expect(region(page).getByText("4 sessões")).toBeVisible();

    await page.clock.fastForward(30_000);
    await expect(region(page).getByText("Concluído")).toBeVisible();
    await expect(button(page, "Próxima fase")).toBeVisible();
    expect(await getTimerRow("pomodoro")).toMatchObject({ status: "completed", completedFocus: 4 });
  });
});

test.describe("sincronização", () => {
  test("dois aparelhos com o painel visível mostram a mesma contagem (CA14)", async ({
    page,
    browser,
  }) => {
    const other = await secondDevice(browser);
    await page.clock.install();
    await other.page.clock.install();
    await openPanel(page);
    await openPanel(other.page);
    await expect(clock(other.page)).toHaveText("25:00");

    await button(page, "Iniciar").click();
    await expect(button(page, "Pausar")).toBeVisible();
    await other.page.clock.fastForward(10_000);
    await expect(button(other.page, "Pausar")).toBeVisible();
    const a = toSeconds(await clock(page).textContent());
    const b = toSeconds(await clock(other.page).textContent());
    expect(Math.abs(a - b)).toBeLessThanOrEqual(1);

    await button(other.page, "Pausar").click();
    await expect(region(other.page).getByText("Pausado")).toBeVisible();
    await page.clock.fastForward(10_000);
    await expect(region(page).getByText("Pausado")).toBeVisible();
    await expect(clock(page)).toHaveText((await clock(other.page).textContent())!);
    await other.context.close();
  });

  test("com o painel fora da tela não busca; ao voltar, busca na hora (CA15)", async ({ page }) => {
    await page.clock.install();
    const calls: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/productivity") calls.push(request.method());
    });
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Hoje" })).toBeInViewport();
    await page.clock.fastForward(30_000);
    expect(calls).toEqual([]);

    const fetched = page.waitForRequest(
      (request) => new URL(request.url()).pathname === "/api/productivity",
    );
    await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
    await fetched;
    await expect(clock(page)).toHaveText("25:00");
  });
});

test.describe("independência e timer", () => {
  test("pomodoro e timer não mexem um no outro (CA18)", async ({ page }) => {
    const endsAt = new Date(Date.now() + 10 * MIN);
    await setTimerRow({
      kind: "pomodoro",
      mode: "focus",
      status: "running",
      durationMs: 25 * MIN,
      endsAt,
      completedFocus: 1,
    });
    await openPanel(page);
    await tab(page, "Timer").click();
    await expect(tab(page, "Pomodoro")).toHaveText(/^Pomodoro · \d{2}:\d{2}$/);
    await button(page, "Iniciar").click();
    await button(page, "Pausar").click();
    await button(page, "Reiniciar").click();
    await expect(clock(page)).toHaveText("05:00");
    expect(await getTimerRow("pomodoro")).toMatchObject({ status: "running", endsAt });

    await button(page, "Iniciar").click();
    await expect(button(page, "Pausar")).toBeVisible();
    const timerRow = await getTimerRow("timer");
    await tab(page, "Pomodoro").click();
    await expect(tab(page, "Timer")).toHaveText(/^Timer · \d{2}:\d{2}$/);
    await button(page, "Pausar").click();
    await button(page, "Reiniciar").click();
    await expect(clock(page)).toHaveText("25:00");
    expect(await getTimerRow("timer")).toEqual(timerRow);

    await setTimerRow({
      kind: "timer",
      status: "running",
      durationMs: 5 * MIN,
      endsAt: new Date(Date.now() - 1000),
    });
    await reopenWithoutCache(page);
    await expect(tab(page, "Timer")).toHaveText("Timer · Concluído");
  });

  test("durações prontas, troca com a contagem rodando e Dispensar (CA19)", async ({ page }) => {
    await openPanel(page);
    await tab(page, "Timer").click();
    for (const [minutes, text] of [
      [10, "10:00"],
      [15, "15:00"],
      [30, "30:00"],
      [5, "05:00"],
    ] as const) {
      await button(page, `${minutes} min`).click();
      await expect(clock(page)).toHaveText(text);
      await expect(button(page, `${minutes} min`)).toHaveAttribute("aria-pressed", "true");
    }

    await button(page, "Iniciar").click();
    await expect(button(page, "Pausar")).toBeVisible();
    await button(page, "15 min").click();
    await expect(clock(page)).toHaveText("15:00");
    await expect(button(page, "Iniciar")).toBeVisible();
    expect(await getTimerRow("timer")).toMatchObject({ status: "idle", durationMs: 15 * MIN });

    await setTimerRow({
      kind: "timer",
      status: "running",
      durationMs: 15 * MIN,
      endsAt: new Date(Date.now() - 1000),
    });
    await reopenWithoutCache(page);
    await tab(page, "Timer").click();
    await expect(region(page).getByText("Concluído")).toBeVisible();
    await expect(button(page, "Dispensar")).toBeVisible();
    await expect(button(page, "Iniciar")).toHaveCount(0);
    await expect(button(page, "Reiniciar")).toHaveCount(0);
    await button(page, "Dispensar").click();
    await expect(clock(page)).toHaveText("15:00");
    await expect(button(page, "15 min")).toHaveAttribute("aria-pressed", "true");
  });
});

test.describe("falhas", () => {
  test("ação que não chega ao servidor mostra o aviso e nada vale só no aparelho (CA20)", async ({
    page,
  }) => {
    await openPanel(page);
    await page.route("**/api/productivity", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status: 500, json: { error: "internal" } })
        : route.continue(),
    );
    await button(page, "Iniciar").click();
    await expect(region(page).getByRole("alert")).toHaveText(ACTION_ERROR);
    await expect(clock(page)).toHaveText("25:00");
    await expect(button(page, "Iniciar")).toBeVisible();
    expect((await getTimerRow("pomodoro"))?.status).toBe("idle");

    await page.unroute("**/api/productivity");
    await page.route("**/api/productivity", (route) =>
      route.request().method() === "POST" ? route.abort("internetdisconnected") : route.continue(),
    );
    await button(page, "Iniciar").click();
    await expect(region(page).getByRole("alert")).toHaveText(ACTION_ERROR);
    expect((await getTimerRow("pomodoro"))?.status).toBe("idle");

    await page.unroute("**/api/productivity");
    await button(page, "Iniciar").click();
    await expect(button(page, "Pausar")).toBeVisible();
    await expect(region(page).getByRole("alert")).toHaveCount(0);
  });

  test("leitura com falha, sem e com cache (CA21)", async ({ page }) => {
    await page.route("**/api/productivity", (route) =>
      route.fulfill({ status: 500, json: { error: "internal" } }),
    );
    await page.goto("/");
    await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
    await expect(region(page).getByText("Produtividade indisponível.")).toBeVisible();
    await page.unroute("**/api/productivity");
    await button(page, "Tentar de novo").click();
    await expect(clock(page)).toHaveText("25:00");

    await page.clock.install();
    await page.route("**/api/productivity", (route) =>
      route.fulfill({ status: 500, json: { error: "internal" } }),
    );
    await page.reload();
    await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
    await page.clock.fastForward(10_000);
    await expect(clock(page)).toHaveText("25:00");
    await expect(region(page).getByRole("status")).toHaveText("Erro ao atualizar");
  });

  test("sessão ausente: 401 sem tocar no banco, redireciona e mostra Sessão encerrada (CA27)", async ({
    page,
    browser,
    baseURL,
  }) => {
    // Contexto sem a sessão salva do projeto.
    const anonymous = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const get = await anonymous.request.get(`${baseURL}/api/productivity`);
    expect(get.status()).toBe(401);
    expect(await get.json()).toEqual({ error: "unauthorized" });
    const post = await anonymous.request.post(`${baseURL}/api/productivity`, {
      data: { kind: "timer", action: "start" },
    });
    expect(post.status()).toBe(401);
    expect(await post.json()).toEqual({ error: "unauthorized" });
    const anonymousPage = await anonymous.newPage();
    await anonymousPage.goto("/");
    await expect(anonymousPage).toHaveURL("/login");
    await anonymous.close();
    expect(await getTimerRow("timer")).toBeNull();

    await page.clock.install();
    await openPanel(page);
    await page.context().clearCookies();
    await page.clock.fastForward(10_000);
    await expect(region(page).getByText("Sessão encerrada.")).toBeVisible();
    await expect(region(page).getByRole("link", { name: "Entrar" })).toBeVisible();
    await button(page, "Iniciar").click();
    await expect(region(page).getByText(ACTION_ERROR)).toBeVisible();
    expect((await getTimerRow("pomodoro"))?.status).toBe("idle");
  });
});

test.describe("durações em /settings", () => {
  test("salvar 50 / 10 / 30 vale no idle e depois de reiniciar, não na contagem pausada (CA22)", async ({
    page,
  }) => {
    await setTimerRow({
      kind: "pomodoro",
      mode: "focus",
      status: "paused",
      durationMs: 25 * MIN,
      remainingMs: 8 * MIN,
    });
    await page.goto("/settings");
    const group = page.getByRole("group", { name: "Produtividade" });
    const focus = group.getByLabel("Foco");
    await expect(focus).toHaveValue("25");
    await expect(group.getByLabel("Pausa curta")).toHaveValue("5");
    await expect(group.getByLabel("Pausa longa")).toHaveValue("15");
    for (const label of ["Foco", "Pausa curta", "Pausa longa"]) {
      await expectMinTarget(group.getByLabel(label));
    }
    await focus.fill("50");
    await group.getByLabel("Pausa curta").fill("10");
    await group.getByLabel("Pausa longa").fill("30");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Preferências salvas." }),
    ).toBeVisible();
    expect(await getPomodoroDurations()).toEqual({ focus: 50, shortBreak: 10, longBreak: 30 });

    await openPanel(page);
    await expect(clock(page)).toHaveText("08:00");
    await expect(button(page, /^Foco/)).toHaveText("Foco50 min");
    await button(page, "Reiniciar").click();
    await expect(clock(page)).toHaveText("50:00");
    await button(page, /^Pausa longa/).click();
    await expect(clock(page)).toHaveText("30:00");
  });

  test("valor inválido no banco vale o padrão e o alerta mostra Produtividade (CA23)", async ({
    page,
  }) => {
    await setPreferences({ pomodoroDurations: { focus: 0, shortBreak: 5, longBreak: 15 } });
    await openPanel(page);
    await expect(clock(page)).toHaveText("25:00");
    const alert = page.getByRole("alert").filter({ hasText: "Produtividade" });
    await expect(alert).toContainText('A preferência "Produtividade"');

    await page.goto("/settings");
    await expect(page.getByRole("group", { name: "Produtividade" }).getByLabel("Foco")).toHaveValue(
      "25",
    );
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Preferências salvas." }),
    ).toBeVisible();
    expect(await getPomodoroDurations()).toEqual({ focus: 25, shortBreak: 5, longBreak: 15 });
  });

  test("limites aceitos e entradas inválidas recusadas com a mensagem do campo (CA24)", async ({
    page,
  }) => {
    await page.goto("/settings");
    const group = page.getByRole("group", { name: "Produtividade" });
    const error = page.getByRole("alert").filter({ hasText: "Não foi possível salvar" });
    const fields = [
      ["Foco", "do foco"],
      ["Pausa curta", "da pausa curta"],
      ["Pausa longa", "da pausa longa"],
    ] as const;

    for (const [label, name] of fields) {
      const input = group.getByLabel(label);
      for (const value of ["", "0", "181", "-5", "2.5", "abc", "<script>alert(1)</script>"]) {
        // Campo de texto, para o navegador não limpar o que não é número antes do envio.
        await input.evaluate((element: HTMLInputElement) => (element.type = "text"));
        await input.fill(value);
        await page.getByRole("button", { name: "Salvar" }).click();
        await expect(error).toHaveText(
          `Não foi possível salvar: a duração ${name} deve ser um número inteiro de 1 a 180 minutos.`,
        );
        await expect(error.locator("script")).toHaveCount(0);
      }
      expect(await getPreferenceRows()).toEqual([]);
      await input.fill(label === "Foco" ? "1" : "180");
    }

    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Preferências salvas." }),
    ).toBeVisible();
    expect(await getPomodoroDurations()).toEqual({ focus: 1, shortBreak: 180, longBreak: 180 });
  });
});

test.describe("API", () => {
  test("corpo inválido responde 400 e não altera a tabela (CA25)", async ({ page, baseURL }) => {
    await openPanel(page);
    const before = await getTimerRow("timer");
    const url = `${baseURL}/api/productivity`;
    const json = (body: unknown) => ({
      headers: { "Content-Type": "application/json" },
      data: typeof body === "string" ? body : JSON.stringify(body),
    });
    const cases = [
      json("start"),
      { headers: { "Content-Type": "text/plain" }, data: '{"kind":"timer","action":"start"}' },
      json({ kind: "stopwatch", action: "start" }),
      json({ kind: "timer", action: "skip" }),
      json({ kind: "pomodoro", action: "select-mode", mode: "<script>" }),
      json({ kind: "timer", action: "select-duration", minutes: 0 }),
      json({ kind: "timer", action: "select-duration", minutes: 7 }),
      json({ kind: "timer", action: "select-duration", minutes: 31 }),
      json({ kind: "timer", action: "select-duration", minutes: "10" }),
      json({ kind: "timer", action: "start", extra: true }),
      json({ kind: "timer", action: "start", pad: "x".repeat(1100) }),
    ];
    for (const options of cases) {
      const response = await page.request.post(url, options);
      expect(response.status()).toBe(400);
      expect(await response.json()).toEqual({ error: "invalid_request" });
    }
    expect(await getTimerRow("timer")).toEqual(before);
  });

  test("não lê nem altera a linha de outro usuário (CA26)", async ({ page, baseURL }) => {
    const otherId = await createOtherUser();
    const endsAt = new Date(Date.now() + 3 * MIN);
    await setTimerRow({ kind: "timer", status: "running", durationMs: 10 * MIN, endsAt }, otherId);

    const read = await page.request.get(`${baseURL}/api/productivity?userId=${otherId}`);
    expect(read.status()).toBe(200);
    expect((await read.json()).timer).toMatchObject({ status: "idle", durationMs: 5 * MIN });

    const write = await page.request.post(`${baseURL}/api/productivity`, {
      data: { kind: "timer", action: "reset", userId: otherId },
    });
    expect(write.status()).toBe(400);
    expect(await getTimerRow("timer", otherId)).toMatchObject({ status: "running", endsAt });
  });

  test("duplo envio grava uma contagem só (CA28)", async ({ page, baseURL }) => {
    await openPanel(page);
    const posts: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().endsWith("/api/productivity")) {
        posts.push(request.postData() ?? "");
      }
    });
    await button(page, "Iniciar").dblclick();
    await expect(button(page, "Pausar")).toBeVisible();
    expect(posts).toEqual(['{"kind":"pomodoro","action":"start"}']);

    const url = `${baseURL}/api/productivity`;
    const data = { kind: "timer", action: "start" };
    const [a, b] = await Promise.all([
      page.request.post(url, { data }),
      page.request.post(url, { data }),
    ]);
    const endsA = (await a.json()).timer.endsAt;
    expect((await b.json()).timer.endsAt).toBe(endsA);
    expect((await getTimerRow("timer"))?.endsAt?.toISOString()).toBe(endsA);

    await page.goto("/settings");
    await page.getByRole("button", { name: "Salvar" }).dblclick();
    await expect(
      page.getByRole("status").filter({ hasText: "Preferências salvas." }),
    ).toBeVisible();
    expect(await getPreferenceRows()).toHaveLength(1);
  });
});
