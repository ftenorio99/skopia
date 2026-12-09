import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  clearPreferences,
  clearProductivity,
  closeDb,
  setPreferences,
  setTimerRow,
  type TimerRow,
} from "./db";

// Painel Produtividade no Cabine v2 (SPEC-68): composição, contador tabular, anel coerente com
// o tempo, abas, controles grandes, rolagem e colisão nos piores casos, expressão por
// identidade, estados, aviso global e movimento, nas 3 identidades × 4 viewports. As contagens
// são gravadas com o `endsAt` relativo ao relógio desta máquina, a mesma do servidor.

type Rect = { x: number; y: number; width: number; height: number };

const MIN = 60_000;
const IDENTITIES = ["precision", "ambient", "cockpit"] as const;
const VIEWPORTS = [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];
const DISPLAY = {
  precision: "JetBrains Mono",
  ambient: "Geist",
  cockpit: "Newsreader",
} as const;

function panel(page: Page) {
  return page.getByRole("region", { name: "Produtividade" });
}

const clock = (page: Page) => panel(page).getByTestId("productivity-clock");
const button = (page: Page, name: string) => panel(page).getByRole("button", { name, exact: true });

function focus(fields: Partial<TimerRow> = {}): TimerRow {
  return {
    kind: "pomodoro",
    mode: "focus",
    status: "idle",
    durationMs: 25 * MIN,
    completedFocus: 2,
    ...fields,
  };
}

function timer(fields: Partial<TimerRow> = {}): TimerRow {
  return { kind: "timer", status: "idle", durationMs: 10 * MIN, ...fields };
}

const running = (ms: number) => ({ status: "running", endsAt: new Date(Date.now() + ms) });

