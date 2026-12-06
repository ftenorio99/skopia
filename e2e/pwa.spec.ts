import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { clearPreferences, closeDb } from "./db";

const PUBLIC_PNG_ICONS = [
  { path: "/icons/icon-192.png", width: 192, height: 192 },
  { path: "/icons/icon-512.png", width: 512, height: 512 },
  { path: "/icons/icon-maskable-512.png", width: 512, height: 512 },
  { path: "/icons/apple-touch-icon.png", width: 180, height: 180 },
] as const;

const PROTECTED_PAGES = [
  "/",
  "/settings",
  "/manifest.webmanifest/extra",
  "/manifest.webmanifest.bak",
  "/icons",
  "/icons/outro.png",
  "/icons/icon-192.png/extra",
  "/icons/../settings",
  "/icons-privado",
  "/favicon.ico/x",
] as const;

const PROTECTED_APIS = ["/api/weather", "/api/tasks", "/api/icons/icon-192.png"] as const;

async function assertHeadPwaTags(page: Page) {
  await expect(page.locator('head link[rel="manifest"]')).toHaveAttribute(
    "href",
    "/manifest.webmanifest",
  );

  const viewportContent = await page.locator('head meta[name="viewport"]').getAttribute("content");
  expect(viewportContent).toContain("width=device-width");
  expect(viewportContent).toContain("initial-scale=1");
  expect(viewportContent).toContain("viewport-fit=cover");
  expect(viewportContent).not.toContain("user-scalable=no");
  expect(viewportContent).not.toContain("maximum-scale=1");

  await expect(page.locator('head meta[name="theme-color"]')).toHaveAttribute("content", "#010101");
  await expect(page.locator('head meta[name="application-name"]')).toHaveAttribute(
    "content",
    "skopia",
  );
  await expect(page.locator('head meta[name="mobile-web-app-capable"]')).toHaveAttribute(
    "content",
    "yes",
  );
  await expect(page.locator('head meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute(
    "content",
    "yes",
  );
  await expect(page.locator('head meta[name="apple-mobile-web-app-title"]')).toHaveAttribute(
    "content",
    "skopia",
  );
  await expect(
    page.locator('head meta[name="apple-mobile-web-app-status-bar-style"]'),
  ).toHaveAttribute("content", "black-translucent");

  await expect(page.locator('head link[rel="apple-touch-icon"]')).toHaveAttribute(
    "href",
    "/icons/apple-touch-icon.png",
  );

  const iconHrefs = await page
    .locator('head link[rel="icon"]')
    .evaluateAll((els) => els.map((el) => el.getAttribute("href")));
  expect(iconHrefs).toEqual(
    expect.arrayContaining(["/icons/icon.svg", "/icons/icon-192.png", "/icons/icon-512.png"]),
  );

  const swCount = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return 0;
    const regs = await navigator.serviceWorker.getRegistrations();
    return regs.length;
  });
  expect(swCount).toBe(0);
}

async function assertNoOverflowAndTargets(page: Page, viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  const metrics = await page.evaluate(() => {
    const htmlBg = getComputedStyle(document.documentElement).backgroundColor;
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const overflow = document.documentElement.scrollWidth > window.innerWidth;

    const controls = Array.from(document.querySelectorAll<HTMLElement>("a, button")).filter(
      (el) => {
        if (el.closest("[inert]") || el.closest('[aria-hidden="true"]')) return false;
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      },
    );

    const undersized = controls
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          text: (el.textContent ?? el.getAttribute("aria-label") ?? "").trim().slice(0, 40),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      })
      .filter((item) => item.height < 44 || item.width < 44);

    return { htmlBg, bodyBg, overflow, undersized };
  });

  expect(metrics.overflow).toBe(false);
  expect(metrics.htmlBg).toBe("rgb(1, 1, 1)");
  expect(metrics.htmlBg).toBe(metrics.bodyBg);
  expect(metrics.undersized).toEqual([]);
}

async function assertAdversarialProtection(
  api: APIRequestContext,
  headers?: Record<string, string>,
) {
  for (const path of PROTECTED_PAGES) {
    const res = await api.get(path, { maxRedirects: 0, headers });
    expect(res.status(), `esperado 307 para ${path}`).toBe(307);
    expect(res.headers().location).toMatch(/\/login$/);
  }

  // O Next.js normaliza a barra final (/icons/ -> 308 /icons) antes do proxy; o destino segue barrado (307 /login).
  const trailingSlash = await api.get("/icons/", { maxRedirects: 0, headers });
  expect(trailingSlash.status()).toBe(308);
  expect(trailingSlash.headers().location).toBe("/icons");

  for (const path of PROTECTED_APIS) {
    const res = await api.get(path, { maxRedirects: 0, headers });
    expect(res.status(), `esperado 401 para ${path}`).toBe(401);
    expect(res.headers()["cache-control"]).toContain("no-store");
    await expect(res.json()).resolves.toEqual({ error: "unauthorized" });
  }
}

