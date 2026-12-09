import { expect, test, type Page, type TestInfo } from "@playwright/test";

// Capturas da tela `login` no Cabine v2 (SPEC-72, antes SPEC-49 e SPEC-59): três identidades
// pelo cookie de apresentação, erro, limite de tentativas, envio em andamento, paisagem e
// retrato. As respostas de erro vêm de rotas interceptadas, sem gastar o limite real.
test.use({ storageState: { cookies: [], origins: [] } });

const SIGN_IN = "**/api/auth/sign-in/email";

async function shot(page: Page, testInfo: TestInfo, state: string) {
  await page.screenshot({
    path: `screenshots/login--${state}--${testInfo.project.name}.png`,
    fullPage: true,
  });
}

async function openLogin(page: Page, identity?: string) {
  if (identity) {
    await page
      .context()
      .addCookies([{ name: "skopia-identity", value: identity, url: "http://127.0.0.1:3100" }]);
  }
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "skopia" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
}

async function submit(page: Page) {
  await page.getByLabel("E-mail").fill("ficticio@exemplo.com");
  await page.getByLabel("Senha").fill("senha-errada-123");
  await page.getByRole("button", { name: "Entrar" }).click();
}

async function landscape(page: Page, testInfo: TestInfo) {
  await page.setViewportSize(
    testInfo.project.name === "celular" ? { width: 844, height: 390 } : { width: 667, height: 375 },
  );
}

for (const [state, identity] of [
  ["padrao", undefined],
  ["precision", "precision"],
  ["ambient", "ambient"],
] as const) {
  test(`login ${state}`, async ({ page }, testInfo) => {
    await openLogin(page, identity);
    await shot(page, testInfo, state);
  });
}

for (const [state, identity] of [
  ["erro", undefined],
  ["erro-precision", "precision"],
  ["erro-ambient", "ambient"],
] as const) {
  test(`login ${state}`, async ({ page }, testInfo) => {
    await openLogin(page, identity);
    await page.route(SIGN_IN, (route) =>
      route.fulfill({ status: 401, contentType: "application/json", body: "{}" }),
    );
    await submit(page);
    await expect(page.locator("form").getByRole("alert")).toHaveText("E-mail ou senha incorretos.");
    await shot(page, testInfo, state);
  });
}

test("login limite", async ({ page }, testInfo) => {
  await openLogin(page);
  await page.route(SIGN_IN, (route) =>
    route.fulfill({
      status: 429,
      contentType: "application/json",
      headers: { "X-Retry-After": "42", "Access-Control-Expose-Headers": "X-Retry-After" },
      body: "{}",
    }),
  );
  await submit(page);
  await expect(page.locator("form").getByRole("alert")).toContainText("Muitas tentativas");
  await shot(page, testInfo, "limite");
});

test("login enviando", async ({ page }, testInfo) => {
  await openLogin(page);
  await page.route(SIGN_IN, () => new Promise(() => {}));
  await submit(page);
  await expect(page.getByRole("button", { name: "Entrando…" })).toBeDisabled();
  await shot(page, testInfo, "enviando");
});

test("login paisagem", async ({ page }, testInfo) => {
  await landscape(page, testInfo);
  await openLogin(page);
  await shot(page, testInfo, "paisagem");
});

test("login retrato", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openLogin(page);
  await shot(page, testInfo, "retrato");
});