async function openPanel(page: Page, { waitTabs = true } = {}) {
  // Sem o cache de leitura da carga anterior: a contagem nova aparece na primeira busca.
  if (page.url().startsWith("http")) await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
  await expect(panel(page)).toBeInViewport({ ratio: 1 });
  if (waitTabs) await expect(panel(page).getByRole("tablist")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

function failActions(page: Page) {
  return page.route("**/api/productivity", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 500, json: { error: "internal" } })
      : route.continue(),
  );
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

const above = (a: Rect, b: Rect) => a.y + a.height <= b.y + 0.5;

async function expectNoScroll(page: Page, label: string) {
  const sizes = await panel(page).evaluate((element) => {
    const root = document.documentElement;
    return {
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
      docScrollWidth: root.scrollWidth,
      docClientWidth: root.clientWidth,
      docScrollHeight: root.scrollHeight,
      docClientHeight: root.clientHeight,
    };
  });
  expect(sizes.scrollHeight, `${label}: rolagem interna`).toBeLessThanOrEqual(sizes.clientHeight);
  expect(sizes.scrollWidth, `${label}: rolagem horizontal interna`).toBeLessThanOrEqual(
    sizes.clientWidth,
  );
  expect(sizes.docScrollWidth, `${label}: rolagem horizontal`).toBeLessThanOrEqual(
    sizes.docClientWidth,
  );
  expect(sizes.docScrollHeight, `${label}: rolagem vertical`).toBeLessThanOrEqual(
    sizes.docClientHeight,
  );
}

// CA5 e CA6: todo botão e link com 44 px, inteiros dentro do painel, sem sobrepor uns aos
// outros, os controles do shell nem a mensagem de falha; controles com 56 px.
async function expectControls(page: Page, label: string) {
  const region = await boxOf(panel(page), `${label}: painel`);
  const controls = panel(page).locator("button:visible, a:visible");
  const shell = page.locator(
    'button[aria-label^="Ir para o painel"]:visible, a[aria-label="Configurações"]:visible, button[aria-label="Painel anterior"]:visible, button[aria-label="Próximo painel"]:visible',
  );
  const others: Rect[] = [];
  for (let index = 0; index < (await shell.count()); index++) {
    others.push(await boxOf(shell.nth(index), "shell"));
  }
  const alerts = panel(page).getByRole("alert");
  for (let index = 0; index < (await alerts.count()); index++) {
    others.push(await boxOf(alerts.nth(index), "alerta"));
  }
  const boxes: [string, Rect][] = [];
  for (let index = 0; index < (await controls.count()); index++) {
    const control = controls.nth(index);
    const name = `${label}: ${await control.textContent()}`;
    const box = await boxOf(control, name);
    expect(box.width, `${name} largura`).toBeGreaterThanOrEqual(44 - 0.01);
    expect(box.height, `${name} altura`).toBeGreaterThanOrEqual(44 - 0.01);
    expect(box.x, `${name} dentro`).toBeGreaterThanOrEqual(region.x - 0.5);
    expect(box.y, `${name} dentro`).toBeGreaterThanOrEqual(region.y - 0.5);
    expect(box.x + box.width, `${name} dentro`).toBeLessThanOrEqual(region.x + region.width + 0.5);
    expect(box.y + box.height, `${name} dentro`).toBeLessThanOrEqual(
      region.y + region.height + 0.5,
    );
    for (const other of others) expect(intersects(box, other), `${name} sobreposto`).toBe(false);
    for (const [otherName, other] of boxes) {
      expect(intersects(box, other), `${name} sobre ${otherName}`).toBe(false);
    }
    boxes.push([name, box]);
  }
  for (const name of ["Iniciar", "Continuar", "Pausar", "Reiniciar", "Próxima fase", "Dispensar"]) {
    const control = button(page, name);
    if ((await control.count()) === 0) continue;
    const box = await boxOf(control, name);
    expect(box.height, `${label}: ${name} altura`).toBeGreaterThanOrEqual(56 - 0.01);
    expect(box.width, `${label}: ${name} largura`).toBeGreaterThanOrEqual(56 - 0.01);
  }
}

// Cor computada de um token v2 no elemento (resolvida pelo navegador).
async function tokenColor(locator: Locator, token: string) {
  return locator.evaluate((element, name) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${name})`;
    (element instanceof SVGElement ? element.ownerSVGElement!.parentElement! : element).appendChild(
      probe,
    );
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, token);
}

const toSeconds = (text: string | null) => {
  const [minutes, seconds] = (text ?? "").split(":").map(Number);
  return minutes * 60 + seconds;
};

// Fração do arco, pelo `stroke-dasharray` (com `pathLength` 100); sem arco, 0.
async function arcFraction(page: Page) {
  const arc = panel(page).getByTestId("productivity-arc");
  if ((await arc.count()) === 0) return 0;
  const dash = await arc.getAttribute("stroke-dasharray");
  return Number((dash ?? "0").split(" ")[0]) / 100;
}

test.beforeEach(async () => {
  await clearPreferences();
  await clearProductivity();
});

test.afterAll(async () => {
  await clearPreferences();
  await clearProductivity();
  await closeDb();
});

for (const identity of IDENTITIES) {
  test.describe(`identidade ${identity}`, () => {
    test.beforeEach(async () => {
      await setPreferences({ identity });
    });

    for (const viewport of VIEWPORTS) {
      const size = `${viewport.width}×${viewport.height}`;

      test(`composição, alvos e sem rolagem em ${size} (CA1, CA5, CA6)`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await setTimerRow(focus());
        await openPanel(page);
        await expect(clock(page)).toHaveText("25:00");

        const tabs = await boxOf(panel(page).getByRole("tablist"), "abas");
        const dial = await boxOf(panel(page).getByTestId("productivity-dial"), "mostrador");
        const options = await boxOf(
          panel(page).getByRole("group", { name: "Fases do pomodoro" }),
          "opções",
        );
        const controls = await boxOf(button(page, "Iniciar"), "controles");
        const footer = await boxOf(panel(page).getByTestId("productivity-footer"), "barra");
        for (const [name, box] of [
          ["abas", tabs],
          ["opções", options],
          ["controles", controls],
          ["barra", footer],
        ] as const) {
          expect(intersects(dial, box), `mostrador × ${name}`).toBe(false);
        }
        if (viewport.width > viewport.height) {
          expect(dial.x + dial.width).toBeLessThanOrEqual(tabs.x + 0.5);
          expect(above(tabs, options)).toBe(true);
        } else {
          expect(above(tabs, dial)).toBe(true);
          expect(above(dial, options)).toBe(true);
        }
        expect(above(options, controls)).toBe(true);
        expect(above(controls, footer)).toBe(true);
        await expectNoScroll(page, `${identity} ${size} padrão`);
        await expectControls(page, `${identity} ${size} padrão`);
      });

      test(`piores casos sem rolagem nem colisão em ${size} (CA2, CA6)`, async ({
        page,
        context,
      }) => {
        await page.setViewportSize(viewport);

        // (a) foco de 180 min, timer rodando na aba de fora, falha de ação e sessão encerrada.
        await setPreferences({
          identity,
          pomodoroDurations: { focus: 180, shortBreak: 5, longBreak: 15 },
        });
        await setTimerRow(focus({ durationMs: 180 * MIN }));
        await setTimerRow(timer({ durationMs: 30 * MIN, ...running(30 * MIN - 1000) }));
        await openPanel(page);
        await expect(clock(page)).toHaveText("180:00");
        await expect(panel(page).getByRole("tab", { name: /^Timer · \d\d:\d\d$/ })).toBeVisible();
        const inside = await clock(page).evaluate((element) => {
          const ring = element
            .closest("section")!
            .querySelector("[data-testid=productivity-ring]")!;
          const text = element.getBoundingClientRect();
          const box = ring.getBoundingClientRect();
          const radius = (box.width / 2) * 0.86;
          const cx = box.x + box.width / 2;
          const cy = box.y + box.height / 2;
          const corners = [
            [text.left, text.top],
            [text.right, text.top],
            [text.left, text.bottom],
            [text.right, text.bottom],
          ];
          return corners.every(([x, y]) => Math.hypot(x - cx, y - cy) <= radius + 1);
        });
        expect(inside, "180:00 dentro do círculo interno").toBe(true);
        await failActions(page);
        await button(page, "Iniciar").click();
        await expect(panel(page).getByRole("alert")).toHaveText(
          "Não foi possível salvar a ação. Tente de novo.",
        );
        await context.clearCookies();
        await expect(panel(page).getByText("Sessão encerrada.")).toBeVisible({ timeout: 15_000 });
        await expectNoScroll(page, `${identity} ${size} (a)`);
        await expectControls(page, `${identity} ${size} (a)`);
      });
    }

    test("pomodoro concluído com falha de ação sem rolagem (CA6)", async ({ page }) => {
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize(viewport);
        await setTimerRow(
          focus({ status: "running", endsAt: new Date(Date.now() - MIN), completedFocus: 3 }),
        );
        await openPanel(page);
        await expect(button(page, "Próxima fase")).toBeVisible();
        await expect(panel(page).getByRole("group", { name: "Fases do pomodoro" })).toHaveCount(0);
        await failActions(page);
        await button(page, "Dispensar").click();
        await expect(panel(page).getByRole("alert")).toHaveText(
          "Não foi possível salvar a ação. Tente de novo.",
        );
        const size = `${viewport.width}×${viewport.height}`;
        await expectNoScroll(page, `${identity} ${size} (b)`);
        await expectControls(page, `${identity} ${size} (b)`);
        await page.unrouteAll();
      }
    });

    test("contador tabular na fonte display (CA2)", async ({ page }) => {
      await setTimerRow(focus({ status: "paused", remainingMs: 12 * MIN + 34_000 }));
      await openPanel(page);
      await expect(clock(page)).toHaveText("12:34");
      const font = await clock(page).evaluate((element) => {
        const style = getComputedStyle(element);
        const others = [...element.closest("section")!.querySelectorAll("*")]
          .filter((node) => node !== element)
          .filter((node) => [...node.childNodes].some((child) => child.nodeType === 3))
          .map((node) => parseFloat(getComputedStyle(node).fontSize));
        return {
          family: style.fontFamily,
          numeric: style.fontVariantNumeric,
          size: parseFloat(style.fontSize),
          width: element.getBoundingClientRect().width,
          largestOther: Math.max(...others),
        };
      });
      expect(font.family).toContain(DISPLAY[identity]);
      expect(font.numeric).toContain("tabular-nums");
      expect(font.size).toBeGreaterThanOrEqual(40);
      expect(font.size).toBeLessThanOrEqual(96);
      expect(font.size).toBeGreaterThan(font.largestOther);

      // Com algarismos tabulares, outro tempo de 5 caracteres tem a mesma largura.
      await setTimerRow(focus({ status: "paused", remainingMs: 11 * MIN + 11_000 }));
      await openPanel(page);
      await expect(clock(page)).toHaveText("11:11");
      const width = await clock(page).evaluate((element) => element.getBoundingClientRect().width);
      expect(Math.abs(width - font.width)).toBeLessThanOrEqual(1);
    });

    test("anel coerente com o tempo exibido (CA3)", async ({ page }) => {
      // Parado: cheio.
      await setTimerRow(focus());
      await openPanel(page);
      await expect(clock(page)).toHaveText("25:00");
      expect(await arcFraction(page)).toBeCloseTo(1, 2);
      await expect(panel(page).getByTestId("productivity-ring")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      const arc = panel(page).getByTestId("productivity-arc");
      expect(await arc.evaluate((element) => getComputedStyle(element).stroke)).toBe(
        await tokenColor(arc, "--v2-accent"),
      );

      // Rodando: a fração é a do número exibido, e encolhe junto com ele.
      await setTimerRow(focus(running(12 * MIN + 30_000)));
      await openPanel(page);
      for (let sample = 0; sample < 2; sample++) {
        const [text, fraction] = await panel(page).evaluate((root) => [
          root.querySelector("[data-testid=productivity-clock]")!.textContent,
          root.querySelector("[data-testid=productivity-arc]")!.getAttribute("data-fraction"),
        ]);
        expect(Math.abs(Number(fraction) - toSeconds(text) / (25 * 60))).toBeLessThanOrEqual(0.01);
        if (sample === 0) await page.waitForTimeout(2_100);
      }

      // Pausado em 08:00 de 25:00: 32%.
      await setTimerRow(focus({ status: "paused", remainingMs: 8 * MIN }));
      await openPanel(page);
      await expect(clock(page)).toHaveText("08:00");
      expect(Math.abs((await arcFraction(page)) - 0.32)).toBeLessThanOrEqual(0.01);

      // Concluído: sem arco.
      await setTimerRow(focus({ status: "completed" }));
      await openPanel(page);
      await expect(panel(page).getByText("Concluído")).toBeVisible();
      await expect(panel(page).getByTestId("productivity-arc")).toHaveCount(0);
    });

    test("abas com estado preenchido e TabSuffix numa linha (CA4)", async ({ page }) => {
      await setTimerRow(timer(running(4 * MIN + 12_000)));
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize(viewport);
        await openPanel(page);
        const pomodoroTab = panel(page).getByRole("tab", { name: /^Pomodoro/ });
        const timerTab = panel(page).getByRole("tab", { name: /^Timer · \d\d:\d\d$/ });
        await expect(timerTab).toBeVisible();
        expect(
          await pomodoroTab.evaluate((element) => getComputedStyle(element).backgroundColor),
        ).toBe(await tokenColor(pomodoroTab, "--v2-accent"));
        for (const tab of [pomodoroTab, timerTab]) {
          const box = await boxOf(tab, "aba");
          expect(box.height).toBeGreaterThanOrEqual(44 - 0.01);
          const fits = await tab.evaluate((element) => {
            const style = getComputedStyle(element);
            return style.whiteSpace === "nowrap" && element.scrollWidth <= element.clientWidth;
          });
          expect(fits, "aba numa linha, sem cortar").toBe(true);
        }
      }
    });

    test("estados preservados e foco v2 (CA8)", async ({ page, context }) => {
      await setTimerRow(focus());
      await openPanel(page);

      // Iniciar, pausar ("Pausado" visível), continuar e reiniciar.
      await button(page, "Iniciar").click();
      await expect(button(page, "Pausar")).toBeVisible();
      await button(page, "Pausar").click();
      await expect(panel(page).getByText("Pausado")).toBeVisible();
      await expect(button(page, "Continuar")).toBeVisible();
      await button(page, "Reiniciar").click();
      await expect(clock(page)).toHaveText("25:00");

      // Foco de 3 px no --v2-focus pelo teclado, nas abas, opções e controles.
      for (const target of [
        panel(page).getByRole("tab", { name: /^Timer/ }),
        panel(page).getByRole("button", { name: /^Pausa curta/ }),
        button(page, "Iniciar"),
      ]) {
        await target.focus();
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Tab");
        const ring = await target.evaluate((node) => {
          const style = getComputedStyle(node);
          return { width: style.outlineWidth, color: style.outlineColor };
        });
        expect(ring.width).toBe("3px");
        expect(ring.color).toBe(await tokenColor(target, "--v2-focus"));
      }

      // Sessão encerrada: "Entrar" para /login.
      await context.clearCookies();
      await expect(panel(page).getByText("Sessão encerrada.")).toBeVisible({ timeout: 15_000 });
      await expect(panel(page).getByRole("link", { name: "Entrar" })).toHaveAttribute(
        "href",
        "/login",
      );
    });

    test("sem dado: bloco v2 com Tentar de novo, que busca de novo (CA8)", async ({ page }) => {
      let fail = true;
      let reads = 0;
      await page.route("**/api/productivity", (route) => {
        reads++;
        return fail
          ? route.fulfill({ status: 500, json: { error: "internal" } })
          : route.continue();
      });
      await openPanel(page, { waitTabs: false });
      const empty = panel(page).getByTestId("productivity-empty");
      await expect(empty.getByText("Produtividade indisponível.")).toBeVisible();
      await expectControls(page, `${identity} sem dado`);
      const before = reads;
      fail = false;
      await empty.getByRole("button", { name: "Tentar de novo" }).click();
      await expect(panel(page).getByRole("tablist")).toBeVisible();
      expect(reads).toBeGreaterThan(before);
    });

    test("aviso global no v2, sem cobrir o shell (CA9)", async ({ page }) => {
      await setTimerRow(focus(running(2_000)));
      await page.goto("/");
      const notice = page.getByRole("status").filter({ hasText: "Pomodoro concluído" });
      await expect(notice).toBeVisible({ timeout: 8_000 });
      expect(await notice.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
        await tokenColor(notice, "--v2-canvas"),
      );
      const open = notice.getByRole("button", { name: "Abrir" });
      expect(await open.evaluate((element) => getComputedStyle(element).color)).toBe(
        await tokenColor(open, "--v2-accent"),
      );
      const noticeBox = await boxOf(notice, "aviso");
      const shell = page.locator(
        'button[aria-label^="Ir para o painel"]:visible, a[aria-label="Configurações"]:visible',
      );
      for (const control of await shell.all()) {
        expect(intersects(noticeBox, await boxOf(control, "shell"))).toBe(false);
      }
      for (const name of ["Abrir", "Fechar"]) {
        expect(
          (await boxOf(notice.getByRole("button", { name }), name)).height,
        ).toBeGreaterThanOrEqual(44 - 0.01);
      }
      await open.click();
      await expect(panel(page)).toBeInViewport({ ratio: 1 });
    });

    test("nada se move (CA11)", async ({ page }) => {
      await setTimerRow(focus(running(12 * MIN)));
      await openPanel(page);
      const moving = await panel(page).evaluate(
        (root) =>
          [root, ...root.querySelectorAll("*")]
            .map((element) => getComputedStyle(element))
            .filter(
              (style) =>
                style.animationName !== "none" ||
                style.transitionDuration.split(",").some((value) => parseFloat(value) !== 0),
            ).length,
      );
      expect(moving).toBe(0);
    });
  });
}

test("expressão por identidade e mesma árvore de acessibilidade (CA7)", async ({ page }) => {
  const snapshots: string[] = [];
  for (const identity of IDENTITIES) {
    await setPreferences({ identity });
    await setTimerRow(focus({ status: "paused", remainingMs: 8 * MIN }));
    await openPanel(page);

    const dial = panel(page).getByTestId("productivity-dial");
    const commands = panel(page).getByTestId("productivity-commands");
    const arc = panel(page).getByTestId("productivity-arc");
    const box = (locator: Locator) =>
      locator.evaluate((element) => {
        const computed = getComputedStyle(element);
        return {
          border: computed.borderTopWidth,
          radius: parseFloat(computed.borderTopLeftRadius),
          background: computed.backgroundColor,
        };
      });
    const stroke = (locator: Locator) =>
      locator.evaluate((element) => {
        const computed = getComputedStyle(element);
        return { linecap: computed.strokeLinecap, dash: computed.strokeDasharray };
      });
    const dialStyle = await box(dial);
    const arcStyle = await stroke(arc);
    const segments = await stroke(panel(page).getByTestId("productivity-segments"));
    expect(await arc.evaluate((element) => getComputedStyle(element).stroke)).toBe(
      await tokenColor(arc, "--v2-accent"),
    );
    if (identity === "precision") {
      expect(dialStyle.border).toBe("1px");
      expect(dialStyle.background).toBe(await tokenColor(dial, "--v2-surface"));
      expect(arcStyle.linecap).toBe("butt");
      expect(segments.dash).not.toBe("none");
    } else if (identity === "ambient") {
      expect(dialStyle.border).toBe("0px");
      expect(dialStyle.background).toBe("rgba(0, 0, 0, 0)");
      expect(arcStyle.linecap).toBe("round");
      await expect(panel(page).getByTestId("productivity-knob")).toBeVisible();
      expect(segments.dash).toBe("none");
    } else {
      expect((await box(commands)).radius).toBe(18);
      expect(arcStyle.linecap).toBe("round");
      expect(segments.dash).toBe("none");
      await expect(panel(page).getByTestId("productivity-knob")).toBeHidden();
    }
    snapshots.push(await panel(page).ariaSnapshot());
  }
  expect(snapshots[1]).toBe(snapshots[0]);
  expect(snapshots[2]).toBe(snapshots[0]);
});
