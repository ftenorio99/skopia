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

// Identidade Caderno (#164, #166, #168, #170): os três papéis com os componentes do sketchbook-ui, movimento do kit e código carregado só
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

// Agenda, Tarefas e Central de Atenção (#166).

const slide = (page: Page, name: string) => page.locator(`[aria-label$=" de 8: ${name}"]`);

async function openPanel(
  page: Page,
  name: "Agenda" | "Tarefas" | "Atenção" | "Clima" | "Spotify" | "Mapa Windy",
  preferences: StoredPreferences = {},
) {
  await setPreferences({
    identity: "sketch-board",
    attentionRepos: ATTENTION_REPOS,
    weatherLocation: BRASILIA,
    ...preferences,
  });
  await page.goto("/");
  await page.getByRole("button", { name: `Ir para o painel ${name}` }).click();
  await expect(slide(page, name)).toBeInViewport({ ratio: 1 });
  // O Mapa Windy não tem fonte de dados, então fica sem o estado no cabeçalho.
  if (name !== "Mapa Windy") {
    await expect(source(page)).not.toHaveAttribute("data-state", "loading");
  }
  await page.evaluate(() => document.fonts.ready);
}

for (const [index, viewport] of VIEWPORTS.entries()) {
  const { name: paper, identity, theme } = PAPERS[index % 3];
  test(`Agenda, Tarefas e Atenção cabem em ${viewport.width}×${viewport.height} no papel ${paper} (#166, CA1, CA4, CA5)`, async ({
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
      tasks: [
        OVERDUE,
        DUE_TODAY,
        ...["t3", "t4"].map((id) =>
          kairoTask(id, { title: "Longa ".repeat(30), dueDate: "2026-09-30" }),
        ),
      ],
    });
    // O máximo tem contagens de dois dígitos em cada categoria e "99+" no total.
    await setGitHubState(maximumAttention());
    // Setembro tem o nome de mês mais longo.
    await page.clock.setFixedTime(new Date("2026-09-30T10:30:00-03:00"));
    for (const name of ["Agenda", "Tarefas", "Atenção"] as const) {
      await openPanel(page, name, { identity, theme, attentionRepos: MAXIMUM_REPOS });
      const panel = slide(page, name);
      await expect(panel.getByRole("listitem")).toHaveCount(4);
      await expectFits(page, panel);
      const look = await panel.evaluate((element) => {
        const all = [...element.querySelectorAll<HTMLElement>("*")];
        const frames = element.querySelectorAll<HTMLElement>(
          "[data-testid$='-side'], [data-testid='agenda-calendar'], [data-testid$='-list'] > ul",
        );
        return {
          // Papel e traço recortados pelos caminhos do kit.
          drawn: [...frames].every((frame) =>
            ["::before", "::after"].every((part) =>
              getComputedStyle(frame, part).maskImage.includes("svg"),
            ),
          ),
          frames: frames.length,
          // O papel inteiro na área visível, sem encostar no trilho.
          hidden: [...frames].filter((frame) => {
            const { left, right, top, bottom } = frame.getBoundingClientRect();
            const rail = document.querySelector("[data-testid=nav-rail]")!.getBoundingClientRect();
            const portrait = rail.width > rail.height;
            return (
              left < (portrait ? 0 : rail.right) ||
              right > window.innerWidth ||
              top < element.getBoundingClientRect().top ||
              bottom > (portrait ? rail.top : window.innerHeight)
            );
          }).length,
          // Os itens ficam dentro do papel.
          spill: [...frames].filter((frame) =>
            [...frame.querySelectorAll("li, button, a, p")].some((item) => {
              const [inner, outer] = [item.getBoundingClientRect(), frame.getBoundingClientRect()];
              return (
                inner.left < outer.left ||
                inner.right > outer.right ||
                inner.top < outer.top ||
                inner.bottom > outer.bottom
              );
            }),
          ).length,
          filtered: all.filter((item) => {
            const { filter, backdropFilter } = getComputedStyle(item);
            return filter !== "none" || backdropFilter !== "none";
          }).length,
          // Rótulos fixos nunca saem com reticências; os títulos de tarefa e de compromisso podem.
          cut: [
            ...element.querySelectorAll(
              "h3, [aria-pressed] *, [data-testid^='attention-count-'] *, [class*='inset-ring-v2-']",
            ),
          ]
            .filter((item) => item.scrollWidth > item.clientWidth + 1 && item.clientWidth > 0)
            .map((item) => item.textContent),
          moving: element.getAnimations({ subtree: true }).length,
        };
      });
      expect(look, name).toEqual({
        drawn: true,
        frames: 2,
        hidden: 0,
        spill: 0,
        filtered: 0,
        cut: [],
        moving: 0,
      });
      for (const target of await panel.locator("button:visible, a:visible").all()) {
        const box = await target.boundingBox();
        expect(Math.round(box!.width), await target.innerText()).toBeGreaterThanOrEqual(44);
        expect(Math.round(box!.height), await target.innerText()).toBeGreaterThanOrEqual(44);
      }
    }
    await resetGitHub();
  });
}

