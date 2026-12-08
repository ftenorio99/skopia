import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

import { clearPreferences, clearProductivity, closeDb, setPreferences, setTimerRow } from "./db";
import { AUTH_FILE } from "./test-user";

// Shell do carrossel no Cabine v2 (SPEC-64). O projeto padrão do e2e (667 x 375 com `hasTouch`)
// é contexto de toque no Chromium: `(hover: hover) and (pointer: fine)` é falso. O contexto de
// mouse é um contexto sem toque; o de toque, um com `isMobile` e `hasTouch`. Cada teste confere o
// `matchMedia` antes de concluir.

type Rect = { x: number; y: number; width: number; height: number };
type Pointer = "mouse" | "touch";

const MOUSE_QUERY = "(hover: hover) and (pointer: fine)";
const VIEWPORTS = [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];
const IDENTITIES = ["precision", "ambient", "cockpit"] as const;

test.beforeEach(async () => {
  await clearPreferences();
});

test.afterAll(async () => {
  await clearPreferences();
  await clearProductivity();
  await closeDb();
});

async function openContext(
  browser: Browser,
  pointer: Pointer,
  viewport: { width: number; height: number },
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    storageState: AUTH_FILE,
    viewport,
    ...(pointer === "touch" ? { isMobile: true, hasTouch: true } : { hasTouch: false }),
  });
  const page = await context.newPage();
  return { context, page };
}

async function expectPointer(page: Page, pointer: Pointer) {
  expect(await page.evaluate((query) => matchMedia(query).matches, MOUSE_QUERY)).toBe(
    pointer === "mouse",
  );
}

function intersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function brand(page: Page) {
  return page.getByTestId("shell-brand");
}

function nav(page: Page) {
  return page.getByRole("navigation", { name: "Navegação entre painéis" });
}

function arrows(page: Page) {
  return page.getByRole("button", { name: /^(Painel anterior|Próximo painel)$/ });
}

function indicators(page: Page) {
  return page.getByRole("button", { name: /^Ir para o painel/ });
}

// A engrenagem (o link do alerta de preferência inválida tem o mesmo nome, sem `aria-label`).
function gear(page: Page) {
  return page.locator('a[aria-label="Configurações"]');
}

async function boxes(locator: ReturnType<Page["getByRole"]>): Promise<Rect[]> {
  return locator.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as Rect));
}

async function box(locator: ReturnType<Page["locator"]>): Promise<Rect> {
  const bounds = await locator.boundingBox();
  expect(bounds).not.toBeNull();
  return bounds!;
}

// Caixa de conteúdo da moldura do painel atual: a caixa da moldura menos o padding.
async function contentBox(page: Page): Promise<Rect> {
  return page.evaluate(() => {
    const current = [...document.querySelectorAll('[aria-roledescription="painel"]')].find(
      (panel) => !panel.hasAttribute("inert"),
    );
    const frame = current?.querySelector<HTMLElement>('[class*="pt-(--shell-inset-top)"]');
    if (!frame) throw new Error("moldura do painel atual não encontrada");
    const rect = frame.getBoundingClientRect();
    const style = getComputedStyle(frame);
    const top = parseFloat(style.paddingTop);
    const right = parseFloat(style.paddingRight);
    const bottom = parseFloat(style.paddingBottom);
    const left = parseFloat(style.paddingLeft);
    return {
      x: rect.x + left,
      y: rect.y + top,
      width: rect.width - left - right,
      height: rect.height - top - bottom,
    };
  });
}

async function documentScroll(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    return {
      horizontal: root.scrollWidth > root.clientWidth,
      vertical: root.scrollHeight > root.clientHeight,
    };
  });
}

