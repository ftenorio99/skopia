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

// Identidade Caderno (#164): os três papéis com os componentes do sketchbook-ui, movimento do kit e código carregado só
// com ela ativa.

test.use({ timezoneId: "America/Sao_Paulo" });

const PAPERS = [
  { name: "Branco", identity: "sketch", theme: "light" },
  { name: "Grafite", identity: "sketch", theme: "dark" },
  { name: "Quadro de escola", identity: "sketch-board", theme: "dark" },
] as const;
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
const source = (page: Page) => page.getByTestId("sketch-source-status");
const animationOf = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).animationName);

async function openToday(page: Page, preferences: StoredPreferences = {}, now = NOW) {
  await setPreferences({ identity: "sketch-board", weatherLocation: BRASILIA, ...preferences });
  await page.clock.install({ time: now });
  await page.goto("/");
  await expect(source(page)).not.toHaveAttribute("data-state", "loading");
  await page.evaluate(() => document.fonts.ready);
}

async function openProductivity(page: Page) {
  await setPreferences({ identity: "sketch-board" });
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  const panel = region(page, "Produtividade");
  await expect(panel).toBeInViewport({ ratio: 1 });
  await expect(panel.getByRole("tablist")).toBeVisible();
  return panel;
}

// Texto e controles dentro do painel, que não rola, e nenhum texto abaixo de 10 px nem manuscrito abaixo de 18 px
// (CA6, CA11).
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
        const { fontSize, fontFamily } = getComputedStyle(item);
        const small = parseFloat(fontSize) < (/^"?Caveat/.test(fontFamily) ? 18 : 10);
        // Fora da moldura mais próxima.
        const frame = item.closest(".sk-card")?.getBoundingClientRect();
        const cut = frame && (rect.bottom > frame.bottom + 1 || rect.right > frame.right + 1);
        return out || small || cut ? [`${item.textContent} ${out} ${small} ${cut}`] : [];
      });
  });
  expect(problems).toEqual([]);
}

// Papel, traço, sombra e fita inteiros: nada passa da área visível nem encosta no trilho, e o traço tem a mesma
// espessura em toda peça (CA11).
async function expectOutlinesFit(page: Page, panel: Locator) {
  const problems = await panel.evaluate((element) => {
    const rail = document.querySelector("[data-testid=nav-rail]")!.getBoundingClientRect();
    const portrait = rail.width > rail.height;
    const area = element.getBoundingClientRect();
    return [...element.querySelectorAll<Element>(".sk-fill, .sk-shadow, .sk-line, .sk-tape")]
      .filter((item) => item.getBoundingClientRect().width > 0)
      .flatMap((item) => {
        const { left, right, top, bottom } = item.getBoundingClientRect();
        const fits =
          right + 1 <= window.innerWidth &&
          bottom + 1 <= (portrait ? rail.top : window.innerHeight) &&
          top >= area.top &&
          left - 1 >= (portrait ? 0 : rail.right);
        return fits ? [] : [`${item.getAttribute("class")} ${left} ${top} ${right} ${bottom}`];
      });
  });
  expect(problems).toEqual([]);
  const strokes = await panel.locator(".sk-card > .sk-outline .sk-line").evaluateAll((lines) =>
    lines.map((line) => {
      const { strokeWidth, vectorEffect } = getComputedStyle(line);
      return `${strokeWidth} ${vectorEffect}`;
    }),
  );
  expect(new Set(strokes)).toEqual(new Set(["2px non-scaling-stroke"]));
}

