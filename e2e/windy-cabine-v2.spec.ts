import { expect, test, type Locator, type Page } from "@playwright/test";

import { PALETTES } from "@/lib/cabine-v2/tokens";

import { clearPreferences, closeDb, setPreferences } from "./db";
import { resetWindy, setWindyState, windyCalls } from "./windy";

// Painel Mapa Windy no Cabine v2 (SPEC-71): mapa protagonista, nada sobre o mapa, barra de baixo,
// zona de swipe, rolagem e colisão no pior caso, expressão por identidade, estado sem local,
// texto malicioso e movimento, nas 3 identidades × 4 viewports.

type Rect = { x: number; y: number; width: number; height: number };

const IDENTITIES = [
  "precision",
  "ambient",
  "cockpit",
  "relay",
  "station",
  "groove",
  "dock",
  "eva",
  "scifi",
  "cosmic",
  "glass",
  "neobrutal",
  "sketch",
  "sketch-board",
] as const;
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
// Nome no limite de 40 caracteres.
const LONG_NAME = "Vila Bela da Santíssima Trindade (MT) BR";
const TIMEOUT_MESSAGE = "O mapa do Windy demorou para responder.";

function panel(page: Page) {
  return page.getByRole("region", { name: "Mapa Windy" });
}

const iframe = (page: Page) => panel(page).getByTitle("Mapa meteorológico Windy");

async function openWindy(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Mapa Windy" }).click();
  await expect(panel(page)).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => document.fonts.ready);
}

// Mapa carregado: o Windy falso respondeu e o "Carregando…" saiu.
async function openLoaded(page: Page) {
  await openWindy(page);
  await expect(iframe(page)).toBeVisible();
  await expect(panel(page).getByRole("status")).toHaveCount(0);
}

// Pior caso: Windy travado e o relógio avançado 15 s, com o aviso de demora na barra.
async function openTimedOut(page: Page) {
  await setWindyState({ hang: true });
  await page.clock.install();
  await openWindy(page);
  await page.clock.fastForward(15_000);
  await expect(panel(page).getByRole("alert")).toHaveText(TIMEOUT_MESSAGE);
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

// Área útil do painel: a caixa da região menos o padding do PANEL_FRAME_CLASS.
async function contentBox(page: Page): Promise<Rect> {
  return panel(page).evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const top = parseFloat(style.paddingTop);
    const right = parseFloat(style.paddingRight);
    const bottom = parseFloat(style.paddingBottom);
    const left = parseFloat(style.paddingLeft);
    return {
      x: bounds.x + left,
      y: bounds.y + top,
      width: bounds.width - left - right,
      height: bounds.height - top - bottom,
    };
  });
}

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

// CA1: o iframe é a maior caixa, com ≥ 90% da largura e ≥ 75% da altura úteis, acima da barra.
async function expectProtagonist(page: Page, label: string) {
  const content = await contentBox(page);
  const map = await boxOf(iframe(page), `${label}: mapa`);
  const bar = await boxOf(panel(page).getByTestId("windy-bar"), `${label}: barra`);
  expect(map.width, `${label}: largura do mapa`).toBeGreaterThanOrEqual(content.width * 0.9);
  expect(map.height, `${label}: altura do mapa`).toBeGreaterThanOrEqual(content.height * 0.75);
  expect(map.y + map.height, `${label}: mapa acima da barra`).toBeLessThanOrEqual(bar.y + 0.5);
  expect(intersects(map, bar), `${label}: mapa e barra`).toBe(false);
  const largest = await panel(page).evaluate((root) => {
    let best: Element | null = null;
    let area = 0;
    for (const element of root.querySelectorAll("*")) {
      // A moldura e o contêiner do mapa envolvem o próprio iframe.
      if (element.querySelector("iframe")) continue;
      // As curvas de nível da `eva`, os terminais da `scifi` e da `cosmic` e os Skeletons da `glass` e da `neobrutal` e a ampulheta da `sketch` ficam atrás do mapa (#126, #134, #143, #150, #158, #168).
      if (
        element.closest(
          '[data-testid="eva-contours"], [data-testid$="-terminal"], [data-testid="glass-windy"], [data-testid="neobrutal-windy"], [data-testid="sketch-windy"]',
        )
      )
        continue;
      const bounds = element.getBoundingClientRect();
      if (bounds.width * bounds.height > area) {
        area = bounds.width * bounds.height;
        best = element;
      }
    }
    return best?.tagName;
  });
  expect(largest, `${label}: maior caixa`).toBe("IFRAME");
}

