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

// Identidade Neobrutal (#154, #156, #158, #160): telas com os componentes do neobrutalism-components, movimento do kit e código carregado
// só com ela ativa.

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
const source = (page: Page) => page.getByTestId("neobrutal-source-status");
const animationOf = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).animationName);

async function openToday(page: Page, preferences: StoredPreferences = {}, now = NOW) {
  await setPreferences({ identity: "neobrutal", weatherLocation: BRASILIA, ...preferences });
  await page.clock.install({ time: now });
  await page.goto("/");
  await expect(source(page)).not.toHaveAttribute("data-state", "loading");
  await page.evaluate(() => document.fonts.ready);
}

async function openProductivity(page: Page) {
  await setPreferences({ identity: "neobrutal" });
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  const panel = region(page, "Produtividade");
  await expect(panel).toBeInViewport({ ratio: 1 });
  await expect(panel.getByRole("tablist")).toBeVisible();
  return panel;
}

// Texto e controles dentro do painel, que não rola, e nenhum texto abaixo de 10 px (CA6, CA11).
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
        const frame = item.closest(".nb-card")?.getBoundingClientRect();
        const cut = frame && (rect.bottom > frame.bottom + 1 || rect.right > frame.right + 1);
        return out || small || cut ? [`${item.textContent} ${out} ${small} ${cut}`] : [];
      });
  });
  expect(problems).toEqual([]);
}

// Sombras e contornos inteiros: nada passa da área visível nem encosta no trilho (CA11).
async function expectShadowsFit(page: Page, panel: Locator) {
  const problems = await panel.evaluate((element) => {
    const rail = document.querySelector("[data-testid=nav-rail]")!.getBoundingClientRect();
    const portrait = rail.width > rail.height;
    return [...element.querySelectorAll<HTMLElement>("*")]
      .filter((item) => getComputedStyle(item).boxShadow.includes("4px 4px 0px 0px"))
      .flatMap((item) => {
        const { left, right, bottom, width } = item.getBoundingClientRect();
        const floor = portrait ? rail.top : window.innerHeight;
        const fits =
          right + 4 <= window.innerWidth &&
          bottom + 4 <= floor &&
          left >= (portrait ? 0 : rail.right);
        return width === 0 || fits ? [] : [`${item.textContent} ${right} ${bottom}`];
      });
  });
  expect(problems).toEqual([]);
}

