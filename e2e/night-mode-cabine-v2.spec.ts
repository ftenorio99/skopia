import { expect, test, type Locator, type Page } from "@playwright/test";

import { clearPreferences, closeDb, setPreferences } from "./db";
import { openMeteoForecast, resetOpenMeteo, setOpenMeteoState } from "./open-meteo";

// Modo noturno no Cabine v2 (SPEC-72): escada de baixo brilho, relógio dominante, rolagem e
// colisão no pior caso, expressão por identidade, foco e movimento, nas 3 identidades × 2 temas
// × 4 viewports.

type Rect = { x: number; y: number; width: number; height: number };

test.use({ timezoneId: "America/Sao_Paulo" });

const IDENTITIES = ["precision", "ambient", "cockpit"] as const;
const THEMES = ["dark", "light"] as const;
const VIEWPORTS = [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];
const NOW = new Date("2026-01-15T22:30:00-03:00");
// Pior caso: começa no domingo e, 2 h depois, cai na data mais longa ("segunda-feira, 22 de
// fevereiro"), já com o clima desatualizado (idade máxima de 1 h da política noturna).
const NOW_BEFORE_LONGEST = new Date("2027-02-21T22:30:00-03:00");
const NIGHT_ON = { enabled: true, start: "22:00", end: "06:00" };
const BRASILIA = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};
const NIGHT_TOKENS = ["--v2-night-canvas", "--v2-night-foreground", "--v2-night-muted"];
const TRANSPARENT = "rgba(0, 0, 0, 0)";

const isWideLandscape = ({ width, height }: { width: number; height: number }) =>
  width >= 600 && width > height;

function region(page: Page) {
  return page.getByRole("region", { name: "Modo noturno" });
}

test.beforeEach(async () => {
  await clearPreferences();
  await resetOpenMeteo();
  await setOpenMeteoState({ forecasts: { "-15.79": openMeteoForecast() } });
});

test.afterAll(async () => {
  await clearPreferences();
  await resetOpenMeteo();
  await closeDb();
});

