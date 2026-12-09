import { expect, test, type Locator, type Page } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "./db";
import { kairoCalls, kairoEvent, resetKairo, setKairoState } from "./kairo";

// Painel Agenda no Cabine v2 (SPEC-69): composição, datas reais, alvos de 44 px, rolagem e
// colisão no pior caso, dia selecionado, destaque editorial, expressão por identidade,
// navegação, falhas, texto malicioso e movimento, nas 3 identidades × 4 viewports.

test.use({ timezoneId: "America/Sao_Paulo" });

type Rect = { x: number; y: number; width: number; height: number };

// Agosto de 2026 começa num sábado e tem 6 semanas; o dia 15 é um sábado.
const NOW = new Date("2026-08-15T12:00:00-03:00");
const INTERVAL_MS = 5 * 60_000;
const IDENTITIES = ["precision", "ambient", "cockpit"] as const;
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
} as const;
const LONG_TITLE = "Revisão trimestral do planejamento ".repeat(6).slice(0, 200);

function agenda(page: Page) {
  return page.getByRole("region", { name: "Agenda", exact: true });
}

function dayButton(page: Page, date: string) {
  return agenda(page).locator(`[data-date="${date}"]`);
}

function retry(page: Page) {
  return agenda(page).getByRole("button", { name: "Tentar de novo" });
}

async function typicalKairo() {
  await setKairoState({
    events: [
      kairoEvent("a1", { title: "Início do mês", startDate: "2026-08-01", endDate: "2026-08-01" }),
      kairoEvent("a15", {
        title: "Reunião de produto",
        startDate: "2026-08-15",
        endDate: "2026-08-15",
        startTime: "11:00",
        endTime: "12:00",
      }),
      kairoEvent("a31", { title: "Fechamento", startDate: "2026-08-31", endDate: "2026-08-31" }),
    ],
  });
}

// Pior caso do CA4: 9 eventos de 200 caracteres no dia 31 (3 páginas).
async function maximumKairo(eventsStatus?: number) {
  await setKairoState({
    eventsStatus,
    events: Array.from({ length: 9 }, (_, index) =>
      kairoEvent(`m${index}`, {
        title: `${index} ${LONG_TITLE}`.slice(0, 200),
        startDate: "2026-08-31",
        endDate: "2026-08-31",
        startTime: `${String(8 + index).padStart(2, "0")}:00`,
        endTime: `${String(9 + index).padStart(2, "0")}:00`,
      }),
    ),
  });
}

async function openAgenda(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Agenda" }).click();
  await expect(page.locator('[aria-label="2 de 7: Agenda"]')).toBeInViewport({ ratio: 1 });
  await expect(agenda(page).getByRole("status")).not.toHaveText("Carregando…");
  await page.evaluate(() => document.fonts.ready);
}

