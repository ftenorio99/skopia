import { expect, test, type Locator, type Page } from "@playwright/test";

import { clearPreferences, closeDb, getNightMode, getPreferenceRows, setPreferences } from "./db";
import { kairoCalls, kairoEvent, kairoTask, resetKairo, setKairoState } from "./kairo";
import { openMeteoCalls, openMeteoForecast, resetOpenMeteo, setOpenMeteoState } from "./open-meteo";

// Testes de ponta a ponta do modo noturno (SPEC-25), logados, em 667 x 375 px, com o kairo e o
// Open-Meteo falsos. A janela é calculada no fuso do navegador.

test.use({ timezoneId: "America/Sao_Paulo" });

const NOW_NIGHT = new Date("2026-01-15T22:30:00-03:00");
const NOW_DAY = new Date("2026-01-15T10:30:00-03:00");
const NIGHT_ON = { enabled: true, start: "22:00", end: "06:00" };
const BRASILIA = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};

test.beforeEach(async ({ page }) => {
  await clearPreferences();
  await resetKairo();
  await resetOpenMeteo();
  await page.clock.install({ time: NOW_NIGHT });
});

test.afterAll(async () => {
  await clearPreferences();
  await resetKairo();
  await resetOpenMeteo();
  await closeDb();
});

function nightRegion(page: Page) {
  return page.getByRole("region", { name: "Modo noturno" });
}

function todayRegion(page: Page) {
  return page.getByRole("region", { name: "Hoje" });
}

function preferenceAlert(page: Page) {
  return page.getByRole("alert").filter({ hasText: "A preferência" });
}

function formError(page: Page) {
  return page.getByRole("alert").filter({ hasText: "Não foi possível salvar" });
}

function currentDot(page: Page) {
  return page.locator('[aria-label^="Ir para o painel"][aria-current="true"]');
}

async function expectMinTarget(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
}

async function openSettings(page: Page) {
  await page.goto("/settings");
  return page.getByRole("group", { name: "Modo noturno" });
}

async function saveNight(
  page: Page,
  {
    enabled = true,
    start = "22:00",
    end = "06:00",
  }: { enabled?: boolean; start?: string; end?: string },
) {
  const group = await openSettings(page);
  const checkbox = group.getByRole("checkbox", { name: "Ativar modo noturno" });
  if (enabled) await checkbox.check();
  else await checkbox.uncheck();
  await group.getByLabel("Início").fill(start);
  await group.getByLabel("Fim").fill(end);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();
}

test("com a janela ativa, a camada aparece no fuso do navegador e não no HTML do servidor (CA7)", async ({
  page,
}) => {
  await setPreferences({ nightMode: NIGHT_ON });
  await page.goto("/");

  await expect(nightRegion(page)).toBeVisible();
  await expect(nightRegion(page).getByText("22:30")).toBeVisible();

  const html = await (await page.request.get("/")).text();
  expect(html).not.toContain("Modo noturno");
});