test("Tarefas: caixa vazia, riscada no Confirmar e marcada na concluída (#166, CA1, CA2)", async ({
  page,
}) => {
  await page.clock.setFixedTime(NOW);
  await setKairoState({ tasks: [OVERDUE, DUE_TODAY] });
  await openPanel(page, "Tarefas");
  const tasks = slide(page, "Tarefas");
  await expect(tasks.getByTestId("tasks-pending-count")).toHaveText("2");
  const item = tasks.getByRole("listitem").filter({ hasText: "Enviar relatório" });
  const check = item.locator("[data-slot=checkbox]");
  await expect(check).toHaveAttribute("aria-hidden", "true");
  await expect(check).toHaveAttribute("data-checked", "false");
  const paper = (button: Locator) =>
    button.evaluate((element) => getComputedStyle(element, "::before").backgroundColor);
  const idle = await paper(item.getByRole("button", { name: "Concluir" }));
  await item.getByRole("button", { name: "Concluir" }).click();
  await expect(check).toHaveAttribute("data-checked", "true");
  expect(await animationOf(check.locator(".sk-check-mark"))).toBe("sk-check-draw");
  const confirm = item.getByRole("button", { name: "Confirmar" });
  expect(await paper(confirm)).not.toBe(idle);
  // O filtro ativo tem o mesmo preenchimento do "Confirmar".
  expect(await paper(tasks.locator('[aria-pressed="true"]'))).toBe(await paper(confirm));
  await confirm.click();
  await expect(tasks.getByTestId("tasks-pending-count")).toHaveText("1");
  await tasks.getByRole("button", { name: /^Concluídas/ }).click();
  await expect(check).toHaveAttribute("data-checked", "true");
  expect(await animationOf(check.locator(".sk-check-mark"))).toBe("none");
});

test("Atenção: cada item com o símbolo do tipo, fora do leitor de tela (#166, CA1, CA2)", async ({
  page,
}) => {
  await setGitHubState(typicalAttention());
  await openPanel(page, "Atenção");
  const attention = attentionPanel(page);
  await expect(attention.getByTestId("attention-total")).toHaveText("7");
  const symbol = (tag: string) =>
    attention
      .getByRole("listitem")
      .filter({ has: page.getByText(tag, { exact: true }) })
      .locator("[data-slot=avatar]")
      .first();
  await expect(symbol("Escalonada")).toHaveAttribute("data-type", "error");
  await expect(symbol("Escalonada")).toHaveAttribute("aria-hidden", "true");
  await expect(symbol("Spec para aprovar")).toHaveAttribute("data-type", "info");
  await attention.getByRole("button", { name: /^Concluído/ }).click();
  await expect(attention.locator("[data-slot=avatar]").first()).toHaveAttribute(
    "data-type",
    "success",
  );
  await resetGitHub();
});

