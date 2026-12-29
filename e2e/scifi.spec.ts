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

// Identidade Sci-Fi (#130): Hoje e Produtividade com os componentes do scificn/ui, movimento do kit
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