async function openNight(page: Page, now = NOW) {
  await page.clock.install({ time: now });
  await page.goto("/");
  await expect(region(page)).toBeVisible();
  await expect(region(page).getByText(/Atualizado às|Desatualizado/)).toBeVisible();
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

async function tokenColors(locator: Locator, tokens: string[]) {
  return locator.evaluate((element, names) => {
    return names.map((name) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${name})`;
      element.appendChild(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
  }, tokens);
}

// CA11: só cores da escada noturna (ou transparente) em texto, fio, contorno e fundo.
async function expectOnlyNightColors(page: Page, label: string) {
  const allowed = new Set([...(await tokenColors(region(page), NIGHT_TOKENS)), TRANSPARENT]);
  const used = await region(page).evaluate((root) => {
    const colors: string[] = [];
    for (const element of [root, ...root.querySelectorAll("*")]) {
      const style = getComputedStyle(element);
      colors.push(`color ${style.color}`, `background ${style.backgroundColor}`);
      for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
        if (parseFloat(style[`border${side}Width`]) > 0)
          colors.push(`border ${style[`border${side}Color`]}`);
      }
      if (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0)
        colors.push(`outline ${style.outlineColor}`);
    }
    return colors;
  });
  const offenders = [...new Set(used)].filter((entry) => !allowed.has(entry.replace(/^\w+ /, "")));
  expect(offenders, label).toEqual([]);
}

// CA12 e CA13: relógio dominante, inteiro, sem rolagem nem colisão.
async function expectLayout(
  page: Page,
  viewport: { width: number; height: number },
  label: string,
) {
  const time = region(page).locator("time");
  const side = region(page).getByTestId("night-side");
  const link = region(page).getByRole("link", { name: "Configurações", exact: true });

  const metrics = await region(page).evaluate((root) => {
    const time = root.querySelector("time")!;
    const probe = document.createElement("span");
    probe.style.fontFamily = "var(--v2-font-display)";
    root.appendChild(probe);
    const display = getComputedStyle(probe).fontFamily;
    probe.remove();
    const timeSize = parseFloat(getComputedStyle(time).fontSize);
    let largestOther = 0;
    for (const element of root.querySelectorAll("*")) {
      if (element === time || !element.textContent?.trim()) continue;
      if (element.closest(".sr-only")) continue;
      largestOther = Math.max(largestOther, parseFloat(getComputedStyle(element).fontSize));
    }
    return {
      display,
      family: getComputedStyle(time).fontFamily,
      timeSize,
      largestOther,
      timeHeight: time.getBoundingClientRect().height,
      timeOverflow: time.scrollWidth > time.clientWidth + 0.5,
      scroll: [root.scrollHeight, root.clientHeight, root.scrollWidth, root.clientWidth],
      doc: [
        document.documentElement.scrollHeight,
        document.documentElement.clientHeight,
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ],
    };
  });
  expect(metrics.family, `${label}: fonte do relógio`).toBe(metrics.display);
  expect(metrics.timeSize, `${label}: maior texto`).toBeGreaterThan(metrics.largestOther);
  expect(metrics.timeHeight, `${label}: relógio numa linha`).toBeLessThan(metrics.timeSize * 1.5);
  expect(metrics.timeOverflow, `${label}: relógio cortado`).toBe(false);
  expect(metrics.scroll[0], `${label}: rolagem vertical`).toBeLessThanOrEqual(metrics.scroll[1]);
  expect(metrics.scroll[2], `${label}: rolagem horizontal`).toBeLessThanOrEqual(metrics.scroll[3]);
  expect(metrics.doc[0], `${label}: documento rola`).toBeLessThanOrEqual(metrics.doc[1]);
  expect(metrics.doc[2], `${label}: documento rola de lado`).toBeLessThanOrEqual(metrics.doc[3]);

  const timeBox = await boxOf(time, `${label}: relógio`);
  const sideBox = await boxOf(side, `${label}: coluna lateral`);
  const linkBox = await boxOf(link, `${label}: link`);
  for (const [name, box] of [
    ["relógio", timeBox],
    ["coluna lateral", sideBox],
    ["link", linkBox],
  ] as const) {
    expect(box.x, `${label}: ${name} à esquerda`).toBeGreaterThanOrEqual(0);
    expect(box.y, `${label}: ${name} acima`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `${label}: ${name} à direita`).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height, `${label}: ${name} abaixo`).toBeLessThanOrEqual(viewport.height);
  }
  expect(intersects(timeBox, sideBox), `${label}: relógio e coluna`).toBe(false);
  expect(intersects(linkBox, timeBox), `${label}: link e relógio`).toBe(false);
  expect(intersects(linkBox, sideBox), `${label}: link e coluna`).toBe(false);
  expect(linkBox.width).toBeGreaterThanOrEqual(44);
  expect(linkBox.height).toBeGreaterThanOrEqual(44);
  if (isWideLandscape(viewport)) {
    expect(timeBox.x + timeBox.width, `${label}: relógio à esquerda`).toBeLessThanOrEqual(
      sideBox.x + 0.5,
    );
  } else {
    expect(sideBox.y, `${label}: coluna abaixo`).toBeGreaterThanOrEqual(
      timeBox.y + timeBox.height - 0.5,
    );
  }
}

for (const identity of IDENTITIES) {
  for (const theme of THEMES) {
    test(`${identity}/${theme}: só a escada noturna, relógio dominante, sem rolagem nem colisão (CA11, CA12, CA13)`, async ({
      page,
    }) => {
      await setPreferences({ identity, theme, nightMode: NIGHT_ON, weatherLocation: BRASILIA });
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize(viewport);
        await openNight(page);
        const label = `${identity}/${theme} ${viewport.width}×${viewport.height}`;
        await expectOnlyNightColors(page, label);
        await expectLayout(page, viewport, label);
      }
    });
  }

  test(`${identity}: pior caso, data mais longa e clima desatualizado (CA13)`, async ({ page }) => {
    await setPreferences({ identity, nightMode: NIGHT_ON, weatherLocation: BRASILIA });
    // Primeiro carrega o dado; depois a fonte falha e a próxima busca deixa o dado desatualizado.
    await page.clock.install({ time: NOW_BEFORE_LONGEST });
    await page.goto("/");
    await expect(region(page).getByText(/Atualizado às/)).toBeVisible();
    await setOpenMeteoState({ status: 500 });
    await page.clock.fastForward(2 * 60 * 60_000);
    await expect(region(page).getByText(/Desatualizado/)).toBeVisible();
    await expect(region(page).getByText("segunda-feira, 22 de fevereiro")).toBeVisible();
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await page.evaluate(() => document.fonts.ready);
      await expectLayout(
        page,
        viewport,
        `${identity} pior caso ${viewport.width}×${viewport.height}`,
      );
    }
  });
}

test("expressão por identidade, mesma árvore de acessibilidade e foco no link (CA7, CA14)", async ({
  page,
}) => {
  const snapshots: string[] = [];
  const spacing = { precision: 1.44, ambient: 3.6, cockpit: 0.96 };
  for (const identity of IDENTITIES) {
    await setPreferences({ identity, nightMode: NIGHT_ON, weatherLocation: BRASILIA });
    await page.setViewportSize({ width: 667, height: 375 });
    await openNight(page);

    const separator = region(page).locator('[data-night-ornament="separator"]');
    if (identity === "precision") await expect(separator).toBeVisible();
    else await expect(separator).toBeHidden();

    const date = region(page).getByText(/janeiro/);
    const dateStyle = await date.evaluate((element) => {
      const style = getComputedStyle(element);
      return { transform: style.textTransform, spacing: parseFloat(style.letterSpacing) };
    });
    expect(dateStyle.transform).toBe("uppercase");
    expect(dateStyle.spacing).toBeCloseTo(spacing[identity], 1);

    const link = region(page).getByRole("link", { name: "Configurações", exact: true });
    await link.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(link).toBeFocused();
    const ring = await link.evaluate((node) => {
      const style = getComputedStyle(node);
      return { width: style.outlineWidth, color: style.outlineColor };
    });
    expect(ring.width).toBe("3px");
    expect(ring.color).toBe((await tokenColors(link, ["--v2-night-foreground"]))[0]);

    snapshots.push(await region(page).ariaSnapshot());

    // Em retrato, o separador some também no `precision`.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(separator).toBeHidden();
  }
  expect(snapshots[1]).toBe(snapshots[0]);
  expect(snapshots[2]).toBe(snapshots[0]);
});

test("nada se move na camada noturna (CA15)", async ({ page }) => {
  for (const identity of IDENTITIES) {
    await setPreferences({ identity, nightMode: NIGHT_ON, weatherLocation: BRASILIA });
    await openNight(page);
    const moving = await region(page).evaluate((root) =>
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
    expect(moving, identity).toEqual([]);
  }
});