test("Agenda: marcado, hoje e os dois juntos com desenhos diferentes (#166, CA1, CA2)", async ({
  page,
}) => {
  await page.clock.setFixedTime(NOW);
  await setKairoState({ events: [event("10:45")] });
  await openPanel(page, "Agenda");
  const agenda = slide(page, "Agenda");
  await expect(agenda.getByTestId("agenda-day-number")).toHaveText("15");
  const look = (date: string) =>
    agenda.locator(`[data-date="${date}"]`).evaluate((element) => {
      const paper = getComputedStyle(element, "::before").backgroundColor;
      const { backgroundColor, maskImage } = getComputedStyle(element, "::after");
      return `${paper} ${backgroundColor} ${maskImage}`;
    });
  const both = await look("2026-01-15");
  await agenda.getByRole("button", { name: "20 de Janeiro 2026" }).click();
  await expect(agenda.getByTestId("agenda-day-number")).toHaveText("20");
  await expect(agenda.locator('[data-date="2026-01-20"]')).toHaveAttribute("aria-pressed", "true");
  await expect(agenda.locator('[aria-current="date"]')).toHaveAttribute("data-date", "2026-01-15");
  const looks = [
    both,
    await look("2026-01-20"),
    await look("2026-01-15"),
    await look("2026-01-16"),
  ];
  expect(new Set(looks).size).toBe(4);
});

// Clima, Spotify e Mapa Windy (#168). O tamanho, os alvos e os piores casos também estão nas suítes de cada painel
// (`weather`, `spotify` e `windy-cabine-v2`).

// Papel e traço de cada peça, dentro da área visível, sem filtro e sem letra manuscrita abaixo de 18 px.
async function expectDrawn(page: Page, name: string, frames: string[]) {
  const result = await slide(page, name).evaluate((element, ids) => {
    const rail = document.querySelector("[data-testid=nav-rail]")!.getBoundingClientRect();
    const portrait = rail.width > rail.height;
    const problems: string[] = [];
    for (const id of ids) {
      const frame = element.querySelector(`[data-testid="${id}"]`)!;
      const { left, right, top, bottom } = frame.getBoundingClientRect();
      const drawn = ["::before", "::after"].every((part) =>
        getComputedStyle(frame, part).maskImage.includes("svg"),
      );
      const inside =
        left >= (portrait ? 0 : rail.right) &&
        right <= window.innerWidth &&
        top >= element.getBoundingClientRect().top &&
        bottom <= (portrait ? rail.top : window.innerHeight);
      if (!drawn || !inside) problems.push(`${id} ${drawn} ${inside}`);
      for (const item of frame.querySelectorAll("button, a, p, li")) {
        const box = item.getBoundingClientRect();
        if (item.closest(".sr-only") || box.width <= 1) continue;
        if (box.right > right || box.bottom > bottom) problems.push(`${id}: ${item.textContent}`);
      }
    }
    for (const item of element.querySelectorAll("*")) {
      const { filter, backdropFilter, fontFamily, fontSize } = getComputedStyle(item);
      if (filter !== "none" || backdropFilter !== "none") problems.push("filtro");
      const own = [...item.childNodes].some((node) => node.nodeType === 3 && node.textContent);
      if (own && /^"?Caveat/.test(fontFamily) && parseFloat(fontSize) < 18) {
        problems.push(`${item.textContent} ${fontSize}`);
      }
    }
    return problems;
  }, frames);
  expect(result, name).toEqual([]);
}

