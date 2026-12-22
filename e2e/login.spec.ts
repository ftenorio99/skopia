import { expect, test, type Page, type Request } from "@playwright/test";

// Envio nativo do formulário de login, sem o handler do JavaScript (SPEC-59).
// Só credenciais fictícias.
const EMAIL = "ficticio@exemplo.com";
const PASSWORD = "senha-ficticia-123";
const NO_SESSION = { cookies: [], origins: [] };

function recordRequests(page: Page) {
  const requests: Request[] = [];
  page.on("request", (request) => requests.push(request));
  return requests;
}

function expectNoCredentialsInUrls(requests: Request[], password = PASSWORD) {
  // `+` é o espaço do formulário; o resto vem em %XX.
  const urls = requests.map((request) => decodeURIComponent(request.url().replaceAll("+", " ")));
  for (const url of urls) {
    expect(url).not.toContain(EMAIL);
    expect(url).not.toContain(password);
  }
}

async function submitForm(page: Page, password = PASSWORD) {
  await page.getByLabel("E-mail").fill(EMAIL);
  await page.getByLabel("Senha").fill(password);
  const response = page.waitForResponse((candidate) => candidate.request().isNavigationRequest());
  await page.getByRole("button", { name: "Entrar" }).click();
  return response;
}

async function expectCleanLogin(page: Page) {
  await expect(page).toHaveURL("/login");
  await expect(page.getByLabel("E-mail")).toHaveValue("");
  await expect(page.getByLabel("Senha")).toHaveValue("");
}

async function expectNativePost(page: Page, requests: Request[]) {
  const response = await submitForm(page);

  expect(response.request().method()).toBe("POST");
  expect(new URL(response.url()).pathname).toBe("/login");
  expect(new URL(response.url()).search).toBe("");
  expect(response.status()).toBe(303);
  await expectCleanLogin(page);
  expectNoCredentialsInUrls(requests);
}

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false, storageState: NO_SESSION });

  test("envia por POST e volta ao formulário vazio", async ({ page }) => {
    const requests = recordRequests(page);
    await page.goto("/login");

    await expectNativePost(page, requests);
  });

  test("não repete a query da URL atual no POST", async ({ page }) => {
    await page.goto("/login?x=1");

    const response = await submitForm(page);

    expect(response.request().method()).toBe("POST");
    expect(new URL(response.url()).pathname).toBe("/login");
    expect(new URL(response.url()).search).toBe("");
    await expectCleanLogin(page);
  });

  test("senha com HTML e separadores não vai para a URL nem para a resposta", async ({ page }) => {
    const password = "<script>alert(1)</script>&a=1#b";
    const requests = recordRequests(page);
    await page.goto("/login");

    await submitForm(page, password);

    await expectCleanLogin(page);
    expectNoCredentialsInUrls(requests, password);
    expect(await page.content()).not.toContain("alert(1)");
  });

  test("com os campos vazios, não envia", async ({ page }) => {
    const requests = recordRequests(page);
    await page.goto("/login");

    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page.getByLabel("E-mail")).toBeFocused();
    await expect(page).toHaveURL("/login");
    expect(requests.filter((request) => request.method() === "POST")).toHaveLength(0);
  });
});

test.describe("com os arquivos JavaScript bloqueados", () => {
  test.use({ storageState: NO_SESSION });

  test("envia por POST e volta ao formulário vazio", async ({ page }) => {
    let blocked = 0;
    await page.route(/\/_next\/static\/.*\.js(\?.*)?$/, (route) => {
      blocked += 1;
      return route.abort();
    });
    const requests = recordRequests(page);
    await page.goto("/login");

    await expectNativePost(page, requests);
    // Sem nenhum bloqueio, o teste não provaria a falha de hidratação.
    expect(blocked).toBeGreaterThan(0);
  });
});

test.describe("com sessão", () => {
  test.use({ javaScriptEnabled: false });

  test("o POST termina em / só por GET", async ({ page }) => {
    // O formulário não aparece para quem já entrou: monta o envio a partir de outra página
    // da mesma origem, como faria uma aba de login aberta antes de a sessão existir.
    await page.goto("/");
    const requests = recordRequests(page);
    await page.route("**/native-login-form", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<form method="post" action="/login">
          <input name="email" value="${EMAIL}"><input name="password" value="${PASSWORD}">
          <button>Entrar</button></form>`,
      }),
    );
    await page.goto("/native-login-form");

    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page).toHaveURL("/");
    const posts = requests.filter((request) => request.method() === "POST");
    expect(posts.map((request) => new URL(request.url()).pathname)).toEqual(["/login"]);
    expectNoCredentialsInUrls(requests);
  });
});

test.describe("sem rede no envio", () => {
  test.use({ storageState: NO_SESSION });

  test("mostra o erro e reabilita o botão (CA3 da #114)", async ({ page }) => {
    // Abortado antes de sair do navegador: não gasta o limite de tentativas do servidor.
    let aborted = 0;
    await page.route("**/api/auth/sign-in/email", (route) => {
      aborted += 1;
      return route.abort();
    });
    await page.goto("/login");
    // Só depois da hidratação o envio passa pelo handler.
    await page.waitForLoadState("networkidle");

    await page.getByLabel("E-mail").fill(EMAIL);
    await page.getByLabel("Senha").fill(PASSWORD);
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(
      page.getByRole("alert").filter({ hasText: "Não foi possível entrar. Tente de novo." }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Entrar" })).toBeEnabled();
    await expect(page).toHaveURL("/login");
    expect(aborted).toBe(1);
  });
});