// CA2: nenhum elemento do painel além do iframe (e de quem o envolve) intersecta a área dele, e
// o ponto no centro e nos cantos recuados 8 px (dentro do raio da moldura) é o próprio iframe.
async function expectNothingOverMap(page: Page, label: string) {
  const result = await panel(page).evaluate((root) => {
    const frame = root.querySelector("iframe");
    if (!frame) return { missing: true, overlapping: [], hits: [] };
    const map = frame.getBoundingClientRect();
    const overlapping = [...root.querySelectorAll("*")]
      .filter((element) => element !== frame && !element.contains(frame))
      // As curvas de nível da `eva`, os terminais da `scifi` e da `cosmic` e os Skeletons da `glass` e da `neobrutal` e a ampulheta da `sketch` ficam atrás do mapa (#126, #134, #143, #150, #158, #168): os pontos abaixo confirmam.
      .filter(
        (element) =>
          !element.closest(
            '[data-testid="eva-contours"], [data-testid$="-terminal"], [data-testid="glass-windy"], [data-testid="neobrutal-windy"], [data-testid="sketch-windy"]',
          ),
      )
      .filter((element) => {
        const bounds = element.getBoundingClientRect();
        if (bounds.width === 0 || bounds.height === 0) return false;
        return (
          bounds.left < map.right - 0.5 &&
          map.left < bounds.right - 0.5 &&
          bounds.top < map.bottom - 0.5 &&
          map.top < bounds.bottom - 0.5
        );
      })
      .map((element) => element.outerHTML.slice(0, 80));
    const points = [
      [map.left + map.width / 2, map.top + map.height / 2],
      [map.left + 8, map.top + 8],
      [map.right - 8, map.top + 8],
      [map.left + 8, map.bottom - 8],
      [map.right - 8, map.bottom - 8],
    ];
    const hits = points.map(([x, y]) => document.elementFromPoint(x, y) === frame);
    return { missing: false, overlapping, hits };
  });
  expect(result.missing, `${label}: iframe`).toBe(false);
  expect(result.overlapping, `${label}: sobre o mapa`).toEqual([]);
  expect(result.hits, `${label}: elementFromPoint`).toEqual([true, true, true, true, true]);
}

// CA5 e CA7: ações de 44 × 44 px, inteiras no painel, sem sobrepor o shell nem a mensagem.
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
  for (const message of await panel(page).locator('[role="alert"], [role="status"]').all()) {
    others.push(await boxOf(message, "mensagem"));
    expect(
      await message.evaluate((element) => element.scrollWidth <= element.clientWidth),
      `${label}: a mensagem não vaza`,
    ).toBe(true);
  }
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
  }
}