for (const [index, viewport] of VIEWPORTS.entries()) {
  const { name: paper, identity, theme } = PAPERS[(index + 1) % 3];
  test(`Clima, Spotify e Mapa Windy: traço inteiro em ${viewport.width}×${viewport.height} no papel ${paper} (#168, CA1, CA4)`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await clearSpotify();
    await resetFakeSpotify();
    await openPanel(page, "Spotify", { identity, theme });
    await expectDrawn(page, "Spotify", ["spotify-empty"]);
    await connectThroughOAuth(page, page.getByRole("link", { name: "Conectar Spotify" }));
    await openPanel(page, "Spotify", { identity, theme });
    await expectDrawn(page, "Spotify", ["spotify-cover", "spotify-player", "spotify-state"]);
    // Os botões de baixo não encostam no contorno do cartão.
    const box = async (id: string) => (await slide(page, "Spotify").getByTestId(id).boundingBox())!;
    const [player, footer] = [await box("spotify-player"), await box("spotify-footer")];
    expect(player.y + player.height - footer.y - footer.height).toBeGreaterThanOrEqual(6);
    await openPanel(page, "Clima", { identity, theme });
    await expectDrawn(page, "Clima", ["weather-now", "weather-days"]);
    await openPanel(page, "Mapa Windy", { identity, theme });
    await expectDrawn(page, "Mapa Windy", ["windy-frame"]);
    await clearSpotify();
  });
}

test("Clima: agora no adesivo com fita e amplitude em rabisco (#168, CA1, CA2)", async ({
  page,
}) => {
  await openPanel(page, "Clima");
  const weather = slide(page, "Clima");
  await expect(weather.getByTestId("weather-temperature")).toHaveText("28°");
  const colors = await weather.getByTestId("weather-now").evaluate((element) => {
    const probe = document.createElement("span");
    element.append(probe);
    const [sticky, tape] = ["--sk-sticky", "--sk-tape"].map((name) => {
      probe.style.backgroundColor = `var(${name})`;
      return getComputedStyle(probe).backgroundColor;
    });
    probe.remove();
    const strip = element.querySelector(":scope > span[aria-hidden]:first-child")!;
    return [
      getComputedStyle(element, "::before").backgroundColor === sticky,
      getComputedStyle(strip).backgroundColor === tape,
      strip.getBoundingClientRect().width > 40,
    ];
  });
  expect(colors).toEqual([true, true, true]);
  const segment = weather.getByTestId("weather-segment").first();
  expect(await segment.evaluate((element) => getComputedStyle(element).maskImage)).toContain("svg");
});

test("Spotify: etiqueta acesa só tocando e capa livre (#168, CA1, CA5)", async ({ page }) => {
  await clearSpotify();
  await resetFakeSpotify();
  await openPanel(page, "Spotify");
  const spotify = slide(page, "Spotify");
  await connectThroughOAuth(page, spotify.getByRole("link", { name: "Conectar Spotify" }));
  const state = spotify.getByTestId("spotify-state");
  const paper = () =>
    state.evaluate((element) => getComputedStyle(element, "::before").backgroundColor);
  await expect(state).toHaveText("Tocando");
  const lit = await paper();
  // O elemento no centro e nos cantos da capa é a própria imagem.
  const image = spotify.getByTestId("spotify-cover").getByRole("img");
  await expect(image).toBeVisible();
  expect(
    await image.evaluate((element) => {
      const { left, top, width, height } = element.getBoundingClientRect();
      return [0.05, 0.5, 0.95].every(
        (at) => document.elementFromPoint(left + width * at, top + height * at) === element,
      );
    }),
  ).toBe(true);
  await setFakeSpotifyState({ isPlaying: false });
  await openPanel(page, "Spotify");
  await expect(state).toHaveText("Pausado");
  expect(await paper()).not.toBe(lit);
  await clearSpotify();
  await resetFakeSpotify();
});

