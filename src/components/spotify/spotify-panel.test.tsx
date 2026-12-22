import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { PanelScope } from "@/components/runtime/panel-scope";
import { RefreshRuntimeProvider } from "@/components/runtime/refresh-runtime-provider";
import type { SpotifyPlayerSnapshot } from "@/lib/spotify/types";

import { SpotifyPanel } from "./spotify-panel";

function renderWithRuntime(ui: React.ReactNode, { active = true, paused = false } = {}) {
  return render(
    <RefreshRuntimeProvider userId="user-1" paused={paused}>
      <PanelScope panelId="spotify" current={active}>
        {ui}
      </PanelScope>
    </RefreshRuntimeProvider>,
  );
}

function playingSnapshot(
  overrides: Partial<Extract<SpotifyPlayerSnapshot, { status: "playing" | "paused" }>> = {},
) {
  return {
    status: "playing" as const,
    progressMs: 65_000,
    shuffleState: false,
    repeatState: "off" as const,
    track: {
      id: "track-1",
      name: "Midnight City",
      artists: ["M83"],
      albumName: "Hurry Up, We're Dreaming",
      albumArtUrl: "https://i.scdn.co/image/cover-1",
      durationMs: 243_000,
      externalUrl: "https://open.spotify.com/track/1",
    },
    device: {
      id: "dev-1",
      name: "Mesa",
      type: "Speaker",
      volumePercent: 63,
      supportsVolume: true,
      isRestricted: false,
    },
    disallows: {
      pausing: false,
      resuming: false,
      skippingPrev: false,
      skippingNext: false,
      togglingShuffle: false,
      togglingRepeatContext: false,
      togglingRepeatTrack: false,
    },
    ...overrides,
  };
}

