"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { usePanelScope } from "@/components/runtime/panel-scope";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import { isSpotifyDeviceId, stepVolumeDown, stepVolumeUp } from "@/lib/spotify/command";
import {
  sendSpotifyCommand,
  SpotifyFetchError,
  SpotifyUnauthorizedError,
} from "@/lib/spotify/fetch-spotify";
import { spotifySource } from "@/lib/spotify/source";
import type { SpotifyCommandAction, SpotifyRepeatState } from "@/lib/spotify/types";

import { SpotifyLogo } from "./spotify-brand";
import { SpotifyLibraryDialog } from "./spotify-library-dialog";

const BASE_BUTTON_CLASS =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-base border px-2.5 text-sm font-medium transition-colors focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45";

const BUTTON_CLASS = `${BASE_BUTTON_CLASS} border-border bg-muted text-foreground hover:bg-card`;

function toggleButtonClass(active: boolean): string {
  return active
    ? `${BASE_BUTTON_CLASS} border-accent bg-accent/15 font-semibold text-accent hover:bg-accent/20`
    : BUTTON_CLASS;
}

const PRIMARY_LINK_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-base bg-primary px-4 text-sm font-semibold text-primary-foreground transition-transform duration-150 hover:opacity-90 active:scale-[0.96] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring";

const OAUTH_MESSAGES: Record<string, string> = {
  connected: "Spotify conectado com sucesso.",
  cancelled: "Autorização do Spotify cancelada.",
  expired: "Solicitação de autorização expirada. Tente novamente.",
  error: "Não foi possível concluir a autorização do Spotify.",
  not_configured: "Spotify não configurado no servidor.",
  scope_required: "Não foi possível confirmar as permissões do Spotify. Tente reconectar.",
};

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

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