test("Mapa Windy: ampulheta só até o mapa chegar (#168, CA1, CA5, CA6)", async ({ page }) => {
  await page.clock.install();
  await setWindyState({ hang: true });
  await openPanel(page, "Mapa Windy");
  const windy = slide(page, "Mapa Windy");
  const backdrop = windy.getByTestId("sketch-windy");
  const hourglass = backdrop.locator("[data-slot=spinner]");
  await expect(backdrop).toHaveAttribute("data-status", "loading");
  await expect(backdrop).toHaveAttribute("aria-hidden", "true");
  expect(await animationOf(hourglass)).toBe("sk-flip");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animationOf(hourglass)).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.runFor(16_000);
  await expect(backdrop).toHaveAttribute("data-status", "timeout");
  await expect(hourglass).toHaveCount(0);
  await expect(windy.getByRole("alert")).toBeVisible();

  await resetWindy();
  await windy.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(windy.getByRole("status")).toHaveCount(0);
  await expect(backdrop).toHaveCount(0);
});

// Configurações, login e diálogos (#170).

// Sem rolagem horizontal, com alvos de 44 px (o campo vale pelo rótulo em volta), textos inteiros nos botões e
// manuscrito de 18 px ou mais.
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
      for (const item of element.querySelectorAll<HTMLElement>("*")) {
        // A miniatura de uma identidade tem a letra dela.
        if (item.closest("[data-identity]:not(html)") || !item.textContent?.trim()) continue;
        const { fontFamily, fontSize } = getComputedStyle(item);
        if (/^"?Caveat/.test(fontFamily) && parseFloat(fontSize) < 18) {
          problems.push(`letra ${item.textContent} ${fontSize}`);
        }
      }
      return problems;
    }),
  ).toEqual([]);
}
const maskOf = (locator: Locator, pseudo = "::after") =>
  locator.evaluate((element, name) => getComputedStyle(element, name).maskImage, pseudo);
const paperOf = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element, "::before").backgroundColor);

for (const { name, identity, theme } of PAPERS) {
  test(`Configurações no papel ${name}: cartões e controles do kit, em toda largura (#170, CA1, CA4)`, async ({
    page,
  }) => {
    await setPreferences({ identity, theme, clocks: CLOCKS });
    await page.goto("/settings");
    const main = page.getByRole("main");
    const night = page.getByRole("checkbox", { name: "Ativar modo noturno" });
    await expect(night).toHaveCSS("width", "46px");
    await page.evaluate(() => document.fonts.ready);
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await expectForm(main);
    }
    const cards = main.locator("form > fieldset, section");
    const frames = await cards.evaluateAll((all) =>
      all.map((card) => {
        const { maskImage, content } = getComputedStyle(card, "::after");
        return maskImage.includes("svg") && content === '""';
      }),
    );
    expect(frames.length).toBeGreaterThan(8);
    expect(frames.every(Boolean)).toBe(true);
    // Switch e Radio: marcado e desmarcado têm desenhos diferentes, não só cores.
    const today = page.getByRole("radio", { name: "Hoje inicial" });
    const agenda = page.getByRole("radio", { name: "Agenda inicial" });
    expect(await maskOf(today)).not.toBe(await maskOf(agenda));
    expect(await maskOf(page.getByRole("checkbox", { name: "Hoje visível" }))).not.toBe(
      await maskOf(night),
    );
    // Tabs: o rádio cobre a opção inteira, e o papel da escolhida é outro.
    await expect(page.getByRole("radio", { name })).toHaveCSS("opacity", "0");
    const option = (text: string) => main.locator("label").filter({ hasText: text });
    const other = PAPERS.find((paper) => paper.name !== name)!.name;
    expect(await paperOf(option(name))).not.toBe(await paperOf(option(other)));
    await expect(page.getByLabel("Nome do local")).toHaveCSS("background-image", /svg/);
  });
}