// Cor computada de um token v2 no <html>, para comparar com a de um elemento.
async function tokenColor(page: Page, token: string) {
  return page.evaluate((name) => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = `var(${name})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, token);
}

async function shellRects(page: Page) {
  return {
    brand: await box(brand(page)),
    indicators: await boxes(indicators(page)),
    arrows: await boxes(arrows(page)),
    gear: await box(gear(page)),
  };
}

test("a barra é uma só a partir de 600 px; com 599 px, a navegação desce para a barra inferior (CA1)", async ({
  browser,
}) => {
  for (const width of [599, 600]) {
    const { context, page } = await openContext(browser, "mouse", { width, height: 800 });
    try {
      await page.goto("/");
      await expectPointer(page, "mouse");
      await expect(brand(page)).toHaveText("skopia · Hoje");
      const brandBox = await box(brand(page));
      const gearBox = await box(gear(page));
      const navBox = await box(nav(page));
      expect(brandBox.y).toBeLessThan(44);
      expect(gearBox.y + gearBox.height).toBeLessThanOrEqual(44);
      expect(gearBox.x + gearBox.width).toBeLessThanOrEqual(width);
      if (width >= 600) {
        // Navegação centrada na barra superior, sem barra inferior.
        expect(navBox.y + navBox.height).toBeLessThanOrEqual(44);
        expect(Math.abs(navBox.x + navBox.width / 2 - width / 2)).toBeLessThanOrEqual(1);
      } else {
        expect(navBox.height).toBe(44);
        expect(navBox.y).toBe(800 - 44);
      }
    } finally {
      await context.close();
    }
  }
});

test("o título da barra acompanha o painel atual e não é heading nem região viva (CA2)", async ({
  page,
}) => {
  await page.goto("/?panel=weather");
  await expect(brand(page)).toHaveText("skopia · Clima");
  await page.getByRole("button", { name: "Ir para o painel Agenda" }).click();
  await expect(brand(page)).toHaveText("skopia · Agenda");
  await page.keyboard.press("ArrowRight");
  await expect(brand(page)).toHaveText("skopia · Tarefas");
  await expect(page.getByRole("heading", { name: /skopia ·/ })).toHaveCount(0);
  expect(await brand(page).getAttribute("aria-live")).toBeNull();
  expect(await brand(page).evaluate((el) => el.closest("[aria-live]"))).toBeNull();
});

test("com mouse em 667 × 375, a seta troca o título, que é truncado sem cruzar a navegação (CA2)", async ({
  browser,
}) => {
  const { context, page } = await openContext(browser, "mouse", { width: 667, height: 375 });
  try {
    await page.goto("/?panel=today");
    await expectPointer(page, "mouse");
    await page.getByRole("button", { name: "Próximo painel" }).click();
    await expect(brand(page)).toHaveText("skopia · Agenda");
    await page.getByRole("button", { name: "Ir para o painel Produtividade" }).click();
    await expect(brand(page)).toHaveText("skopia · Produtividade");
    const brandBox = await box(brand(page));
    const navBox = await box(nav(page));
    expect(intersects(brandBox, navBox)).toBe(false);
    const style = await brand(page).evaluate((el) => ({
      overflow: getComputedStyle(el).textOverflow,
      truncated: el.scrollWidth > el.clientWidth,
    }));
    expect(style).toEqual({ overflow: "ellipsis", truncated: true });
  } finally {
    await context.close();
  }
});

test("indicadores com alvo de 44 px, ponto de 6 px em --v2-muted e pílula de 16 × 6 px em --v2-accent (CA3)", async ({
  page,
}) => {
  await page.goto("/");
  const muted = await tokenColor(page, "--v2-muted");
  const accent = await tokenColor(page, "--v2-accent");
  for (const indicatorBox of await boxes(indicators(page))) {
    expect(indicatorBox.width).toBeGreaterThanOrEqual(44);
    expect(indicatorBox.height).toBeGreaterThanOrEqual(44);
  }
  const marks = () =>
    page.getByTestId("shell-indicator").evaluateAll((els) =>
      els.map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          width: rect.width,
          height: rect.height,
          color: getComputedStyle(el).backgroundColor,
          current: el.parentElement?.getAttribute("aria-current") ?? null,
        };
      }),
    );
  await page.getByRole("button", { name: "Ir para o painel Clima" }).click();
  await expect(page.getByRole("button", { name: "Ir para o painel Clima" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect.poll(async () => (await marks())[3].width).toBe(16);
  const all = await marks();
  expect(all).toHaveLength(7);
  all.forEach((mark, position) => {
    if (position === 3) {
      expect(mark).toEqual({ width: 16, height: 6, color: accent, current: "true" });
    } else {
      expect(mark).toEqual({ width: 6, height: 6, color: muted, current: null });
    }
  });
  await expect(page.getByRole("region", { name: "Clima" })).toBeInViewport({ ratio: 1 });
});

test("em toque, as setas não aparecem, não recebem foco e ficam fora da árvore, nas 4 viewports (CA4)", async ({
  browser,
}) => {
  for (const viewport of VIEWPORTS) {
    const { context, page } = await openContext(browser, "touch", viewport);
    try {
      await page.goto("/");
      await expectPointer(page, "touch");
      await expect(arrows(page)).toHaveCount(0);
      for (const name of ["Painel anterior", "Próximo painel"]) {
        await expect(page.locator(`button[aria-label="${name}"]`)).toBeHidden();
      }
      const focused: string[] = [];
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press("Tab");
        focused.push(
          await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? ""),
        );
      }
      expect(focused).not.toContain("Painel anterior");
      expect(focused).not.toContain("Próximo painel");
      const snapshot = await page.locator("body").ariaSnapshot();
      expect(snapshot).not.toContain("Painel anterior");
      expect(snapshot).not.toContain("Próximo painel");
    } finally {
      await context.close();
    }
  }
});

test("com mouse e viewport larga, as setas aparecem sem hover, navegam e param na ponta; com 599 px, não (CA5)", async ({
  browser,
}) => {
  for (const viewport of [
    { width: 667, height: 375 },
    { width: 1280, height: 800 },
  ]) {
    const { context, page } = await openContext(browser, "mouse", viewport);
    try {
      await page.goto("/");
      await expectPointer(page, "mouse");
      await page.mouse.move(0, viewport.height - 1);
      const previous = page.getByRole("button", { name: "Painel anterior" });
      const next = page.getByRole("button", { name: "Próximo painel" });
      await expect(previous).toBeVisible();
      await expect(next).toBeVisible();
      for (const arrowBox of await boxes(arrows(page))) {
        expect(arrowBox.width).toBeGreaterThanOrEqual(44);
        expect(arrowBox.height).toBeGreaterThanOrEqual(44);
      }
      // Ao lado dos indicadores.
      const [firstIndicator] = await boxes(indicators(page));
      expect((await box(previous)).x + 44).toBeLessThanOrEqual(firstIndicator.x + 1);
      await expect(previous).toBeDisabled();
      await next.click();
      await expect(brand(page)).toHaveText("skopia · Agenda");
      await page.getByRole("button", { name: "Ir para o painel Mapa Windy" }).click();
      await expect(next).toBeDisabled();
    } finally {
      await context.close();
    }
  }

  const { context, page } = await openContext(browser, "mouse", { width: 599, height: 800 });
  try {
    await page.goto("/");
    await expectPointer(page, "mouse");
    await expect(arrows(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Ir para o painel Tarefas" }).click();
    await expect(brand(page)).toHaveText("skopia · Tarefas");
    await page.keyboard.press("ArrowLeft");
    await expect(brand(page)).toHaveText("skopia · Agenda");
  } finally {
    await context.close();
  }
});

test("a engrenagem é um link Configurações de 44 px, sem texto visível, que leva a /settings (CA6)", async ({
  page,
}) => {
  await page.goto("/");
  const gearBox = await box(gear(page));
  expect(gearBox.width).toBeGreaterThanOrEqual(44);
  expect(gearBox.height).toBeGreaterThanOrEqual(44);
  expect((await gear(page).innerText()).trim()).toBe("");
  expect(await gear(page).locator("svg").getAttribute("aria-hidden")).toBe("true");
  await gear(page).click();
  await expect(page).toHaveURL("/settings");
});

test("sem colisões e sem rolagem do documento, nas 4 viewports × 3 identidades, com mouse e com toque (CA7, CA10)", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  for (const identity of IDENTITIES) {
    await setPreferences({ identity });
    for (const pointer of ["mouse", "touch"] as const) {
      for (const viewport of VIEWPORTS) {
        const label = `${identity}/${pointer}/${viewport.width}x${viewport.height}`;
        const { context, page } = await openContext(browser, pointer, viewport);
        try {
          await page.goto("/");
          await expectPointer(page, pointer);
          await expect(page.locator("html")).toHaveAttribute("data-identity", identity);
          const rects = await shellRects(page);
          const showArrows = pointer === "mouse" && viewport.width >= 600;
          expect(rects.arrows, label).toHaveLength(showArrows ? 2 : 0);
          const controls = [rects.brand, ...rects.indicators, ...rects.arrows, rects.gear];
          for (let i = 0; i < controls.length; i++) {
            const control = controls[i];
            expect(control.x, label).toBeGreaterThanOrEqual(0);
            expect(control.y, label).toBeGreaterThanOrEqual(0);
            expect(control.x + control.width, label).toBeLessThanOrEqual(viewport.width);
            expect(control.y + control.height, label).toBeLessThanOrEqual(viewport.height);
            for (let j = i + 1; j < controls.length; j++) {
              expect(intersects(control, controls[j]), `${label} ${i}×${j}`).toBe(false);
            }
          }
          const content = await contentBox(page);
          for (const control of controls) {
            expect(intersects(control, content), `${label} conteúdo`).toBe(false);
          }
          expect(await documentScroll(page), label).toEqual({
            horizontal: false,
            vertical: false,
          });
        } finally {
          await context.close();
        }
      }
    }
  }
});

test("a área de conteúdo do painel tem 323 × 635 px em 667 × 375 e 756 px de altura em 390 × 844 (CA8)", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  const landscape = await contentBox(page);
  expect(landscape.height).toBe(323);
  expect(landscape.width).toBe(635);

  const { context, page: portrait } = await openContext(browser, "touch", {
    width: 390,
    height: 844,
  });
  try {
    await portrait.goto("/");
    expect((await contentBox(portrait)).height).toBe(756);
  } finally {
    await context.close();
  }
});

test("o trilho e a pílula mudam em 200 ms, e em 0 s com movimento reduzido; o resto do shell não anima (CA11)", async ({
  page,
}) => {
  const motion = () =>
    page.evaluate(() => {
      const track = document.querySelector('[aria-roledescription="painel"]')?.parentElement;
      const pill = document.querySelector('[data-testid="shell-indicator"]');
      const shell = document.querySelector('[data-testid="shell-brand"]')?.closest(".absolute");
      const others = [...(shell?.querySelectorAll("*") ?? [])].filter(
        (el) => el.getAttribute("data-testid") !== "shell-indicator",
      );
      return {
        track: track ? getComputedStyle(track).transitionDuration : null,
        pill: pill ? getComputedStyle(pill).transitionDuration : null,
        moving: others
          .map((el) => getComputedStyle(el))
          .filter(
            (style) =>
              style.animationName !== "none" ||
              style.transitionDuration.split(",").some((value) => parseFloat(value) > 0),
          ).length,
      };
    });
  await page.goto("/");
  expect(await motion()).toEqual({ track: "0.2s", pill: "0.2s", moving: 0 });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  expect(await motion()).toEqual({ track: "0s", pill: "0s", moving: 0 });
});

test("o fundo é o canvas v2 com o gradiente estático de cada identidade, e o body segue no Cabine atual (CA12)", async ({
  page,
}) => {
  const kinds = {
    precision: "repeating-linear-gradient(",
    ambient: "linear-gradient(",
    cockpit: "radial-gradient(",
  };
  for (const identity of IDENTITIES) {
    await setPreferences({ identity });
    await page.goto("/");
    const background = await page.getByRole("main").evaluate((main) => {
      const style = getComputedStyle(main);
      return {
        image: style.backgroundImage,
        color: style.backgroundColor,
        animation: style.animationName,
      };
    });
    expect(background.image.startsWith(kinds[identity]), background.image).toBe(true);
    expect(background.image).not.toContain("url(");
    expect(background.animation).toBe("none");
    expect(background.color).toBe(await tokenColor(page, "--v2-canvas"));
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
      "rgb(1, 1, 1)",
    );
  }
});

test("os avisos ficam abaixo da barra, sem cobrir controles, e a navegação segue, nas 4 viewports (CA15)", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  await clearProductivity();
  await setPreferences({ theme: "sepia" });
  for (const viewport of VIEWPORTS) {
    const { context, page } = await openContext(browser, "touch", viewport);
    try {
      await page.goto("/");
      const alert = page.getByRole("alert").filter({ hasText: "A preferência" });
      await expect(alert).toBeVisible();
      const alertBox = await box(alert);
      expect(alertBox.y).toBeGreaterThanOrEqual(44);
      const rects = await shellRects(page);
      for (const control of [rects.brand, ...rects.indicators, rects.gear]) {
        expect(intersects(alertBox, control)).toBe(false);
      }
      await page.getByRole("button", { name: "Ir para o painel Agenda" }).click();
      await expect(brand(page)).toHaveText("skopia · Agenda");
    } finally {
      await context.close();
    }
  }

  await clearPreferences();
  for (const viewport of VIEWPORTS) {
    await setTimerRow({
      kind: "pomodoro",
      mode: "focus",
      status: "running",
      durationMs: 25 * 60_000,
      endsAt: new Date(Date.now() + 1_500),
    });
    const { context, page } = await openContext(browser, "touch", viewport);
    try {
      await page.goto("/");
      const notice = page.getByRole("status").filter({ hasText: "Pomodoro concluído" });
      await expect(notice).toBeVisible({ timeout: 8_000 });
      const noticeBox = await box(notice);
      expect(noticeBox.y).toBeGreaterThanOrEqual(44);
      const rects = await shellRects(page);
      for (const control of [rects.brand, ...rects.indicators, rects.gear]) {
        expect(intersects(noticeBox, control)).toBe(false);
      }
      await page.getByRole("button", { name: "Ir para o painel Clima" }).click();
      await expect(brand(page)).toHaveText("skopia · Clima");
    } finally {
      await context.close();
      await clearProductivity();
    }
  }
});

test("sem sessão, / vai a /login; ?panel= malicioso ou vazio abre no painel inicial sem executar script (CA17)", async ({
  browser,
  page,
}) => {
  const anonymous = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    const guest = await anonymous.newPage();
    await guest.goto("/");
    await expect(guest).toHaveURL(/\/login/);
    await expect(guest.getByTestId("shell-brand")).toHaveCount(0);
  } finally {
    await anonymous.close();
  }

  const dialogs: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  for (const query of ["?panel=%3Cscript%3Ealert(1)%3C%2Fscript%3E", "?panel="]) {
    await page.goto(`/${query}`);
    await expect(brand(page)).toHaveText("skopia · Hoje");
    await expect(page.getByRole("region", { name: "Hoje" })).toBeInViewport({ ratio: 1 });
  }
  expect(dialogs).toEqual([]);
});
