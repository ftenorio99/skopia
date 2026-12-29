import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  ATTENTION_REPOS,
  MAXIMUM_REPOS,
  attentionPanel,
  maximumAttention,
  typicalAttention,
} from "./attention";
import {
  clearPreferences,
  clearProductivity,
  clearSpotify,
  closeDb,
  setPreferences,
  setTimerRow,
  type StoredPreferences,
} from "./db";
import { resetGitHub, setGitHubState } from "./github";
import { kairoEvent, kairoTask, resetKairo, setKairoState } from "./kairo";
import { openMeteoForecast, resetOpenMeteo, setOpenMeteoState } from "./open-meteo";
import { connectThroughOAuth, resetFakeSpotify, setFakeSpotifyState } from "./spotify";
import { resetWindy, setWindyState } from "./windy";

// Identidade Evangelion (SPEC-122): painéis Hoje e Produtividade com os componentes do kit,
// alarmes que piscam, Hex Field e código carregado só com ela ativa.

test.use({ timezoneId: "America/Sao_Paulo" });

const MIN = 60_000;
const NOW = new Date("2026-01-15T10:30:20-03:00");
const VIEWPORTS = [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];
const BRASILIA = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};
const CLOCKS = [
  { timeZone: "America/New_York", label: "N".repeat(30) },
  { timeZone: "Europe/London", label: "L".repeat(30) },
  { timeZone: "Asia/Tokyo", label: "Tóquio" },
  { timeZone: "Australia/Sydney", label: "Sydney" },
];
const OVERDUE = kairoTask("t1", { title: "Pagar fatura", dueDate: "2026-01-14" });
const DUE_TODAY = kairoTask("t2", { title: "Enviar relatório", dueDate: "2026-01-15" });
const event = (startTime: string, title = "Reunião") =>
  kairoEvent("e1", {
    title,
    startDate: "2026-01-15",
    endDate: "2026-01-15",
    startTime,
    endTime: "12:30",
  });

test.beforeEach(async () => {
  await clearPreferences();
  await clearProductivity();
  await resetKairo();
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
});

test.afterAll(async () => {
  await clearPreferences();
  await clearProductivity();
  await resetKairo();
  await resetOpenMeteo();
  await closeDb();
});

const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const plate = (page: Page) => page.getByTestId("eva-source-plate");

async function openToday(page: Page, preferences: StoredPreferences = {}, now = NOW) {
  await setPreferences({ identity: "eva", weatherLocation: BRASILIA, ...preferences });
  await page.clock.install({ time: now });
  await page.goto("/");
  await expect(plate(page)).not.toHaveAttribute("data-state", "loading");
  await page.evaluate(() => document.fonts.ready);
}

async function openProductivity(page: Page, preferences: StoredPreferences = {}) {
  await setPreferences({ identity: "eva", ...preferences });
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  await expect(region(page, "Produtividade")).toBeInViewport({ ratio: 1 });
  await expect(region(page, "Produtividade").getByRole("tablist")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

const animationOf = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).animationName);

async function expectFits(page: Page, panel: Locator) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  // Texto e números dentro do painel, que não rola.
  expect(
    await panel.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return [...element.querySelectorAll("h2, h3, p, time, button, [role=tab], [role=radio]")]
        .filter((item) => !item.closest(".sr-only"))
        .map((item) => ({ text: item.textContent, rect: item.getBoundingClientRect() }))
        .filter(
          ({ rect }) =>
            rect.width > 0 &&
            (rect.left < box.left - 1 ||
              rect.right > box.right + 1 ||
              rect.top < box.top - 1 ||
              rect.bottom > box.bottom + 1),
        )
        .map(({ text }) => text);
    }),
  ).toEqual([]);
}

for (const viewport of VIEWPORTS) {
  test(`cabe em ${viewport.width}×${viewport.height}, com alvos de 44 px (CA6, CA9)`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await setKairoState({
      events: [event("10:45", "Reunião de planejamento ".repeat(9).slice(0, 200))],
      tasks: [OVERDUE, DUE_TODAY],
    });
    await openToday(page, {
      clocks: CLOCKS,
      pomodoroDurations: { focus: 180, shortBreak: 5, longBreak: 15 },
    });
    await expectFits(page, region(page, "Hoje"));

    await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
    const panel = region(page, "Produtividade");
    await expect(panel).toBeInViewport({ ratio: 1 });
    await page.clock.runFor(1000);
    for (const tab of ["Pomodoro", "Timer"]) {
      await panel.getByRole("tab", { name: tab }).click();
      await expect(panel.getByTestId("productivity-clock")).toHaveText(
        tab === "Timer" ? "05:00" : "180:00",
      );
      await expectFits(page, panel);
      for (const target of await panel
        .locator("button:visible, [role=tab]:visible, [role=radio]:visible")
        .all()) {
        const box = await target.boundingBox();
        expect(box!.width, await target.innerText()).toBeGreaterThanOrEqual(44);
        expect(box!.height, await target.innerText()).toBeGreaterThanOrEqual(44);
      }
    }
  });
}

