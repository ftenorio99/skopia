import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  clearPreferences,
  closeDb,
  getPreferenceRows,
  getWeatherLocation,
  setPreferences,
} from "./db";
import { kairoEvent, kairoTask, resetKairo, setKairoState } from "./kairo";
import { openMeteoCalls, openMeteoForecast, resetOpenMeteo, setOpenMeteoState } from "./open-meteo";

// Testes de ponta a ponta do clima (SPEC-24), logados, em 667 x 375 px, com o Open-Meteo e o
// kairo falsos.

test.use({ timezoneId: "America/Sao_Paulo" });

const NOW = new Date("2026-01-15T10:30:00-03:00");

const BRASILIA = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};
const LISBOA = {
  name: "Lisboa",
  latitude: 38.72,
  longitude: -9.14,
  timeZone: "Europe/Lisbon",
};

test.beforeEach(async ({ page }) => {
  await clearPreferences();
  await resetKairo();
  await resetOpenMeteo();
  await page.clock.install({ time: NOW });
});

test.afterAll(async () => {
  await clearPreferences();
  await resetKairo();
  await resetOpenMeteo();
  await closeDb();
});

function weatherPanel(page: Page) {
  return page.getByRole("region", { name: "Clima" });
}

function todayPanel(page: Page) {
  return page.getByRole("region", { name: "Hoje" });
}

function preferenceAlert(page: Page) {
  return page.getByRole("alert").filter({ hasText: "A preferência" });
}

function formError(page: Page) {
  return page.getByRole("alert").filter({ hasText: "Não foi possível salvar" });
}

async function openWeather(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Clima" }).click();
  // O trilho anima por 300 ms: espera o painel inteiro na janela.
  await expect(weatherPanel(page)).toBeInViewport({ ratio: 1 });
}

async function expectMinTarget(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
}

async function expectNoInternalScroll(region: Locator) {
  const overflow = await region.evaluate((element) => ({
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
  }));
  expect(overflow.scrollHeight).toBeLessThanOrEqual(overflow.clientHeight);
}

async function fillWeather(
  page: Page,
  location: { name: string; latitude: string; longitude: string; timeZone: string },
) {
  const group = page.getByRole("group", { name: "Local do clima" });
  await group.getByLabel("Nome do local").fill(location.name);
  await group.getByLabel("Latitude").fill(location.latitude);
  await group.getByLabel("Longitude").fill(location.longitude);
  await group.getByLabel("Fuso horário").fill(location.timeZone);
}

async function saveWeather(page: Page, location: typeof BRASILIA) {
  await page.goto("/settings");
  await fillWeather(page, {
    name: location.name,
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    timeZone: location.timeZone,
  });
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();
}

test("com local salvo, o painel Clima mostra cidade, ícone, temperaturas, 5 dias e a hora, sem rolagem (CA11)", async ({
  page,
}) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });

  await openWeather(page);
  const panel = weatherPanel(page);
  await expect(panel.getByText("Brasília")).toBeVisible();
  await expect(panel.getByRole("img", { name: "Parcialmente nublado" }).first()).toBeVisible();
  await expect(panel.getByText("28°")).toBeVisible();
  await expect(panel.getByText("↓ 18°")).toBeVisible();
  await expect(panel.getByText("↑ 30°")).toBeVisible();

  const days = panel.getByRole("list", { name: "Previsão de 5 dias" });
  await expect(days).toBeVisible();
  await expect(days.locator("li")).toHaveCount(5);
  await expect(days.getByText("Hoje")).toBeVisible();
  await expect(panel.getByText("Atualizado agora")).toBeVisible();
  await expectNoInternalScroll(panel);
});

test("o painel Hoje mostra o clima resumido e continua sem rolagem com 4 relógios, falhas do kairo e clima em erro (CA12)", async ({
  page,
}) => {
  await setPreferences({
    weatherLocation: BRASILIA,
    clocks: [
      { timeZone: "America/New_York", label: "Nova York" },
      { timeZone: "Europe/London", label: null },
      { timeZone: "Asia/Tokyo", label: "Tóquio" },
      { timeZone: "America/Sao_Paulo", label: "São Paulo" },
    ],
  });
  await setKairoState({ eventsStatus: 502, tasksStatus: 502 });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });

  await page.goto("/");
  const today = todayPanel(page);
  await expect(today.getByText("28°")).toBeVisible();
  await expect(today.getByText("↓ 18°")).toBeVisible();
  await expect(today.getByText("↑ 30°")).toBeVisible();
  await expect(today.getByText("Brasília")).toBeVisible();
  await expectNoInternalScroll(today);

  await setOpenMeteoState({ status: 500 });
  await page.clock.fastForward("16:00");
  await expect(today.getByText("Erro ao atualizar").first()).toBeVisible();
  await expectNoInternalScroll(today);
});

