import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";

import { clearPreferences, closeDb } from "./db";

// Login no Cabine v2 (SPEC-72): SSR, cookie de identidade, rolagem e colisão, expressão por
// identidade, foco, fontes e movimento, nas 3 identidades × 4 viewports. As respostas de erro
// vêm de rotas interceptadas, para não gastar o limite de tentativas do Better Auth.

type Rect = { x: number; y: number; width: number; height: number };

const IDENTITIES = ["precision", "ambient", "cockpit"] as const;
type Identity = (typeof IDENTITIES)[number];
const VIEWPORTS = [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];
const NO_SESSION = { cookies: [], origins: [] };
const BASE_URL = "http://127.0.0.1:3100";
const SIGN_IN = "**/api/auth/sign-in/email";
const LONGEST_ERROR = "Não foi possível entrar. Tente de novo.";

test.afterAll(async () => {
  await clearPreferences();
  await closeDb();
});

// Contexto sem sessão, com o cookie de identidade quando pedido.
async function anonymousPage(browser: Browser, identity?: string, options = {}) {
  const context = await browser.newContext({
    storageState: NO_SESSION,
    baseURL: BASE_URL,
    ...options,
  });
  if (identity !== undefined) {
    await context.addCookies([{ name: "skopia-identity", value: identity, url: BASE_URL }]);
  }
  return { context, page: await context.newPage() };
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

// A sonda vai no <main>: campos e botões não calculam estilo de filhos.
async function tokenColor(locator: Locator, token: string) {
  return locator.evaluate((element, name) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${name})`;
    (element.closest("main") ?? element).appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, token);
}

async function showError(page: Page, status = 500) {
  await page.route(SIGN_IN, (route) =>
    route.fulfill({ status, contentType: "application/json", body: "{}" }),
  );
  await page.getByLabel("E-mail").fill("ficticio@exemplo.com");
  await page.getByLabel("Senha").fill("senha-ficticia-123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(alertOf(page)).toBeVisible();
}

// O alerta do formulário (o anunciador de rotas do Next também tem `role="alert"`).
const alertOf = (page: Page) => page.locator("form").getByRole("alert");

const card = (page: Page) => page.locator("form");

test("o HTML do /login, sem JavaScript, já vem com a identidade do cookie, escuro e com o formulário (CA2)", async ({
  browser,
}) => {
  for (const identity of IDENTITIES) {
    const { context, page } = await anonymousPage(browser, identity, { javaScriptEnabled: false });
    const response = await page.request.get("/login");
    const html = await response.text();
    expect(html).toContain(`data-identity="${identity}"`);
    expect(html).toMatch(/<html[^>]*class="dark /);
    expect(html).toContain('method="post"');
    expect(html).toContain('action="/login"');
    expect(html).toContain('name="email"');
    expect(html).toContain('name="password"');
    expect(html).toContain(">Entrar</button>");

    await page.goto("/login");
    await expect(page.locator("html")).toHaveAttribute("data-identity", identity);
    await expect(page.getByRole("heading", { name: "skopia" })).toBeVisible();
    await context.close();
  }
});

test("cookie ausente ou forjado vale cockpit, sem alerta (CA4)", async ({ browser }) => {
  for (const value of [undefined, "qualquer-coisa", "%3Cscript%3Ealert(1)%3C%2Fscript%3E", ""]) {
    const { context, page } = await anonymousPage(browser, value);
    await page.goto("/login");
    await expect(page.locator("html"), String(value)).toHaveAttribute("data-identity", "cockpit");
    await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
    await context.close();
  }
});

test("salvar Configurações grava o cookie, e o login sem sessão sai na identidade salva (CA4)", async ({
  page,
  context,
  browser,
}) => {
  await clearPreferences();
  await page.goto("/settings");
  await page.getByRole("radio", { name: /Precision Instrument/ }).check({ force: true });
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Preferências salvas." })).toBeVisible();

  const cookie = (await context.cookies()).find(({ name }) => name === "skopia-identity");
  expect(cookie?.value).toBe("precision");
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe("Lax");
  expect(cookie?.path).toBe("/");

  const anonymous = await anonymousPage(browser, cookie?.value);
  await anonymous.page.goto("/login");
  await expect(anonymous.page.locator("html")).toHaveAttribute("data-identity", "precision");
  await anonymous.context.close();
  await clearPreferences();
});

for (const identity of IDENTITIES) {
  test(`${identity}: sem rolagem nem colisão com o erro mais longo, nas 4 viewports (CA5)`, async ({
    browser,
  }) => {
    const { context, page } = await anonymousPage(browser, identity);
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await page.goto("/login");
      await showError(page);
      await expect(alertOf(page)).toHaveText(LONGEST_ERROR);
      const label = `${identity} ${viewport.width}×${viewport.height}`;

      const doc = await page.evaluate(() => {
        const root = document.documentElement;
        return [root.scrollHeight, root.clientHeight, root.scrollWidth, root.clientWidth];
      });
      expect(doc[0], `${label}: rolagem vertical`).toBeLessThanOrEqual(doc[1]);
      expect(doc[2], `${label}: rolagem horizontal`).toBeLessThanOrEqual(doc[3]);

      const cardBox = await boxOf(card(page), `${label}: cartão`);
      expect(cardBox.y).toBeGreaterThanOrEqual(0);
      expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(viewport.height);
      expect(cardBox.x).toBeGreaterThanOrEqual(0);
      expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(viewport.width);

      const parts = [
        ["marca", page.getByRole("heading", { name: "skopia" })],
        ["e-mail", page.getByLabel("E-mail")],
        ["senha", page.getByLabel("Senha")],
        ["botão", page.getByRole("button", { name: "Entrar" })],
        ["erro", alertOf(page)],
      ] as const;
      const boxes = await Promise.all(parts.map(([name, locator]) => boxOf(locator, name)));
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          expect(intersects(boxes[i], boxes[j]), `${label}: ${parts[i][0]} e ${parts[j][0]}`).toBe(
            false,
          );
        }
      }
      // Largura interna do cartão: sem fio nem recuo.
      const inner = await card(page).evaluate((element) => {
        const computed = getComputedStyle(element);
        return (
          element.clientWidth - parseFloat(computed.paddingLeft) - parseFloat(computed.paddingRight)
        );
      });
      for (const index of [1, 2, 3]) {
        expect(boxes[index].height, `${label}: ${parts[index][0]} 44 px`).toBeGreaterThanOrEqual(
          44,
        );
        expect(boxes[index].width, `${label}: ${parts[index][0]} largura`).toBeCloseTo(inner, 0);
      }
    }
    await context.close();
  });
}

test("expressão por identidade, mesma árvore de acessibilidade e foco v2 (CA6, CA7)", async ({
  browser,
}) => {
  const expected: Record<Identity, { border: string; radius: number; button: number }> = {
    precision: { border: "1px", radius: 5, button: 4 },
    ambient: { border: "0px", radius: 24, button: 9999 },
    cockpit: { border: "1px", radius: 18, button: 12 },
  };
  const snapshots: string[] = [];
  for (const identity of IDENTITIES) {
    const { context, page } = await anonymousPage(browser, identity);
    await page.goto("/login");

    const cardStyle = await card(page).evaluate((element) => {
      const computed = getComputedStyle(element);
      return { border: computed.borderTopWidth, radius: parseFloat(computed.borderTopLeftRadius) };
    });
    expect(cardStyle.border, identity).toBe(expected[identity].border);
    expect(cardStyle.radius, identity).toBe(expected[identity].radius);

    const button = page.getByRole("button", { name: "Entrar" });
    const buttonStyle = await button.evaluate((element) => {
      const computed = getComputedStyle(element);
      return {
        radius: parseFloat(computed.borderTopLeftRadius),
        background: computed.backgroundColor,
        color: computed.color,
      };
    });
    if (identity === "ambient") expect(buttonStyle.radius).toBeGreaterThanOrEqual(22);
    else expect(buttonStyle.radius, identity).toBe(expected[identity].button);
    expect(buttonStyle.background).toBe(await tokenColor(button, "--v2-accent"));
    expect(buttonStyle.color).toBe(await tokenColor(button, "--v2-on-accent"));

    await expect(page.locator('[data-login-ornament="square"]')).toBeVisible({
      visible: identity === "precision",
    });
    await expect(page.locator('[data-login-ornament="rule"]')).toBeVisible({
      visible: identity === "cockpit",
    });

    for (const control of [page.getByLabel("E-mail"), page.getByLabel("Senha"), button]) {
      await control.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(control).toBeFocused();
      const ring = await control.evaluate((node) => {
        const style = getComputedStyle(node);
        return { width: style.outlineWidth, color: style.outlineColor };
      });
      expect(ring.width, identity).toBe("3px");
      expect(ring.color, identity).toBe(await tokenColor(control, "--v2-focus"));
    }

    snapshots.push(await page.locator("main").ariaSnapshot());

    await showError(page, 401);
    const email = page.getByLabel("E-mail");
    expect(await email.evaluate((element) => getComputedStyle(element).borderTopColor)).toBe(
      await tokenColor(email, "--v2-danger"),
    );
    const alert = alertOf(page);
    expect(await alert.evaluate((element) => getComputedStyle(element).color)).toBe(
      await tokenColor(alert, "--v2-danger"),
    );
    await context.close();
  }
  expect(snapshots[1]).toBe(snapshots[0]);
  expect(snapshots[2]).toBe(snapshots[0]);
});

test("o /login não baixa fonte display em nenhuma identidade (CA8)", async ({ browser }) => {
  for (const identity of IDENTITIES) {
    const { context, page } = await anonymousPage(browser, identity);
    await page.goto("/login");
    await page.evaluate(() => document.fonts.ready);
    const families = await page.evaluate(() =>
      [...document.fonts].filter((face) => face.status === "loaded").map((face) => face.family),
    );
    expect(
      families.filter((family) => /JetBrains|Geist|Newsreader/i.test(family)),
      identity,
    ).toEqual([]);
    await context.close();
  }
});

test("no login, só o botão tem transição, e ela some com movimento reduzido (CA15)", async ({
  browser,
}) => {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    const { context, page } = await anonymousPage(browser, "cockpit", { reducedMotion });
    await page.goto("/login");
    const moving = await page.locator("main").evaluate((root) =>
      [root, ...root.querySelectorAll("*")]
        .map((element) => {
          const style = getComputedStyle(element);
          return {
            tag: element.tagName,
            animation: style.animationName,
            transition: style.transitionDuration,
          };
        })
        .filter(
          ({ animation, transition }) =>
            animation !== "none" || transition.split(",").some((value) => value.trim() !== "0s"),
        ),
    );
    if (reducedMotion === "reduce") expect(moving).toEqual([]);
    else expect(moving).toEqual([{ tag: "BUTTON", animation: "none", transition: "0.15s" }]);
    await context.close();
  }
});
