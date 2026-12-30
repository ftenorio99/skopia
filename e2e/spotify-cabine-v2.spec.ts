import { expect, test, type Locator, type Page } from "@playwright/test";

import { PALETTES } from "@/lib/cabine-v2/tokens";

import { clearPreferences, clearSpotify, closeDb, setPreferences } from "./db";
import {
  connectThroughOAuth,
  fakeSpotifyCalls,
  resetFakeSpotify,
  setFakeSpotifyState,
  type FakeSpotifyState,
} from "./spotify";

// Painel Spotify no Cabine v2 (SPEC-66): composição, capa protagonista, progresso vivo,
// controles circulares, volume, rolagem e colisão nos piores casos, expressão por identidade,
// estados, diálogos e movimento, nas 3 identidades × 4 viewports. O estado do player vem do
// Spotify falso (e2e/fake-spotify.ts), que sempre informa a posição 1:05 de 4:03.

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
const CONTROLS = ["Aleatório", "Faixa anterior", "Pausar", "Próxima faixa", "Repetir desligado"];

const LONG_TRACK: FakeSpotifyState = {
  trackName: "Uma faixa com um título bem comprido que não cabe numa linha só do painel",
  artistNames: ["Artista Número Um", "Artista Número Dois", "Artista Número Três"],
  devices: [
    { id: "device-1", name: "Caixa de som da sala de estar do apartamento", is_restricted: false },
  ],
  supportsVolume: false,
  volumePercent: null,
};

function panel(page: Page) {
  return page.getByRole("region", { name: "Spotify" });
}

const button = (page: Page, name: string) => panel(page).getByRole("button", { name, exact: true });

async function openPanel(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ir para o painel Spotify" }).click();
  await expect(panel(page)).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => document.fonts.ready);
}