function readSpotifyParam(): string | null {
  if (typeof window === "undefined") return null;
  const result = new URLSearchParams(window.location.search).get("spotify");
  return result && OAUTH_MESSAGES[result] ? OAUTH_MESSAGES[result] : null;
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
  const oauthNotice = useSyncExternalStore(subscribeLocation, readSpotifyParam, () => null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const connected = Boolean(data && data.status !== "disconnected");
  const showLibraryActions = connected && state !== "unauthorized";
  const canOpenLibrary =
    visible && (scope?.current ?? true) && !scope?.nightModeActive && state !== "paused";
  if (!canOpenLibrary && library !== null) {
    setLibrary(null);
  }
  const lostAuthorization =
    state === "unauthorized" && error instanceof SpotifyUnauthorizedError
      ? error.origin === "session"
        ? "unauthorized"
        : "spotify_unauthorized"
      : data?.status === "disconnected"
        ? "spotify_unauthorized"
        : undefined;
  const rateLimit =
    error instanceof SpotifyFetchError && error.code === "spotify_rate_limited"
      ? mapCommandFailure(error.code, error.retryAfterSeconds)
      : null;
  const activeDeviceId =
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

  function renderBody() {
    if (state === "unauthorized" || (authorizationRevoked && data?.status === "disconnected")) {
      const isSession = error instanceof SpotifyUnauthorizedError && error.origin === "session";
      if (isSession) {
        return (
          <div className="flex flex-1 flex-col items-start justify-center gap-3">
            <p className="text-sm text-destructive">Sua sessão do skopia expirou.</p>
            <a href="/login" className={PRIMARY_LINK_CLASS}>
              Entrar novamente
            </a>
          </div>
        );
      }
      return (
        <div className="flex flex-1 flex-col items-start justify-center gap-3">
          <p className="text-sm text-muted-foreground">
            Autorização do Spotify expirada ou revogada. Reconecte sua conta para continuar.
          </p>
          <a href="/api/spotify/auth/start?origin=panel" className={PRIMARY_LINK_CLASS}>
            Reconectar Spotify
          </a>
        </div>
      );
    }

    if (state === "error" && !data) {
      const fetchErr = error instanceof SpotifyFetchError ? error : null;
      if (fetchErr?.code === "spotify_not_configured") {
        return (
          <div className="flex flex-1 flex-col items-start justify-center gap-2">
            <p className="text-sm text-muted-foreground">Spotify não configurado no servidor.</p>
          </div>
        );
      }
      if (rateLimit) {
        return (
          <div className="flex flex-1 flex-col items-start justify-center gap-2">
            <p role="status" className="text-sm text-destructive">
              {rateLimit}
            </p>
            <button type="button" onClick={refresh} className={BUTTON_CLASS}>
              Tentar de novo
            </button>
          </div>
        );
      }
      if (fetchErr?.code === "spotify_restricted") {
        return (
          <div className="flex flex-1 flex-col items-start justify-center gap-3">
            <p className="text-sm text-destructive">
              Dispositivo indisponível ou restrito (requer Spotify Premium ativo).
            </p>
            <button type="button" onClick={refresh} className={BUTTON_CLASS}>
              Tentar de novo
            </button>
          </div>
        );
      }
      return (
        <div className="flex flex-1 flex-col items-start justify-center gap-3">
          <p className="text-sm text-destructive">Spotify temporariamente indisponível.</p>
          <button type="button" onClick={refresh} className={BUTTON_CLASS}>
            Tentar de novo
          </button>
        </div>
      );
    }

    if (!data) {
      return (
        <div className="flex flex-1 items-center justify-center">
          <p className="text-sm text-muted-foreground">Carregando Spotify…</p>
        </div>
      );
    }

    if (data.status === "disconnected") {
      return (
        <div className="flex flex-1 flex-col items-start justify-center gap-3">
          <p className="text-sm text-muted-foreground">
            Conecte sua conta Spotify para ver o que está tocando e controlar a reprodução.
          </p>
          <a href="/api/spotify/auth/start?origin=panel" className={PRIMARY_LINK_CLASS}>
            Conectar Spotify
          </a>
        </div>
      );
    }

    if (data.status === "idle") {
      return (
        <div className="flex flex-1 flex-col items-start justify-center gap-3">
          <p className="text-sm text-muted-foreground">
            Nada tocando no momento. Abra o Spotify e inicie a reprodução em um dispositivo
            compatível.
          </p>
          <a
            href="https://open.spotify.com"
            target="_blank"
            rel="noopener noreferrer"
            className={PRIMARY_LINK_CLASS}
          >
            Abrir Spotify
          </a>
        </div>
      );
    }

    const isPlaying = data.status === "playing";
    const { track, device, disallows, progressMs, shuffleState, repeatState } = data;
    const progressPct =
      track.durationMs > 0 ? Math.min(100, Math.round((progressMs / track.durationMs) * 100)) : 0;
    const volumeAvailable = device.supportsVolume && device.volumePercent !== null;
    const canRepeatToggle = !(disallows.togglingRepeatContext && disallows.togglingRepeatTrack);

    return (
      <div className="flex flex-1 flex-col justify-between gap-3">
        <div className="flex items-center gap-4">
          {track.albumArtUrl ? (
            // Capa 1:1 limpa sem sobreposição de textos, controles ou marcas (diretriz Spotify).
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={track.albumArtUrl}
              alt={`Capa de ${track.albumName || track.name}`}
              className="aspect-square w-24 shrink-0 rounded-base object-cover sm:w-28"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex aspect-square w-24 shrink-0 items-center justify-center rounded-base bg-muted text-xs text-muted-foreground sm:w-28"
            >
              Sem capa
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            {track.externalUrl ? (
              <a
                href={track.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block truncate text-base font-semibold text-foreground underline-offset-4 hover:underline"
              >
                {track.name}
              </a>
            ) : (
              <p className="truncate text-base font-semibold text-foreground">{track.name}</p>
            )}
            <p className="truncate text-sm text-muted-foreground">
              {track.artists.join(", ") || "Artista desconhecido"}
            </p>
            {track.albumName ? (
              <p className="truncate text-xs text-muted-foreground">{track.albumName}</p>
            ) : null}

            <div className="pt-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-accent transition-[width] duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="mt-1 flex justify-between font-mono text-xs text-muted-foreground">
                <span>{formatDuration(progressMs)}</span>
                <span>{formatDuration(track.durationMs)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-label="Aleatório"
              aria-pressed={shuffleState}
              disabled={pendingCommand || disallows.togglingShuffle}
              onClick={() => runCommand({ action: "shuffle", state: !shuffleState })}
              className={toggleButtonClass(shuffleState)}
            >
              {shuffleState ? (
                <span
                  aria-hidden="true"
                  className="mr-1.5 inline-block size-2 rounded-full bg-accent"
                />
              ) : null}
              Aleatório
            </button>
            <button
              type="button"
              aria-label="Faixa anterior"
              disabled={pendingCommand || disallows.skippingPrev}
              onClick={() => runCommand({ action: "previous" })}
              className={BUTTON_CLASS}
            >
              Anterior
            </button>
            <button
              type="button"
              aria-label={isPlaying ? "Pausar" : "Tocar"}
              disabled={pendingCommand || (isPlaying ? disallows.pausing : disallows.resuming)}
              onClick={() => runCommand({ action: isPlaying ? "pause" : "play" })}
              className={BUTTON_CLASS}
            >
              {isPlaying ? "Pausar" : "Tocar"}
            </button>
            <button
              type="button"
              aria-label="Próxima faixa"
              disabled={pendingCommand || disallows.skippingNext}
              onClick={() => runCommand({ action: "next" })}
              className={BUTTON_CLASS}
            >
              Próxima
            </button>
            <button
              type="button"
              aria-label={repeatLabel(repeatState)}
              aria-pressed={repeatState !== "off"}
              disabled={pendingCommand || !canRepeatToggle}
              onClick={() => runCommand({ action: "repeat", state: nextRepeatState(repeatState) })}
              className={toggleButtonClass(repeatState !== "off")}
            >
              {repeatState !== "off" ? (
                <span
                  aria-hidden="true"
                  className="mr-1.5 inline-block size-2 rounded-full bg-accent"
                />
              ) : null}
              {repeatState === "track" ? "1x" : repeatState === "context" ? "Repetir" : "Off"}
            </button>
          </div>

          <div className="flex items-center gap-1.5" aria-label="Controle de volume">
            <button
              type="button"
              aria-label="Diminuir volume"
              disabled={pendingCommand || !volumeAvailable || device.volumePercent === 0}
              onClick={() =>
                runCommand({
                  action: "volume",
                  percent: stepVolumeDown(device.volumePercent ?? 0),
                })
              }
              className={BUTTON_CLASS}
            >
              -
            </button>
            <span className="min-w-12 text-center font-mono text-sm text-foreground">
              {volumeAvailable ? `${device.volumePercent}%` : "Volume indisponível"}
            </span>
            <button
              type="button"
              aria-label="Aumentar volume"
              disabled={pendingCommand || !volumeAvailable || device.volumePercent === 100}
              onClick={() =>
                runCommand({
                  action: "volume",
                  percent: stepVolumeUp(device.volumePercent ?? 0),
                })
              }
              className={BUTTON_CLASS}
            >
              +
            </button>
          </div>
        </div>
      </div>
    );
  }

  const deviceName =
    data && (data.status === "playing" || data.status === "paused") ? data.device.name : null;

  return (
    <section
      aria-label="Spotify"
      className="relative flex h-full flex-col justify-center overflow-hidden pt-[max(0.5rem,env(safe-area-inset-top))] pr-[calc(max(0.5rem,env(safe-area-inset-right))+3rem)] pb-[calc(env(safe-area-inset-bottom)+2.75rem)] pl-[calc(max(0.5rem,env(safe-area-inset-left))+3rem)] portrait:pt-[calc(env(safe-area-inset-top)+4rem)]"
    >
      <div className="mx-auto flex h-full max-h-120 w-full max-w-2xl flex-col justify-between gap-2 rounded-base border border-border bg-card p-3 sm:p-4">
        <header className="flex min-w-0 items-center gap-2 pr-28 portrait:pr-0">
          <SpotifyLogo className="size-5 shrink-0" />
          <h2 className="text-base font-semibold text-foreground">Spotify</h2>
          {deviceName ? (
            <span className="truncate text-xs text-muted-foreground">· {deviceName}</span>
          ) : null}
        </header>

        {oauthNotice ? (
          <p role="status" className="text-xs text-muted-foreground">
            {oauthNotice}
          </p>
        ) : null}

        {commandNotice &&
        state !== "unauthorized" &&
        !(
          authorizationRevoked &&
          data?.status === "disconnected" &&
          commandNotice.code === "spotify_unauthorized"
        ) &&
        !(rateLimit && commandNotice.code === "spotify_rate_limited") ? (
          <div className="flex items-center gap-2">
            <p role="alert" className="text-xs text-destructive">
              {commandNotice.message}
            </p>
            {commandNotice.code === "unauthorized" ? (
              <a href="/login" className={PRIMARY_LINK_CLASS}>
                Entrar novamente
              </a>
            ) : commandNotice.code === "spotify_unauthorized" ? (
              <a href="/api/spotify/auth/start?origin=panel" className={PRIMARY_LINK_CLASS}>
                Reconectar Spotify
              </a>
            ) : null}
          </div>
        ) : null}
        {rateLimit && data ? (
          <div className="flex items-center gap-2">
            <p role="status" className="text-xs text-destructive">
              {rateLimit}
            </p>
            <button type="button" onClick={refresh} className={BUTTON_CLASS}>
              Tentar de novo
            </button>
          </div>
        ) : null}

        {renderBody()}

        <div className="flex min-h-5 items-center justify-between gap-1">
          <div className="flex flex-wrap gap-1">
            {showLibraryActions ? (
              <>
                <button
                  type="button"
                  className={BUTTON_CLASS}
                  aria-haspopup="dialog"
                  onClick={(event) => {
                    if (!canOpenLibrary || !pageVisible()) return;
                    opener.current = event.currentTarget;
                    setLibrary("playlists");
                  }}
                >
                  Playlists
                </button>
                <button
                  type="button"
                  className={BUTTON_CLASS}
                  aria-haspopup="dialog"
                  onClick={(event) => {
                    if (!canOpenLibrary || !pageVisible()) return;
                    opener.current = event.currentTarget;
                    setLibrary("devices");
                  }}
                >
                  Dispositivos
                </button>
              </>
            ) : null}
          </div>
          <SourceStatus snapshot={snapshot} />
        </div>
      </div>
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
