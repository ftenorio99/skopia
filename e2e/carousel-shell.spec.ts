import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

import { clearPreferences, clearProductivity, closeDb, setPreferences, setTimerRow } from "./db";
import { AUTH_FILE } from "./test-user";

// Shell do carrossel: Cabine v2 (SPEC-64) com o trilho e o cabeçalho da Cabine v3 (SPEC-93). O projeto padrão do e2e (667 x 375 com `hasTouch`)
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

test("na larga, o trilho fica à esquerda com um item de 44 px por painel; com 599 px, desce para a barra inferior (CA2)", async ({
  browser,
}) => {
  for (const width of [599, 600]) {
    const { context, page } = await openContext(browser, "mouse", { width, height: 800 });
    try {
      await page.goto("/");
      await expectPointer(page, "mouse");
      await expect(brand(page)).toHaveText("skopia/Hoje");
      const gearBox = await box(gear(page));
      expect(gearBox.y + gearBox.height).toBeLessThanOrEqual(44);
      expect(gearBox.x + gearBox.width).toBeLessThanOrEqual(width);
      const items = await boxes(indicators(page));
      expect(items).toHaveLength(8);
      for (const item of items) {
        expect(item.width).toBe(44);
        expect(item.height).toBe(44);
      }
      const navBox = await box(nav(page));
      if (width >= 600) {
        // Coluna de 56 px à esquerda, itens empilhados e centrados na altura.
        expect(navBox.x).toBe(0);
        expect(navBox.width).toBe(56);
        expect(items.every((item) => item.x === items[0].x)).toBe(true);
        const middle = (items[0].y + items[7].y + 44) / 2;
        expect(Math.abs(middle - 400)).toBeLessThanOrEqual(1);
        expect((await box(brand(page))).x).toBeGreaterThanOrEqual(56);
      } else {
        expect(navBox.height).toBe(44);
        expect(navBox.y).toBe(800 - 44);
        expect(items.every((item) => item.y === items[0].y)).toBe(true);
      }
      // Os pontos e as setas de mouse não existem mais.
      await expect(arrows(page)).toHaveCount(0);
      await expect(page.getByTestId("shell-indicator")).toHaveCount(0);
    } finally {
      await context.close();
    }
  }
});