// Conecta pelo OAuth falso; sem `keepNotice`, reabre o painel sem o aviso de retorno. Com ele,
// para o relógio da página com o aviso na tela (ele some em 8 s): quem chama o retoma.
async function connect(page: Page, { keepNotice = false } = {}) {
  await openPanel(page);
  if (keepNotice) await page.clock.install();
  await connectThroughOAuth(page, panel(page).getByRole("link", { name: "Conectar Spotify" }));
  if (!keepNotice) await openPanel(page);
  await expect(panel(page).getByTestId("spotify-title")).toBeVisible();
  if (keepNotice) {
    await expect(panel(page).getByText("Spotify conectado com sucesso.")).toBeVisible();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  }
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

// CA4 e CA6: todo botão e link com 44 px, inteiros dentro do painel, sem sobrepor uns aos
// outros, os controles do shell nem os avisos.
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
  const notices = panel(page).locator("[role=alert]:visible, [data-testid=spotify-notices] p");
  for (let index = 0; index < (await notices.count()); index++) {
    others.push(await boxOf(notices.nth(index), "aviso"));
  }
  const boxes: [string, Rect][] = [];
  for (let index = 0; index < (await controls.count()); index++) {
    const control = controls.nth(index);
    const name = `${label}: ${(await control.getAttribute("aria-label")) ?? (await control.textContent())}`;
    const box = await boxOf(control, name);
    const isTitle = (await control.getAttribute("data-testid")) === "spotify-title";
    if (!isTitle) {
      expect(box.width, `${name} largura`).toBeGreaterThanOrEqual(44 - 0.01);
      expect(box.height, `${name} altura`).toBeGreaterThanOrEqual(44 - 0.01);
    }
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

const style = (locator: Locator, property: string) =>
  locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

// Na `cosmic` o preenchimento de botões e diálogos é o `::after`, que tem a quina cortada (#143, #145); na `sketch`, o papel é
// o `::before` (#168).
const fillOf = (locator: Locator, identity: string) =>
  locator.evaluate(
    (element, pseudo) => getComputedStyle(element, pseudo).backgroundColor,
    identity === "cosmic" ? "::after" : identity.startsWith("sketch") ? "::before" : null,
  );

test.beforeEach(async () => {
  await clearPreferences();
  await clearSpotify();
  await resetFakeSpotify();
});

test.afterAll(async () => {
  await clearPreferences();
  await clearSpotify();
  await closeDb();
});

for (const identity of IDENTITIES) {
  test.describe(`identidade ${identity}`, () => {
    test.beforeEach(async () => {
      await setPreferences({ identity });
    });

    for (const viewport of VIEWPORTS) {
      const size = `${viewport.width}×${viewport.height}`;

      test(`composição, capa, alvos e sem rolagem em ${size} (CA1, CA2, CA4, CA6)`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        await connect(page);

        const cover = await boxOf(panel(page).getByTestId("spotify-cover"), "capa");
        const image = await boxOf(panel(page).getByRole("img", { name: /^Capa de/ }), "imagem");
        const header = await boxOf(panel(page).getByTestId("spotify-header"), "cabeçalho");
        const meta = await boxOf(panel(page).getByTestId("spotify-meta"), "metadados");
        const progress = await boxOf(panel(page).getByTestId("spotify-progress"), "progresso");
        const controls = await boxOf(panel(page).getByTestId("spotify-controls"), "controles");
        const volume = await boxOf(panel(page).getByTestId("spotify-volume"), "volume");
        const footer = await boxOf(panel(page).getByTestId("spotify-footer"), "barra");
        const parts = { header, meta, progress, controls, volume, footer };
        for (const [name, box] of Object.entries(parts)) {
          expect(intersects(cover, box), `capa × ${name}`).toBe(false);
        }
        if (viewport.width > viewport.height) {
          expect(cover.x + cover.width).toBeLessThanOrEqual(meta.x + 0.5);
          expect(above(header, meta)).toBe(true);
        } else {
          expect(above(header, cover)).toBe(true);
          expect(above(cover, meta)).toBe(true);
        }
        expect(above(meta, progress)).toBe(true);
        expect(above(progress, controls)).toBe(true);
        expect(above(controls, volume)).toBe(true);
        expect(above(volume, footer)).toBe(true);

        // CA2: quadrada, protagonista, inteira e com no máximo 8 px de raio.
        expect(Math.abs(image.width - image.height)).toBeLessThanOrEqual(1);
        if (viewport.width > viewport.height) {
          expect(image.width).toBeGreaterThanOrEqual(160);
        }
        if (viewport.width === 667) {
          const layout = await boxOf(panel(page).getByTestId("spotify-layout"), "conjunto");
          expect(cover.width / layout.width).toBeGreaterThanOrEqual(0.4);
        }
        const largest = await panel(page).evaluate((root) => {
          const cover = root.querySelector("[data-testid=spotify-cover]")!;
          const area = (element: Element) => {
            const box = element.getBoundingClientRect();
            return box.width * box.height;
          };
          return [...root.querySelectorAll("button, a, p, img")]
            .filter((element) => !cover.contains(element))
            .every((element) => area(element) < area(cover));
        });
        expect(largest, "capa é a maior caixa").toBe(true);
        const img = panel(page).getByRole("img", { name: /^Capa de/ });
        expect(parseFloat(await style(img, "border-top-left-radius"))).toBeLessThanOrEqual(8);
        expect(await style(img, "object-fit")).toBe("cover");

        await expectNoScroll(page, `${identity} ${size} padrão`);
        await expectControls(page, `${identity} ${size} padrão`);
      });

      test(`piores casos sem rolagem nem colisão em ${size} (CA6)`, async ({ page }) => {
        test.setTimeout(60_000);
        await page.setViewportSize(viewport);

        // (a) faixa e artistas longos, dispositivo longo, sem volume, aviso do OAuth e falha de
        // comando.
        await setFakeSpotifyState(LONG_TRACK);
        await connect(page, { keepNotice: true });
        await setFakeSpotifyState({ ...LONG_TRACK, commandStatus: 502 });
        await button(page, "Próxima faixa").click();
        await expect(panel(page).getByRole("alert")).toBeVisible();
        await expect(panel(page).getByText("Spotify conectado com sucesso.")).toBeVisible();
        await expectNoScroll(page, `${identity} ${size} (a)`);
        await expectControls(page, `${identity} ${size} (a)`);
        await page.clock.resume();

        // (b) sem capa, os dois controles ligados e o limite de requisições com "Tentar de novo".
        const ligados: FakeSpotifyState = {
          albumArt: false,
          shuffleState: true,
          repeatState: "context",
        };
        await setFakeSpotifyState(ligados);
        await openPanel(page);
        await expect(button(page, "Repetir tudo")).toBeVisible();
        await setFakeSpotifyState({ ...ligados, playerStatus: 429, retryAfter: "2" });
        await expect(panel(page).getByText(/Limite de requisições do Spotify/)).toBeVisible({
          timeout: 15_000,
        });
        await expect(button(page, "Tentar de novo")).toBeVisible();
        await expectNoScroll(page, `${identity} ${size} (b)`);
        await expectControls(page, `${identity} ${size} (b)`);
        await setFakeSpotifyState({});
        await page.waitForTimeout(2_500);
      });
    }

    test("controles circulares e volume conforme capacidade (CA4, CA5)", async ({ page }) => {
      await connect(page);
      // Na `neobrutal`, o preenchimento é a cor viva do kit (#154, #158); na `sketch`, 24% da cor de ação (#164, #168).
      const accent = await tokenColor(
        panel(page),
        identity === "neobrutal"
          ? "--main"
          : identity.startsWith("sketch")
            ? "--sk-selected"
            : "--v2-accent",
      );
      const buttons = await panel(page)
        .getByTestId("spotify-controls")
        .getByRole("button")
        .evaluateAll((elements) => elements.map((element) => element.getAttribute("aria-label")));
      expect(buttons).toEqual(CONTROLS);
      for (const name of CONTROLS) {
        const control = button(page, name);
        expect((await control.textContent())?.trim()).toBe("");
        await expect(control.locator("svg")).toHaveAttribute("aria-hidden", "true");
        const box = await boxOf(control, name);
        const min = name === "Pausar" ? (identity === "ambient" ? 64 : 56) : 44;
        expect(box.width, name).toBeGreaterThanOrEqual(min - 0.01);
        expect(box.height, name).toBeGreaterThanOrEqual(min - 0.01);
        // Circular: raio de pelo menos metade do lado (o `rounded-full` resolve num valor enorme).
        // Na `eva`, na `scifi` e na `cosmic` os botões são retos ou de quina cortada, como os dos kits (#126, #134, #143).
        const radius = parseFloat(await style(control, "border-top-left-radius"));
        if (["eva", "scifi", "cosmic"].includes(identity)) expect(radius).toBe(0);
        // Na `neobrutal`, o raio de 5 px do Button do kit (#158).
        else if (identity === "neobrutal") expect(radius).toBe(5);
        else expect(radius).toBeGreaterThanOrEqual(box.width / 2 - 0.5);
      }
      expect(await fillOf(button(page, "Pausar"), identity)).toBe(accent);

      // Ligados preenchidos em --v2-accent.
      await setFakeSpotifyState({ shuffleState: true, repeatState: "track" });
      await openPanel(page);
      for (const name of ["Aleatório", "Repetir faixa"]) {
        await expect(button(page, name)).toHaveAttribute("aria-pressed", "true");
        expect(await fillOf(button(page, name), identity)).toBe(accent);
      }

      // Volume: medidor com a fração, "63%" e os botões de 44 px; sem capacidade, indisponível.
      await expect(panel(page).getByText("63%")).toBeVisible();
      await expect(panel(page).getByTestId("spotify-volume-fill")).toHaveAttribute(
        "style",
        /width: 63%/,
      );
      for (const name of ["Diminuir volume", "Aumentar volume"]) {
        const box = await boxOf(button(page, name), name);
        expect(box.width).toBeGreaterThanOrEqual(44 - 0.01);
        expect(box.height).toBeGreaterThanOrEqual(44 - 0.01);
      }
      await setFakeSpotifyState({ volumePercent: 100 });
      await openPanel(page);
      await expect(button(page, "Aumentar volume")).toBeDisabled();
      await expect(button(page, "Diminuir volume")).toBeEnabled();
      await setFakeSpotifyState({ supportsVolume: false, volumePercent: null });
      await openPanel(page);
      await expect(panel(page).getByText("Volume indisponível")).toBeVisible();
      await expect(button(page, "Diminuir volume")).toBeDisabled();
      await expect(button(page, "Aumentar volume")).toBeDisabled();
    });

    test("expressão por identidade pelo estilo computado (CA7)", async ({ page }) => {
      await connect(page);
      const cover = panel(page).getByTestId("spotify-cover");
      const player = panel(page).getByTestId("spotify-player");
      const previous = button(page, "Faixa anterior");
      if (identity === "precision") {
        expect(await style(cover, "border-top-width")).toBe("1px");
        expect(await style(cover, "background-color")).toBe(
          await tokenColor(cover, "--v2-surface"),
        );
        expect(await style(previous, "border-top-width")).toBe("1px");
        expect(await style(previous, "background-color")).toBe("rgba(0, 0, 0, 0)");
      } else if (identity === "ambient") {
        expect(await style(player, "background-color")).toBe("rgba(0, 0, 0, 0)");
        expect(await style(player, "border-top-width")).toBe("0px");
        const primary = await boxOf(button(page, "Pausar"), "principal");
        expect(primary.width).toBeCloseTo(64, 0);
      } else {
        // Cockpit e as identidades da SPEC-101: o raio do cartão vem do token da identidade.
        expect(await style(player, "border-top-left-radius")).toBe(
          PALETTES[identity].dark["radius-card"],
        );
        const token = ["eva", "cosmic"].includes(identity) ? "--v2-surface" : "--v2-control";
        expect(await fillOf(previous, identity)).toBe(await tokenColor(previous, token));
      }
    });

    test("estados, comandos e foco v2 (CA8)", async ({ page }) => {
      await connect(page);
      await expect(panel(page).getByTestId("spotify-state")).toHaveText("Tocando");
      await button(page, "Próxima faixa").click();
      await expect
        .poll(async () =>
          (await fakeSpotifyCalls()).some((call) => call.path === "/v1/me/player/next"),
        )
        .toBe(true);
      await expect(button(page, "Pausar")).toBeEnabled();
      await button(page, "Pausar").click();
      await expect(button(page, "Tocar")).toBeVisible();
      await expect(panel(page).getByTestId("spotify-state")).toHaveText("Pausado");

      // Foco de 3 px no --v2-focus pelo teclado.
      await page.keyboard.press("Tab");
      for (const target of [
        button(page, "Faixa anterior"),
        button(page, "Tocar"),
        button(page, "Aumentar volume"),
        button(page, "Playlists"),
        panel(page).getByTestId("spotify-title"),
      ]) {
        await target.focus();
        expect(await style(target, "outline-width")).toBe("3px");
        expect(await style(target, "outline-color")).toBe(
          await tokenColor(panel(page), "--v2-focus"),
        );
      }

      // Sem reprodução: as mensagens e ações de hoje.
      await setFakeSpotifyState({ playerStatus: 204 });
      await openPanel(page);
      await expect(panel(page).getByRole("link", { name: "Abrir Spotify" })).toBeVisible();
      await expect(button(page, "Playlists")).toBeVisible();
      await expectNoScroll(page, `${identity} vazio`);
      await setFakeSpotifyState({ playerStatus: 502 });
      await openPanel(page);
      await expect(panel(page).getByText("Spotify temporariamente indisponível.")).toBeVisible();
      const reads = (await fakeSpotifyCalls()).length;
      await button(page, "Tentar de novo").click();
      await expect.poll(async () => (await fakeSpotifyCalls()).length).toBeGreaterThan(reads);
      await page.context().clearCookies();
      await expect(panel(page).getByRole("link", { name: "Entrar novamente" })).toBeVisible({
        timeout: 15_000,
      });
    });

    test("diálogos no Cabine v2, contidos (CA9)", async ({ page }) => {
      await connect(page);
      for (const viewport of [
        { width: 667, height: 375 },
        { width: 390, height: 844 },
        { width: 1440, height: 900 },
      ]) {
        await page.setViewportSize(viewport);
        for (const title of ["Playlists", "Dispositivos"] as const) {
          await button(page, title).click();
          const dialog = page.getByRole("dialog", { name: title });
          // O foco entra no diálogo (no título das playlists e no "Fechar" dos dispositivos).
          await expect
            .poll(() => dialog.evaluate((element) => element.contains(document.activeElement)))
            .toBe(true);
          await expect(
            dialog.getByRole("button", { name: /^(Tocar|Transferir)/ }).first(),
          ).toBeVisible();
          // Na `glass` o fundo é o vidro do Modal do kit (#152).
          // Na `sketch` é o papel do Modal do kit, recortado pela máscara (#170).
          const token = {
            cosmic: "--v2-surface",
            glass: "--modal-bg",
            sketch: "--v2-surface",
            "sketch-board": "--v2-surface",
          }[identity as string];
          expect(await fillOf(dialog, identity)).toBe(
            await tokenColor(dialog, token ?? "--v2-canvas"),
          );
          const box = await boxOf(dialog, "diálogo");
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.y).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
          expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
          const controls = dialog.locator("button:visible");
          for (let index = 0; index < (await controls.count()); index++) {
            const control = await boxOf(controls.nth(index), "botão do diálogo");
            expect(control.height).toBeGreaterThanOrEqual(44 - 0.01);
            expect(control.width).toBeGreaterThanOrEqual(44 - 0.01);
          }
          await page.keyboard.press("Escape");
          await expect(dialog).toHaveCount(0);
          await expect(button(page, title)).toBeFocused();
        }
      }
    });

    test("sem movimento no painel nem nos diálogos (CA11)", async ({ page }) => {
      await connect(page);
      await button(page, "Playlists").click();
      const moving = await page.evaluate(() =>
        [...document.querySelectorAll("section[aria-label=Spotify], section[aria-label=Spotify] *")]
          .filter((element) => {
            const style = getComputedStyle(element);
            return (
              style.animationName !== "none" ||
              style.transitionDuration.split(",").some((value) => parseFloat(value) > 0)
            );
          })
          .map((element) => element.outerHTML.slice(0, 80)),
      );
      expect(moving).toEqual([]);
    });
  });
}

