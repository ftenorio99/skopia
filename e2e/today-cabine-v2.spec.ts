import { expect, test, type Page } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences, type StoredPreferences } from "./db";
import { kairoCalls, kairoEvent, kairoTask, resetKairo, setKairoState } from "./kairo";
import { openMeteoForecast, resetOpenMeteo, setOpenMeteoState } from "./open-meteo";

// Painel Hoje no Cabine v2 (SPEC-65): composição, relógio dominante, expressão por identidade,
// atalhos, foco, movimento e fontes, nas 3 identidades × 4 viewports.

test.use({ timezoneId: "America/Sao_Paulo" });

type Rect = { x: number; y: number; width: number; height: number };

const NOW = new Date("2026-01-15T10:30:00-03:00");
const NO_SESSION = { cookies: [], origins: [] };
// A `eva`, a `scifi`, a `cosmic`, a `glass`, a `neobrutal` e a `sketch` têm telas próprias, conferidas nos arquivos de cada uma.
const IDENTITIES = [
  "precision",
  "ambient",
  "cockpit",
  "relay",
  "station",
  "groove",
  "dock",
] as const;
const VIEWPORTS = [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];
const DISPLAY = {
  precision: { family: "JetBrains Mono", weight: "700" },
  ambient: { family: "Geist", weight: "200" },
  cockpit: { family: "Newsreader", weight: "300" },
  relay: { family: "Geist Mono", weight: "500" },
  station: { family: "Geist", weight: "200" },
  groove: { family: "Doto", weight: "600" },
  dock: { family: "JetBrains Mono", weight: "200" },
} as const;

const BRASILIA = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};
const TWO_CLOCKS = [
  { timeZone: "America/New_York", label: "Nova York" },
  { timeZone: "Europe/London", label: null },
];
const FOUR_LONG_CLOCKS = [
  { timeZone: "America/New_York", label: "N".repeat(30) },
  { timeZone: "Europe/London", label: "L".repeat(30) },
  { timeZone: "Asia/Tokyo", label: "T".repeat(30) },
  { timeZone: "Australia/Sydney", label: "S".repeat(30) },
];
const LONG_EVENT_TITLE = "Reunião de planejamento ".repeat(9).slice(0, 200);

function today(page: Page) {
  return page.getByRole("region", { name: "Hoje" });
}

function eventCard(page: Page) {
  return page.getByRole("region", { name: "Próximo compromisso" });
}

function tasksCard(page: Page) {
  return page.getByRole("region", { name: "Tarefas do dia" });
}

function mainClock(page: Page) {
  return page.getByTestId("today-clock-module").locator("time");
}

async function typicalKairo() {
  await setKairoState({
    events: [
      kairoEvent("e1", {
        title: "Reunião de alinhamento",
        startDate: "2026-01-15",
        endDate: "2026-01-15",
        startTime: "10:45",
        endTime: "11:30",
      }),
    ],
    tasks: [
      kairoTask("t1", { title: "Pagar fatura", dueDate: "2026-01-14" }),
      kairoTask("t2", { title: "Enviar relatório", dueDate: "2026-01-15", dueTime: "14:00" }),
      kairoTask("t3", { title: "Revisar PR", dueDate: "2026-01-15" }),
    ],
  });
}

async function maximumKairo(date = "2026-01-15") {
  await setKairoState({
    events: [
      kairoEvent("e1", {
        title: LONG_EVENT_TITLE,
        startDate: date,
        endDate: date,
        startTime: "10:45",
        endTime: "11:30",
      }),
    ],
    tasks: Array.from({ length: 60 }, (_, index) =>
      kairoTask(`t${index}`, {
        title: `Tarefa ${String(index).padStart(2, "0")} `.padEnd(200, "x"),
        dueDate: date,
      }),
    ),
  });
}