test.beforeEach(async () => {
  await clearPreferences();
});

test.afterAll(async () => {
  await clearPreferences();
  await closeDb();
});

test("manifesto e ativos públicos da PWA respondem 200 sem sessão (CA1, CA2, CA4)", async ({
  playwright,
  baseURL,
}) => {
  const anon = await playwright.request.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const manifestRes = await anon.get("/manifest.webmanifest", { maxRedirects: 0 });
    expect(manifestRes.status()).toBe(200);
    expect(manifestRes.headers()["content-type"]).toMatch(/manifest\+json|application\/json/);
    const body = await manifestRes.json();
    expect(body).toMatchObject({
      name: "skopia",
      short_name: "skopia",
      description: "Painel de mesa para um celular em modo paisagem.",
      id: "/",
      start_url: "/",
      scope: "/",
      display: "standalone",
      orientation: "any",
      lang: "pt-BR",
      background_color: "#010101",
      theme_color: "#010101",
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        {
          src: "/icons/icon-maskable-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    });

    for (const icon of PUBLIC_PNG_ICONS) {
      const res = await anon.get(icon.path, { maxRedirects: 0 });
      expect(res.status(), icon.path).toBe(200);
      expect(res.headers()["content-type"]).toContain("image/png");
      const bytes = await res.body();
      expect(bytes.readUInt32BE(16)).toBe(icon.width);
      expect(bytes.readUInt32BE(20)).toBe(icon.height);
    }

    const svgRes = await anon.get("/icons/icon.svg", { maxRedirects: 0 });
    expect(svgRes.status()).toBe(200);
    expect(svgRes.headers()["content-type"]).toContain("image/svg+xml");
    expect(await svgRes.text()).toContain("<svg");

    const icoRes = await anon.get("/favicon.ico", { maxRedirects: 0 });
    expect(icoRes.status()).toBe(200);
    expect(icoRes.headers()["content-type"]).toMatch(/image\/(x-icon|vnd\.microsoft\.icon)/);
    const icoBytes = await icoRes.body();
    expect(icoBytes.readUInt16LE(2)).toBe(1);
    expect(icoBytes.readUInt8(6)).toBe(32);
    expect(icoBytes.readUInt8(7)).toBe(32);
  } finally {
    await anon.dispose();
  }
});

test("rotas protegidas e caminhos forjados seguem barrados sem sessão ou com cookie inválido (CA5)", async ({
  playwright,
  baseURL,
}) => {
  const anon = await playwright.request.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  try {
    await assertAdversarialProtection(anon);
    await assertAdversarialProtection(anon, {
      cookie: "better-auth.session_token=sessao-invalida-expirada",
    });
  } finally {
    await anon.dispose();
  }
});

test("head em /login e / declara meta tags PWA/iOS, viewport-fit=cover e zero Service Workers (CA3, CA7)", async ({
  browser,
  page,
  baseURL,
}) => {
  const anonContext = await browser.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const loginPage = await anonContext.newPage();
    await loginPage.goto("/login");
    await expect(loginPage.getByRole("heading", { name: "skopia" })).toBeVisible();
    await assertHeadPwaTags(loginPage);
  } finally {
    await anonContext.close();
  }

  await page.goto("/");
  await expect(page.getByRole("region", { name: "Painéis" })).toBeVisible();
  await assertHeadPwaTags(page);
});

test("/login, / e /settings renderizam sem overflow horizontal e com alvos >= 44 px em paisagem e retrato (CA6)", async ({
  browser,
  page,
  baseURL,
}) => {
  const viewports = [
    { width: 667, height: 375 },
    { width: 390, height: 844 },
  ];

  const anonContext = await browser.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const loginPage = await anonContext.newPage();
    await loginPage.goto("/login");
    await expect(loginPage.getByRole("button", { name: "Entrar" })).toBeVisible();
    for (const vp of viewports) {
      await assertNoOverflowAndTargets(loginPage, vp);
    }
  } finally {
    await anonContext.close();
  }

  await page.goto("/");
  await expect(page.getByRole("region", { name: "Painéis" })).toBeVisible();
  for (const vp of viewports) {
    await assertNoOverflowAndTargets(page, vp);
  }

  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();
  for (const vp of viewports) {
    await assertNoOverflowAndTargets(page, vp);
  }
});