describe("SpotifyPanel", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  test("distingue não configurado, desconectado, expirado, idle, erro 429 e 502", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "spotify_not_configured" }), { status: 503 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const view = renderWithRuntime(<SpotifyPanel />);
    await waitFor(() =>
      expect(screen.getByText("Spotify não configurado no servidor.")).toBeTruthy(),
    );
    view.unmount();

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ status: "disconnected" }), { status: 200 }),
    );
    const view2 = renderWithRuntime(<SpotifyPanel />);
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Conectar Spotify" })).toBeTruthy(),
    );
    view2.unmount();

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "spotify_unauthorized" }), { status: 403 }),
    );
    const view3 = renderWithRuntime(<SpotifyPanel />);
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Reconectar Spotify" })).toBeTruthy(),
    );
    view3.unmount();

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ status: "idle" }), { status: 200 }),
    );
    const view4 = renderWithRuntime(<SpotifyPanel />);
    await waitFor(() => {
      const link = screen.getByRole("link", { name: "Abrir Spotify" });
      expect(link.getAttribute("href")).toBe("https://open.spotify.com");
    });
    view4.unmount();

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "spotify_rate_limited", retryAfterSeconds: 45 }), {
        status: 429,
      }),
    );
    const view5 = renderWithRuntime(<SpotifyPanel />);
    await waitFor(() =>
      expect(screen.getByText(/Limite de requisições do Spotify atingido.*45 s/)).toBeTruthy(),
    );
    view5.unmount();

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "spotify_unavailable" }), { status: 502 }),
    );
    const view6 = renderWithRuntime(<SpotifyPanel />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeTruthy(),
    );
    view6.unmount();
  });

  test("renderiza capa 1:1 limpa, metadados com link, volume 63±5 e alvos >= 44px", async () => {
    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      if (String(input) === "/api/spotify/player") {
        return new Response(JSON.stringify(playingSnapshot()), { status: 200 });
      }
      if (String(input) === "/api/spotify/player/command" && init?.method === "POST") {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    renderWithRuntime(<SpotifyPanel />);

    await waitFor(() => expect(screen.getByText("Midnight City")).toBeTruthy());
    expect(screen.getByRole("link", { name: "Midnight City" }).getAttribute("href")).toBe(
      "https://open.spotify.com/track/1",
    );
    const cover = screen.getByRole("img", { name: /Capa de Hurry Up/ });
    expect(cover.className).toContain("aspect-square");
    expect(screen.getByText("63%")).toBeTruthy();

    const plusBtn = screen.getByRole("button", { name: "Aumentar volume" });
    // SPEC-66: 44 × 44 px no Cabine v2.
    expect(plusBtn.className).toContain("size-11");
    fireEvent.click(plusBtn);

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/spotify/player/command",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ action: "volume", percent: 68 }),
        }),
      ),
    );
  });

  test("suspende consultas quando painel está fora da tela ou em modo noturno", async () => {
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ status: "idle" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const view1 = renderWithRuntime(<SpotifyPanel />, { active: false });
    await new Promise((r) => setTimeout(r, 50));
    expect(fetchMock).not.toHaveBeenCalled();
    view1.unmount();

    const view2 = renderWithRuntime(<SpotifyPanel />, { active: true, paused: true });
    await new Promise((r) => setTimeout(r, 50));
    expect(fetchMock).not.toHaveBeenCalled();
    view2.unmount();
  });

  test("destaca estado ativo de Aleatório sem conflito de classes e sinaliza volume indisponível", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify(
            playingSnapshot({
              shuffleState: true,
              device: {
                id: "dev-1",
                name: "Celular",
                type: "Smartphone",
                volumePercent: null,
                supportsVolume: false,
                isRestricted: false,
              },
            }),
          ),
          { status: 200 },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    renderWithRuntime(<SpotifyPanel />);

    await waitFor(() => expect(screen.getByText("Volume indisponível")).toBeTruthy());
    const shuffleBtn = screen.getByRole("button", { name: "Aleatório" });
    expect(shuffleBtn.getAttribute("aria-pressed")).toBe("true");
    // SPEC-66: ligado preenchido em --v2-accent pelo `aria-pressed`, sem classes do Cabine atual.
    expect(shuffleBtn.className).toContain("aria-pressed:bg-v2-accent");
    expect(shuffleBtn.className).toContain("aria-pressed:text-v2-on-accent");
    expect(shuffleBtn.className).not.toMatch(/(?<![\w:-])(border-border|text-foreground)(?![\w-])/);

    expect(
      (screen.getByRole("button", { name: "Diminuir volume" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Aumentar volume" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});

test("SPEC-66 CA4/CA5/CA8: controles circulares só com ícone, estado e volume no Cabine v2", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json(
        playingSnapshot({ status: "paused", repeatState: "track", shuffleState: false }),
      ),
    ),
  );
  renderWithRuntime(<SpotifyPanel />);
  await screen.findByText("Midnight City");

  for (const name of ["Aleatório", "Faixa anterior", "Tocar", "Próxima faixa", "Repetir faixa"]) {
    const button = screen.getByRole("button", { name });
    expect(button.textContent).toBe(name === "Repetir faixa" ? "1" : "");
    expect(button.getAttribute("title")).toBe(name);
    const icon = button.querySelector("svg");
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
  }
  expect(screen.getByRole("button", { name: "Tocar" }).className).toContain("bg-v2-accent");
  expect(screen.getByRole("button", { name: "Repetir faixa" }).getAttribute("aria-pressed")).toBe(
    "true",
  );
  expect(screen.getByTestId("spotify-state").textContent).toBe("Pausado");
  expect(screen.getByRole("group", { name: "Controle de volume" })).toBeTruthy();
  expect(screen.getByTestId("spotify-volume-fill").style.width).toBe("63%");
  expect(screen.getByTestId("spotify-progress-elapsed").textContent).toBe("1:05");
  expect(screen.getByTestId("spotify-progress-fill").style.width).toBe("26.75%");
  // `SourceStatus palette="v2"`.
  expect(screen.getByText("Atualizado agora").className).toContain("text-v2-muted");
  cleanup();
  vi.unstubAllGlobals();
});

test("CA10: fecha a lista ao entrar no modo noturno e descarta a leitura pendente", async () => {
  const { prototype } = HTMLDialogElement;
  const original = Object.getOwnPropertyDescriptors(prototype);
  Object.defineProperties(prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
  try {
    const response = Promise.withResolvers<Response>();
    let signal: AbortSignal | null | undefined;
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url === "/api/spotify/player") return Promise.resolve(Response.json({ status: "idle" }));
      signal = init?.signal;
      return response.promise;
    });
    vi.stubGlobal("fetch", fetchMock);
    function tree(nightModeActive: boolean) {
      return (
        <RefreshRuntimeProvider userId="spotify-test">
          <PanelScope panelId="spotify" current nightModeActive={nightModeActive}>
            <SpotifyPanel />
          </PanelScope>
        </RefreshRuntimeProvider>
      );
    }
    const view = render(tree(false));
    fireEvent.click(await screen.findByRole("button", { name: "Playlists" }));
    await screen.findByRole("dialog", { name: "Playlists" });
    await waitFor(() => expect(signal?.aborted).toBe(false));
    view.rerender(tree(true));
    await waitFor(() => expect(signal?.aborted).toBe(true));
    response.resolve(
      Response.json({ items: [{ id: "Old1", name: "Resposta antiga" }], nextOffset: null }),
    );
    view.rerender(tree(false));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText("Resposta antiga")).toBeNull();
    view.unmount();
  } finally {
    for (const name of ["showModal", "close"]) {
      if (original[name]) Object.defineProperty(prototype, name, original[name]);
      else Reflect.deleteProperty(prototype, name);
    }
    vi.unstubAllGlobals();
  }
});