test("sem local salvo, os painéis Clima e Hoje mostram a mensagem e nenhuma chamada ao Open-Meteo (CA13)", async ({
  page,
}) => {
  await openWeather(page);
  const panel = weatherPanel(page);
  await expect(panel.getByText("Local do clima não configurado.")).toBeVisible();
  await expect(panel.getByRole("link", { name: "Configurar" })).toBeVisible();

  await page.getByRole("button", { name: "Ir para o painel Hoje" }).click();
  await expect(todayPanel(page).getByText("Local do clima não configurado.")).toBeVisible();
  await expect(todayPanel(page).getByRole("link", { name: "Configurar" })).toBeVisible();
  expect(await openMeteoCalls()).toHaveLength(0);
});

test("com o Open-Meteo em 500 e sem cache, o Clima mostra o erro e o Hoje mostra Clima indisponível (CA14)", async ({
  page,
}) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setKairoState({
    events: [
      kairoEvent("e1", {
        title: "Reunião de teste",
        startDate: "2026-01-15",
        endDate: "2026-01-15",
        startTime: "09:00",
        endTime: "10:00",
      }),
    ],
    tasks: [kairoTask("t1", { title: "Tarefa de teste", dueDate: "2026-01-15" })],
  });
  await setOpenMeteoState({ status: 500 });

  await openWeather(page);
  const panel = weatherPanel(page);
  await expect(panel.getByText("O Open-Meteo não respondeu.")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await expect(panel.getByText("28°")).toHaveCount(0);

  await page.getByRole("button", { name: "Ir para o painel Hoje" }).click();
  await expect(todayPanel(page).getByText("Clima indisponível.")).toBeVisible();

  await page.getByRole("button", { name: "Ir para o painel Agenda" }).click();
  await expect(
    page.locator('[aria-label="2 de 8: Agenda"]').getByText("Reunião de teste"),
  ).toBeVisible();

  await page.getByRole("button", { name: "Ir para o painel Tarefas" }).click();
  await expect(
    page.locator('[aria-label="3 de 8: Tarefas"]').getByText("Tarefa de teste"),
  ).toBeVisible();
});

test("com dado anterior, a falha mantém o dado e o rodapé; 429 não oferece Tentar de novo (CA15)", async ({
  page,
}) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });

  await openWeather(page);
  const panel = weatherPanel(page);
  await expect(panel.getByText("28°")).toBeVisible();

  await setOpenMeteoState({ status: 500 });
  await page.clock.fastForward("16:00");
  await expect(panel.getByText("Erro ao atualizar")).toBeVisible();
  await expect(panel.getByText("O Open-Meteo não respondeu.")).toBeVisible();
  await expect(panel.getByText("28°")).toBeVisible();

  await setOpenMeteoState({ status: 429 });
  await panel.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(panel.getByText("Limite do Open-Meteo atingido.")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Tentar de novo" })).toHaveCount(0);
});

test("trocar o local em Configurações não mostra o nome, as temperaturas nem o cache do local anterior (CA16)", async ({
  page,
}) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({
    forecasts: {
      "-15.79": openMeteoForecast(),
      "38.72": openMeteoForecast({ currentTemperature: 17, todayMin: 11, todayMax: 21 }),
    },
  });

  await openWeather(page);
  await expect(weatherPanel(page).getByText("28°")).toBeVisible();

  await saveWeather(page, LISBOA);
  await page.goto("/");
  await expect(todayPanel(page).getByText("Lisboa")).toBeVisible();
  await expect(todayPanel(page).getByText("17°")).toBeVisible();

  await page.getByRole("button", { name: "Ir para o painel Clima" }).click();
  await expect(weatherPanel(page).getByText("17°").first()).toBeVisible();
  await expect(weatherPanel(page).getByText("Brasília")).toHaveCount(0);
  await expect(weatherPanel(page).getByText("28°")).toHaveCount(0);

  const calls = await openMeteoCalls();
  expect(
    calls.some(
      (call) =>
        call.latitude === "38.72" &&
        call.longitude === "-9.14" &&
        call.timezone === "Europe/Lisbon",
    ),
  ).toBe(true);
});

