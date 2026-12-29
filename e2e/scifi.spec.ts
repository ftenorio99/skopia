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

// Identidade Sci-Fi (#130, #132, #134, #136): telas com os componentes do scificn/ui, movimento do kit
// e código carregado só com ela ativa.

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
const badge = (page: Page) => page.getByTestId("scifi-source-badge");
const animationOf = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).animationName);

async function openToday(page: Page, preferences: StoredPreferences = {}, now = NOW) {
  await setPreferences({ identity: "scifi", weatherLocation: BRASILIA, ...preferences });
  await page.clock.install({ time: now });
  await page.goto("/");
  await expect(badge(page)).not.toHaveAttribute("data-state", "loading");
  await page.evaluate(() => document.fonts.ready);
}

async function openProductivity(page: Page) {
  await setPreferences({ identity: "scifi" });
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  const panel = region(page, "Produtividade");
  await expect(panel).toBeInViewport({ ratio: 1 });
  await expect(panel.getByRole("tablist")).toBeVisible();
  return panel;
}

// Texto e controles dentro do painel, que não rola, e nenhum texto abaixo de 10 px (CA6, CA10).
async function expectFits(page: Page, panel: Locator) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  const problems = await panel.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return [...element.querySelectorAll("h3, p, time, button, span, li, [role=tab]")]
      .filter((item) => !item.closest(".sr-only") && item.textContent?.trim())
      .flatMap((item) => {
        const rect = item.getBoundingClientRect();
        if (rect.width === 0) return [];
        const out =
          rect.left < box.left - 1 ||
          rect.right > box.right + 1 ||
          rect.top < box.top - 1 ||
          rect.bottom > box.bottom + 1;
        const small = parseFloat(getComputedStyle(item).fontSize) < 10;
        // Cortado por um contêiner menor (Panel tem `overflow: hidden`), fora as reticências.
        const clip = item.closest('[style*="clip-path"]')?.getBoundingClientRect();
        const cut = clip && (rect.bottom > clip.bottom + 1 || rect.right > clip.right + 1);
        return out || small || cut ? [`${item.textContent} ${out} ${small} ${cut}`] : [];
      });
  });
  expect(problems).toEqual([]);
}

for (const viewport of VIEWPORTS) {
  test(`cabe em ${viewport.width}×${viewport.height}, com alvos de 44 px (CA5, CA6, CA10)`, async ({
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
      const clock = panel.getByTestId("productivity-clock");
      await expect(clock).toHaveText(tab === "Timer" ? "05:00" : "180:00");
      expect(await clock.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
      await expectFits(page, panel);
      for (const target of await panel.locator("button:visible").all()) {
        const box = await target.boundingBox();
        expect(box!.width, await target.innerText()).toBeGreaterThanOrEqual(44);
        expect(box!.height, await target.innerText()).toBeGreaterThanOrEqual(44);
        // Rótulo inteiro dentro do botão.
        expect(
          await target.evaluate((el) => el.scrollWidth - el.clientWidth),
          await target.innerText(),
        ).toBeLessThanOrEqual(0);
      }
    }
  });
}

test("Hoje: mesmos nomes, dados e avisos das outras identidades (CA3, CA4)", async ({ page }) => {
  await setKairoState({ events: [event("10:45")], tasks: [OVERDUE, DUE_TODAY] });
  await openToday(page, { clocks: CLOCKS.slice(2) });
  const today = region(page, "Hoje");
  await expect(today.getByTestId("today-clock-module").locator("time")).toHaveText("10:30");
  await expect(today.getByTestId("scifi-weather")).toContainText("Brasília");
  await expect(today.getByRole("list", { name: "Relógios de outros fusos" })).toContainText(
    "Tóquio22:30",
  );
  await expect(today.getByRole("region", { name: "Tarefas do dia" })).toContainText("2 tarefas");
  await expect(today.getByRole("region", { name: "Próximo compromisso" })).toContainText("Reunião");
  await expect(badge(page)).toHaveAttribute("aria-hidden", "true");
  await expect(badge(page)).toContainText("Ativo");
});

test("movimento: tremulação, cursor e atraso; com movimento reduzido, nada (CA7, CA8)", async ({
  page,
}) => {
  await setKairoState({ tasks: [OVERDUE] });
  await openToday(page);
  const clock = page.getByTestId("today-clock-module").locator("time");
  const cursor = page.getByTestId("scifi-cursor").locator("span");
  const late = region(page, "Tarefas do dia").getByText("Atrasada");
  const rail = page.locator('[data-panel] [data-kind="overdue"]');
  expect(await animationOf(clock)).toBe("sf-flicker");
  expect(await animationOf(cursor)).toBe("sf-blink");
  expect(await animationOf(late)).toBe("sf-pulse");
  expect(await animationOf(rail)).toBe("sf-dim");

  // Nenhum efeito passa de 3 piscadas por segundo: conta as quedas de opacidade de cada um.
  const flashes = await page.evaluate(() =>
    document.getAnimations().flatMap((animation) => {
      const effect = animation.effect as KeyframeEffect;
      const duration = Number(effect.getTiming().duration);
      const opacity = effect
        .getKeyframes()
        .filter((frame) => frame.opacity !== undefined)
        .map((frame) => ({ at: frame.computedOffset * duration, value: Number(frame.opacity) }));
      const drops = opacity.filter((frame, i) => i > 0 && frame.value < opacity[i - 1].value);
      const windows = drops.map(
        (first) => drops.filter((d) => d.at >= first.at && d.at < first.at + 1000).length,
      );
      return Math.max(0, ...windows) * Math.max(1, Math.floor(1000 / duration));
    }),
  );
  expect(flashes.length).toBeGreaterThan(0);
  expect(Math.max(...flashes)).toBeLessThanOrEqual(3);

  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const moving of [clock, cursor, late, rail]) expect(await animationOf(moving)).toBe("none");
});