for (const viewport of VIEWPORTS) {
  test(`cabe em ${viewport.width}×${viewport.height}, com alvos de 44 px (CA5, CA6, CA11)`, async ({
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
    await expectShadowsFit(page, region(page, "Hoje"));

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
      await expectShadowsFit(page, panel);
      for (const target of await panel.locator("button:visible, label:visible").all()) {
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

test("Hoje: mesmos nomes, dados e avisos das outras identidades, nos componentes do kit (CA3, CA4)", async ({
  page,
}) => {
  await setKairoState({ events: [event("10:45")], tasks: [OVERDUE, DUE_TODAY] });
  await openToday(page, { clocks: CLOCKS.slice(2) });
  const today = region(page, "Hoje");
  await expect(today.getByTestId("today-clock-module").locator("time")).toHaveText("10:30");
  await expect(today.getByTestId("neobrutal-weather")).toContainText("Brasília");
  await expect(today.getByRole("list", { name: "Relógios de outros fusos" })).toContainText(
    "Tóquio22:30",
  );
  await expect(today.getByRole("region", { name: "Tarefas do dia" })).toContainText("2 tarefas");
  await expect(today.getByRole("region", { name: "Próximo compromisso" })).toContainText("Reunião");
  await expect(today.locator("[data-slot=card]")).toHaveCount(6);
  await expect(source(page)).toHaveAttribute("aria-hidden", "true");
  await expect(source(page)).toHaveText("Ao vivo");
});

const running = (page: Page) =>
  page.evaluate(
    () => document.getAnimations().filter((item) => item.playState === "running").length,
  );
test("movimento reduzido: nada se move (CA8)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setKairoState({ tasks: [OVERDUE] });
  await openToday(page);
  await expect(page.getByTestId("neobrutal-tag-overdue")).toBeVisible();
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

test("falha da fonte: etiqueta de erro no cabeçalho (CA3)", async ({ page }) => {
  await setKairoState({ tasksStatus: 500 });
  await openToday(page);
  await expect(source(page)).toHaveAttribute("data-state", "error");
  await expect(source(page)).toHaveText("Com erro");
  await expect(source(page).locator("[data-tone=danger]")).toHaveCount(1);
});

test("compromisso começando: nome parado e faixa correndo por 15 s (CA7)", async ({ page }) => {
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
  for (const line of await lines.all()) expect(await animationOf(line)).toBe("none");
  const marquee = alarm.getByTestId("neobrutal-marquee");
  await expect(marquee).toHaveAttribute("aria-hidden", "true");
  expect(await animationOf(marquee.locator("> div"))).toBe("nb-marquee");
  // As três linhas inteiras dentro do cartão.
  expect(await alarm.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animationOf(marquee.locator("> div"))).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.runFor(15_000);
  await expect(alarm).toHaveCount(0);
});

test("o relógio e o contador têm a mesma largura em 0000 e 1111 (CA5)", async ({ page }) => {
  await openToday(page);
  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  await expect(page.getByTestId("productivity-clock")).toBeVisible();
  for (const selector of ["[data-testid=today-clock-module] time", ".neobrutal-dial-clock"]) {
    const digits = page.locator(selector).locator(".neobrutal-digits");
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

test("o botão afunda na sombra, e o toque na quina de cima continua valendo (CA6, CA7)", async ({
  page,
}) => {
  const panel = await openProductivity(page);
  const button = panel.getByRole("button", { name: "Iniciar", exact: true });
  const look = () =>
    button.evaluate((element) => {
      const { transform, boxShadow } = getComputedStyle(element);
      return [transform, boxShadow];
    });
  const [idle, shadow] = await look();
  expect(idle).toBe("none");
  expect(shadow).toContain("4px 4px 0px 0px");
  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 1);
  await page.mouse.down();
  await expect.poll(look).toEqual(["matrix(1, 0, 0, 1, 4, 4)", "none"]);
  await page.mouse.up();
  await expect(panel.getByRole("button", { name: "Pausar" })).toBeVisible();
});

test("cada cor de ação pinta os preenchimentos com o tom do kit, com texto preto (CA9)", async ({
  page,
}) => {
  const fills = new Set<string>();
  for (const accent of ["green", "blue", "amber", "violet", "cyan"] as const) {
    for (const theme of ["dark", "light"] as const) {
      await setPreferences({ identity: "neobrutal", accent, theme });
      await page.goto("/");
      const hero = page.getByTestId("today-clock-module");
      await expect(hero).toBeVisible();
      const item = page.locator('[data-panel][aria-current="true"]');
      const [heroFill, heroInk, railFill, railInk] = await Promise.all([
        hero.evaluate((el) => getComputedStyle(el).backgroundColor),
        hero.locator("time").evaluate((el) => getComputedStyle(el).color),
        item.evaluate((el) => getComputedStyle(el, "::before").backgroundColor),
        // A cor do item tem transição: vale a do fim.
        item.evaluate(async (el) => {
          await Promise.all(el.getAnimations({ subtree: true }).map(({ finished }) => finished));
          return getComputedStyle(el).color;
        }),
      ]);
      expect(railFill).toBe(heroFill);
      expect([heroInk, railInk]).toEqual(["lab(0 0 0)", "lab(0 0 0)"]);
      fills.add(heroFill);
    }
  }
  expect(fills.size).toBe(5);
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
    if (await page.evaluate(() => !document.activeElement?.closest(".neobrutal-prod"))) break;
  }
  expect(seen.length).toBeGreaterThanOrEqual(3);
});

test("Produtividade: abas pelas setas, fases em rádios, estrelas e contagem (CA3, CA4)", async ({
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
  await expect(panel.getByTestId("neobrutal-stars").locator("svg")).toHaveCount(4);
  await panel.getByRole("button", { name: "Iniciar", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Pausar" })).toBeVisible();
  await expect(panel.getByTestId("productivity-clock")).toHaveText(/^04:5\d$/);
  await expect
    .poll(async () =>
      Number(await panel.getByTestId("neobrutal-progress").getAttribute("data-fraction")),
    )
    .toBeLessThan(1);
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
      await setPreferences({ identity: "neobrutal" });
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
    expect(await animationOf(alarm.locator("svg"))).toBe("nb-orbit");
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

test("o código e a folha do kit só são baixados com a Neobrutal ativa (CA10)", async ({ page }) => {
  const bodies: Promise<string>[] = [];
  page.on("response", (response) => {
    if (/\.(js|css)(\?|$)/.test(response.url())) bodies.push(response.text().catch(() => ""));
  });
  for (const [identity, expected] of [
    ["cockpit", false],
    ["scifi", false],
    ["cosmic", false],
    ["glass", false],
    ["neobrutal", true],
  ] as const) {
    bodies.length = 0;
    await setPreferences({ identity });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const code = (await Promise.all(bodies)).join("\n");
    for (const mark of [/nb-dialog/, /neobrutal-hero/, /neobrutal-source-status/]) {
      expect(mark.test(code), `${identity} ${mark}`).toBe(expected);
    }
  }
});

// Agenda, Tarefas e Central de Atenção (#156).

const slide = (page: Page, name: string) => page.locator(`[aria-label$=" de 8: ${name}"]`);

async function openPanel(
  page: Page,
  name: "Agenda" | "Tarefas" | "Atenção" | "Clima" | "Spotify" | "Mapa Windy",
  attentionRepos = ATTENTION_REPOS,
) {
  await setPreferences({ identity: "neobrutal", attentionRepos, weatherLocation: BRASILIA });
  await page.goto("/");
  await page.getByRole("button", { name: `Ir para o painel ${name}` }).click();
  await expect(slide(page, name)).toBeInViewport({ ratio: 1 });
  // O Mapa Windy não tem fonte de dados, então fica sem o estado no cabeçalho.
  if (name !== "Mapa Windy") {
    await expect(source(page)).not.toHaveAttribute("data-state", "loading");
  }
  await page.evaluate(() => document.fonts.ready);
}

// Preenchimentos vivos (--main e --fill-*) com texto ou ícone de outra cor que não o preto.
const litWithoutBlack = (panel: Locator) =>
  panel.evaluate((element) => {
    const probe = document.createElement("span");
    element.append(probe);
    const vivid = ["--main", "--fill-ok", "--fill-warn", "--fill-danger"].map((name) => {
      probe.style.backgroundColor = `var(${name})`;
      return getComputedStyle(probe).backgroundColor;
    });
    probe.remove();
    const lit = [...element.querySelectorAll("*")].filter((item) =>
      vivid.includes(getComputedStyle(item).backgroundColor),
    );
    const wrong = lit
      .flatMap((item) => [item, ...item.querySelectorAll("*")])
      .filter(
        (item) => !item.closest(".nb-checkbox") || lit.includes(item.closest(".nb-checkbox")!),
      )
      // A miniatura de uma identidade tem as cores dela, e a marca da escolhida fica num círculo preto.
      .filter((item) => !item.closest("[data-identity]:not(html), [data-testid='identity-check']"))
      // Só conta o que se lê: texto próprio ou ícone. Barra de gráfico e de progresso não têm nenhum dos dois.
      .filter(
        (item) =>
          item.matches("svg") ||
          [...item.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim()),
      )
      .filter((item) => getComputedStyle(item).color !== "lab(0 0 0)")
      .map((item) => item.textContent);
    return { count: lit.length, wrong };
  });

for (const viewport of VIEWPORTS) {
  test(`Agenda, Tarefas e Atenção cabem em ${viewport.width}×${viewport.height} (#156, CA4, CA6)`, async ({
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
      await expectShadowsFit(page, panel);
      const { count, wrong } = await litWithoutBlack(panel);
      expect(count, name).toBeGreaterThan(0);
      expect(wrong, name).toEqual([]);
      // Rótulos fixos nunca saem com reticências nem vazam; os títulos de tarefa e de compromisso podem.
      const cut = await panel.evaluate((element) =>
        [
          ...element.querySelectorAll(
            "h3, [aria-pressed] *, [data-testid^='attention-count-'] *, [class*='inset-ring-']",
          ),
        ]
          .filter((item) => item.scrollWidth > item.clientWidth + 1 && item.clientWidth > 0)
          .map((item) => item.textContent),
      );
      expect(cut, name).toEqual([]);
      for (const target of await panel.locator("button:visible, a:visible").all()) {
        const box = await target.boundingBox();
        expect(Math.round(box!.width), await target.innerText()).toBeGreaterThanOrEqual(44);
        expect(Math.round(box!.height), await target.innerText()).toBeGreaterThanOrEqual(44);
      }
    }
    await resetGitHub();
  });
}

test("Tarefas: caixa vazia, marcada no Confirmar e na concluída, sem movimento (#156, CA1, CA2, CA5)", async ({
  page,
}) => {
  await page.clock.setFixedTime(NOW);
  await setKairoState({ tasks: [OVERDUE, DUE_TODAY] });
  await openPanel(page, "Tarefas");
  const tasks = slide(page, "Tarefas");
  await expect(tasks.getByTestId("tasks-pending-count")).toHaveText("2");
  const item = (title: string) => tasks.getByRole("listitem").filter({ hasText: title });
  const moving = await tasks.evaluate((element) => element.getAnimations({ subtree: true }).length);
  expect(moving).toBe(0);

  const check = item("Enviar relatório").getByTestId("neobrutal-check");
  await expect(check).toHaveAttribute("aria-hidden", "true");
  await expect(check).toHaveAttribute("data-state", "unchecked");
  await item("Enviar relatório").getByRole("button", { name: "Concluir" }).click();
  await expect(check).toHaveAttribute("data-state", "checked");
  await item("Enviar relatório").getByRole("button", { name: "Confirmar" }).click();
  await expect(tasks.getByTestId("tasks-pending-count")).toHaveText("1");
  await tasks.getByRole("button", { name: /^Concluídas/ }).click();
  await expect(check).toHaveAttribute("data-state", "checked");
  await tasks.getByRole("button", { name: /^Próximas/ }).click();
});

test("Atenção: cada item com o ícone do tipo, fora do leitor de tela (#156, CA1, CA2)", async ({
  page,
}) => {
  await setGitHubState(typicalAttention());
  await openPanel(page, "Atenção");
  const attention = attentionPanel(page);
  await expect(attention.getByTestId("attention-total")).toHaveText("7");
  const icon = (tag: string) =>
    attention
      .getByRole("listitem")
      .filter({ has: page.getByText(tag, { exact: true }) })
      .locator("[data-slot=item-media]")
      .first();
  await expect(icon("Escalonada")).toHaveAttribute("data-type", "error");
  await expect(icon("Escalonada")).toHaveAttribute("aria-hidden", "true");
  await expect(icon("Spec para aprovar")).toHaveAttribute("data-type", "info");
  await attention.getByRole("button", { name: /^Concluído/ }).click();
  await expect(attention.locator("[data-slot=item-media]").first()).toHaveAttribute(
    "data-type",
    "success",
  );
  await resetGitHub();
});

test("Agenda: dia marcado e hoje com desenhos diferentes, e o texto de sempre (#156, CA1, CA2)", async ({
  page,
}) => {
  await page.clock.setFixedTime(NOW);
  await setKairoState({ events: [event("10:45")] });
  await openPanel(page, "Agenda");
  const agenda = slide(page, "Agenda");
  await expect(agenda.getByTestId("agenda-day-number")).toHaveText("15");
  await agenda.getByRole("button", { name: "20 de Janeiro 2026" }).click();
  await expect(agenda.getByTestId("agenda-day-number")).toHaveText("20");
  const look = (date: string) =>
    agenda.locator(`[data-date="${date}"]`).evaluate((element) => {
      const { backgroundColor, boxShadow } = getComputedStyle(element);
      return `${backgroundColor} ${boxShadow}`;
    });
  await expect(agenda.locator('[data-date="2026-01-20"]')).toHaveAttribute("aria-pressed", "true");
  await expect(agenda.locator('[aria-current="date"]')).toHaveAttribute("data-date", "2026-01-15");
  const looks = [await look("2026-01-20"), await look("2026-01-15"), await look("2026-01-16")];
  expect(new Set(looks).size).toBe(3);
});

// Clima, Spotify e Mapa Windy (#158). O tamanho, os alvos e os piores casos na `neobrutal` estão nas suítes de cada
// painel (`weather`, `spotify` e `windy-cabine-v2`).

for (const viewport of VIEWPORTS) {
  test(`Clima, Spotify e Mapa Windy: sombras inteiras em ${viewport.width}×${viewport.height} (#158, CA4)`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await clearSpotify();
    await resetFakeSpotify();
    await openPanel(page, "Spotify");
    await expectShadowsFit(page, slide(page, "Spotify"));
    await connectThroughOAuth(page, page.getByRole("link", { name: "Conectar Spotify" }));
    for (const name of ["Spotify", "Clima", "Mapa Windy"] as const) {
      await openPanel(page, name);
      await expectShadowsFit(page, slide(page, name));
    }
    await clearSpotify();
  });
}

test("Clima: gráfico das máximas decorativo, com os textos de sempre (#158, CA1, CA2, CA7)", async ({
  page,
}) => {
  await openPanel(page, "Clima");
  const weather = slide(page, "Clima");
  await expect(weather.getByTestId("weather-temperature")).toHaveText("28°");
  const chart = weather.getByTestId("neobrutal-forecast");
  await expect(chart).toHaveAttribute("aria-hidden", "true");
  await expect(chart.locator("[data-max]")).toHaveCount(1);
  expect((await chart.boundingBox())!.height).toBeGreaterThanOrEqual(24);
  const { count, wrong } = await litWithoutBlack(weather);
  expect(count).toBeGreaterThan(0);
  expect(wrong).toEqual([]);
});

test("Spotify: ponto aceso só tocando, capa livre e avisos na cor viva (#158, CA1, CA5, CA7)", async ({
  page,
}) => {
  await clearSpotify();
  await resetFakeSpotify();
  await openPanel(page, "Spotify");
  const spotify = slide(page, "Spotify");
  expect((await litWithoutBlack(spotify)).wrong).toEqual([]);
  await connectThroughOAuth(page, spotify.getByRole("link", { name: "Conectar Spotify" }));
  const state = spotify.getByTestId("spotify-state");
  const dot = () =>
    state.evaluate((element) => getComputedStyle(element, "::before").backgroundColor);
  await expect(state).toHaveText("Tocando");
  const lit = await dot();
  expect((await litWithoutBlack(spotify)).wrong).toEqual([]);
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
  expect(await dot()).not.toBe(lit);
  await clearSpotify();
  await resetFakeSpotify();
});

test("Mapa Windy: Skeleton só até o mapa chegar (#158, CA1, CA5, CA6, CA7)", async ({ page }) => {
  await page.clock.install();
  await setWindyState({ hang: true });
  await openPanel(page, "Mapa Windy");
  const windy = slide(page, "Mapa Windy");
  const backdrop = windy.getByTestId("neobrutal-windy");
  const skeleton = backdrop.locator("[data-slot=skeleton]");
  await expect(backdrop).toHaveAttribute("data-status", "loading");
  await expect(backdrop).toHaveAttribute("aria-hidden", "true");
  expect(await animationOf(skeleton)).toBe("nb-pulse");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animationOf(skeleton)).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.runFor(16_000);
  await expect(backdrop).toHaveAttribute("data-status", "timeout");
  await expect(skeleton).toHaveCount(0);
  await expect(windy.getByRole("alert")).toBeVisible();
  expect((await litWithoutBlack(windy)).wrong).toEqual([]);

  await resetWindy();
  await windy.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(windy.getByRole("status")).toHaveCount(0);
  await expect(backdrop).toHaveCount(0);
});

// Configurações, login e diálogos (#160).

// Sem rolagem horizontal, com alvos de 44 px (o campo vale pelo rótulo em volta), textos inteiros e sombras dentro
// da tela.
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
      for (const item of [element, ...element.querySelectorAll<HTMLElement>("*")]) {
        if (!getComputedStyle(item).boxShadow.includes("4px 4px 0px 0px")) continue;
        const { right } = item.getBoundingClientRect();
        if (right + 4 > window.innerWidth) problems.push(`sombra ${item.tagName} ${right}`);
      }
      return problems;
    }),
  ).toEqual([]);
}

for (const theme of ["dark", "light"] as const) {
  test(`Configurações no tema ${theme}: cartões e controles do kit, em toda largura (#160, CA1, CA4, CA5)`, async ({
    page,
  }) => {
    await setPreferences({ identity: "neobrutal", theme, clocks: CLOCKS });
    await page.goto("/settings");
    const main = page.getByRole("main");
    await expect(main).toHaveCSS("background-image", /repeating-linear-gradient/);
    await page.evaluate(() => document.fonts.ready);
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await expectForm(main);
    }
    await expect(page.getByRole("checkbox", { name: "Hoje visível" })).toHaveCSS("width", "48px");
    await expect(page.getByRole("radio", { name: "Hoje inicial" })).toHaveCSS("width", "20px");
    // Toggle Group: o rádio cobre a opção inteira, e o rótulo mostra a escolha.
    await expect(page.getByRole("radio", { name: "Escuro" })).toHaveCSS("opacity", "0");
    const cards = await main.locator("form > fieldset, section").evaluateAll((all) =>
      all.map((card) => {
        const { borderTopWidth, boxShadow } = getComputedStyle(card);
        return `${borderTopWidth} ${boxShadow.includes("4px 4px 0px 0px")}`;
      }),
    );
    expect(new Set(cards)).toEqual(new Set(["2px true"]));
    const { count, wrong } = await litWithoutBlack(main);
    expect(count).toBeGreaterThan(0);
    expect(wrong).toEqual([]);
  });
}

test("Configurações: toque, teclado, Salvar e erro como sempre (#160, CA2, CA5)", async ({
  page,
}) => {
  await setPreferences({ identity: "neobrutal" });
  await page.goto("/settings");
  const night = page.getByRole("checkbox", { name: "Ativar modo noturno" });
  const before = await night.isChecked();
  await page.getByText("Ativar modo noturno").click();
  expect(await night.isChecked()).toBe(!before);
  await night.press("Space");
  expect(await night.isChecked()).toBe(before);
  const light = page.getByRole("radio", { name: "Claro" });
  await page.getByRole("radio", { name: "Escuro" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(light).toBeChecked();
  // O foco pelo teclado aparece no rótulo, porque o rádio é transparente.
  expect(
    await light.evaluate((input) => getComputedStyle(input.closest("label")!).outlineWidth),
  ).toBe("3px");
  const focus = page.getByLabel("Foco", { exact: true });
  const minutes = await focus.inputValue();
  await focus.fill("999");
  const save = page.getByRole("button", { name: "Salvar", exact: true });
  await save.click();
  await expect(page.locator("form > [role=alert]")).toBeVisible();
  await focus.fill(minutes);
  // O toque na quina de cima vale, mesmo com o botão afundado na sombra.
  await save.scrollIntoViewIfNeeded();
  const box = (await save.boundingBox())!;
  await page.mouse.move(box.x + 6, box.y + 1);
  await page.mouse.down();
  await expect(save).toHaveCSS("transform", "matrix(1, 0, 0, 1, 4, 4)");
  await page.mouse.up();
  await expect(page.getByText("Preferências salvas.")).toBeVisible();
  await expect(page.locator("html")).toHaveClass(/light/);
});

test("login: Card do kit, com o campo na cor de erro, sem corte (#160, CA1, CA2, CA4, CA5)", async ({
  browser,
}) => {
  const baseURL = "http://127.0.0.1:3100";
  const context = await browser.newContext({
    storageState: { cookies: [], origins: [] },
    baseURL,
  });
  await context.addCookies([{ name: "skopia-identity", value: "neobrutal", url: baseURL }]);
  const page = await context.newPage();
  await page.route("**/api/auth/sign-in/email", (route) =>
    route.fulfill({ status: 401, json: { message: "não" } }),
  );
  await page.goto("/login");
  const main = page.getByRole("main");
  await expect(page.locator("form")).toHaveCSS("box-shadow", /4px 4px 0px 0px/);
  const email = page.getByLabel("E-mail");
  const border = () => email.evaluate((input) => getComputedStyle(input).borderTopColor);
  const calm = await border();
  await email.fill("alguem@exemplo.com");
  await page.getByLabel("Senha").fill("errada");
  await page.getByLabel("Senha").press("Enter");
  await expect(page.locator("form").getByRole("alert")).toHaveText("E-mail ou senha incorretos.");
  expect(await border()).not.toBe(calm);
  expect(await litWithoutBlack(main)).toEqual({ count: 1, wrong: [] });
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    await expectForm(main);
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
    ).toBeLessThanOrEqual(0);
  }
  await context.close();
});

test("Spotify: playlists e dispositivos no Dialog do kit, sem movimento (#160, CA1, CA2, CA4, CA5)", async ({
  page,
}) => {
  await clearSpotify();
  await resetFakeSpotify();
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
    await expect(dialog).toHaveCSS("box-shadow", /4px 4px 0px 0px/);
    expect(await animationOf(dialog)).toBe("none");
    const { count, wrong } = await litWithoutBlack(dialog);
    expect(count, name).toBeGreaterThan(0);
    expect(wrong, name).toEqual([]);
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
