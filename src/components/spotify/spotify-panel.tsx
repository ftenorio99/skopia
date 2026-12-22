"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { PANEL_FRAME_CLASS } from "@/components/carousel/panel-frame";
import { usePanelScope } from "@/components/runtime/panel-scope";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import {
  SPOTIFY_ACCENT_BUTTON_CLASS,
  SPOTIFY_BUTTON_CLASS,
  SPOTIFY_COVER_CLASS,
  SPOTIFY_COVER_FRAME_CLASS,
  SPOTIFY_EMPTY_CLASS,
  SPOTIFY_PLAYER_CLASS,
  SPOTIFY_PRIMARY_CLASS,
  SPOTIFY_SECONDARY_CLASS,
  SPOTIFY_STATE_CLASS,
  SPOTIFY_VOLUME_BUTTON_CLASS,
  V2_FOCUS_CLASS,
  V2_GHOST_LINK_CLASS,
} from "@/lib/cabine-v2/classes";
import { isSpotifyDeviceId, stepVolumeDown, stepVolumeUp } from "@/lib/spotify/command";
import {
  sendSpotifyCommand,
  SpotifyFetchError,
  SpotifyUnauthorizedError,
} from "@/lib/spotify/fetch-spotify";
import { spotifySource } from "@/lib/spotify/source";
import type { SpotifyCommandAction, SpotifyRepeatState } from "@/lib/spotify/types";

import { PlayerGlyph } from "./player-icons";
import { SpotifyLogo } from "./spotify-brand";
import { SpotifyLibraryDialog } from "./spotify-library-dialog";
import { SpotifyProgress } from "./spotify-progress";

const VOLUME_TICKS = 20;
const CONNECTED_NOTICE_MS = 8_000;

// Nome da faixa na fonte display da identidade, até duas linhas.
const TITLE_CLASS =
  "line-clamp-2 font-v2-display text-[clamp(20px,7cqw,32px)] leading-tight text-v2-foreground [font-weight:var(--v2-display-weight)] [letter-spacing:var(--v2-display-tracking)]";

const OAUTH_MESSAGES: Record<string, string> = {
  connected: "Spotify conectado com sucesso.",
  cancelled: "Autorização do Spotify cancelada.",
  expired: "Solicitação de autorização expirada. Tente novamente.",
  error: "Não foi possível concluir a autorização do Spotify.",
  not_configured: "Spotify não configurado no servidor.",
  scope_required: "Não foi possível confirmar as permissões do Spotify. Tente reconectar.",
};

function nextRepeatState(current: SpotifyRepeatState): SpotifyRepeatState {
  if (current === "off") return "context";
  if (current === "context") return "track";
  return "off";
}

function repeatLabel(state: SpotifyRepeatState): string {
  if (state === "track") return "Repetir faixa";
  if (state === "context") return "Repetir tudo";
  return "Repetir desligado";
}

function mapCommandFailure(code: string, retryAfterSeconds?: number): string {
  switch (code) {
    case "no_active_device":
      return "Nenhum dispositivo ativo no Spotify Connect. Inicie a reprodução em um dispositivo do Spotify.";
    case "spotify_restricted":
      return "Dispositivo indisponível ou restrito (requer Spotify Premium ativo).";
    case "spotify_rate_limited":
      return `Limite de requisições do Spotify atingido. Aguarde ${retryAfterSeconds ?? 30} s.`;
    case "spotify_unauthorized":
      return "Autorização do Spotify expirada. Reconecte sua conta.";
    case "unauthorized":
      return "Sua sessão do skopia expirou.";
    default:
      return "Não foi possível confirmar o comando. Aguardando estado atual do Spotify.";
  }
}

function subscribeLocation() {
  return () => {};
}

// Devolve a chave do retorno do OAuth, se for conhecida.
function readSpotifyParam(): string | null {
  if (typeof window === "undefined") return null;
  const result = new URLSearchParams(window.location.search).get("spotify");
  return result && Object.hasOwn(OAUTH_MESSAGES, result) ? result : null;
}