describe("SpotifyPanel: aviso de retorno do OAuth (#116)", () => {
  const CONNECTED = "Spotify conectado com sucesso.";

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ status: "idle" }), { status: 200 })),
    );
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  function tree({ current = true, night = false } = {}) {
    return (
      <RefreshRuntimeProvider userId="user-1" paused={false}>
        <PanelScope panelId="spotify" current={current} nightModeActive={night}>
          <SpotifyPanel />
        </PanelScope>
      </RefreshRuntimeProvider>
    );
  }

  const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const location = () =>
    `${window.location.pathname}${window.location.search}${window.location.hash}`;

  function setVisibility(value: DocumentVisibilityState) {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(value);
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
  }

  test("mostra o aviso de conexão e tira só o parâmetro spotify da URL (CA4)", async () => {
    window.history.replaceState(null, "", "/?panel=spotify&spotify=connected&x=1#topo");
    const entries = window.history.length;

    render(tree());
    await advance(0);

    expect(screen.getByText(CONNECTED).getAttribute("role")).toBe("status");
    expect(location()).toBe("/?panel=spotify&x=1#topo");
    expect(window.history.length).toBe(entries);
  });

  test("some aos 8 s, mesmo trocando de painel, e não volta (CA5, CA6)", async () => {
    window.history.replaceState(null, "", "/?panel=spotify&spotify=connected");
    const view = render(tree());
    await advance(0);

    await advance(4_000);
    view.rerender(tree({ current: false }));
    await advance(3_900);
    expect(screen.queryByText(CONNECTED)).not.toBeNull();
    await advance(100);
    expect(screen.queryByText(CONNECTED)).toBeNull();

    view.rerender(tree());
    await advance(0);
    expect(screen.queryByText(CONNECTED)).toBeNull();
  });

  test.each(["outro painel", "aba oculta", "modo noturno"])(
    "com o painel fora de vista (%s), espera ficar à vista (CA7)",
    async (reason) => {
      window.history.replaceState(null, "", "/?panel=spotify&spotify=connected");
      if (reason === "aba oculta") setVisibility("hidden");
      const hidden = { current: reason !== "outro painel", night: reason === "modo noturno" };

      const view = render(tree(hidden));
      await advance(10_000);

      expect(screen.queryByText(CONNECTED)).toBeNull();
      expect(location()).toBe("/?panel=spotify&spotify=connected");

      if (reason === "aba oculta") setVisibility("visible");
      view.rerender(tree());
      await advance(0);

      expect(screen.queryByText(CONNECTED)).not.toBeNull();
      expect(location()).toBe("/?panel=spotify");
      await advance(8_000);
      expect(screen.queryByText(CONNECTED)).toBeNull();
    },
  );

  test.each([
    ["cancelled", "Autorização do Spotify cancelada."],
    ["expired", "Solicitação de autorização expirada. Tente novamente."],
    ["error", "Não foi possível concluir a autorização do Spotify."],
    ["not_configured", "Spotify não configurado no servidor."],
    ["scope_required", "Não foi possível confirmar as permissões do Spotify. Tente reconectar."],
  ])("o aviso de %s continua na tela e na URL (CA8)", async (key, message) => {
    window.history.replaceState(null, "", `/?panel=spotify&spotify=${key}`);

    render(tree());
    await advance(8_100);

    expect(screen.getByText(message).getAttribute("role")).toBe("status");
    expect(location()).toBe(`/?panel=spotify&spotify=${key}`);
  });

  test.each(["?panel=spotify&spotify=outro", "?panel=spotify&spotify=toString", "?panel=spotify"])(
    "em %s, não mostra aviso nem muda a URL (CA8)",
    async (query) => {
      window.history.replaceState(null, "", `/${query}`);

      render(tree());
      await advance(0);

      expect(screen.queryByTestId("spotify-notices")).toBeNull();
      expect(location()).toBe(`/${query}`);
    },
  );
});