async function boxOf(locator: Locator, label: string): Promise<Rect> {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${label} sem caixa`);
  return box;
}

function intersects(a: Rect, b: Rect) {
  return (
    a.x < b.x + b.width - 0.5 &&
    b.x < a.x + a.width - 0.5 &&
    a.y < b.y + b.height - 0.5 &&
    b.y < a.y + a.height - 0.5
  );
}

async function expectNoScroll(page: Page, label: string) {
  const sizes = await agenda(page).evaluate((region) => {
    const root = document.documentElement;
    return {
      regionScrollHeight: region.scrollHeight,
      regionClientHeight: region.clientHeight,
      regionScrollWidth: region.scrollWidth,
      regionClientWidth: region.clientWidth,
      docScrollWidth: root.scrollWidth,
      docClientWidth: root.clientWidth,
      docScrollHeight: root.scrollHeight,
      docClientHeight: root.clientHeight,
    };
  });
  expect(sizes.regionScrollHeight, `${label}: rolagem interna`).toBeLessThanOrEqual(
    sizes.regionClientHeight,
  );
  expect(sizes.regionScrollWidth, `${label}: rolagem interna horizontal`).toBeLessThanOrEqual(
    sizes.regionClientWidth,
  );
  expect(sizes.docScrollWidth, `${label}: rolagem horizontal`).toBeLessThanOrEqual(
    sizes.docClientWidth,
  );
  expect(sizes.docScrollHeight, `${label}: rolagem vertical`).toBeLessThanOrEqual(
    sizes.docClientHeight,
  );
}

// CA3 e CA4: todo controle visível com 44 × 44 px, inteiro dentro da região e sem sobreposição
// com outro controle, com o título do mês ou com a mensagem de falha.
async function expectControls(page: Page, label: string) {
  const region = await boxOf(agenda(page), `${label}: região`);
  const controls = agenda(page).locator("button:visible, a:visible");
  const boxes: Rect[] = [];
  for (let index = 0; index < (await controls.count()); index++) {
    const control = controls.nth(index);
    const name = `${label}: ${(await control.getAttribute("aria-label")) ?? (await control.textContent())}`;
    const box = await boxOf(control, name);
    expect(box.width, `${name} largura`).toBeGreaterThanOrEqual(44 - 0.01);
    expect(box.height, `${name} altura`).toBeGreaterThanOrEqual(44 - 0.01);
    expect(box.x, `${name} dentro`).toBeGreaterThanOrEqual(region.x - 0.5);
    expect(box.y, `${name} dentro`).toBeGreaterThanOrEqual(region.y - 0.5);
    expect(box.x + box.width, `${name} dentro`).toBeLessThanOrEqual(region.x + region.width + 0.5);
    expect(box.y + box.height, `${name} dentro`).toBeLessThanOrEqual(
      region.y + region.height + 0.5,
    );
    boxes.push(box);
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      expect(intersects(boxes[i], boxes[j]), `${label}: controles ${i} e ${j} sobrepostos`).toBe(
        false,
      );
    }
  }
  const texts = [agenda(page).getByRole("heading", { level: 3 }), agenda(page).getByRole("alert")];
  for (const text of texts) {
    if ((await text.count()) === 0) continue;
    const box = await boxOf(text, `${label}: texto`);
    for (const control of boxes) {
      expect(intersects(box, control), `${label}: texto sobre um controle`).toBe(false);
    }
  }
}

// Cor computada de um token v2 no escopo do <html> (identidade e tema ativos).
async function tokenColor(page: Page, token: string) {
  return page.evaluate((token) => {
    const probe = document.createElement("span");
    probe.style.setProperty("color", `var(${token})`);
    document.body.appendChild(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, token);
}

test.beforeEach(async ({ page }) => {
  await clearPreferences();
  await resetKairo();
  await page.clock.install({ time: NOW });
});

test.afterAll(async () => {
  await clearPreferences();
  await resetKairo();
  await closeDb();
});

test("composição, datas reais, alvos de 44 px, destaque na fonte display, sem rolagem e sem movimento (CA1, CA2, CA3, CA4, CA6, CA12)", async ({
  page,
}) => {
  await typicalKairo();
  for (const identity of IDENTITIES) {
    await setPreferences({ identity });
    for (const viewport of VIEWPORTS) {
      const label = `${identity} ${viewport.width}×${viewport.height}`;
      await page.setViewportSize(viewport);
      await openAgenda(page);
      await expect(agenda(page).getByText("Reunião de produto")).toBeVisible();

      // CA1: composição.
      const calendar = await boxOf(page.getByTestId("agenda-calendar"), label);
      const bar = await boxOf(page.getByTestId("agenda-month-bar"), label);
      const day = await boxOf(page.getByTestId("agenda-day"), label);
      const list = await boxOf(page.getByTestId("agenda-list"), label);
      const footer = await boxOf(page.getByTestId("agenda-footer"), label);
      if (viewport.width > viewport.height) {
        for (const box of [bar, day, list, footer]) {
          expect(calendar.x + calendar.width, `${label}: grade à esquerda`).toBeLessThanOrEqual(
            box.x + 0.5,
          );
        }
        expect(bar.y + bar.height, `${label}: barra acima do destaque`).toBeLessThanOrEqual(
          day.y + 0.5,
        );
      } else {
        expect(bar.y + bar.height, `${label}: barra acima da grade`).toBeLessThanOrEqual(
          calendar.y + 0.5,
        );
        expect(calendar.y + calendar.height, `${label}: grade acima do dia`).toBeLessThanOrEqual(
          day.y + 0.5,
        );
      }
      expect(day.y + day.height, `${label}: destaque acima da lista`).toBeLessThanOrEqual(
        list.y + 0.5,
      );
      expect(list.y + list.height, `${label}: lista acima do estado`).toBeLessThanOrEqual(
        footer.y + 0.5,
      );

      // CA2: 6 linhas de semana; o 1º cai no sábado e o 31 na segunda da 6ª linha.
      const grid = agenda(page).getByRole("grid", { name: "Agosto 2026" });
      await expect(grid.getByRole("row")).toHaveCount(7);
      const headers = grid.getByRole("columnheader");
      const saturday = await boxOf(headers.nth(6), label);
      const monday = await boxOf(headers.nth(1), label);
      const first = await boxOf(dayButton(page, "2026-08-01"), label);
      const last = await boxOf(dayButton(page, "2026-08-31"), label);
      expect(Math.abs(first.x - saturday.x), `${label}: dia 1 no sábado`).toBeLessThan(1);
      expect(Math.abs(last.x - monday.x), `${label}: dia 31 na segunda`).toBeLessThan(1);
      const lastRowCells = grid.getByRole("row").nth(6).locator("> *");
      await expect(lastRowCells.nth(2)).not.toHaveText(/\d/);

      // CA6: destaque na fonte display.
      const number = await page.getByTestId("agenda-day-number").evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          text: element.textContent,
          hidden: element.getAttribute("aria-hidden"),
          family: style.fontFamily,
          numeric: style.fontVariantNumeric,
          weight: style.fontWeight,
          size: parseFloat(style.fontSize),
        };
      });
      expect(number.text, label).toBe("15");
      expect(number.hidden, label).toBe("true");
      expect(number.family, label).toContain(DISPLAY[identity].family);
      expect(number.numeric, label).toContain("tabular-nums");
      expect(number.weight, label).toBe(DISPLAY[identity].weight);
      expect(number.size, `${label}: font-size ${number.size}`).toBeGreaterThanOrEqual(40);
      expect(number.size, `${label}: font-size ${number.size}`).toBeLessThanOrEqual(96);
      await expect(page.getByTestId("agenda-day")).toContainText("Hoje · 15/08");
      await expect(page.getByTestId("agenda-day")).toContainText("Sábado");

      // CA3 e CA4.
      await expectControls(page, label);
      await expectNoScroll(page, label);

      // CA12: nada se move.
      const moving = await agenda(page).evaluate(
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

test("no pior caso (6 semanas, 9 títulos longos e falha com cache), nada rola nem colide (CA3, CA4)", async ({
  page,
}) => {
  for (const identity of IDENTITIES) {
    await setPreferences({ identity });
    for (const viewport of VIEWPORTS) {
      const label = `${identity} ${viewport.width}×${viewport.height}`;
      await maximumKairo();
      await page.setViewportSize(viewport);
      await openAgenda(page);
      await dayButton(page, "2026-08-31").click();
      await expect(agenda(page).getByText("1 de 3")).toBeVisible();

      await maximumKairo(502);
      await page.clock.fastForward(INTERVAL_MS);
      await expect(agenda(page).getByRole("alert")).toHaveText("O kairo não respondeu.");
      await expect(retry(page)).toBeVisible();
      await expect(agenda(page).getByRole("listitem")).toHaveCount(4);

      const title = agenda(page).getByRole("listitem").first().locator("[title]");
      await expect(title).toHaveAttribute("title", `0 ${LONG_TITLE}`.slice(0, 200));
      const truncated = await title.evaluate(
        (element) =>
          getComputedStyle(element).textOverflow === "ellipsis" &&
          element.scrollWidth > element.clientWidth,
      );
      expect(truncated, `${label}: reticências`).toBe(true);

      await expectControls(page, label);
      await expectNoScroll(page, label);
    }
  }
});

test("dia selecionado inequívoco e expressão por identidade, com a mesma árvore de acessibilidade (CA5, CA7)", async ({
  page,
}) => {
  await typicalKairo();
  const snapshots: string[] = [];
  for (const identity of IDENTITIES) {
    await setPreferences({ identity });
    await page.setViewportSize({ width: 667, height: 375 });
    await openAgenda(page);
    const accent = await tokenColor(page, "--v2-accent");
    const onAccent = await tokenColor(page, "--v2-on-accent");
    const surface = await tokenColor(page, "--v2-surface");

    const cellStyle = (date: string) =>
      dayButton(page, date).evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          background: style.backgroundColor,
          color: style.color,
          shadow: style.boxShadow,
          radius: parseFloat(style.borderTopLeftRadius),
          width: element.getBoundingClientRect().width,
          pressed: element.getAttribute("aria-pressed"),
          current: element.getAttribute("aria-current"),
        };
      });

    // Hoje e selecionado: preenchido com o anel em --v2-on-accent.
    const todaySelected = await cellStyle("2026-08-15");
    expect(todaySelected.background, identity).toBe(accent);
    expect(todaySelected.color, identity).toBe(onAccent);
    expect(todaySelected.shadow, identity).toContain(onAccent);
    expect(todaySelected.shadow, identity).toMatch(/inset/);
    expect(todaySelected.pressed).toBe("true");
    expect(todaySelected.current).toBe("date");

    // Outro dia selecionado: preenchido; hoje passa a ter só o contorno.
    await dayButton(page, "2026-08-31").click();
    const selected = await cellStyle("2026-08-31");
    expect(selected.background, identity).toBe(accent);
    expect(selected.color, identity).toBe(onAccent);
    expect(selected.pressed).toBe("true");
    expect(selected.current).toBeNull();
    const today = await cellStyle("2026-08-15");
    expect(today.background, identity).toBe("rgba(0, 0, 0, 0)");
    expect(today.shadow, identity).toContain(accent);
    expect(today.shadow, identity).toMatch(/0px 0px 0px 2px inset/);
    expect(today.pressed).toBe("false");
    expect(today.current).toBe("date");
    const plain = await cellStyle("2026-08-20");
    expect(plain.background, identity).toBe("rgba(0, 0, 0, 0)");
    expect(plain.shadow, identity).not.toContain(accent);

    // CA7: expressão.
    const calendar = await page.getByTestId("agenda-calendar").evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        border: style.borderTopWidth,
        background: style.backgroundColor,
        radius: parseFloat(style.borderTopLeftRadius),
      };
    });
    const numberColor = await page
      .getByTestId("agenda-day-number")
      .evaluate((element) => getComputedStyle(element).color);
    if (identity === "precision") {
      expect(calendar.border).toBe("1px");
      expect(calendar.background).toBe(surface);
      expect(numberColor).toBe(accent);
      expect(selected.radius).toBe(4);
    } else if (identity === "ambient") {
      expect(calendar.radius).toBe(24);
      expect(selected.radius).toBeGreaterThanOrEqual(selected.width / 2);
    } else {
      expect(calendar.radius).toBe(18);
      expect(selected.radius).toBe(12);
    }

    snapshots.push(await agenda(page).ariaSnapshot());
  }
  expect(snapshots[1]).toBe(snapshots[0]);
  expect(snapshots[2]).toBe(snapshots[0]);
});

test("navegação, paginação e foco preservados nas três identidades (CA8)", async ({ page }) => {
  for (const identity of IDENTITIES) {
    await setKairoState({
      events: [
        ...Array.from({ length: 9 }, (_, index) =>
          kairoEvent(`p${index}`, {
            title: `Evento ${index}`,
            startDate: "2026-08-15",
            endDate: "2026-08-15",
            startTime: `${String(8 + index).padStart(2, "0")}:00`,
            endTime: null,
          }),
        ),
        kairoEvent("set", {
          title: "Evento de setembro",
          startDate: "2026-09-01",
          endDate: "2026-09-01",
        }),
      ],
    });
    await setPreferences({ identity });
    await openAgenda(page);

    await expect(agenda(page).getByRole("button", { name: "Hoje" })).toBeDisabled();
    await expect(agenda(page).getByText("1 de 3")).toBeVisible();
    await agenda(page).getByRole("button", { name: "Próxima página" }).click();
    await expect(agenda(page).getByText("2 de 3")).toBeVisible();
    await expect(agenda(page).getByText("Evento 4")).toBeVisible();

    const next = agenda(page).getByRole("button", { name: "Próximo mês" });
    await next.focus();
    await page.keyboard.press("Enter");
    await expect(agenda(page).getByRole("heading", { name: "Setembro 2026" })).toBeVisible();
    await expect(next).toBeFocused();
    await expect(dayButton(page, "2026-09-01")).toHaveAttribute("aria-pressed", "true");
    await expect(agenda(page).getByText("Evento de setembro")).toBeVisible();
    expect((await kairoCalls()).some((call) => call.query.includes("2026-09-01"))).toBe(true);

    await agenda(page).getByRole("button", { name: "Hoje" }).click();
    await expect(agenda(page).getByRole("heading", { name: "Agosto 2026" })).toBeVisible();
    await expect(dayButton(page, "2026-08-15")).toHaveAttribute("aria-pressed", "true");
    await expect(agenda(page).getByText("1 de 3")).toBeVisible();

    await agenda(page).getByRole("button", { name: "Mês anterior" }).click();
    await expect(agenda(page).getByRole("heading", { name: "Julho 2026" })).toBeVisible();
    await expect(dayButton(page, "2026-07-01")).toHaveAttribute("aria-pressed", "true");
  }
});

test("falhas do kairo e sessão encerrada preservadas, com foco v2 (CA9)", async ({ page }) => {
  for (const identity of IDENTITIES) {
    await setPreferences({ identity });

    // Sessão do skopia encerrada com o painel aberto.
    await setKairoState({ events: [] });
    await openAgenda(page);
    await expect(agenda(page).getByRole("status")).toHaveText("Atualizado agora");
    const cookies = await page.context().cookies();
    await page.context().clearCookies();
    await page.clock.fastForward(INTERVAL_MS);
    await expect(agenda(page).getByRole("alert")).toHaveText("Sessão encerrada.");
    await expect(agenda(page).getByRole("link", { name: "Entrar" })).toHaveAttribute(
      "href",
      "/login",
    );
    await page.context().addCookies(cookies);

    await setKairoState({ events: [], eventsStatus: 502 });
    await openAgenda(page);
    await expect(agenda(page).getByRole("alert")).toHaveText("O kairo não respondeu.");
    const before = (await kairoCalls()).length;
    await retry(page).focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(retry(page)).toBeFocused();
    const focus = await retry(page).evaluate((element) => {
      const style = getComputedStyle(element);
      return { width: style.outlineWidth, color: style.outlineColor };
    });
    expect(focus.width, identity).toBe("3px");
    expect(focus.color, identity).toBe(await tokenColor(page, "--v2-focus"));
    await retry(page).click();
    await expect.poll(async () => (await kairoCalls()).length).toBe(before + 1);
    expect((await kairoCalls()).at(-1)!.query).toContain("2026-08-01");

    await setKairoState({ eventsStatus: 401 });
    await retry(page).click();
    await expect(agenda(page).getByRole("alert")).toHaveText("Token do kairo recusado.");
    await expect(retry(page)).toBeVisible();
    await expect(agenda(page).getByRole("link", { name: "Entrar" })).toHaveCount(0);

    await setKairoState({ eventsStatus: 429 });
    await retry(page).click();
    await expect(agenda(page).getByRole("alert")).toHaveText("Limite do kairo atingido.");
    await expect(retry(page)).toHaveCount(0);
  }
});

test.describe("sem sessão", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("GET / redireciona para /login (CA9)", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("region", { name: "Agenda", exact: true })).toHaveCount(0);
  });
});

test("títulos com HTML aparecem como texto (CA10)", async ({ page }) => {
  await setKairoState({
    events: [
      kairoEvent("x1", {
        title: "<img src=x onerror=alert(1)>",
        startDate: "2026-08-15",
        endDate: "2026-08-15",
      }),
      kairoEvent("x2", {
        title: "<script>alert(1)</script>",
        startDate: "2026-08-15",
        endDate: "2026-08-15",
      }),
    ],
  });
  let dialogs = 0;
  page.on("dialog", async (dialog) => {
    dialogs++;
    await dialog.dismiss();
  });
  for (const identity of IDENTITIES) {
    await setPreferences({ identity });
    await openAgenda(page);
    await expect(agenda(page).getByText("<img src=x onerror=alert(1)>")).toBeVisible();
    await expect(agenda(page).getByText("<script>alert(1)</script>")).toBeVisible();
    await expect(agenda(page).locator("img, script")).toHaveCount(0);
  }
  expect(dialogs).toBe(0);
});