function removeSpotifyParam() {
  const url = new URL(window.location.href);
  url.searchParams.delete("spotify");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

function pageVisible() {
  return document.visibilityState === "visible";
}

export function SpotifyPanel() {
  const snapshot = useSource(spotifySource);
  const { state, data, error, refresh } = snapshot;

  const scope = usePanelScope();
  const visible = useSyncExternalStore(subscribeVisibility, pageVisible, () => false);
  const [library, setLibrary] = useState<"playlists" | "devices" | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const commandsLocked = useRef(false);
  const [pendingCommand, setPendingCommand] = useState(false);
  const [authorizationRevoked, setAuthorizationRevoked] = useState(false);
  const markAuthorizationRevoked = useCallback(() => setAuthorizationRevoked(true), []);
  const [commandNotice, setCommandNotice] = useState<{ code: string; message: string } | null>(
    null,
  );
  const oauthResult = useSyncExternalStore(subscribeLocation, readSpotifyParam, () => null);
  const [connectedShown, setConnectedShown] = useState(false);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const unauthorized = authorizationRevoked || state === "unauthorized";
  const sessionExpired = error instanceof SpotifyUnauthorizedError && error.origin === "session";
  const showLibraryActions = !unauthorized && Boolean(data && data.status !== "disconnected");
  const inView = visible && (scope?.current ?? true) && !scope?.nightModeActive;
  const canOpenLibrary = inView && state !== "paused";
  if (!canOpenLibrary && library !== null) {
    setLibrary(null);
  }
  const lostAuthorization = sessionExpired
    ? "unauthorized"
    : unauthorized || data?.status === "disconnected"
      ? "spotify_unauthorized"
      : undefined;
  const rateLimit =
    !unauthorized && error instanceof SpotifyFetchError && error.code === "spotify_rate_limited"
      ? mapCommandFailure(error.code, error.retryAfterSeconds)
      : null;
  const activeDeviceId =
    !unauthorized &&
    state === "ready" &&
    (data?.status === "playing" || data?.status === "paused") &&
    !data.device.isRestricted &&
    isSpotifyDeviceId(data.device.id)
      ? data.device.id
      : null;

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  // O aviso de conexão aparece uma vez: com o painel à vista, é guardado no estado e o
  // parâmetro sai da URL. O timer espera o roteador do Next, que só passa a acompanhar o
  // `history.replaceState` num efeito posterior aos dos filhos na hidratação.
  useEffect(() => {
    if (oauthResult !== "connected" || !inView) return;
    const timer = setTimeout(() => {
      setConnectedShown(true);
      removeSpotifyParam();
    }, 0);
    return () => clearTimeout(timer);
  }, [oauthResult, inView]);

  useEffect(() => {
    if (!connectedShown) return;
    const timer = setTimeout(() => setConnectedShown(false), CONNECTED_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [connectedShown]);

  async function runCommand(command: SpotifyCommandAction) {
    if (commandsLocked.current) return null;
    commandsLocked.current = true;
    setPendingCommand(true);
    const explicitTarget =
      command.action === "play_playlist" || command.action === "transfer_playback";
    setCommandNotice(null);

    try {
      const result = await sendSpotifyCommand(command);
      if (!result.ok) {
        if (result.code === "spotify_unauthorized") markAuthorizationRevoked();
        if (!explicitTarget) {
          setCommandNotice({
            code: result.code,
            message: mapCommandFailure(result.code, result.retryAfterSeconds),
          });
        }
        return result;
      }

      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(refresh, 300);
      return result;
    } finally {
      commandsLocked.current = false;
      setPendingCommand(false);
    }
  }

  function openLibrary(kind: "playlists" | "devices", button: HTMLButtonElement) {
    if (!canOpenLibrary || !pageVisible()) return;
    opener.current = button;
    setLibrary(kind);
  }

  // "Playlists" e "Dispositivos" (SPEC-40), na barra de baixo do player ou no bloco "nada
  // tocando".
  const libraryActions = showLibraryActions ? (
    <div className="flex flex-wrap gap-1.5">
      <button
        type="button"
        className={SPOTIFY_BUTTON_CLASS}
        aria-haspopup="dialog"
        onClick={(event) => openLibrary("playlists", event.currentTarget)}
      >
        <PlayerGlyph icon="playlists" className="size-4" />
        Playlists
      </button>
      <button
        type="button"
        className={SPOTIFY_BUTTON_CLASS}
        aria-haspopup="dialog"
        onClick={(event) => openLibrary("devices", event.currentTarget)}
      >
        <PlayerGlyph icon="devices" className="size-4" />
        Dispositivos
      </button>
    </div>
  ) : null;

  const status = (
    <SourceStatus
      snapshot={unauthorized ? { ...snapshot, state: "unauthorized" } : snapshot}
      palette="v2"
    />
  );

  // O aviso de conexão vem do estado; os demais, direto da URL.
  const oauthKey = connectedShown ? "connected" : oauthResult !== "connected" ? oauthResult : null;
  const oauthNotice = oauthKey ? OAUTH_MESSAGES[oauthKey] : null;

  // Avisos de retorno do OAuth, de falha de comando e de limite de requisições.
  const showCommandNotice =
    commandNotice && !unauthorized && !(rateLimit && commandNotice.code === "spotify_rate_limited");
  const notices =
    oauthNotice || showCommandNotice || (rateLimit && data) ? (
      <div data-testid="spotify-notices" className="flex min-w-0 shrink-0 flex-col gap-1">
        {oauthNotice ? (
          <p role="status" className="text-xs text-v2-muted">
            {oauthNotice}
          </p>
        ) : null}
        {showCommandNotice ? (
          <div className="flex min-w-0 flex-wrap items-center gap-x-2">
            <p role="alert" className="min-w-0 text-xs text-v2-danger">
              {commandNotice.message}
            </p>
            {commandNotice.code === "unauthorized" ? (
              <a href="/login" className={`${V2_GHOST_LINK_CLASS} shrink-0`}>
                Entrar novamente
              </a>
            ) : commandNotice.code === "spotify_unauthorized" ? (
              <a
                href="/api/spotify/auth/start?origin=panel"
                className={`${V2_GHOST_LINK_CLASS} shrink-0`}
              >
                Reconectar Spotify
              </a>
            ) : null}
          </div>
        ) : null}
        {rateLimit && data ? (
          <div className="flex min-w-0 flex-wrap items-center gap-x-2">
            <p role="status" className="min-w-0 text-xs text-v2-danger">
              {rateLimit}
            </p>
            <button
              type="button"
              onClick={refresh}
              className={`${V2_GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
            >
              Tentar de novo
            </button>
          </div>
        ) : null}
      </div>
    ) : null;

  // Sem reprodução: a mensagem e a ação de cada estado (SPEC-39), num bloco centrado.
  function emptyContent() {
    if (unauthorized) {
      if (sessionExpired) {
        return {
          message: "Sua sessão do skopia expirou.",
          danger: true,
          action: (
            <a href="/login" className={SPOTIFY_ACCENT_BUTTON_CLASS}>
              Entrar novamente
            </a>
          ),
        };
      }
      return {
        message: "Autorização do Spotify expirada ou revogada. Reconecte sua conta para continuar.",
        action: (
          <a href="/api/spotify/auth/start?origin=panel" className={SPOTIFY_ACCENT_BUTTON_CLASS}>
            Reconectar Spotify
          </a>
        ),
      };
    }

    if (state === "error" && !data) {
      const fetchErr = error instanceof SpotifyFetchError ? error : null;
      const retry = (
        <button type="button" onClick={refresh} className={SPOTIFY_ACCENT_BUTTON_CLASS}>
          Tentar de novo
        </button>
      );
      if (fetchErr?.code === "spotify_not_configured") {
        return { message: "Spotify não configurado no servidor." };
      }
      if (rateLimit) {
        return { message: rateLimit, danger: true, role: "status" as const, action: retry };
      }
      if (fetchErr?.code === "spotify_restricted") {
        return {
          message: "Dispositivo indisponível ou restrito (requer Spotify Premium ativo).",
          danger: true,
          action: retry,
        };
      }
      return { message: "Spotify temporariamente indisponível.", danger: true, action: retry };
    }

    if (!data) return { message: "Carregando Spotify…" };

    if (data.status === "disconnected") {
      return {
        message: "Conecte sua conta Spotify para ver o que está tocando e controlar a reprodução.",
        action: (
          <a href="/api/spotify/auth/start?origin=panel" className={SPOTIFY_ACCENT_BUTTON_CLASS}>
            Conectar Spotify
          </a>
        ),
      };
    }

    return {
      message:
        "Nada tocando no momento. Abra o Spotify e inicie a reprodução em um dispositivo compatível.",
      action: (
        <a
          href="https://open.spotify.com"
          target="_blank"
          rel="noopener noreferrer"
          className={SPOTIFY_ACCENT_BUTTON_CLASS}
        >
          Abrir Spotify
        </a>
      ),
    };
  }

  const brand = (
    <>
      <SpotifyLogo className="size-5 shrink-0" />
      <h2 className="shrink-0 text-sm font-semibold text-v2-foreground">Spotify</h2>
    </>
  );

  function renderPlayer(player: Extract<NonNullable<typeof data>, { progressMs: number }>) {
    const isPlaying = player.status === "playing";
    const { track, device, disallows, progressMs, shuffleState, repeatState } = player;
    const volumeAvailable = device.supportsVolume && device.volumePercent !== null;
    const volume = volumeAvailable ? (device.volumePercent ?? 0) : 0;
    const canRepeatToggle = !(disallows.togglingRepeatContext && disallows.togglingRepeatTrack);
    const shuffleName = "Aleatório";
    const repeatName = repeatLabel(repeatState);
    const playName = isPlaying ? "Pausar" : "Tocar";
    const litTicks = Math.round((volume / 100) * VOLUME_TICKS);

    return (
      // Paisagem: a capa à esquerda, na altura toda, e o player à direita (cabeçalho,
      // metadados, progresso, controles, volume e barra de baixo). Retrato: cabeçalho, capa e
      // player empilhados (SPEC-66, docs/design.md "Painel Spotify (Cabine v2)").
      <div
        data-testid="spotify-layout"
        className="mx-auto grid h-full max-h-104 min-h-0 w-full max-w-240 grid-cols-[minmax(0,1fr)_clamp(18rem,50%,30rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-x-4 [grid-template-areas:'cover_head'_'cover_body'_'status_body'] ambient:gap-x-6 portrait:max-h-180 portrait:grid-cols-1 portrait:grid-rows-[auto_minmax(0,1fr)_auto_auto] portrait:gap-y-3 portrait:[grid-template-areas:'head'_'cover'_'body'_'status']"
      >
        <div
          aria-hidden="true"
          data-testid="spotify-player"
          className={`${SPOTIFY_PLAYER_CLASS} [grid-column:2] [grid-row:1/-1] portrait:[grid-column:1] portrait:[grid-row:3]`}
        />
        <header
          data-testid="spotify-header"
          className="relative z-10 flex min-w-0 items-center gap-2 px-3 pt-3 [grid-area:head] portrait:p-0"
        >
          {brand}
          <span className="min-w-0 flex-1 truncate text-xs text-v2-muted">· {device.name}</span>
          <span data-testid="spotify-state" className={SPOTIFY_STATE_CLASS}>
            {isPlaying ? "Tocando" : "Pausado"}
          </span>
        </header>

        <div className="flex min-h-0 min-w-0 flex-col gap-2 [grid-area:cover]">
          {notices}
          <div className="grid min-h-0 flex-1 place-items-center [container-type:size] [--cover-max:360px] portrait:[--cover-max:300px]">
            <div data-testid="spotify-cover" className={SPOTIFY_COVER_FRAME_CLASS}>
              {track.albumArtUrl ? (
                // Capa 1:1 limpa sem sobreposição de textos, controles ou marcas (diretriz
                // Spotify, SPEC-39).
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={track.albumArtUrl}
                  alt={`Capa de ${track.albumName || track.name}`}
                  className={SPOTIFY_COVER_CLASS}
                />
              ) : (
                <div
                  aria-hidden="true"
                  className={`${SPOTIFY_COVER_CLASS} flex flex-col items-center justify-center gap-2 bg-v2-control text-xs text-v2-muted`}
                >
                  <PlayerGlyph icon="note" className="size-10" />
                  Sem capa
                </div>
              )}
            </div>
          </div>
        </div>

        <div
          data-testid="spotify-body"
          className="relative z-10 flex min-h-0 min-w-0 flex-col justify-between gap-1.5 px-3 pt-2 pb-1 [container-type:inline-size] [grid-area:body] portrait:gap-3 portrait:py-3"
        >
          <div data-testid="spotify-meta" className="flex min-w-0 flex-col gap-0.5">
            {track.externalUrl ? (
              <a
                href={track.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="spotify-title"
                className={`${TITLE_CLASS} rounded-[2px] underline-offset-4 hover:underline focus-visible:underline ${V2_FOCUS_CLASS}`}
              >
                {track.name}
              </a>
            ) : (
              <p data-testid="spotify-title" className={TITLE_CLASS}>
                {track.name}
              </p>
            )}
            <p className="truncate text-sm text-v2-foreground">
              {track.artists.join(", ") || "Artista desconhecido"}
            </p>
            {track.albumName ? (
              <p className="truncate text-xs text-v2-muted landscape:[@media(max-height:420px)]:sr-only">
                {track.albumName}
              </p>
            ) : null}
          </div>

          <SpotifyProgress
            progressMs={progressMs}
            durationMs={track.durationMs}
            fetchedAt={snapshot.fetchedAt}
            playing={isPlaying}
          />

          <div
            data-testid="spotify-controls"
            className="mx-auto flex w-full max-w-80 items-center justify-between gap-1"
          >
            <button
              type="button"
              aria-label={shuffleName}
              title={shuffleName}
              aria-pressed={shuffleState}
              disabled={pendingCommand || disallows.togglingShuffle}
              onClick={() => runCommand({ action: "shuffle", state: !shuffleState })}
              className={SPOTIFY_SECONDARY_CLASS}
            >
              <PlayerGlyph icon="shuffle" className="size-5" />
            </button>
            <button
              type="button"
              aria-label="Faixa anterior"
              title="Faixa anterior"
              disabled={pendingCommand || disallows.skippingPrev}
              onClick={() => runCommand({ action: "previous" })}
              className={SPOTIFY_SECONDARY_CLASS}
            >
              <PlayerGlyph icon="previous" className="size-5" />
            </button>
            <button
              type="button"
              aria-label={playName}
              title={playName}
              disabled={pendingCommand || (isPlaying ? disallows.pausing : disallows.resuming)}
              onClick={() => runCommand({ action: isPlaying ? "pause" : "play" })}
              className={SPOTIFY_PRIMARY_CLASS}
            >
              <PlayerGlyph icon={isPlaying ? "pause" : "play"} className="size-6" />
            </button>
            <button
              type="button"
              aria-label="Próxima faixa"
              title="Próxima faixa"
              disabled={pendingCommand || disallows.skippingNext}
              onClick={() => runCommand({ action: "next" })}
              className={SPOTIFY_SECONDARY_CLASS}
            >
              <PlayerGlyph icon="next" className="size-5" />
            </button>
            <button
              type="button"
              aria-label={repeatName}
              title={repeatName}
              aria-pressed={repeatState !== "off"}
              disabled={pendingCommand || !canRepeatToggle}
              onClick={() => runCommand({ action: "repeat", state: nextRepeatState(repeatState) })}
              className={SPOTIFY_SECONDARY_CLASS}
            >
              <PlayerGlyph
                icon={repeatState === "track" ? "repeat-one" : "repeat"}
                className="size-5"
              />
            </button>
          </div>

          <div
            role="group"
            aria-label="Controle de volume"
            data-testid="spotify-volume"
            className="flex min-w-0 items-center gap-2"
          >
            <button
              type="button"
              aria-label="Diminuir volume"
              title="Diminuir volume"
              disabled={pendingCommand || !volumeAvailable || device.volumePercent === 0}
              onClick={() =>
                runCommand({
                  action: "volume",
                  percent: stepVolumeDown(device.volumePercent ?? 0),
                })
              }
              className={SPOTIFY_VOLUME_BUTTON_CLASS}
            >
              <PlayerGlyph icon="volume-down" className="size-5" />
            </button>
            {/* Medidor decorativo: 20 traços no `precision`, barra nas outras identidades. */}
            <div aria-hidden="true" data-testid="spotify-volume-meter" className="min-w-0 flex-1">
              <div className="hidden h-4 items-stretch justify-between gap-px precision:flex">
                {Array.from({ length: VOLUME_TICKS }, (_, index) => (
                  <span
                    key={index}
                    className={`w-0.5 ${index < litTicks ? "bg-v2-accent" : "bg-v2-border"}`}
                  />
                ))}
              </div>
              <div className="relative h-1 rounded-full bg-v2-border precision:hidden cockpit:h-1.5">
                <div
                  data-testid="spotify-volume-fill"
                  className="absolute inset-y-0 left-0 rounded-full bg-v2-accent"
                  style={{ width: `${volume}%` }}
                />
              </div>
            </div>
            {volumeAvailable ? (
              <span className="min-w-10 text-right font-mono text-sm text-v2-foreground tabular-nums">
                {`${device.volumePercent}%`}
              </span>
            ) : (
              <span className="shrink-0 text-xs text-v2-muted">Volume indisponível</span>
            )}
            <button
              type="button"
              aria-label="Aumentar volume"
              title="Aumentar volume"
              disabled={pendingCommand || !volumeAvailable || device.volumePercent === 100}
              onClick={() =>
                runCommand({
                  action: "volume",
                  percent: stepVolumeUp(device.volumePercent ?? 0),
                })
              }
              className={SPOTIFY_VOLUME_BUTTON_CLASS}
            >
              <PlayerGlyph icon="volume-up" className="size-5" />
            </button>
          </div>

          <div
            data-testid="spotify-footer"
            className="flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1"
          >
            {libraryActions}
          </div>
        </div>

        {/* O estado da fonte fica sob a capa (deitado) ou sob o player (em pé), para a barra de
            baixo do player caber numa linha só. */}
        <div
          data-testid="spotify-status"
          className="flex min-w-0 items-center justify-center pt-1 [grid-area:status]"
        >
          {status}
        </div>
      </div>
    );
  }

  function renderEmpty() {
    const { message, danger, role, action } = emptyContent();
    return (
      <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-3">
        {notices ? <div className="w-full max-w-md">{notices}</div> : null}
        <div data-testid="spotify-empty" className={SPOTIFY_EMPTY_CLASS}>
          <header className="flex items-center gap-2">{brand}</header>
          <p role={role} className={`text-sm ${danger ? "text-v2-danger" : "text-v2-foreground"}`}>
            {message}
          </p>
          {action}
          {libraryActions}
        </div>
        {status}
      </div>
    );
  }

  const player =
    !unauthorized && (data?.status === "playing" || data?.status === "paused") ? data : null;

  return (
    <section
      aria-label="Spotify"
      className={`relative flex h-full flex-col items-center justify-center overflow-hidden ${PANEL_FRAME_CLASS}`}
    >
      {player ? renderPlayer(player) : renderEmpty()}
      {library && canOpenLibrary ? (
        <SpotifyLibraryDialog
          kind={library}
          activeDeviceId={activeDeviceId}
          lostAuthorization={lostAuthorization}
          onAuthorizationRevoked={markAuthorizationRevoked}
          pendingCommand={pendingCommand}
          runCommand={runCommand}
          onClose={() => {
            setLibrary(null);
            opener.current?.focus();
          }}
        />
      ) : null}
    </section>
  );
}