for (const [index, viewport] of VIEWPORTS.entries()) {
  // A medida não muda com o papel: cada tela usa um, e os três ficam cobertos.
  const { name, identity, theme } = PAPERS[(index + 2) % 3];
  test(`cabe em ${viewport.width}×${viewport.height} no papel ${name}, com alvos de 44 px (CA5, CA6, CA11)`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await setKairoState({
      events: [event("10:45", "Reunião de planejamento ".repeat(9).slice(0, 200))],
      tasks: [OVERDUE, DUE_TODAY],
    });
    await openToday(page, {
      identity,
      theme,
      clocks: CLOCKS,
      pomodoroDurations: { focus: 180, shortBreak: 5, longBreak: 15 },
    });
    await expectFits(page, region(page, "Hoje"));
    await expectOutlinesFit(page, region(page, "Hoje"));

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
      await expectOutlinesFit(page, panel);
      for (const target of await panel.locator("button:visible, label:visible").all()) {
        const box = await target.boundingBox();
        expect(box!.width, await target.innerText()).toBeGreaterThanOrEqual(44);
        expect(box!.height, await target.innerText()).toBeGreaterThanOrEqual(44);
        // Rótulo inteiro dentro do botão.
        expect(
          await target.evaluate((el) => {
            // O desenho passa da caixa de propósito; o texto, não.
            const outline = el.querySelector<SVGElement>(".sk-outline")!;
            outline.style.display = "none";
            const spill = el.scrollWidth - el.clientWidth;
            outline.style.display = "";
            return spill;
          }),
          await target.innerText(),
        ).toBeLessThanOrEqual(0);
      }
    }
  });
}

test("Hoje: mesmos nomes, dados e avisos das outras identidades, nos componentes do kit (CA3, CA4)", async ({
  page,
}) => {
  await setKairoState({ events: [event("10:45")], tasks: [OVERDUE, DUE_TODAY] });
  await openToday(page, { clocks: CLOCKS.slice(2) });
  const today = region(page, "Hoje");
  await expect(today.getByTestId("today-clock-module").locator("time")).toHaveText("10:30");
  await expect(today.getByTestId("sketch-weather")).toContainText("Brasília");
  await expect(today.getByRole("list", { name: "Relógios de outros fusos" })).toContainText(
    "Tóquio22:30",
  );
  await expect(today.getByRole("region", { name: "Tarefas do dia" })).toContainText("2 tarefas");
  await expect(today.getByRole("region", { name: "Próximo compromisso" })).toContainText("Reunião");
  await expect(today.locator("[data-slot=card]")).toHaveCount(6);
  await expect(source(page)).toHaveAttribute("aria-hidden", "true");
  await expect(source(page)).toHaveText("Ao vivo");
});

test("um papel por opção: a tela, o adesivo e a folha pautada (CA3, CA9)", async ({ page }) => {
  const canvases = new Set<string>();
  for (const { name, identity, theme } of PAPERS) {
    await setPreferences({ identity, theme });
    await page.goto("/");
    const today = region(page, "Hoje");
    await expect(today.locator('[data-variant="sticky"] [data-slot="tape"]')).toBeVisible();
    await expect(today.locator('[data-variant="notebook"] .sk-ruled')).toHaveCount(1);
    await expect(page.locator('[data-panel][aria-current="true"] > .sk-outline')).toBeVisible();
    canvases.add(
      await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue("--v2-canvas"),
      ),
    );
    // Nenhum filtro em lugar nenhum da página.
    const filtered = await page.evaluate(
      () =>
        [...document.querySelectorAll("*")].filter((element) => {
          const { filter, backdropFilter } = getComputedStyle(element);
          return filter !== "none" || backdropFilter !== "none" || element.tagName === "filter";
        }).length,
    );
    expect(filtered, name).toBe(0);
  }
  expect(canvases.size).toBe(3);
});