async function openToday(page: Page, preferences: StoredPreferences) {
  await setPreferences({ weatherLocation: BRASILIA, ...preferences });
  await page.goto("/");
  await expect(today(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

async function rectOf(page: Page, testId: string): Promise<Rect> {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`${testId} sem caixa`);
  return box;
}

async function expectNoScroll(page: Page, label: string) {
  const sizes = await page.evaluate(() => {
    const region = document.querySelector('[aria-label="Hoje"]') as HTMLElement;
    const root = document.documentElement;
    return {
      regionScroll: region.scrollHeight,
      regionClient: region.clientHeight,
      docScrollWidth: root.scrollWidth,
      docClientWidth: root.clientWidth,
      docScrollHeight: root.scrollHeight,
      docClientHeight: root.clientHeight,
    };
  });
  expect(sizes.regionScroll, `${label}: rolagem interna`).toBeLessThanOrEqual(sizes.regionClient);
  expect(sizes.docScrollWidth, `${label}: rolagem horizontal`).toBeLessThanOrEqual(
    sizes.docClientWidth,
  );
  expect(sizes.docScrollHeight, `${label}: rolagem vertical`).toBeLessThanOrEqual(
    sizes.docClientHeight,
  );
}

// Cor computada de um token v2 no escopo do <html> (identidade e tema ativos).
async function tokenColor(page: Page, token: string, property = "color") {
  return page.evaluate(
    ({ token, property }) => {
      const probe = document.createElement("span");
      probe.style.setProperty(property, `var(${token})`);
      document.body.appendChild(probe);
      const value = getComputedStyle(probe).getPropertyValue(property);
      probe.remove();
      return value;
    },
    { token, property },
  );
}

test.beforeEach(async ({ page }) => {
  await clearPreferences();
  await resetKairo();
  await resetOpenMeteo();
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
  await page.clock.install({ time: NOW });
});

test.afterAll(async () => {
  await clearPreferences();
  await resetKairo();
  await resetOpenMeteo();
  await closeDb();
});

test("composição em duas colunas em paisagem e empilhada em retrato, relógio dominante na fonte display, sem rolagem e sem movimento (CA1, CA2, CA3, CA4, CA13)", async ({
  page,
}) => {
  await typicalKairo();
  for (const identity of IDENTITIES) {
    await setPreferences({ weatherLocation: BRASILIA, clocks: TWO_CLOCKS, identity });
    for (const viewport of VIEWPORTS) {
      const label = `${identity} ${viewport.width}×${viewport.height}`;
      await page.setViewportSize(viewport);
      await page.goto("/");
      await expect(eventCard(page)).toContainText("Reunião de alinhamento");
      await expect(tasksCard(page)).toContainText("3 tarefas");
      await page.evaluate(() => document.fonts.ready);

      // CA1: composição.
      const time = await rectOf(page, "today-time");
      const event = (await eventCard(page).boundingBox())!;
      const tasks = (await tasksCard(page).boundingBox())!;
      if (viewport.width > viewport.height) {
        expect(time.x + time.width, `${label}: tempo à esquerda`).toBeLessThanOrEqual(
          Math.min(event.x, tasks.x),
        );
      } else {
        expect(time.y + time.height, `${label}: tempo acima`).toBeLessThanOrEqual(event.y);
      }
      expect(event.y + event.height, `${label}: compromisso acima das tarefas`).toBeLessThanOrEqual(
        tasks.y,
      );

      // CA2 e CA3: fonte display e tamanho do relógio.
      const clock = await mainClock(page).evaluate((element) => {
        const style = getComputedStyle(element);
        const column = element.closest('[data-testid="today-time"]')!.getBoundingClientRect();
        const box = element.getBoundingClientRect();
        const secondary = document.querySelector(
          '[aria-label="Relógios de outros fusos"] time',
        ) as HTMLElement;
        return {
          family: style.fontFamily,
          numeric: style.fontVariantNumeric,
          weight: style.fontWeight,
          size: parseFloat(style.fontSize),
          secondarySize: parseFloat(getComputedStyle(secondary).fontSize),
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
          height: box.height,
          inside:
            box.left >= column.left - 0.5 &&
            box.right <= column.right + 0.5 &&
            box.top >= column.top - 0.5 &&
            box.bottom <= column.bottom + 0.5,
        };
      });
      expect(clock.family, label).toContain(DISPLAY[identity].family);
      expect(clock.numeric, label).toContain("tabular-nums");
      expect(clock.weight, label).toBe(DISPLAY[identity].weight);
      expect(clock.size, `${label}: font-size ${clock.size}`).toBeGreaterThanOrEqual(88);
      expect(clock.size, `${label}: font-size ${clock.size}`).toBeLessThanOrEqual(192);
      expect(clock.size, label).toBeGreaterThanOrEqual(3 * clock.secondarySize);
      expect(clock.scrollWidth, `${label}: relógio sem corte`).toBeLessThanOrEqual(
        clock.clientWidth,
      );
      expect(clock.height, `${label}: uma linha`).toBeLessThanOrEqual(1.2 * clock.size);
      expect(clock.inside, `${label}: relógio dentro da coluna`).toBe(true);

      // CA4: sem rolagem.
      await expectNoScroll(page, label);

      // CA13: nada se move.
      const moving = await today(page).evaluate(
        (region) =>
          [region, ...region.querySelectorAll("*")]
            .map((element) => getComputedStyle(element))
            .filter(
              (style) =>
                style.animationName !== "none" ||
                style.transitionDuration.split(",").some((value) => parseFloat(value) !== 0),
            ).length,
      );
      expect(moving, `${label}: elementos com movimento`).toBe(0);
    }
  }
});

test("com o máximo de conteúdo, nada rola, os títulos terminam em reticências e +59 aparece (CA4)", async ({
  page,
}) => {
  await maximumKairo();
  for (const identity of IDENTITIES) {
    await setPreferences({ weatherLocation: BRASILIA, clocks: FOUR_LONG_CLOCKS, identity });
    for (const viewport of VIEWPORTS) {
      const label = `${identity} ${viewport.width}×${viewport.height}`;
      await page.setViewportSize(viewport);
      await page.goto("/");
      await expect(tasksCard(page)).toContainText("60 tarefas");
      await expect(tasksCard(page)).toContainText("+59");
      await page.evaluate(() => document.fonts.ready);
      await expectNoScroll(page, label);

      const title = eventCard(page).getByText(LONG_EVENT_TITLE);
      await expect(title).toHaveAttribute("title", LONG_EVENT_TITLE);
      const truncated = await title.evaluate(
        (element) =>
          getComputedStyle(element).textOverflow === "ellipsis" &&
          element.scrollWidth > element.clientWidth,
      );
      expect(truncated, `${label}: título com reticências`).toBe(true);
    }
  }
});

test("a data mais longa aparece inteira, sem rolagem nem sobreposição (CA1, CA2, CA3 da #115)", async ({
  page,
}) => {
  test.slow();
  // "segunda-feira, 23 de fevereiro": 30 caracteres, o comprimento máximo da data em pt-BR.
  const date = "2026-02-23";
  await page.clock.setSystemTime(new Date(`${date}T10:30:00-03:00`));
  await maximumKairo(date);
  await setOpenMeteoState({
    forecasts: {
      "-15.79": openMeteoForecast({ days: [{ date, code: 2, min: 18, max: 30 }] }),
    },
  });
  for (const identity of IDENTITIES) {
    await setPreferences({ weatherLocation: BRASILIA, clocks: FOUR_LONG_CLOCKS, identity });
    for (const viewport of VIEWPORTS) {
      const label = `${identity} ${viewport.width}×${viewport.height}`;
      await page.setViewportSize(viewport);
      await page.goto("/");
      await expect(tasksCard(page)).toContainText("60 tarefas");
      await expect(today(page)).toContainText(BRASILIA.name);
      await page.evaluate(() => document.fonts.ready);

      const layout = await page.getByTestId("today-clock-module").evaluate((module) => {
        const dateLine = module.querySelector("p") as HTMLElement;
        const clock = module.querySelector("time") as HTMLElement;
        const box = dateLine.getBoundingClientRect();
        const clockBox = clock.getBoundingClientRect();
        const moduleBox = module.getBoundingClientRect();
        const weatherBox = module.nextElementSibling!.getBoundingClientRect();
        return {
          text: dateLine.textContent,
          overflow: getComputedStyle(dateLine).textOverflow,
          dateExcess: dateLine.scrollWidth - dateLine.clientWidth,
          inside:
            box.left >= moduleBox.left - 0.5 &&
            box.right <= moduleBox.right + 0.5 &&
            box.top >= moduleBox.top - 0.5 &&
            box.bottom <= moduleBox.bottom + 0.5,
          clearOfClock: box.bottom <= clockBox.top + 0.5 || box.top >= clockBox.bottom - 0.5,
          clearOfWeather: box.bottom <= weatherBox.top + 0.5,
          clockExcess: clock.scrollWidth - clock.clientWidth,
          clockLines: clockBox.height / parseFloat(getComputedStyle(clock).fontSize),
        };
      });
      expect(layout.text, label).toBe("segunda-feira, 23 de fevereiro");
      expect(layout.overflow, `${label}: sem reticências`).not.toBe("ellipsis");
      expect(layout.dateExcess, `${label}: data sem corte`).toBeLessThanOrEqual(0);
      expect(layout.inside, `${label}: data dentro do módulo`).toBe(true);
      expect(layout.clearOfClock, `${label}: data fora do relógio`).toBe(true);
      expect(layout.clearOfWeather, `${label}: data fora do clima`).toBe(true);
      expect(layout.clockExcess, `${label}: relógio sem corte`).toBeLessThanOrEqual(0);
      expect(layout.clockLines, `${label}: relógio numa linha`).toBeLessThanOrEqual(1.2);
      await expectNoScroll(page, label);
    }
  }
});

test("cada identidade tem a própria expressão, e a árvore de acessibilidade é a mesma nas três (CA5)", async ({
  page,
}) => {
  await typicalKairo();
  const snapshots: string[] = [];
  for (const identity of IDENTITIES) {
    await openToday(page, { clocks: TWO_CLOCKS, identity });
    await expect(tasksCard(page)).toContainText("3 tarefas");
    snapshots.push(await today(page).ariaSnapshot());

    const clockModule = await page.getByTestId("today-clock-module").evaluate((element) => {
      const style = getComputedStyle(element);
      const colon = element.querySelector("time > span") as HTMLElement;
      return {
        border: style.borderTopWidth,
        background: style.backgroundColor,
        colon: getComputedStyle(colon).color,
      };
    });
    const cards = await eventCard(page).evaluate((card) => {
      const header = card.querySelector("h3")!.parentElement!;
      return {
        radius: getComputedStyle(card).borderTopLeftRadius,
        headerRule: getComputedStyle(header).borderBottomWidth,
      };
    });

    if (identity === "precision") {
      expect(clockModule.border).toBe("1px");
      expect(clockModule.background).toBe(
        await tokenColor(page, "--v2-surface", "background-color"),
      );
      expect(clockModule.colon).toBe(await tokenColor(page, "--v2-accent"));
    }
    if (identity === "ambient") {
      expect(clockModule.border).toBe("0px");
      expect(clockModule.background).toBe("rgba(0, 0, 0, 0)");
      expect(cards.radius).toBe("24px");
    }
    if (identity === "cockpit") {
      expect(cards.radius).toBe("18px");
      expect(cards.headerRule).toBe("1px");
    }
  }
  expect(snapshots[1]).toBe(snapshots[0]);
  expect(snapshots[2]).toBe(snapshots[0]);
});

async function expectTargetAndFocus(page: Page, name: string, label: string) {
  const target = today(page).getByRole(name === "Tentar de novo" ? "button" : "link", { name });
  const first = target.first();
  const box = (await first.boundingBox())!;
  expect(box.width, `${label}: ${name} largura`).toBeGreaterThanOrEqual(44);
  expect(box.height, `${label}: ${name} altura`).toBeGreaterThanOrEqual(44);
  await page.keyboard.press("Tab");
  await first.focus();
  const outline = await first.evaluate((element) => {
    const style = getComputedStyle(element);
    return { width: style.outlineWidth, color: style.outlineColor };
  });
  expect(outline.width, `${label}: ${name} anel`).toBe("3px");
  expect(outline.color, `${label}: ${name} cor do anel`).toBe(
    await tokenColor(page, "--v2-focus", "outline-color"),
  );
}

test("os atalhos existentes continuam, com alvo de 44 px e foco v2: Configurar, Tentar de novo e Entrar (CA8, CA9)", async ({
  page,
  context,
}) => {
  // Sem o cache do runtime (SPEC-50): cada navegação busca as fontes de novo.
  await page.addInitScript(() => localStorage.clear());
  for (const identity of IDENTITIES) {
    // Configurar: sem local de clima.
    await setKairoState({ events: [], tasks: [] });
    await setPreferences({ identity });
    await page.goto("/");
    await expect(today(page)).toContainText("Local do clima não configurado.");
    await expect(today(page).getByRole("link", { name: "Configurar" })).toHaveAttribute(
      "href",
      "/settings",
    );
    await expectTargetAndFocus(page, "Configurar", identity);

    // Tentar de novo: kairo fora; refaz só a fonte do bloco.
    await setKairoState({ eventsStatus: 502, tasksStatus: 502 });
    await page.goto("/");
    await expect(eventCard(page)).toContainText("O kairo não respondeu.");
    await expect(tasksCard(page)).toContainText("O kairo não respondeu.");
    await expectTargetAndFocus(page, "Tentar de novo", identity);
    const before = await kairoCalls();
    await eventCard(page).getByRole("button", { name: "Tentar de novo" }).click();
    await expect
      .poll(async () => (await kairoCalls()).length, { message: identity })
      .toBe(before.length + 1);
    const after = await kairoCalls();
    expect(after.at(-1)!.path, identity).toContain("eventos");

    // Entrar: a sessão do skopia expira com o painel aberto e os dados continuam.
    await typicalKairo();
    await setPreferences({ weatherLocation: BRASILIA, identity });
    await page.goto("/");
    await expect(eventCard(page)).toContainText("Reunião de alinhamento");
    const cookies = await context.cookies();
    await context.clearCookies();
    await page.clock.fastForward(300_000);
    await expect(eventCard(page).getByRole("alert")).toHaveText("Sessão encerrada.");
    await expect(tasksCard(page).getByRole("alert")).toHaveText("Sessão encerrada.");
    await expect(eventCard(page).getByRole("link", { name: "Entrar" })).toHaveAttribute(
      "href",
      "/login",
    );
    await expect(eventCard(page)).toContainText("Reunião de alinhamento");
    await expectTargetAndFocus(page, "Entrar", identity);
    await context.addCookies(cookies);
  }
});

test("sem sessão, / vai a /login sem renderizar o Hoje (CA9)", async ({ browser }) => {
  const anonymous = await browser.newContext({ storageState: NO_SESSION });
  const page = await anonymous.newPage();
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("region", { name: "Hoje" })).toHaveCount(0);
  await anonymous.close();
});

test("HTML e script em títulos, rótulos e local aparecem como texto, sem criar elementos nem diálogos (CA10)", async ({
  page,
}) => {
  const dialogs: string[] = [];
  page.on("dialog", async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  await setKairoState({
    events: [
      kairoEvent("e1", {
        title: "<img src=x onerror=alert(1)>",
        startDate: "2026-01-15",
        endDate: "2026-01-15",
        startTime: "11:00",
        endTime: "12:00",
      }),
    ],
    tasks: [kairoTask("t1", { title: "<script>alert(1)</script>", dueDate: "2026-01-15" })],
  });
  for (const identity of IDENTITIES) {
    await openToday(page, {
      identity,
      clocks: [{ timeZone: "America/New_York", label: "<b>x</b>" }],
      weatherLocation: { ...BRASILIA, name: "<i>y</i>" },
    });
    await expect(eventCard(page)).toContainText("<img src=x onerror=alert(1)>");
    await expect(tasksCard(page)).toContainText("<script>alert(1)</script>");
    await expect(today(page)).toContainText("<b>x</b>");
    await expect(today(page)).toContainText("<i>y</i>");
    const injected = await today(page).evaluate(
      (region) => region.querySelectorAll("img, script, b, i").length,
    );
    expect(injected, identity).toBe(0);
  }
  expect(dialogs).toEqual([]);
});

test("bordas do limite de fusos: 0 sem lista, 4 em duas linhas de dois em 667 × 375, 5 no banco é inválido (CA11)", async ({
  page,
}) => {
  await typicalKairo();
  await openToday(page, { clocks: [] });
  await expect(page.getByRole("list", { name: "Relógios de outros fusos" })).toHaveCount(0);

  await openToday(page, { clocks: FOUR_LONG_CLOCKS });
  const items = page.getByRole("list", { name: "Relógios de outros fusos" }).getByRole("listitem");
  await expect(items).toHaveCount(4);
  const tops = await items.evaluateAll((elements) =>
    elements.map((element) => Math.round(element.getBoundingClientRect().top)),
  );
  expect(new Set(tops).size).toBe(2);
  expect(tops.filter((top) => top === tops[0])).toHaveLength(2);
  await expectNoScroll(page, "4 fusos");

  await openToday(page, {
    clocks: [...FOUR_LONG_CLOCKS, { timeZone: "Asia/Dubai", label: "Dubai" }],
  });
  await expect(page.getByRole("alert").filter({ hasText: "Relógios" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Relógios de outros fusos" })).toHaveCount(0);
});

test("a troca do minuto mantém o foco em Tentar de novo e em Configurar (CA12)", async ({
  page,
}) => {
  await setKairoState({ eventsStatus: 502, tasksStatus: 502 });
  await setPreferences({});
  await page.goto("/");
  await expect(eventCard(page)).toContainText("O kairo não respondeu.");

  for (const target of [
    eventCard(page).getByRole("button", { name: "Tentar de novo" }),
    today(page).getByRole("link", { name: "Configurar" }),
  ]) {
    const before = await mainClock(page).textContent();
    await target.focus();
    await target.evaluate((element) => element.setAttribute("data-focus-probe", "1"));
    await page.clock.fastForward(60_000);
    await expect(mainClock(page)).not.toHaveText(before ?? "");
    const focused = await page.evaluate(
      () => document.activeElement?.getAttribute("data-focus-probe") ?? null,
    );
    expect(focused).toBe("1");
    await target.evaluate((element) => element.removeAttribute("data-focus-probe"));
  }
});

test("o HTML de / não pré-carrega nenhuma das fontes display (CA15)", async ({ page }) => {
  const html = await (await page.request.get("/")).text();
  const preloads = [...html.matchAll(/<link[^>]+rel="preload"[^>]*>/g)].map((match) => match[0]);
  for (const link of preloads) {
    expect(link, link).not.toMatch(/newsreader|jetbrains|geist/i);
  }
  const hrefs = [...html.matchAll(/<link[^>]+href="([^"]+\.css[^"]*)"/g)].map((match) => match[1]);
  const css = (
    await Promise.all(
      hrefs.map(async (href) => (await page.request.get(href.replaceAll("&amp;", "&"))).text()),
    )
  ).join("\n");
  const displayFiles = [...css.matchAll(/@font-face\{([^}]*)\}/g)]
    .map((match) => match[1])
    .filter((face) =>
      /font-family:\s*"?(JetBrains Mono|Geist Mono|Geist|Newsreader|Doto)"?[;}]/.test(face),
    )
    .flatMap((face) => [...face.matchAll(/url\(([^)]+)\)/g)].map((url) => url[1]));
  expect(displayFiles.length).toBeGreaterThan(0);
  for (const file of displayFiles) {
    const name = file.split("/").at(-1)!;
    expect(
      preloads.some((link) => link.includes(name)),
      `${name} pré-carregada`,
    ).toBe(false);
  }
});