test("o título do cabeçalho acompanha o painel atual e não é heading nem região viva (CA6)", async ({
  page,
}) => {
  await page.goto("/?panel=weather");
  await expect(brand(page)).toHaveText("skopia/Clima");
  await page.getByRole("button", { name: "Ir para o painel Agenda" }).click();
  await expect(brand(page)).toHaveText("skopia/Agenda");
  await page.keyboard.press("ArrowRight");
  await expect(brand(page)).toHaveText("skopia/Tarefas");
  await expect(page.getByRole("heading", { name: /skopia\// })).toHaveCount(0);
  expect(await brand(page).evaluate((el) => el.closest("[aria-live]"))).toBeNull();
  const header = await box(page.getByTestId("panel-header"));
  expect(header.height).toBe(40);
  const title = brand(page).getByText("Tarefas");
  expect(await title.evaluate((el) => getComputedStyle(el).textOverflow)).toBe("ellipsis");
  expect(await title.evaluate((el) => getComputedStyle(el).fontSize)).toBe("15px");
  expect(intersects(await box(title), await box(gear(page)))).toBe(false);
});

test("o item atual tem aria-current, fundo, cor e barra; tocar num item troca de painel (CA3)", async ({
  page,
}) => {
  await page.goto("/");
  const accent = await tokenColor(page, "--v2-accent");
  const raised = await tokenColor(page, "--v2-surface-raised");
  const muted = await tokenColor(page, "--v2-muted");
  const climate = page.getByRole("button", { name: "Ir para o painel Clima" });
  await climate.click();
  await expect(climate).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("region", { name: "Clima" })).toBeInViewport({ ratio: 1 });
  await expect
    .poll(() => climate.evaluate((el) => getComputedStyle(el).backgroundColor))
    .toBe(raised);
  expect(await climate.evaluate((el) => getComputedStyle(el).color)).toBe(accent);
  const bar = climate.getByTestId("rail-current-bar");
  const barBox = await box(bar);
  expect([barBox.width, barBox.height]).toEqual([3, 20]);
  const today = page.getByRole("button", { name: "Ir para o painel Hoje" });
  expect(await today.getAttribute("aria-current")).toBeNull();
  expect(await today.evaluate((el) => getComputedStyle(el).color)).toBe(muted);
  await expect(page.getByTestId("rail-current-bar")).toHaveCount(1);
  // Teclado e swipe continuam.
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("button", { name: "Ir para o painel Produtividade" }),
  ).toHaveAttribute("aria-current", "true");
});

test("o trilho entra na ordem do Tab, depois do cabeçalho, nas 4 viewports e sem setas", async ({
  browser,
}) => {
  for (const viewport of VIEWPORTS) {
    const { context, page } = await openContext(browser, "touch", viewport);
    try {
      await page.goto("/");
      const focused: string[] = [];
      for (let i = 0; i < 10; i++) {
        await page.keyboard.press("Tab");
        focused.push(
          await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? ""),
        );
      }
      expect(focused.indexOf("Configurações")).toBeLessThan(
        focused.findIndex((name) => name.startsWith("Ir para o painel Hoje")),
      );
      const snapshot = await page.locator("body").ariaSnapshot();
      expect(snapshot).not.toContain("Painel anterior");
      expect(snapshot).not.toContain("Próximo painel");
    } finally {
      await context.close();
    }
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

test("sem colisões e sem rolagem do documento, nas 4 viewports e em 812 × 375 × 3 identidades, com mouse e com toque (CA7)", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  for (const identity of IDENTITIES) {
    await setPreferences({ identity });
    for (const pointer of ["mouse", "touch"] as const) {
      for (const viewport of [...VIEWPORTS, { width: 812, height: 375 }]) {
        const label = `${identity}/${pointer}/${viewport.width}x${viewport.height}`;
        const { context, page } = await openContext(browser, pointer, viewport);
        try {
          await page.goto("/");
          await expectPointer(page, pointer);
          await expect(page.locator("html")).toHaveAttribute("data-identity", identity);
          const rects = await shellRects(page);
          expect(rects.arrows, label).toHaveLength(0);
          const controls = [rects.brand, ...rects.indicators, rects.gear];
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

test("a área de conteúdo do painel tem 587 × 323 px em 667 × 375 e 756 px de altura em 390 × 844 (CA7)", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  const landscape = await contentBox(page);
  expect(landscape.height).toBe(323);
  expect(landscape.width).toBe(587);
  expect(landscape.x).toBe(64);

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

test("o trilho de painéis e o item atual mudam em 200 ms, e em 0 s com movimento reduzido; o cabeçalho não anima (CA9)", async ({
  page,
}) => {
  const motion = () =>
    page.evaluate(() => {
      const track = document.querySelector('[aria-roledescription="painel"]')?.parentElement;
      const item = document.querySelector('[data-testid="nav-rail"] button[aria-current="true"]');
      const header = document.querySelector('[data-testid="panel-header"]');
      const others = [...(header?.querySelectorAll("*") ?? [])];
      return {
        track: track ? getComputedStyle(track).transitionDuration : null,
        item: item ? getComputedStyle(item).transitionDuration : null,
        moving: others
          .map((el) => getComputedStyle(el))
          .filter(
            (style) =>
              style.animationName !== "none" ||
              style.transitionDuration.split(",").some((value) => parseFloat(value) > 0),
          ).length,
        badges: [...document.querySelectorAll('[data-testid="rail-badge"]')].filter(
          (el) => getComputedStyle(el).animationName !== "none",
        ).length,
      };
    });
  await page.goto("/");
  expect(await motion()).toEqual({ track: "0.2s", item: "0.2s", moving: 0, badges: 0 });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  expect(await motion()).toEqual({ track: "0s", item: "0s", moving: 0, badges: 0 });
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

test("os avisos ficam abaixo do cabeçalho, sem cobrir controles, e a navegação segue, nas 4 viewports (CA15)", async ({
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
      await expect(brand(page)).toHaveText("skopia/Agenda");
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
      await expect(brand(page)).toHaveText("skopia/Clima");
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
    await expect(brand(page)).toHaveText("skopia/Hoje");
    await expect(page.getByRole("region", { name: "Hoje" })).toBeInViewport({ ratio: 1 });
  }
  expect(dialogs).toEqual([]);
});