test("Configurações: um cartão Caderno, e cada papel salvo continua ao recarregar (CA12)", async ({
  page,
}) => {
  await setPreferences({ identity: "cockpit", theme: "dark" });
  await page.goto("/settings");
  await page.getByTestId("identity-option-sketch").click();
  await expect(page.getByRole("radio", { name: "Quadro de escola" })).toBeChecked();
  for (const { name, identity, theme } of PAPERS) {
    await page.goto("/settings");
    await page.getByTestId("identity-option-sketch").click();
    await page.getByRole("radio", { name }).check();
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-identity", identity);
    await page.goto("/settings");
    await expect(page.locator("html")).toHaveAttribute("data-identity", identity);
    await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${theme}\\b`));
    await expect(page.getByRole("radio", { name: "Caderno" })).toBeChecked();
    await expect(page.getByRole("radio", { name })).toBeChecked();
  }
});

const running = (page: Page) =>
  page.evaluate(
    () => document.getAnimations().filter((item) => item.playState === "running").length,
  );
test("movimento reduzido: nada se move (CA8)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setKairoState({ tasks: [OVERDUE] });
  await openToday(page);
  await expect(page.getByTestId("sketch-tag-overdue")).toBeVisible();
  expect(await running(page)).toBe(0);
  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  await expect(page.getByTestId("shell-brand")).toHaveText(/Produtividade$/);
  expect(await running(page)).toBe(0);
});

test("modo noturno: nada se move atrás dele (CA8)", async ({ page }) => {
  await setKairoState({ tasks: [OVERDUE] });
  await openToday(
    page,
    { nightMode: { enabled: true, start: "22:00", end: "06:00" } },
    new Date("2026-01-15T22:30:00-03:00"),
  );
  await expect(region(page, "Modo noturno").locator("time")).toHaveText("22:30");
  expect(await running(page)).toBe(0);
});

test("falha da fonte: ponto e texto de erro no cabeçalho (CA3)", async ({ page }) => {
  await setKairoState({ tasksStatus: 500 });
  await openToday(page);
  await expect(source(page)).toHaveAttribute("data-state", "error");
  await expect(source(page)).toHaveText("Com erro");
  await expect(source(page)).toHaveAttribute("data-tone", "danger");
});

test("compromisso começando: o Toast entra uma vez e some em 15 s (CA7)", async ({ page }) => {
  await setKairoState({
    events: [event("10:31", "Reunião de planejamento ".repeat(8))],
    tasks: [],
  });
  await openToday(page);
  const alarm = region(page, "Próximo compromisso").getByRole("alert");
  await expect(alarm).toHaveCount(0);
  await page.clock.runFor(41_000);
  await expect(alarm).toContainText("Reunião");
  await expect(alarm).toBeInViewport({ ratio: 1 });
  const lines = alarm.locator("p");
  await expect(lines).toHaveCount(2);
  expect(await animationOf(alarm)).toBe("sk-toast-in");
  // As duas linhas inteiras dentro do cartão.
  const card = (await alarm.boundingBox())!;
  const last = (await lines.last().boundingBox())!;
  expect(last.y + last.height).toBeLessThan(card.y + card.height);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animationOf(alarm)).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.runFor(15_000);
  await expect(alarm).toHaveCount(0);
});

test("o relógio e o contador têm a mesma largura em 0000 e 1111 (CA5)", async ({ page }) => {
  await openToday(page);
  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  await expect(page.getByTestId("productivity-clock")).toBeVisible();
  for (const selector of ["[data-testid=today-clock-module] time", ".sketch-dial-clock"]) {
    const digits = page.locator(selector).locator(".sketch-digits");
    const widths = await digits.evaluate((element) => {
      const cells = [...element.querySelectorAll<HTMLElement>("[data-char]")];
      const measure = (text: string) => {
        cells.forEach((cell, index) => (cell.dataset.char = text[index]));
        // Nenhum algarismo mais largo que a própria célula.
        const spill = cells.some((cell) => cell.scrollWidth > cell.clientWidth + 1);
        return [element.getBoundingClientRect().width, spill] as const;
      };
      return ["00:00", "11:11", "44:44"].map(measure);
    });
    expect(widths[0][0]).toBeGreaterThan(80);
    for (const [width, spill] of widths) {
      expect(width).toBeCloseTo(widths[0][0], 1);
      expect(spill).toBe(false);
    }
  }
});

test("o botão sobe 2 px e inclina mais enquanto apertado (CA7)", async ({ page }) => {
  const panel = await openProductivity(page);
  const button = panel.getByRole("button", { name: "Iniciar", exact: true });
  // Deslocamento vertical e inclinação, em graus.
  const look = () =>
    button.evaluate((element) => {
      const { b, a, f } = new DOMMatrix(getComputedStyle(element).transform);
      return [Math.round(f), Math.round((Math.atan2(b, a) * 1800) / Math.PI) / 10];
    });
  expect(await look()).toEqual([0, -0.8]);
  await button.hover();
  await page.mouse.down();
  await expect.poll(look).toEqual([-2, -1.5]);
  await page.mouse.up();
  await expect(panel.getByRole("button", { name: "Pausar" })).toBeVisible();
});

test("o foco do teclado tem anel próprio em todo controle (CA14)", async ({ page }) => {
  const panel = await openProductivity(page);
  const accent = await panel.evaluate((element) => {
    const probe = document.createElement("span");
    probe.style.color = "var(--v2-accent)";
    element.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
  await panel.getByRole("tab", { name: "Pomodoro" }).focus();
  // O anel é do teclado: sai do foco e volta por ele.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  const seen: string[] = [];
  for (let index = 0; index < 4; index++) {
    const [name, style, width, color] = await page.evaluate(() => {
      const active = document.activeElement as HTMLElement;
      const target = active.closest("label") ?? active;
      const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(target);
      return [target.textContent ?? "", outlineStyle, outlineWidth, outlineColor];
    });
    if (name) seen.push(name);
    expect([style, width, color], name).toEqual(["solid", "3px", accent]);
    await page.keyboard.press("Tab");
    if (await page.evaluate(() => !document.activeElement?.closest(".sketch-prod"))) break;
  }
  expect(seen.length).toBeGreaterThanOrEqual(3);
});

test("Produtividade: abas pelas setas, fases em rádios, sessões e contagem (CA3, CA4)", async ({
  page,
}) => {
  const panel = await openProductivity(page);
  await panel.getByRole("tab", { name: "Pomodoro" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(panel.getByRole("tab", { name: "Timer" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(panel.getByRole("tab", { name: "Timer" })).toHaveAttribute("aria-selected", "true");
  await expect(panel).toBeInViewport({ ratio: 1 });
  await panel.getByRole("tab", { name: "Pomodoro" }).click();
  await panel.getByRole("radio", { name: /Foco/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(panel.getByTestId("productivity-clock")).toHaveText("05:00");
  await expect(panel.getByRole("radio", { name: /Pausa curta/ })).toBeChecked();
  await expect(panel).toBeInViewport({ ratio: 1 });
  await expect(panel.getByTestId("sketch-sessions").locator(".sk-checkbox")).toHaveCount(4);
  await panel.getByRole("button", { name: "Iniciar", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Pausar" })).toBeVisible();
  await expect(panel.getByTestId("productivity-clock")).toHaveText(/^04:5\d$/);
  const bar = panel.getByTestId("sketch-progress").locator("> span");
  await expect
    .poll(async () => parseFloat((await bar.getAttribute("style"))!.split(":")[1]))
    .toBeLessThan(100);
});

for (const [close, where] of [
  ["Reconhecer", "Hoje"],
  ["Esc", "Produtividade"],
  ["Abrir", "Hoje"],
] as const) {
  test(`conclusão no painel ${where}: foco preso, ${close} fecha (CA7, CA13)`, async ({ page }) => {
    await setTimerRow({
      kind: "pomodoro",
      mode: "focus",
      status: "running",
      durationMs: 25 * MIN,
      endsAt: new Date(Date.now() + 5000),
      completedFocus: 1,
    });
    if (where === "Hoje") {
      await setPreferences({ identity: "sketch-board" });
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
    expect(await animationOf(alarm)).toBe("sk-modal-in");
    expect(await animationOf(alarm.locator(".sk-check-mark"))).toBe("sk-check-draw");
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

test("o código e a folha do kit só são baixados com o Caderno ativo (CA10)", async ({ page }) => {
  const bodies: Promise<string>[] = [];
  page.on("response", (response) => {
    if (/\.(js|css)(\?|$)/.test(response.url())) bodies.push(response.text().catch(() => ""));
  });
  for (const [identity, expected] of [
    ["cockpit", false],
    ["scifi", false],
    ["cosmic", false],
    ["glass", false],
    ["neobrutal", false],
    ["sketch", true],
    ["sketch-board", true],
  ] as const) {
    bodies.length = 0;
    await setPreferences({ identity });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const code = (await Promise.all(bodies)).join("\n");
    for (const mark of [/sk-modal/, /sketch-hero/, /sketch-source-status/]) {
      expect(mark.test(code), `${identity} ${mark}`).toBe(expected);
    }
  }
});