test("árvore de acessibilidade idêntica nas três identidades (CA7)", async ({ page }) => {
  const trees: string[] = [];
  for (const identity of IDENTITIES) {
    await setPreferences({ identity });
    await resetFakeSpotify();
    await clearSpotify();
    await connect(page);
    trees.push(await panel(page).ariaSnapshot());
  }
  expect(trees[1]).toBe(trees[0]);
  expect(trees[2]).toBe(trees[0]);
});

test("progresso vivo pela posição do Spotify e o tempo local (CA3)", async ({ page }) => {
  await page.clock.install();
  await connect(page);
  const elapsed = panel(page).getByTestId("spotify-progress-elapsed");
  const fill = panel(page).getByTestId("spotify-progress-fill");
  const toMs = (text: string | null) => {
    const [minutes, seconds] = (text ?? "0:00").split(":").map(Number);
    return (minutes * 60 + seconds) * 1000;
  };
  const fraction = async () =>
    parseFloat((await fill.getAttribute("style"))?.match(/width: ([\d.]+)%/)?.[1] ?? "0") / 100;

  // Sem novas respostas: só o relógio local anda.
  await page.route("**/api/spotify/player", (route) => route.abort());
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
  const before = toMs(await elapsed.textContent());
  await page.clock.runFor(3_000);
  const after = toMs(await elapsed.textContent());
  expect(after - before).toBeGreaterThanOrEqual(2_000);
  expect(after - before).toBeLessThanOrEqual(4_000);
  expect(Math.abs((await fraction()) - after / 243_000)).toBeLessThanOrEqual(0.01);

  // Fora do painel atual, o relógio local para.
  await page.getByRole("button", { name: "Ir para o painel Hoje" }).click();
  await expect(panel(page).getByTestId("spotify-progress")).toHaveAttribute(
    "data-ticking",
    "false",
  );
  await page.getByRole("button", { name: "Ir para o painel Spotify" }).click();
  await expect(panel(page).getByTestId("spotify-progress")).toHaveAttribute("data-ticking", "true");

  // Uma resposta nova recoloca a posição informada (1:05).
  await page.unrouteAll();
  await page.clock.runFor(6_000);
  await expect(elapsed).toHaveText(/^1:0[5-6]$/);

  // Pausado, nada muda.
  await setFakeSpotifyState({ isPlaying: false });
  await page.clock.runFor(6_000);
  await expect(button(page, "Tocar")).toBeVisible();
  const paused = await elapsed.textContent();
  await page.clock.runFor(3_000);
  await expect(elapsed).toHaveText(paused!);
});
