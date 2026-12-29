import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  clearPreferences,
  clearProductivity,
  closeDb,
  setPreferences,
  setTimerRow,
  type StoredPreferences,
} from "./db";
import { kairoEvent, kairoTask, resetKairo, setKairoState } from "./kairo";
import { openMeteoForecast, resetOpenMeteo, setOpenMeteoState } from "./open-meteo";

// Identidade Cosmic (#138): trilho, cabeçalho, Hoje e Produtividade com os componentes do Cosmic UI,
// movimento do kit e código carregado só com ela ativa.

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
const meter = (page: Page) => page.getByTestId("cosmic-source-meter");
const animationOf = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).animationName);

async function openToday(page: Page, preferences: StoredPreferences = {}, now = NOW) {
  await setPreferences({ identity: "cosmic", weatherLocation: BRASILIA, ...preferences });
  await page.clock.install({ time: now });
  await page.goto("/");
  await expect(meter(page)).not.toHaveAttribute("data-state", "loading");
  await page.evaluate(() => document.fonts.ready);
}

async function openProductivity(page: Page) {
  await setPreferences({ identity: "cosmic" });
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
        // Fora da moldura mais próxima.
        const frame = item.closest(".cx-card, .cosmic-hud")?.getBoundingClientRect();
        const cut = frame && (rect.bottom > frame.bottom + 1 || rect.right > frame.right + 1);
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
  await expect(today.getByTestId("cosmic-weather")).toContainText("Brasília");
  await expect(today.getByRole("list", { name: "Relógios de outros fusos" })).toContainText(
    "Tóquio22:30",
  );
  await expect(today.getByRole("region", { name: "Tarefas do dia" })).toContainText("2 tarefas");
  await expect(today.getByRole("region", { name: "Próximo compromisso" })).toContainText("Reunião");
  await expect(meter(page)).toHaveAttribute("aria-hidden", "true");
  await expect(meter(page)).toContainText("Ao vivo");
  // Toda moldura é desenhada, e nenhuma chega ao leitor de tela.
  const frames = await page
    .locator("svg[data-frame]")
    .evaluateAll((items) =>
      items
        .filter((item) => !item.closest("[inert]"))
        .map((item) => [
          item.getAttribute("aria-hidden"),
          item.querySelectorAll("path").length > 0,
        ]),
    );
  expect(frames.length).toBeGreaterThanOrEqual(7);
  expect(frames.every(([hidden, drawn]) => hidden === "true" && drawn)).toBe(true);
});

test("as molduras acompanham o giro da tela (CA10)", async ({ page }) => {
  await openToday(page);
  for (const viewport of [VIEWPORTS[2], VIEWPORTS[0]]) {
    await page.setViewportSize(viewport);
    await expect
      .poll(() =>
        page.getByTestId("today-clock-module").evaluate((hud) => {
          const path = hud.querySelector("svg[data-frame] path")!.getBoundingClientRect();
          return Math.abs(path.width - hud.getBoundingClientRect().width);
        }),
      )
      .toBeLessThanOrEqual(2);
  }
});

const running = (page: Page) =>
  page.evaluate(
    () =>
      document.getAnimations().flatMap((item) => (item.playState === "running" ? [item] : []))
        .length,
  );

test("entrada: cada efeito toca uma vez, sem passar de 3 piscadas por segundo (CA7)", async ({
  page,
}) => {
  // Grava cada efeito do kit pedido ao navegador.
  await page.addInitScript(() => {
    const log: { steps: number[]; duration: number; el: string }[] = [];
    Object.assign(window, { cosmicLog: log });
    const original = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const steps = (frames as Keyframe[]).map((frame) =>
        frame.visibility === "hidden" ? 0 : Number(frame.opacity ?? 1),
      );
      const duration = Number((options as KeyframeAnimationOptions).duration);
      log.push({ steps, duration, el: this.getAttribute("data-testid") ?? this.tagName });
      return original.call(this, frames, options);
    };
  });
  await setKairoState({ tasks: [OVERDUE] });
  await openToday(page);
  type Entry = { steps: number[]; duration: number; el: string };
  const read = () =>
    page.evaluate(() => (window as unknown as { cosmicLog: Entry[] }).cosmicLog.slice());
  await expect
    .poll(async () => (await read()).map((entry) => entry.el))
    .toEqual(expect.arrayContaining(["today-clock-module", "cosmic-weather", "cosmic-overdue"]));
  const log = await read();
  expect(log.filter((entry) => entry.el === "cosmic-overdue")).toHaveLength(1);
  for (const { steps, duration, el } of log) {
    const step = duration / (steps.length - 1);
    const drops = steps.flatMap((value, i) => (i > 0 && value < steps[i - 1] ? [i * step] : []));
    const most = Math.max(
      0,
      ...drops.map((first) => drops.filter((at) => at >= first && at < first + 1000).length),
    );
    expect(most, el).toBeLessThanOrEqual(3);
  }

  // Volta ao painel: os cartões entram de novo, e a etiqueta de atraso não pisca outra vez.
  await page.waitForTimeout(1600);
  await page.getByRole("button", { name: "Ir para o painel Agenda" }).click();
  await page.getByRole("button", { name: "Ir para o painel Hoje" }).click();
  await expect
    .poll(async () => (await read()).filter((entry) => entry.el === "today-clock-module").length)
    .toBe(2);
  expect((await read()).filter((entry) => entry.el === "cosmic-overdue")).toHaveLength(1);
});