test("sem atraso nada pulsa, e o painel fora de vista fica parado (CA7, CA8)", async ({ page }) => {
  await setKairoState({ tasks: [DUE_TODAY] });
  await openToday(page);
  await expect(page.locator(".sf-pulse")).toHaveCount(0);
  await page.getByRole("button", { name: "Ir para o painel Agenda" }).click();
  await expect
    .poll(() => animationOf(page.getByTestId("today-clock-module").locator("time")))
    .toBe("none");
  expect(await animationOf(page.getByTestId("scifi-cursor").locator("span"))).toBe("none");
});

test("falha da fonte: Badge CRÍTICO pulsando no cabeçalho (CA7)", async ({ page }) => {
  await setKairoState({ tasksStatus: 500 });
  await openToday(page);
  await expect(badge(page)).toHaveAttribute("data-state", "error");
  await expect(badge(page)).toContainText("Crítico");
  expect(await animationOf(badge(page))).toBe("sf-pulse");
});

test("modo noturno: nada se move atrás dele (CA8)", async ({ page }) => {
  await setKairoState({ tasks: [OVERDUE] });
  await openToday(
    page,
    { nightMode: { enabled: true, start: "22:00", end: "06:00" } },
    new Date("2026-01-15T22:30:00-03:00"),
  );
  await expect(region(page, "Modo noturno")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.getAnimations().filter((item) => item.playState === "running").length,
    ),
  ).toBe(0);
});

test("compromisso começando: aviso no cartão por 15 s (CA7)", async ({ page }) => {
  await setKairoState({ events: [event("10:31")], tasks: [] });
  await openToday(page);
  const alarm = region(page, "Próximo compromisso").getByRole("alert");
  await expect(alarm).toHaveCount(0);
  await page.clock.runFor(41_000);
  await expect(alarm).toContainText("Reunião");
  await expect(alarm).toBeInViewport({ ratio: 1 });
  expect(await animationOf(alarm)).toBe("sf-pulse-inset");
  await page.clock.runFor(15_000);
  await expect(alarm).toHaveCount(0);
});

test("o relógio tem a mesma largura em 00:00 e 11:11 (CA5)", async ({ page }) => {
  await openToday(page);
  const widths = await page
    .getByTestId("today-clock-module")
    .locator("time")
    .evaluate((clock) => {
      const measure = (text: string) => {
        const probe = clock.cloneNode() as HTMLElement;
        probe.style.display = "inline-block";
        probe.textContent = text;
        clock.parentElement!.append(probe);
        const { width } = probe.getBoundingClientRect();
        probe.remove();
        return width;
      };
      return [measure("00:00"), measure("11:11")];
    });
  expect(widths[0]).toBeGreaterThan(100);
  expect(widths[1]).toBeCloseTo(widths[0], 1);
});