test("Hoje: mesmos nomes, dados e atalhos, com o relógio lido como texto (CA4)", async ({
  page,
}) => {
  await setKairoState({ events: [event("10:45")], tasks: [OVERDUE, DUE_TODAY] });
  await openToday(page, { clocks: CLOCKS.slice(2) });
  const today = region(page, "Hoje");
  await expect(today.getByTestId("today-clock-module").locator("time")).toHaveText("10:30");
  await expect(today.getByTestId("eva-weather")).toContainText("Brasília");
  await expect(today.getByRole("list", { name: "Relógios de outros fusos" })).toContainText(
    "Tóquio22:30",
  );
  await expect(today.getByRole("region", { name: "Tarefas do dia" })).toContainText("2 tarefas");
  const next = today.getByRole("region", { name: "Próximo compromisso" });
  await expect(next).toContainText("Reunião");
  // O kanji e a placa são decorativos: não entram na árvore de acessibilidade.
  for (const id of ["eva-kanji", "eva-source-plate"]) {
    await expect(page.getByTestId(id)).toHaveAttribute("aria-hidden", "true");
  }
});

test("atraso: placa e selo piscam, a malha rompe; no modo noturno nada pisca (CA7)", async ({
  page,
}) => {
  await setKairoState({ tasks: [OVERDUE] });
  await openToday(page);
  const label = page.locator(".eva-overdue");
  await expect(label).toHaveText("Atrasada");
  expect(await animationOf(label)).toBe("eva-blink");
  const badge = page.locator('[data-panel] [data-kind="overdue"]');
  expect(await animationOf(badge)).toBe("eva-blink-badge");
  expect(await label.evaluate((element) => getComputedStyle(element).animationDuration)).toBe("1s");
  await expect(page.locator(".eva-clock-field")).toHaveAttribute("data-mode", "breach");

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animationOf(label)).toBe("none");
  expect(await animationOf(badge)).toBe("none");
});

test("sem atraso, a malha fica em operação e nada pisca (CA7)", async ({ page }) => {
  await setKairoState({ tasks: [DUE_TODAY] });
  await openToday(page);
  await expect(page.locator(".eva-clock-field")).toHaveAttribute("data-mode", "operation");
  await expect(page.locator(".eva-blink")).toHaveCount(0);
  await expect(plate(page)).toHaveAttribute("data-state", "ready");
});

test("falha da fonte: placa vermelha piscando no cabeçalho (CA7)", async ({ page }) => {
  await setKairoState({ tasksStatus: 500 });
  await openToday(page);
  await expect(plate(page)).toHaveAttribute("data-state", "error");
  await expect(plate(page)).toContainText("FALHA");
  expect(await animationOf(plate(page))).toBe("eva-blink");
});

test("modo noturno: os alarmes de trás ficam parados (CA7, CA15)", async ({ page }) => {
  await setKairoState({ tasks: [OVERDUE] });
  await openToday(
    page,
    { nightMode: { enabled: true, start: "22:00", end: "06:00" } },
    new Date("2026-01-15T22:30:00-03:00"),
  );
  await expect(region(page, "Modo noturno")).toBeVisible();
  for (const locator of [
    page.locator(".eva-blink").first(),
    page.locator('[data-panel] [data-kind="overdue"]'),
  ]) {
    if ((await locator.count()) > 0) expect(await animationOf(locator)).toBe("none");
  }
});

test("compromisso começando: alarme no cartão por 15 s (CA7)", async ({ page }) => {
  await setKairoState({ events: [event("10:31")], tasks: [] });
  await openToday(page);
  const alarm = page.getByRole("alert", { name: "COMPROMISSO: Reunião" });
  await expect(alarm).toHaveCount(0);
  await page.clock.runFor(41_000);
  await expect(alarm).toBeVisible();
  await page.clock.runFor(15_000);
  await expect(alarm).toHaveCount(0);
});