test("título decodifica ao trocar de painel, com o texto inteiro no lugar (CA4, CA7)", async ({
  page,
}) => {
  await openToday(page);
  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  const title = page.getByTestId("shell-brand");
  await expect(title).toContainText("Produtividade");
  await page.clock.runFor(120);
  await expect(title.locator(".sr-only")).toHaveText("Produtividade");
  await page.clock.runFor(700);
  await expect(title.locator(".sr-only")).toHaveCount(0);
  await expect(title).toHaveText(/Produtividade$/);
});

test("movimento reduzido: nada se move (CA8)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setKairoState({ tasks: [OVERDUE] });
  await openToday(page);
  await expect(page.getByTestId("cosmic-overdue")).toBeVisible();
  expect(await running(page)).toBe(0);
  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  await expect(page.getByTestId("shell-brand")).toHaveText(/Produtividade$/);
  expect(await running(page)).toBe(0);
});

test("painel fora de vista fica parado (CA8)", async ({ page }) => {
  await openToday(page);
  await expect(page.locator(".cx-meter > [data-on=true]").first()).toHaveCSS(
    "animation-name",
    "cx-breathe",
  );
  await page.getByRole("button", { name: "Ir para o painel Agenda" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.getAnimations().filter((item) => {
            const target = (item.effect as KeyframeEffect).target;
            return item.playState === "running" && target?.closest('[aria-label*=" de 8: Hoje"]');
          }).length,
      ),
    )
    .toBe(0);
});

test("falha da fonte: Signal Meter baixo e na cor de erro (CA3, CA7)", async ({ page }) => {
  await setKairoState({ tasksStatus: 500 });
  await openToday(page);
  await expect(meter(page)).toHaveAttribute("data-state", "error");
  await expect(meter(page)).toContainText("Sem sinal");
  await expect(meter(page).locator("[data-on=true]")).toHaveCount(1);
});

test("modo noturno: nada se move atrás dele, e o relógio fica em células fixas (CA5, CA8)", async ({
  page,
}) => {
  await setKairoState({ tasks: [OVERDUE] });
  await openToday(
    page,
    { nightMode: { enabled: true, start: "22:00", end: "06:00" } },
    new Date("2026-01-15T22:30:00-03:00"),
  );
  const night = region(page, "Modo noturno");
  await expect(night.locator("time")).toHaveText("22:30");
  await expect(night.locator("[data-digit]")).toHaveCount(4);
  expect(await running(page)).toBe(0);
});

test("compromisso começando: aviso no cartão por 15 s (CA7)", async ({ page }) => {
  await setKairoState({ events: [event("10:31")], tasks: [] });
  await openToday(page);
  const alarm = region(page, "Próximo compromisso").getByRole("alert");
  await expect(alarm).toHaveCount(0);
  await page.clock.runFor(41_000);
  await expect(alarm).toContainText("Reunião");
  await expect(alarm).toBeInViewport({ ratio: 1 });
  expect(await animationOf(alarm)).toBe("none");
  expect(await animationOf(alarm.locator("svg"))).toBe("cx-pulse");
  await page.clock.runFor(15_000);
  await expect(alarm).toHaveCount(0);
});

test("o relógio tem a mesma largura em 00:00 e 11:11 (CA5)", async ({ page }) => {
  await openToday(page);
  await expect(page.getByTestId("today-clock-module").locator("time")).toHaveText("10:30");
  const widths = await page
    .getByTestId("today-clock-module")
    .locator("time")
    .evaluate((clock) => {
      const digits = clock.querySelector<HTMLElement>(".cosmic-digits")!;
      const cells = digits.querySelectorAll("[data-digit]");
      return ["0", "1"].map((digit) => {
        cells.forEach((cell) => cell.setAttribute("data-char", digit));
        return digits.getBoundingClientRect().width;
      });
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
      await setPreferences({ identity: "cosmic" });
      await page.goto("/");
      await page.getByRole("link", { name: "Configurações", exact: true }).focus();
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
    if (close === "Reconhecer") {
      await expect(page.getByRole("link", { name: "Configurações", exact: true })).toBeFocused();
    }
    await expect(page.getByTestId("panel-header")).toContainText(
      close === "Abrir" ? "Produtividade" : where,
    );
  });
}

test("o código e a folha do kit só são baixados com a Cosmic ativa (CA9)", async ({ page }) => {
  const bodies: Promise<string>[] = [];
  page.on("response", (response) => {
    if (/\.(js|css)(\?|$)/.test(response.url())) bodies.push(response.text().catch(() => ""));
  });
  for (const [identity, expected] of [
    ["cockpit", false],
    ["scifi", false],
    ["cosmic", true],
  ] as const) {
    bodies.length = 0;
    await setPreferences({ identity });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const code = (await Promise.all(bodies)).join("\n");
    for (const mark of [/cx-orbit-core/, /cosmic-hud/, /data-scope/]) {
      expect(mark.test(code), `${identity} ${mark}`).toBe(expected);
    }
  }
});