test("só busca o clima com o Clima ou o Hoje visível (CA17)", async ({ page }) => {
  await setPreferences({
    weatherLocation: BRASILIA,
    panels: {
      order: ["today", "agenda", "tasks", "weather"],
      hidden: [],
      initial: "tasks",
    },
  });
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });

  await page.goto("/");
  await page.clock.fastForward("16:00");
  expect(await openMeteoCalls()).toHaveLength(0);

  await page.getByRole("button", { name: "Ir para o painel Clima" }).click();
  await expect(weatherPanel(page).getByText("28°")).toBeVisible();
  await expect.poll(async () => (await openMeteoCalls()).length).toBeGreaterThan(0);
});

test("Configurações grava e apaga o local; apagar volta os painéis ao estado sem local (CA18)", async ({
  page,
}) => {
  await saveWeather(page, BRASILIA);
  const group = page.getByRole("group", { name: "Local do clima" });
  await expect(group.getByLabel("Nome do local")).toHaveValue("Brasília");

  await page.reload();
  await expect(group.getByLabel("Nome do local")).toHaveValue("Brasília");
  expect(await getWeatherLocation()).toEqual(BRASILIA);

  await fillWeather(page, { name: "", latitude: "", longitude: "", timeZone: "" });
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();
  expect(await getWeatherLocation()).toBeNull();

  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Clima" }).click();
  await expect(weatherPanel(page).getByText("Local do clima não configurado.")).toBeVisible();
});

test("o painel Clima aparece no bloco Painéis e some do carrossel quando oculto (CA18)", async ({
  page,
}) => {
  await page.goto("/settings");
  const visible = page.getByRole("checkbox", { name: "Clima visível" });
  await expect(visible).toBeChecked();
  await visible.uncheck();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();

  await page.goto("/");
  await expect(page.getByRole("button", { name: "Ir para o painel Clima" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Ir para o painel/ })).toHaveCount(7);
});

test("os campos do local, Configurar e Tentar de novo têm alvo de 44 px (CA19)", async ({
  page,
}) => {
  await page.goto("/settings");
  const group = page.getByRole("group", { name: "Local do clima" });
  for (const label of ["Nome do local", "Latitude", "Longitude", "Fuso horário"]) {
    await expectMinTarget(group.getByLabel(label));
  }

  await openWeather(page);
  await expectMinTarget(weatherPanel(page).getByRole("link", { name: "Configurar" }));

  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({ status: 500 });
  await page.reload();
  await page.getByRole("button", { name: "Ir para o painel Clima" }).click();
  await expectMinTarget(weatherPanel(page).getByRole("button", { name: "Tentar de novo" }));
});

test("entrada vazia ou inválida não grava e o nome com script aparece como texto (CA20)", async ({
  page,
}) => {
  await page.goto("/settings");
  const group = page.getByRole("group", { name: "Local do clima" });

  await group.getByLabel("Latitude").fill("10");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formError(page)).toHaveText(
    "Não foi possível salvar: preencha nome, latitude, longitude e fuso do local do clima, ou deixe os quatro vazios.",
  );

  await group.getByLabel("Nome do local").fill("X");
  await group.getByLabel("Latitude").fill("abc");
  await group.getByLabel("Longitude").fill("1");
  await group.getByLabel("Fuso horário").fill("UTC");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formError(page)).toHaveText(
    "Não foi possível salvar: a latitude deve ser um número entre -90 e 90.",
  );

  await group.getByLabel("Latitude").fill("10");
  await group.getByLabel("Fuso horário").fill("Mars/Olympus");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formError(page)).toHaveText(
    "Não foi possível salvar: o fuso horário do local do clima é inválido.",
  );

  await group.getByLabel("Fuso horário").fill("America/Sao_Paulo");
  await group.getByLabel("Nome do local").fill("<script>alert(1)</script>");
  await group.getByLabel("Latitude").fill("-15.79");
  await group.getByLabel("Longitude").fill("-47.88");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();

  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Clima" }).click();
  const panel = weatherPanel(page);
  await expect(panel.getByText("<script>alert(1)</script>")).toBeVisible();
  await expect(panel.locator("script")).toHaveCount(0);
});