// Cor computada de um token v2 no elemento (resolvida pelo navegador).
async function tokenColor(locator: Locator, token: string) {
  return locator.evaluate((element, name) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${name})`;
    element.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, token);
}

// Gesto de um dedo por eventos de toque, como em e2e/carousel.spec.ts.
async function swipe(locator: Locator, deltaX: number, steps = 5) {
  const { centerX, centerY } = await locator.evaluate((target: HTMLElement) => {
    const bounds = target.getBoundingClientRect();
    return { centerX: bounds.left + bounds.width / 2, centerY: bounds.top + bounds.height / 2 };
  });
  const start = [{ identifier: 0, clientX: centerX, clientY: centerY }];
  await locator.dispatchEvent("touchstart", {
    touches: start,
    changedTouches: start,
    targetTouches: start,
  });
  for (let step = 1; step <= steps; step++) {
    const touches = [
      { identifier: 0, clientX: centerX + (deltaX * step) / steps, clientY: centerY },
    ];
    await locator.dispatchEvent("touchmove", {
      touches,
      changedTouches: touches,
      targetTouches: touches,
    });
  }
  await locator.dispatchEvent("touchend");
}

test.beforeEach(async () => {
  await clearPreferences();
  await resetWindy();
});

test.afterAll(async () => {
  await clearPreferences();
  await resetWindy();
  await closeDb();
});

for (const identity of IDENTITIES) {
  test.describe(`identidade ${identity}`, () => {
    for (const viewport of VIEWPORTS) {
      const size = `${viewport.width}×${viewport.height}`;

      test(`mapa protagonista, nada sobre o mapa e sem rolagem em ${size} (CA1, CA2, CA5, CA7)`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        await setPreferences({ identity, weatherLocation: BRASILIA });
        await openLoaded(page);
        const label = `${identity} ${size}`;
        await expectProtagonist(page, label);
        await expectNothingOverMap(page, label);
        await expectControls(page, label);
        await expectNoScroll(page, label);
        await expect(panel(page).getByTestId("windy-location")).toHaveText("Brasília");
      });

      test(`pior caso sem rolagem nem colisão em ${size} (CA2, CA5, CA7)`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await setPreferences({ identity, weatherLocation: { ...BRASILIA, name: LONG_NAME } });
        await openTimedOut(page);
        const label = `${identity} ${size} pior caso`;
        await expectProtagonist(page, label);
        await expectNothingOverMap(page, label);
        await expectControls(page, label);
        await expectNoScroll(page, label);
        const location = panel(page).getByTestId("windy-location");
        await expect(location).toHaveAttribute("title", LONG_NAME);
        const fits = await location.evaluate(
          (element) => element.scrollWidth <= element.clientWidth + 0.5,
        );
        if (!fits) {
          expect(await location.evaluate((element) => getComputedStyle(element).textOverflow)).toBe(
            "ellipsis",
          );
        }
        expect(
          await location.evaluate((element) => element.getBoundingClientRect().height),
          `${label}: local numa linha`,
        ).toBeLessThanOrEqual(24);
      });
    }

    test("barra de baixo: carregando, demora e foco v2 nas ações (CA2, CA5, CA9)", async ({
      page,
    }) => {
      await setPreferences({ identity, weatherLocation: BRASILIA });
      await setWindyState({ hang: true });
      await page.clock.install();
      await openWindy(page);
      const bar = panel(page).getByTestId("windy-bar");
      await expect(bar.getByRole("status")).toHaveText("Carregando mapa do Windy…");
      await expectNothingOverMap(page, `${identity} carregando`);

      await page.clock.fastForward(15_000);
      const alert = bar.getByRole("alert");
      await expect(alert).toHaveText(TIMEOUT_MESSAGE);
      expect(await alert.evaluate((element) => getComputedStyle(element).color)).toBe(
        await tokenColor(alert, "--v2-danger"),
      );
      await expectNothingOverMap(page, `${identity} demora`);

      const open = bar.getByRole("link", { name: "Abrir no Windy" });
      await expect(open).toHaveAttribute("target", "_blank");
      await expect(open).toHaveAttribute("rel", "noopener noreferrer");
      for (const action of [bar.getByRole("button", { name: "Tentar novamente" }), open]) {
        await action.focus();
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Tab");
        const ring = await action.evaluate((node) => {
          const style = getComputedStyle(node);
          return { width: style.outlineWidth, color: style.outlineColor };
        });
        expect(ring.width).toBe("3px");
        expect(ring.color).toBe(await tokenColor(action, "--v2-focus"));
      }
    });

    test("sem local: bloco v2 com Configurar, sem iframe nem chamada ao Windy (CA9)", async ({
      page,
    }) => {
      await setPreferences({ identity });
      await openWindy(page);
      await expect(panel(page).getByText("Local do clima não configurado.")).toBeVisible();
      await expect(panel(page).getByText("Escolha a cidade em Configurações.")).toBeVisible();
      const configure = panel(page).getByRole("link", { name: "Configurar" });
      await expect(configure).toHaveAttribute("href", "/settings");
      await configure.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      expect(await configure.evaluate((node) => getComputedStyle(node).outlineWidth)).toBe("3px");
      await expectControls(page, `${identity} sem local`);
      await expectNoScroll(page, `${identity} sem local`);
      await expect(panel(page).locator("iframe")).toHaveCount(0);
      expect(await windyCalls()).toHaveLength(0);
    });

    test("texto malicioso aparece como texto (CA10)", async ({ page }) => {
      let dialogs = 0;
      page.on("dialog", async (dialog) => {
        dialogs++;
        await dialog.dismiss();
      });
      await setPreferences({
        identity,
        weatherLocation: { ...BRASILIA, name: "<img src=x onerror=alert(1)>" },
      });
      await openLoaded(page);
      await expect(panel(page).getByTestId("windy-location")).toHaveText(
        "<img src=x onerror=alert(1)>",
      );
      await expect(panel(page).locator("img, script")).toHaveCount(0);
      expect(dialogs).toBe(0);
    });

    test("nada se move fora do iframe (CA12)", async ({ page }) => {
      await setPreferences({ identity, weatherLocation: BRASILIA });
      await openLoaded(page);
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

test("swipe na barra de baixo troca de painel e desmonta o mapa (CA6)", async ({ page }) => {
  await setPreferences({ weatherLocation: BRASILIA });
  await openLoaded(page);
  const region = await boxOf(panel(page), "painel");
  const shell = page.locator(
    'button[aria-label^="Ir para o painel"]:visible, a[aria-label="Configurações"]:visible, button[aria-label="Painel anterior"]:visible, button[aria-label="Próximo painel"]:visible',
  );
  const content = await contentBox(page);
  for (const control of await shell.all()) {
    expect(intersects(await boxOf(control, "shell"), content), "shell sobre o painel").toBe(false);
  }
  expect(region.width).toBeGreaterThan(0);

  // O Mapa Windy é o último painel por padrão: arrastar para a direita volta um.
  await swipe(panel(page).getByTestId("windy-location"), 200);
  await expect(
    page.getByRole("button", { name: "Ir para o painel Mapa Windy" }),
  ).not.toHaveAttribute("aria-current", "true");
  await expect(page.getByTitle("Mapa meteorológico Windy")).toHaveCount(0);
});

test("expressão por identidade e mesma árvore de acessibilidade (CA8)", async ({ page }) => {
  const snapshots: string[] = [];
  for (const identity of IDENTITIES) {
    await setPreferences({ identity, weatherLocation: BRASILIA });
    await openLoaded(page);

    const frame = panel(page).getByTestId("windy-frame");
    const frameStyle = await frame.evaluate((element) => {
      const computed = getComputedStyle(element);
      return {
        border: computed.borderTopWidth,
        padding: computed.paddingTop,
        radius: parseFloat(computed.borderTopLeftRadius),
        background: computed.backgroundColor,
      };
    });
    const corners = panel(page).getByTestId("windy-corner");
    const transform = await panel(page)
      .getByTestId("windy-location")
      .evaluate((element) => getComputedStyle(element).textTransform);
    if (identity === "precision" || identity === "eva") {
      expect(frameStyle.border).toBe("1px");
      expect(frameStyle.background).toBe(await tokenColor(frame, "--v2-surface"));
      expect(transform).toBe("uppercase");
      const map = await boxOf(iframe(page), "mapa");
      await expect(corners).toHaveCount(8);
      for (const corner of await corners.all()) {
        await expect(corner).toBeVisible();
        expect(intersects(await boxOf(corner, "cantoneira"), map), "cantoneira sobre o mapa").toBe(
          false,
        );
      }
    } else if (identity === "ambient") {
      expect(frameStyle.border).toBe("0px");
      expect(frameStyle.padding).toBe("0px");
      expect(frameStyle.radius).toBe(24);
      for (const corner of await corners.all()) await expect(corner).toBeHidden();
    } else {
      // Na `cosmic` a linha da moldura é o `::before`, com a quina cortada (#143).
      if (identity === "cosmic") {
        expect(
          await frame.evaluate((element) => getComputedStyle(element, "::before").clipPath),
        ).toContain("polygon");
        // Na `sketch`, o papel e o traço são máscaras nos pseudo-elementos (#168).
      } else if (identity === "sketch" || identity === "sketch-board") {
        expect(
          await frame.evaluate((element) => getComputedStyle(element, "::after").maskImage),
        ).toContain("svg");
        // Na `neobrutal`, o contorno de 2 px do kit (#158).
      } else expect(frameStyle.border).toBe(identity === "neobrutal" ? "2px" : "1px");
      // Cockpit e as identidades da SPEC-101: o raio da moldura vem do token da identidade.
      expect(frameStyle.radius).toBe(parseFloat(PALETTES[identity].dark["radius-card"]));
      for (const corner of await corners.all()) await expect(corner).toBeHidden();
    }
    snapshots.push(await panel(page).ariaSnapshot());
  }
  for (const snapshot of snapshots) expect(snapshot).toBe(snapshots[0]);
});