test("Produtividade: abas pelas setas, modos e contagem (CA4)", async ({ page }) => {
  const panel = await openProductivity(page);
  await panel.getByRole("tab", { name: "Pomodoro" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(panel.getByRole("tab", { name: "Timer" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(panel.getByRole("tab", { name: "Timer" })).toHaveAttribute("aria-selected", "true");
  await expect(panel).toBeInViewport({ ratio: 1 });
  await panel.getByRole("tab", { name: "Pomodoro" }).click();
  await panel.getByRole("button", { name: /Pausa curta/ }).click();
  await expect(panel.getByTestId("productivity-clock")).toHaveText("05:00");
  await expect(panel.getByRole("button", { name: /Pausa curta/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await panel.getByRole("button", { name: "Iniciar", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Pausar" })).toBeVisible();
  await expect(panel.getByTestId("productivity-clock")).toHaveText(/^04:5\d$/);
});

for (const [close, where] of [
  ["Reconhecer", "Hoje"],
  ["Esc", "Produtividade"],
  ["Abrir", "Hoje"],
] as const) {
  test(`conclusão no painel ${where}: foco preso, ${close} fecha (CA7, CA12)`, async ({ page }) => {
    await setTimerRow({
      kind: "pomodoro",
      mode: "focus",
      status: "running",
      durationMs: 25 * MIN,
      endsAt: new Date(Date.now() + 5000),
      completedFocus: 1,
    });
    if (where === "Hoje") {
      await setPreferences({ identity: "scifi" });
      await page.goto("/");
    } else {
      await openProductivity(page);
    }
    const alarm = page.getByRole("alertdialog", { name: "Concluído" });
    await expect(alarm).toBeVisible({ timeout: 15_000 });
    await expect(alarm).toContainText("Pomodoro concluído");
    await expect(alarm).toBeInViewport({ ratio: 1 });
    await expect(alarm.getByRole("button", { name: "Reconhecer" })).toBeFocused();
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press("Tab");
      expect(
        await page.evaluate(() => document.activeElement?.closest("[role=alertdialog]") !== null),
      ).toBe(true);
    }
    // Tocar fora e as setas não fecham nem trocam o painel.
    await page.mouse.click(3, 3);
    await page.keyboard.press("ArrowRight");
    await expect(alarm).toBeVisible();
    await expect(page.getByTestId("panel-header")).toContainText(where);

    if (close === "Esc") await page.keyboard.press("Escape");
    else await alarm.getByRole("button", { name: close }).click();
    await expect(alarm).toHaveCount(0);
    await expect(page.getByTestId("panel-header")).toContainText(
      close === "Abrir" ? "Produtividade" : where,
    );
  });
}

// Agenda, Tarefas e Central de Atenção (#132).

const slide = (page: Page, name: string) => page.locator(`[aria-label$=" de 8: ${name}"]`);

async function openPanel(
  page: Page,
  name: "Agenda" | "Tarefas" | "Atenção" | "Clima" | "Spotify" | "Mapa Windy",
  attentionRepos = ATTENTION_REPOS,
) {
  await setPreferences({ identity: "scifi", attentionRepos, weatherLocation: BRASILIA });
  await page.goto("/");
  await page.getByRole("button", { name: `Ir para o painel ${name}` }).click();
  await expect(slide(page, name)).toBeInViewport({ ratio: 1 });
  // O Mapa Windy não tem fonte de dados, então fica sem a etiqueta de estado.
  if (name !== "Mapa Windy") {
    await expect(badge(page)).not.toHaveAttribute("data-state", "loading");
  }
  await page.evaluate(() => document.fonts.ready);
}

for (const viewport of VIEWPORTS) {
  test(`Agenda, Tarefas e Atenção cabem em ${viewport.width}×${viewport.height} (#132, CA4)`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await setKairoState({
      events: [1, 2, 3, 4].map((n) => ({
        ...event(`1${n}:00`, "Reunião ".repeat(20)),
        id: `e${n}`,
        startDate: "2026-09-30",
        endDate: "2026-09-30",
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
      // Rótulos fixos nunca saem com reticências; os títulos de tarefa e de compromisso podem.
      const cut = await panel.evaluate((element) =>
        [
          ...element.querySelectorAll(
            "h3, [aria-pressed] *, [data-status] *, [class*='inset-ring-']",
          ),
        ]
          .filter((item) => item.scrollWidth > item.clientWidth + 1 && item.clientWidth > 0)
          .map((item) => item.textContent),
      );
      expect(cut, name).toEqual([]);
      for (const target of await panel.locator("button:visible, a:visible").all()) {
        const box = await target.boundingBox();
        expect(box!.width, await target.innerText()).toBeGreaterThanOrEqual(44);
        expect(box!.height, await target.innerText()).toBeGreaterThanOrEqual(44);
      }
    }
    await resetGitHub();
  });
}

test("Tarefas: checkbox vazio, marcado no Confirmar e na concluída; só o atraso pulsa (#132, CA1, CA2, CA5)", async ({
  page,
}) => {
  await page.clock.setFixedTime(NOW);
  await setKairoState({ tasks: [OVERDUE, DUE_TODAY] });
  await openPanel(page, "Tarefas");
  const tasks = slide(page, "Tarefas");
  await expect(tasks.getByTestId("tasks-pending-count")).toHaveText("2");
  const item = (title: string) => tasks.getByRole("listitem").filter({ hasText: title });
  const late = item("Pagar fatura").getByText("Atrasada", { exact: true });
  expect(await animationOf(late)).toBe("sf-tag-pulse");
  expect(await late.evaluate((element) => getComputedStyle(element).animationDuration)).toBe("2s");
  expect(await animationOf(item("Enviar relatório").getByText("Hoje", { exact: true }))).toBe(
    "none",
  );

  const check = item("Enviar relatório").getByTestId("scifi-check");
  await expect(check).toHaveAttribute("aria-hidden", "true");
  await expect(check).toHaveAttribute("data-state", "unchecked");
  await item("Enviar relatório").getByRole("button", { name: "Concluir" }).click();
  await expect(check).toHaveAttribute("data-state", "checked");
  await item("Enviar relatório").getByRole("button", { name: "Confirmar" }).click();
  await expect(tasks.getByTestId("tasks-pending-count")).toHaveText("1");
  await tasks.getByRole("button", { name: /^Concluídas/ }).click();
  await expect(check).toHaveAttribute("data-state", "checked");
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

test("Atenção: Status Grid com uma linha por categoria; só o crítico pulsa (#132, CA1, CA2, CA5)", async ({
  page,
}) => {
  await setGitHubState(typicalAttention());
  await openPanel(page, "Atenção");
  const attention = attentionPanel(page);
  const summary = attention.getByRole("group", { name: "Precisa de você" });
  await expect(summary.getByTestId("attention-total")).toHaveText("7");
  await expect(summary.locator("[data-status]")).toHaveCount(6);
  await expect(summary.locator('[data-status="CRITICAL"]')).toHaveCount(3);
  const list = attention.getByTestId("attention-list");
  expect(await animationOf(list.getByText("Escalonada", { exact: true }))).toBe("sf-tag-pulse");
  expect(await animationOf(list.getByText("Spec para aprovar", { exact: true }))).toBe("none");
  await resetGitHub();
});

test("Agenda: dia selecionado com o texto de sempre, e hoje marcado (#132, CA1, CA2)", async ({
  page,
}) => {
  await page.clock.setFixedTime(NOW);
  await setKairoState({ events: [event("10:45")] });
  await openPanel(page, "Agenda");
  const agenda = slide(page, "Agenda");
  await expect(agenda.getByTestId("agenda-day-number")).toHaveText("15");
  await agenda.getByRole("button", { name: "20 de Janeiro 2026" }).click();
  await expect(agenda.getByTestId("agenda-day-number")).toHaveText("20");
  await expect(agenda.locator('[data-date="2026-01-20"]')).toHaveAttribute("aria-pressed", "true");
  await expect(agenda.locator('[aria-current="date"]')).toHaveAttribute("data-date", "2026-01-15");
});

// Clima, Spotify e Mapa Windy (#134). O tamanho, os alvos e os piores casos na `scifi` estão nas
// suítes de cada painel (`weather`, `spotify` e `windy-cabine-v2`).

test("Clima: gráfico dos 5 dias decorativo, com os textos de sempre (#134, CA1, CA2)", async ({
  page,
}) => {
  await openPanel(page, "Clima");
  const weather = slide(page, "Clima");
  await expect(weather.getByTestId("weather-temperature")).toHaveText("28°");
  const chart = weather.getByTestId("scifi-forecast");
  await expect(chart).toBeVisible();
  await expect(chart).toHaveAttribute("aria-hidden", "true");
  expect((await chart.boundingBox())!.height).toBeGreaterThanOrEqual(24);
});

test("Spotify: o ponto pisca só tocando, à vista e sem movimento reduzido (#134, CA1, CA5, CA6)", async ({
  page,
}) => {
  await clearSpotify();
  await resetFakeSpotify();
  await openPanel(page, "Spotify");
  const spotify = slide(page, "Spotify");
  await connectThroughOAuth(page, spotify.getByRole("link", { name: "Conectar Spotify" }));
  const state = spotify.getByTestId("spotify-state");
  const dot = () =>
    state.evaluate((element) => {
      const { animationName, animationDuration } = getComputedStyle(element, "::before");
      return animationName === "none" ? "none" : `${animationName} ${animationDuration}`;
    });
  await expect(state).toHaveText("Tocando");
  await expect.poll(dot).toBe("sf-blink 1s");

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await dot()).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(dot).toBe("sf-blink 1s");
  await page.getByRole("button", { name: "Ir para o painel Hoje" }).click();
  await expect.poll(dot).toBe("none");

  await setFakeSpotifyState({ isPlaying: false });
  await openPanel(page, "Spotify");
  await expect(state).toHaveText("Pausado");
  expect(await dot()).toBe("none");
  await clearSpotify();
  await resetFakeSpotify();
});

test("Mapa Windy: terminal só até o mapa chegar (#134, CA1, CA5, CA6)", async ({ page }) => {
  await page.clock.install();
  await setWindyState({ hang: true });
  await openPanel(page, "Mapa Windy");
  const windy = slide(page, "Mapa Windy");
  const terminal = windy.getByTestId("scifi-terminal");
  const cursor = windy.getByTestId("scifi-terminal-cursor");
  await expect(terminal).toHaveAttribute("data-status", "loading");
  await expect(terminal).toHaveAttribute("aria-hidden", "true");
  expect(await animationOf(cursor)).toBe("sf-blink");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animationOf(cursor)).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.runFor(16_000);
  await expect(terminal).toHaveAttribute("data-status", "timeout");
  await expect(terminal).toContainText("sem resposta");

  await resetWindy();
  await windy.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(windy.getByRole("status")).toHaveCount(0);
  await expect(terminal).toHaveCount(0);
});

// Configurações, login e diálogos (#136).

// Sem rolagem horizontal, com alvos de 44 px (o campo vale pelo rótulo em volta) e textos inteiros.
async function expectForm(root: Locator) {
  expect(
    await root.evaluate((element) => {
      const problems: string[] = [];
      if (document.documentElement.scrollWidth > window.innerWidth) problems.push("rolagem");
      for (const item of element.querySelectorAll<HTMLElement>(
        "button, a[class~='min-h-11'], input:not([type=hidden]), textarea",
      )) {
        const target = item.closest("label") ?? item;
        const { width, height } = target.getBoundingClientRect();
        const name = item.getAttribute("aria-label") ?? item.textContent ?? item.id;
        if (width < 43.5 || height < 43.5) problems.push(`alvo ${name} ${width}×${height}`);
        if (item.tagName === "BUTTON" && item.scrollWidth > item.clientWidth + 1) {
          problems.push(`cortado ${name}`);
        }
      }
      return problems;
    }),
  ).toEqual([]);
}

// Contraste do texto com o fundo opaco mais próximo, medido em sRGB por um canvas.
const lowContrast = (root: Locator) =>
  root.evaluate((element) => {
    const context = document.createElement("canvas").getContext("2d", {
      willReadFrequently: true,
    })!;
    const luminance = (color: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      if (a < 255) return null;
      const [x, y, z] = [r, g, b].map((value) => {
        const c = value / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * x + 0.7152 * y + 0.0722 * z;
    };
    return [
      ...element.querySelectorAll<HTMLElement>(
        "legend, label, button:not(:disabled), input, p, h2",
      ),
    ]
      .filter(
        (item) => item.checkVisibility() && !item.closest(".sr-only, [data-testid^=identity]"),
      )
      .flatMap((item) => {
        let behind: HTMLElement | null = item;
        while (behind && luminance(getComputedStyle(behind).backgroundColor) === null) {
          behind = behind.parentElement;
        }
        const text = luminance(getComputedStyle(item).color) ?? 0;
        const back = luminance(getComputedStyle(behind ?? document.body).backgroundColor) ?? 0;
        const ratio = (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05);
        return ratio < 4.5 ? [`${item.textContent || item.id}: ${ratio.toFixed(2)}`] : [];
      });
  });

const anonymous = { storageState: { cookies: [], origins: [] }, baseURL: "http://127.0.0.1:3100" };
const SCIFI_COOKIE = { name: "skopia-identity", value: "scifi", url: "http://127.0.0.1:3100" };

for (const theme of ["dark", "light"] as const) {
  test(`Configurações no tema ${theme}: controles do kit, alvos e contraste (#136, CA1, CA4, CA5)`, async ({
    page,
  }) => {
    await setPreferences({ identity: "scifi", theme, clocks: CLOCKS });
    await page.goto("/settings");
    const main = page.getByRole("main");
    await expect(page.getByRole("button", { name: "Salvar", exact: true })).toHaveCSS(
      "font-size",
      "13px",
    );
    await page.evaluate(() => document.fonts.ready);
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await expectForm(main);
    }
    expect(await lowContrast(main)).toEqual([]);
    // Switch de 44 × 22 no liga e desliga; Checkbox do kit nas escolhas.
    await expect(page.getByRole("checkbox", { name: "Hoje visível" })).toHaveCSS("width", "44px");
    await expect(page.getByRole("radio", { name: "Hoje inicial" })).toHaveCSS("width", "20px");
  });
}

test("Configurações: toque, teclado e Salvar como sempre (#136, CA2)", async ({ page }) => {
  await setPreferences({ identity: "scifi" });
  await page.goto("/settings");
  const night = page.getByRole("checkbox", { name: "Ativar modo noturno" });
  const before = await night.isChecked();
  await page.getByText("Ativar modo noturno").click();
  expect(await night.isChecked()).toBe(!before);
  await night.press("Space");
  expect(await night.isChecked()).toBe(before);
  await page.getByRole("radio", { name: "Escuro" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: "Claro" })).toBeChecked();
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Preferências salvas.")).toBeVisible();
  await expect(page.locator("html")).toHaveClass(/light/);
});

test("login: diálogo do kit, com borda vermelha no erro, sem corte (#136, CA1, CA2, CA4, CA5)", async ({
  browser,
}) => {
  const context = await browser.newContext(anonymous);
  await context.addCookies([SCIFI_COOKIE]);
  const page = await context.newPage();
  await page.route("**/api/auth/sign-in/email", (route) =>
    route.fulfill({ status: 401, json: { message: "não" } }),
  );
  await page.goto("/login");
  const form = page.locator("form");
  await expect(form).toHaveCSS("border-top-width", "1px");
  const calm = await form.evaluate((element) => getComputedStyle(element).borderTopColor);
  await page.getByLabel("E-mail").fill("alguem@exemplo.com");
  await page.getByLabel("Senha").fill("errada");
  await page.getByLabel("Senha").press("Enter");
  await expect(form.getByRole("alert")).toHaveText("E-mail ou senha incorretos.");
  await expect(form).not.toHaveCSS("border-top-color", calm);
  expect(await lowContrast(form)).toEqual([]);
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    await expectForm(page.getByRole("main"));
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
    ).toBeLessThanOrEqual(0);
  }
  await context.close();
});

test("Spotify: playlists e dispositivos no diálogo do kit (#136, CA1, CA2, CA4)", async ({
  page,
}) => {
  await clearSpotify();
  await resetFakeSpotify();
  await setPreferences({ identity: "scifi" });
  await openPanel(page, "Spotify");
  await connectThroughOAuth(
    page,
    region(page, "Spotify").getByRole("link", { name: "Conectar Spotify" }),
  );
  await openPanel(page, "Spotify");
  for (const name of ["Playlists", "Dispositivos"]) {
    const opener = region(page, "Spotify").getByRole("button", { name });
    await opener.click();
    const dialog = page.getByRole("dialog", { name });
    await expect(dialog.getByRole("listitem").first()).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Fechar" })).toHaveCSS(
      "border-top-width",
      "1px",
    );
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await expectForm(dialog);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  }
  await clearSpotify();
  await resetFakeSpotify();
});

test("o código do kit só é baixado na identidade Sci-Fi (CA9)", async ({ page }) => {
  const bodies: Promise<string>[] = [];
  page.on("response", (response) => {
    if (/\/_next\/static\/.*\.js/.test(response.url())) {
      bodies.push(response.text().catch(() => ""));
    }
  });
  const kit = /scifi-source-badge|scifi-progress|scifi-cursor/;
  for (const [identity, expected] of [
    ["cockpit", false],
    ["eva", false],
    ["scifi", true],
  ] as const) {
    bodies.length = 0;
    await setPreferences({ identity });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(kit.test((await Promise.all(bodies)).join("\n")), identity).toBe(expected);
  }
});