test("fora da janela, o carrossel normal e nenhuma camada (CA7)", async ({ page }) => {
  await setPreferences({ nightMode: NIGHT_ON });
  await page.clock.setFixedTime(NOW_DAY);
  await page.goto("/");

  await expect(nightRegion(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Painéis" })).toBeVisible();
  await expect(todayRegion(page)).toBeInViewport();
});

test("a camada entra às 22:00 e sai às 06:00 sem recarregar, mantendo o painel atual (CA8)", async ({
  page,
}) => {
  await setPreferences({ nightMode: NIGHT_ON });
  await page.goto("/");
  await expect(nightRegion(page)).toBeVisible();

  await page.clock.fastForward(27_000_000);
  await expect(nightRegion(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Painéis" })).toBeVisible();
  await expect(currentDot(page)).toHaveAttribute("aria-label", "Ir para o painel Hoje");
  await expect(todayRegion(page)).toBeInViewport();
});

test("com a camada ativa, o runtime principal fica em pausa global (CA9)", async ({ page }) => {
  await setPreferences({ nightMode: NIGHT_ON, weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await page.goto("/");
  await expect(nightRegion(page)).toBeVisible();
  await expect(nightRegion(page).getByText("28°")).toBeVisible();
  await expect.poll(async () => (await openMeteoCalls()).length).toBe(1);
  expect(await kairoCalls()).toHaveLength(0);

  await page.clock.fastForward(5 * 60_000);
  expect((await openMeteoCalls()).length).toBe(1);
  expect(await kairoCalls()).toHaveLength(0);

  await page.clock.fastForward(26 * 60_000);
  await expect.poll(async () => (await openMeteoCalls()).length).toBe(2);
  expect(await kairoCalls()).toHaveLength(0);
});

test("ao fim da janela, o runtime principal volta e o painel atual busca (CA10)", async ({
  page,
}) => {
  await setPreferences({ nightMode: NIGHT_ON, weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await setKairoState({
    events: [
      kairoEvent("e1", {
        title: "Reunião de teste",
        startDate: "2026-01-16",
        endDate: "2026-01-16",
        startTime: "09:00",
        endTime: "10:00",
      }),
    ],
    tasks: [kairoTask("t1", { title: "Tarefa de teste", dueDate: "2026-01-16" })],
  });

  await page.goto("/");
  await expect(nightRegion(page)).toBeVisible();
  expect(await kairoCalls()).toHaveLength(0);

  await page.clock.fastForward(27_000_000);
  await expect(nightRegion(page)).toHaveCount(0);
  await expect.poll(async () => (await kairoCalls()).length).toBeGreaterThan(0);
  await expect(todayRegion(page).getByText("Reunião de teste")).toBeVisible();
});

test("sem local, a camada mostra a mensagem e não busca o clima (CA12)", async ({ page }) => {
  await setPreferences({ nightMode: NIGHT_ON });
  await page.goto("/");

  await expect(nightRegion(page).getByText("Local do clima não configurado.")).toBeVisible();
  await expect(nightRegion(page).getByText("22:30")).toBeVisible();
  expect(await openMeteoCalls()).toHaveLength(0);
});

test("com o Open-Meteo em 500 e sem cache, a camada mostra Clima indisponível (CA13)", async ({
  page,
}) => {
  await setPreferences({ nightMode: NIGHT_ON, weatherLocation: BRASILIA });
  await setOpenMeteoState({ status: 500 });
  await page.goto("/");

  await expect(nightRegion(page).getByText("Clima indisponível.")).toBeVisible();
  await expect(nightRegion(page).getByText("28°")).toHaveCount(0);
  await expect(nightRegion(page).getByText("22:30")).toBeVisible();
});

test("com dado anterior e falha, a camada mantém o dado e marca Desatualizado (CA14)", async ({
  page,
}) => {
  await setPreferences({ nightMode: NIGHT_ON, weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await page.goto("/");
  await expect(nightRegion(page).getByText("28°")).toBeVisible();
  await expect(nightRegion(page).getByText(/Atualizado às/)).toBeVisible();

  await setOpenMeteoState({ status: 500 });
  await page.clock.fastForward(31 * 60_000);
  await expect(nightRegion(page).getByText("Desatualizado · 22:30")).toBeVisible();
  await expect(nightRegion(page).getByText("28°")).toBeVisible();
});

test("Configurações liga e desliga o modo noturno, com alvos de 44 px (CA15)", async ({ page }) => {
  await setPreferences({ weatherLocation: BRASILIA });
  const group = await openSettings(page);
  const checkbox = group.getByRole("checkbox", { name: "Ativar modo noturno" });
  await expect(checkbox).not.toBeChecked();
  await expectMinTarget(group.getByLabel("Início"));
  await expectMinTarget(group.getByLabel("Fim"));

  await saveNight(page, { enabled: true, start: "22:00", end: "06:00" });
  await page.goto("/");
  await expect(nightRegion(page)).toBeVisible();
  await expectMinTarget(
    nightRegion(page).getByRole("link", { name: "Configurações", exact: true }),
  );

  await saveNight(page, { enabled: false, start: "22:00", end: "06:00" });
  await page.goto("/");
  await expect(nightRegion(page)).toHaveCount(0);
});

test("night_mode inválido no banco cai no padrão, mostra o alerta e não abre a camada (CA16)", async ({
  page,
}) => {
  await setPreferences({ nightMode: "texto" });
  await page.goto("/");

  await expect(preferenceAlert(page)).toContainText('A preferência "Modo noturno"');
  await expect(nightRegion(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Painéis" })).toBeVisible();

  const group = await openSettings(page);
  await expect(preferenceAlert(page)).toContainText('A preferência "Modo noturno"');
  await expect(group.getByRole("checkbox", { name: "Ativar modo noturno" })).not.toBeChecked();
  await expect(group.getByLabel("Início")).toHaveValue("22:00");
  await expect(group.getByLabel("Fim")).toHaveValue("06:00");
});

test("entrada inválida no modo noturno não grava e mostra o motivo (CA17)", async ({ page }) => {
  const group = await openSettings(page);
  const start = group.getByLabel("Início");
  const end = group.getByLabel("Fim");

  await start.fill("");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formError(page)).toHaveText(
    "Não foi possível salvar: o horário de início do modo noturno é inválido.",
  );
  expect(await getPreferenceRows()).toHaveLength(0);

  await start.fill("22:00");
  await end.fill("22:00");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formError(page)).toHaveText(
    "Não foi possível salvar: o início e o fim do modo noturno precisam ser diferentes.",
  );
  expect(await getPreferenceRows()).toHaveLength(0);

  await end.fill("06:00");
  await group
    .getByRole("checkbox", { name: "Ativar modo noturno" })
    .evaluate((input: HTMLInputElement) => {
      input.value = "talvez";
      input.checked = true;
    });
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formError(page)).toHaveText("Não foi possível salvar: o modo noturno é inválido.");
  expect(await getPreferenceRows()).toHaveLength(0);

  await page.locator('input[name="nightEnabled"]').evaluate((input: HTMLInputElement) => {
    input.value = "on";
    input.checked = false;
  });
  await start.evaluate((input: HTMLInputElement) => {
    input.value = "<script>alert(1)</script>";
  });
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formError(page)).toHaveText(
    "Não foi possível salvar: o horário de início do modo noturno é inválido.",
  );
  expect(await getPreferenceRows()).toHaveLength(0);
  expect(await page.locator("script").filter({ hasText: "alert(1)" }).count()).toBe(0);
});

test("aceita 23:59/00:00 e recusa início igual ao fim; o valor salvo volta no formulário (CA18)", async ({
  page,
}) => {
  await saveNight(page, { enabled: true, start: "23:59", end: "00:00" });
  expect(await getNightMode()).toEqual({ enabled: true, start: "23:59", end: "00:00" });

  await page.reload();
  const group = page.getByRole("group", { name: "Modo noturno" });
  await expect(group.getByRole("checkbox", { name: "Ativar modo noturno" })).toBeChecked();
  await expect(group.getByLabel("Início")).toHaveValue("23:59");
  await expect(group.getByLabel("Fim")).toHaveValue("00:00");

  await group.getByLabel("Início").fill("22:00");
  await group.getByLabel("Fim").fill("22:00");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formError(page)).toHaveText(
    "Não foi possível salvar: o início e o fim do modo noturno precisam ser diferentes.",
  );
  expect(await getNightMode()).toEqual({ enabled: true, start: "23:59", end: "00:00" });
});

test("sessão ausente: /api/weather responde 401 sem chamar o Open-Meteo e a camada mantém o relógio (CA19)", async ({
  page,
  browser,
}) => {
  const anonymous = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const anonymousPage = await anonymous.newPage();
  try {
    await anonymousPage.goto("/settings");
    await expect(anonymousPage).toHaveURL("/login");
    const before = (await openMeteoCalls()).length;
    const response = await anonymousPage.request.get("/api/weather");
    expect(response.status()).toBe(401);
    expect((await openMeteoCalls()).length).toBe(before);
  } finally {
    await anonymous.close();
  }

  await setPreferences({ nightMode: NIGHT_ON, weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await page.goto("/");
  await expect(nightRegion(page).getByText("28°")).toBeVisible();

  await page.context().clearCookies();
  await page.clock.fastForward(31 * 60_000);
  await expect(nightRegion(page).getByText("Clima indisponível.")).toBeVisible();
  await expect(nightRegion(page).locator("time")).toBeVisible();
});

test("duplo envio grava uma linha só com o modo noturno escolhido (CA20)", async ({ page }) => {
  await page.goto("/settings");
  const group = page.getByRole("group", { name: "Modo noturno" });
  await group.getByRole("checkbox", { name: "Ativar modo noturno" }).check();
  await group.getByLabel("Início").fill("22:30");
  await group.getByLabel("Fim").fill("06:30");

  await page.getByRole("button", { name: "Salvar" }).dblclick();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();

  expect(await getPreferenceRows()).toHaveLength(1);
  expect(await getNightMode()).toEqual({ enabled: true, start: "22:30", end: "06:30" });
});

test("com a camada ativa, as setas não trocam o painel escondido; ao sair, voltam a funcionar (CA21)", async ({
  page,
}) => {
  await setPreferences({ nightMode: NIGHT_ON });
  await page.goto("/");
  await expect(nightRegion(page)).toBeVisible();

  const today = page.locator('[aria-label="1 de 8: Hoje"]');
  expect(await today.getAttribute("inert")).toBeNull();
  await page.keyboard.press("ArrowRight");
  expect(await today.getAttribute("inert")).toBeNull();

  const next = page.locator('button[aria-label^="Ir para o painel Agenda"]');
  await next.focus();
  expect(await next.evaluate((element) => document.activeElement === element)).toBe(false);
  await page.keyboard.press("Enter");
  await expect(currentDot(page)).toHaveAttribute("aria-label", "Ir para o painel Hoje");

  await page.clock.fastForward(27_000_000);
  await expect(nightRegion(page)).toHaveCount(0);
  await expect(currentDot(page)).toHaveAttribute("aria-label", "Ir para o painel Hoje");
  await page.keyboard.press("ArrowRight");
  await expect(currentDot(page)).toHaveAttribute("aria-label", "Ir para o painel Agenda");
});

test("a camada só existe em /; /settings e /login continuam acessíveis à noite (CA22)", async ({
  page,
  browser,
}) => {
  await setPreferences({ nightMode: NIGHT_ON });
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();
  await expect(nightRegion(page)).toHaveCount(0);

  await page.goto("/");
  await expect(nightRegion(page)).toBeVisible();

  const anonymous = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const anonymousPage = await anonymous.newPage();
  try {
    await anonymousPage.goto("/login");
    await expect(anonymousPage.getByRole("button", { name: "Entrar" })).toBeVisible();
    await expect(anonymousPage.getByRole("region", { name: "Modo noturno" })).toHaveCount(0);
  } finally {
    await anonymous.close();
  }
});