test("o contador tem a mesma largura com 00:00 e 11:11 (CA5)", async ({ page }) => {
  await openToday(page, {}, new Date("2026-01-15T11:11:00-03:00"));
  const width = () =>
    page
      .getByTestId("today-clock-module")
      .getByTestId("seven-seg")
      .evaluate((element) => element.getAttribute("viewBox"));
  const ones = await width();
  await page.clock.setSystemTime(new Date("2026-01-15T20:08:00-03:00"));
  await page.clock.runFor(61_000);
  await expect(page.getByTestId("today-clock-module").locator("time")).toHaveText(/^20:0/);
  expect(await width()).toBe(ones);
});

test("Produtividade: abas pelas setas, modos e contagem (CA4)", async ({ page }) => {
  await openProductivity(page);
  const panel = region(page, "Produtividade");
  await panel.getByRole("tab", { name: "Pomodoro" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(panel.getByRole("tab", { name: "Timer" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(panel.getByRole("tab", { name: "Timer" })).toHaveAttribute("aria-selected", "true");
  await expect(panel).toBeInViewport({ ratio: 1 });
  await panel.getByRole("tab", { name: "Pomodoro" }).click();
  await panel.getByRole("radio", { name: /Pausa curta/ }).click();
  await expect(panel.getByTestId("productivity-clock")).toHaveText("05:00");
  await panel.getByRole("button", { name: "Iniciar", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Pausar" })).toBeVisible();
  await expect(panel.getByTestId("productivity-clock")).toHaveText(/^04:5\d$/);
});

for (const [close, where] of [
  ["Reconhecer", "Hoje"],
  ["Esc", "Produtividade"],
  ["Abrir", "Hoje"],
] as const) {
  test(`conclusão no painel ${where}: tela cheia, foco preso, ${close} fecha (CA7, CA18)`, async ({
    page,
  }) => {
    await setTimerRow({
      kind: "pomodoro",
      mode: "focus",
      status: "running",
      durationMs: 25 * MIN,
      endsAt: new Date(Date.now() + 5000),
      completedFocus: 1,
    });
    if (where === "Hoje") {
      await setPreferences({ identity: "eva" });
      await page.goto("/");
    } else {
      await openProductivity(page);
    }
    const alarm = page.getByRole("alertdialog", { name: "CONCLUÍDO" });
    await expect(alarm).toBeVisible({ timeout: 15_000 });
    await expect(alarm).toContainText("Pomodoro concluído");
    const box = await alarm.boundingBox();
    const viewport = page.viewportSize()!;
    expect(box).toMatchObject({ x: 0, y: 0, ...viewport });
    const acknowledge = alarm.getByRole("button", { name: "Reconhecer" });
    await expect(acknowledge).toBeFocused();
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press("Tab");
      expect(
        await page.evaluate(
          () =>
            document.activeElement === document.body ||
            document.activeElement?.closest("[role=alertdialog]") !== null,
        ),
      ).toBe(true);
    }
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("panel-header")).toContainText(where);

    if (close === "Esc") await page.keyboard.press("Escape");
    else await alarm.getByRole("button", { name: close }).click();
    await expect(alarm).toHaveCount(0);
    await expect(page.getByTestId("panel-header")).toContainText(
      close === "Abrir" ? "Produtividade" : where,
    );
  });
}

// Agenda, Tarefas e Central de Atenção (#124).

const slide = (page: Page, name: string) => page.locator(`[aria-label$=" de 8: ${name}"]`);

async function openPanel(
  page: Page,
  name: "Agenda" | "Tarefas" | "Atenção" | "Clima" | "Spotify" | "Mapa Windy",
  attentionRepos = ATTENTION_REPOS,
) {
  await setPreferences({ identity: "eva", attentionRepos, weatherLocation: BRASILIA });
  await page.goto("/");
  await page.getByRole("button", { name: `Ir para o painel ${name}` }).click();
  await expect(slide(page, name)).toBeInViewport({ ratio: 1 });
  // O Mapa Windy não tem fonte de dados, então fica sem a placa de estado.
  if (name !== "Mapa Windy") {
    await expect(plate(page)).not.toHaveAttribute("data-state", "loading");
  }
  await page.evaluate(() => document.fonts.ready);
}

// Rótulos fixos nunca saem com reticências; os títulos de tarefa e de compromisso podem.
const truncated = (panel: Locator) =>
  panel.evaluate((element) =>
    [...element.querySelectorAll("h3, [aria-pressed] *, .eva-map-label, .eva-map-core > *")]
      .filter((item) => item.scrollWidth > item.clientWidth + 1 && item.clientWidth > 0)
      .map((item) => item.textContent),
  );

for (const viewport of VIEWPORTS) {
  test(`Agenda, Tarefas e Atenção cabem em ${viewport.width}×${viewport.height} (#124, CA4)`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await setKairoState({
      events: [1, 2, 3, 4].map((n) => ({
        ...event(`1${n}:00`, "Reunião ".repeat(20)),
        id: `e${n}`,
      })),
      tasks: [OVERDUE, DUE_TODAY, kairoTask("t3", { title: "Longa ".repeat(30) })],
    });
    // O máximo tem contagens de dois dígitos em cada categoria e "99+" no total.
    await setGitHubState(maximumAttention());
    // Setembro tem o nome de mês mais longo.
    await page.clock.setFixedTime(new Date("2026-09-30T10:30:00-03:00"));
    for (const name of ["Agenda", "Tarefas", "Atenção"] as const) {
      await openPanel(page, name, MAXIMUM_REPOS);
      const panel = slide(page, name);
      await expectFits(page, panel);
      expect(await truncated(panel), name).toEqual([]);
      for (const target of await panel.locator("button:visible, a:visible").all()) {
        const box = await target.boundingBox();
        expect(box!.width, await target.innerText()).toBeGreaterThanOrEqual(44);
        expect(box!.height, await target.innerText()).toBeGreaterThanOrEqual(44);
      }
    }
    await resetGitHub();
  });
}

test("Agenda: dia em 7 segmentos, com o texto de sempre (#124, CA1, CA2)", async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await setKairoState({ events: [event("10:45")] });
  await openPanel(page, "Agenda");
  const agenda = slide(page, "Agenda");
  await expect(agenda.getByTestId("agenda-day-number").getByTestId("seven-seg")).toBeVisible();
  await expect(agenda.getByTestId("agenda-day-number")).toHaveText("15");
  await agenda.locator('[data-date="2026-01-20"]').click();
  await expect(agenda.getByTestId("agenda-day-number")).toHaveText("20");
});

test("Tarefas: conector solto, encostando e encaixado; só o atraso pisca (#124, CA1, CA2, CA5)", async ({
  page,
}) => {
  await page.clock.setFixedTime(NOW);
  await setKairoState({ tasks: [OVERDUE, DUE_TODAY] });
  await openPanel(page, "Tarefas");
  const tasks = slide(page, "Tarefas");
  await expect(tasks.getByTestId("tasks-pending-count")).toHaveText("2");
  await expect(tasks.getByTestId("tasks-pending-count").getByTestId("seven-seg")).toBeVisible();

  const item = (title: string) => tasks.getByRole("listitem").filter({ hasText: title });
  const late = item("Pagar fatura").getByText("Atrasada", { exact: true });
  expect(await animationOf(late)).toBe("eva-blink");
  expect(await late.evaluate((element) => getComputedStyle(element).animationDuration)).toBe("1s");
  expect(await animationOf(item("Enviar relatório").getByText("Hoje", { exact: true }))).toBe(
    "none",
  );

  const connector = item("Enviar relatório").getByTestId("eva-connector");
  await expect(connector).toHaveAttribute("aria-hidden", "true");
  await expect(connector).toHaveAttribute("data-state", "severed");
  await item("Enviar relatório").getByRole("button").click();
  await expect(connector).toHaveAttribute("data-state", "contact");
  await item("Enviar relatório").getByRole("button").click();
  await expect(tasks.getByTestId("tasks-pending-count")).toHaveText("1");
  await tasks.getByRole("button", { name: /^Concluídas/ }).click();
  await expect(connector).toHaveAttribute("data-state", "seated");
  await tasks.getByRole("button", { name: /^Próximas/ }).click();

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animationOf(late)).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // Fora de vista, o painel fica parado.
  await page.getByRole("button", { name: "Ir para o painel Hoje" }).click();
  await expect(slide(page, "Hoje")).toBeInViewport({ ratio: 1 });
  expect(
    await animationOf(page.getByTestId("tasks-list").getByText("Atrasada", { exact: true })),
  ).toBe("none");
});

test("Atenção: mapa com uma chapa por categoria e elo rompido no crítico (#124, CA1, CA2, CA5)", async ({
  page,
}) => {
  await setGitHubState(typicalAttention());
  await openPanel(page, "Atenção");
  const attention = attentionPanel(page);
  await expect(attention.getByRole("group", { name: "Precisa de você" })).toBeVisible();
  await expect(attention.getByTestId("attention-total")).toHaveText("7");
  await expect(attention.locator(".eva-map-node")).toHaveCount(6);
  await expect(attention.locator('.eva-map-node[data-tone="danger"]')).toHaveCount(3);
  const list = attention.getByTestId("attention-list");
  expect(await animationOf(list.getByText("Escalonada", { exact: true }))).toBe("eva-blink");
  expect(await animationOf(list.getByText("Spec para aprovar", { exact: true }))).toBe("none");
  await resetGitHub();
});

// Clima, Spotify e Mapa Windy (#126). O tamanho, os alvos e os piores casos na `eva` estão nas suítes
// de cada painel (`weather`, `spotify` e `windy-cabine-v2`).

test("Clima: 7 segmentos e gráfico dos 5 dias, com os textos de sempre (#126, CA1, CA2)", async ({
  page,
}) => {
  await openPanel(page, "Clima");
  const weather = slide(page, "Clima");
  const temperature = weather.getByTestId("weather-temperature");
  await expect(temperature).toHaveText("28°");
  await expect(temperature.getByTestId("seven-seg")).toBeVisible();
  const chart = weather.getByTestId("eva-area");
  await expect(chart).toBeVisible();
  await expect(chart).toHaveAttribute("aria-hidden", "true");
  expect((await chart.boundingBox())!.height).toBeGreaterThanOrEqual(24);
});

test("Spotify: a onda anda só tocando, à vista e sem movimento reduzido (#126, CA1, CA5, CA6)", async ({
  page,
}) => {
  await clearSpotify();
  await resetFakeSpotify();
  await openPanel(page, "Spotify");
  const spotify = slide(page, "Spotify");
  await connectThroughOAuth(page, spotify.getByRole("link", { name: "Conectar Spotify" }));
  const wave = spotify.getByTestId("eva-waveform");
  await expect(wave).toHaveAttribute("aria-hidden", "true");
  await expect(wave).toHaveAttribute("data-moving", "true");

  const cover = (await spotify.getByTestId("spotify-cover").boundingBox())!;
  const box = (await wave.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(20);
  expect(box.x >= cover.x + cover.width || box.y >= cover.y + cover.height).toBe(true);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(wave).toHaveAttribute("data-moving", "false");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(wave).toHaveAttribute("data-moving", "true");
  await page.getByRole("button", { name: "Ir para o painel Hoje" }).click();
  await expect(wave).toHaveAttribute("data-moving", "false");

  await setFakeSpotifyState({ isPlaying: false });
  await openPanel(page, "Spotify");
  await expect(spotify.getByTestId("spotify-state")).toHaveText("Pausado");
  await expect(wave).toHaveAttribute("data-moving", "false");
  await clearSpotify();
  await resetFakeSpotify();
});

test("Mapa Windy: curvas de nível só até o mapa chegar (#126, CA1, CA5, CA6)", async ({ page }) => {
  await page.clock.install();
  await setWindyState({ hang: true });
  await openPanel(page, "Mapa Windy");
  const windy = slide(page, "Mapa Windy");
  const contours = windy.getByTestId("eva-contours");
  await expect(contours).toHaveAttribute("data-status", "loading");
  await expect(contours).toHaveAttribute("aria-hidden", "true");
  const line = contours.locator("path").first();
  expect(await animationOf(line)).toBe("eva-contour");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animationOf(line)).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.runFor(16_000);
  await expect(contours).toHaveAttribute("data-status", "timeout");
  expect(await animationOf(line)).toBe("none");

  await resetWindy();
  await windy.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(windy.getByRole("status")).toHaveCount(0);
  await expect(contours).toHaveCount(0);
});

// CA8: o kit e o @ui-sdk ficam num pedaço próprio, baixado só com a identidade ativa.
test("o código do kit só é baixado na identidade Evangelion (CA8)", async ({ page }) => {
  const bodies: Promise<string>[] = [];
  page.on("response", (response) => {
    if (/\/_next\/static\/.*\.(js|css)/.test(response.url())) {
      bodies.push(response.text().catch(() => ""));
    }
  });
  const kit = /eu-emg-wall|eu-seg-item|eva-clock-field|eu-sync-plate/;
  for (const [identity, expected] of [
    ["cockpit", false],
    ["eva", true],
  ] as const) {
    bodies.length = 0;
    await setPreferences({ identity });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(kit.test((await Promise.all(bodies)).join("\n")), identity).toBe(expected);
  }
});