test("abuso de limite: nome de 41, latitude 90.0001 e longitude -180.0001 são recusados; os limites exatos passam (CA21)", async ({
  page,
}) => {
  await page.goto("/settings");
  const group = page.getByRole("group", { name: "Local do clima" });

  const nameInput = group.getByLabel("Nome do local");
  await nameInput.evaluate((input: HTMLInputElement) => input.removeAttribute("maxlength"));
  await nameInput.fill("a".repeat(41));
  await group.getByLabel("Latitude").fill("10");
  await group.getByLabel("Longitude").fill("1");
  await group.getByLabel("Fuso horário").fill("UTC");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formError(page)).toHaveText(
    "Não foi possível salvar: o nome do local do clima deve ter no máximo 40 caracteres.",
  );

  await group.getByLabel("Nome do local").fill("X");
  await group.getByLabel("Latitude").fill("90.0001");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formError(page)).toHaveText(
    "Não foi possível salvar: a latitude deve ser um número entre -90 e 90.",
  );

  await group.getByLabel("Latitude").fill("90");
  await group.getByLabel("Longitude").fill("-180.0001");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(formError(page)).toHaveText(
    "Não foi possível salvar: a longitude deve ser um número entre -180 e 180.",
  );

  const name40 = "b".repeat(40);
  await nameInput.fill(name40);
  await group.getByLabel("Longitude").fill("-180");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();
  expect(await getWeatherLocation()).toMatchObject({
    name: name40,
    latitude: 90,
    longitude: -180,
    timeZone: "UTC",
  });
});

test("sessão ausente: /api/weather responde 401 sem chamar o Open-Meteo e a camada mostra Sessão encerrada (CA22)", async ({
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

  await setPreferences({ weatherLocation: BRASILIA });
  await setOpenMeteoState({ status: 500 });
  await openWeather(page);
  const panel = weatherPanel(page);
  await expect(panel.getByText("O Open-Meteo não respondeu.")).toBeVisible();

  await page.context().clearCookies();
  await panel.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(panel.getByText("Sessão encerrada.")).toBeVisible();
  await expect(panel.getByRole("link", { name: "Entrar" })).toBeVisible();

  await page.getByRole("button", { name: "Ir para o painel Hoje" }).click();
  await expect(todayPanel(page).getByText("Clima indisponível.")).toBeVisible();
});

test("duplo envio de Configurações grava uma linha só com o local escolhido (CA23)", async ({
  page,
}) => {
  await page.goto("/settings");
  await fillWeather(page, {
    name: BRASILIA.name,
    latitude: String(BRASILIA.latitude),
    longitude: String(BRASILIA.longitude),
    timeZone: BRASILIA.timeZone,
  });

  await page.getByRole("button", { name: "Salvar" }).dblclick();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();

  expect(await getPreferenceRows()).toHaveLength(1);
  expect(await getWeatherLocation()).toEqual(BRASILIA);
});

test("local inválido no banco cai no padrão, mostra o alerta e não busca o clima (CA4)", async ({
  page,
}) => {
  await setPreferences({
    weatherLocation: { name: "", latitude: 91, longitude: -47.88, timeZone: "America/Sao_Paulo" },
  });

  await page.goto("/");
  await expect(preferenceAlert(page)).toContainText('A preferência "Local do clima"');
  await expect(page.getByRole("button", { name: "Ir para o painel Clima" })).toBeVisible();
  await page.getByRole("button", { name: "Ir para o painel Clima" }).click();
  await expect(weatherPanel(page).getByText("Local do clima não configurado.")).toBeVisible();
  expect(await openMeteoCalls()).toHaveLength(0);

  await page.goto("/settings");
  await expect(preferenceAlert(page)).toContainText('A preferência "Local do clima"');
  const group = page.getByRole("group", { name: "Local do clima" });
  await expect(group.getByLabel("Nome do local")).toHaveValue("");
});