test("Configurações: toque, teclado, Salvar e erro como sempre (#170, CA2)", async ({ page }) => {
  await setPreferences({ identity: "sketch-board" });
  await page.goto("/settings");
  const night = page.getByRole("checkbox", { name: "Ativar modo noturno" });
  const before = await night.isChecked();
  await page.getByText("Ativar modo noturno").click();
  expect(await night.isChecked()).toBe(!before);
  await night.press("Space");
  expect(await night.isChecked()).toBe(before);
  await page.getByRole("radio", { name: "Quadro de escola" }).focus();
  await page.keyboard.press("ArrowUp");
  const graphite = page.getByRole("radio", { name: "Grafite" });
  await expect(graphite).toBeChecked();
  // O foco pelo teclado aparece no rótulo, porque o rádio é transparente.
  expect(
    await graphite.evaluate((input) => getComputedStyle(input.closest("label")!).outlineWidth),
  ).toBe("3px");
  const focus = page.getByLabel("Foco", { exact: true });
  const minutes = await focus.inputValue();
  await focus.fill("999");
  const save = page.getByRole("button", { name: "Salvar", exact: true });
  await save.click();
  await expect(page.locator("form > [role=alert]")).toBeVisible();
  await focus.fill(minutes);
  await save.click();
  await expect(page.getByText("Preferências salvas.")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-identity", "sketch");
});

for (const { name, identity } of PAPERS.slice(1)) {
  test(`login no papel ${name}: adesivo com fita e campo na cor de erro, sem corte (#170, CA1, CA2, CA4)`, async ({
    browser,
  }) => {
    const baseURL = "http://127.0.0.1:3100";
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
      baseURL,
    });
    await context.addCookies([{ name: "skopia-identity", value: identity, url: baseURL }]);
    const page = await context.newPage();
    await page.route("**/api/auth/sign-in/email", (route) =>
      route.fulfill({ status: 401, json: { message: "não" } }),
    );
    await page.goto("/login");
    const tape = page.locator('[data-login-ornament="rule"]');
    await expect(tape).toBeVisible();
    await expect(tape).toHaveAttribute("aria-hidden", "true");
    const email = page.getByLabel("E-mail");
    const drawing = () => email.evaluate((input) => getComputedStyle(input).backgroundImage);
    const calm = await drawing();
    expect(calm).toContain("svg");
    await email.fill("alguem@exemplo.com");
    await page.getByLabel("Senha").fill("errada");
    await page.getByLabel("Senha").press("Enter");
    await expect(page.locator("form").getByRole("alert")).toHaveText("E-mail ou senha incorretos.");
    expect(await drawing()).not.toBe(calm);
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await expectForm(page.getByRole("main"));
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
      ).toBeLessThanOrEqual(0);
      // A fita prende o cartão: cruza a borda de cima, sem chegar ao nome do app nem ao primeiro campo.
      const box = (await tape.boundingBox())!;
      const card = (await page.locator("form").boundingBox())!;
      const label = (await page.getByText("E-mail", { exact: true }).boundingBox())!;
      expect(box.y).toBeLessThan(card.y);
      expect(box.y + box.height).toBeGreaterThan(card.y);
      expect(box.y + box.height).toBeLessThanOrEqual(label.y);
    }
    await context.close();
  });
}

test("Spotify: playlists e dispositivos no Modal do kit, sem movimento (#170, CA1, CA2, CA4)", async ({
  page,
}) => {
  await clearSpotify();
  await resetFakeSpotify();
  await setPreferences({ identity: "sketch-board" });
  await openPanel(page, "Spotify");
  await connectThroughOAuth(
    page,
    slide(page, "Spotify").getByRole("link", { name: "Conectar Spotify" }),
  );
  await openPanel(page, "Spotify");
  for (const name of ["Playlists", "Dispositivos"]) {
    const opener = slide(page, "Spotify").getByRole("button", { name });
    await opener.click();
    const dialog = page.getByRole("dialog", { name });
    await expect(dialog.getByRole("listitem").first()).toBeVisible();
    expect(await maskOf(dialog)).toContain("svg");
    expect(await animationOf(dialog)).toBe("none");
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await expectForm(dialog);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  }
  await clearSpotify();
  await resetFakeSpotify();
});
