"use client";

import { useState, useSyncExternalStore } from "react";

import { disconnectSpotifyAccount } from "@/lib/spotify/fetch-spotify";

import { SpotifyLogo } from "./spotify-brand";

const BUTTON_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-v2-control border border-v2-border px-4 text-sm font-medium text-v2-foreground hover:bg-v2-control focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus disabled:cursor-not-allowed disabled:opacity-50";

const PRIMARY_LINK_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-v2-control bg-v2-accent px-4 text-sm font-semibold text-v2-on-accent hover:opacity-90 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus";

const DESTRUCTIVE_BUTTON_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-v2-control border border-v2-danger px-4 text-sm font-medium text-v2-danger hover:bg-v2-control focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus disabled:cursor-not-allowed disabled:opacity-50";

const OAUTH_MESSAGES: Record<string, string> = {
  connected: "Spotify conectado com sucesso.",
  cancelled: "Autorização do Spotify cancelada.",
  expired: "Solicitação de autorização expirada. Tente novamente.",
  error: "Não foi possível concluir a autorização do Spotify.",
  not_configured: "Spotify não configurado no servidor.",
  scope_required: "Não foi possível confirmar as permissões do Spotify. Tente reconectar.",
};

function subscribeLocation() {
  return () => {};
}

function readSpotifyParam(): string | null {
  if (typeof window === "undefined") return null;
  const result = new URLSearchParams(window.location.search).get("spotify");
  return result && OAUTH_MESSAGES[result] ? OAUTH_MESSAGES[result] : null;
}

export function SpotifySettingsSection({
  configured,
  initialConnected,
}: {
  configured: boolean;
  initialConnected: boolean;
}) {
  const [connected, setConnected] = useState(initialConnected);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [revocationHint, setRevocationHint] = useState(false);
  const oauthMessage = useSyncExternalStore(subscribeLocation, readSpotifyParam, () => null);
  const message = actionMessage ?? oauthMessage;

  async function handleConfirmDisconnect() {
    setPending(true);
    setActionMessage(null);
    const result = await disconnectSpotifyAccount();
    setPending(false);

    if (!result.ok) {
      setActionMessage("Não foi possível desconectar o Spotify agora.");
      return;
    }

    setConnected(false);
    setConfirming(false);
    setRevocationHint(true);
    setActionMessage("Tokens locais removidos com sucesso.");
  }

  return (
    <section
      aria-label="Integrações"
      className="flex flex-col gap-3 rounded-v2-control border border-v2-border bg-v2-surface p-4"
    >
      <div className="flex items-center gap-2">
        <SpotifyLogo className="size-5 shrink-0" />
        <h2 className="text-base font-semibold text-v2-foreground">Spotify</h2>
        <span className="ml-auto text-xs text-v2-muted">
          {!configured ? "Não configurado" : connected ? "Conectado" : "Desconectado"}
        </span>
      </div>

      {message ? (
        <p role="status" className="text-sm text-v2-muted">
          {message}
        </p>
      ) : null}

      {oauthMessage === OAUTH_MESSAGES.scope_required && connected ? (
        <a
          href="/api/spotify/auth/start?origin=settings&consent=playlists"
          className={PRIMARY_LINK_CLASS}
        >
          Reconectar Spotify
        </a>
      ) : null}

      {revocationHint ? (
        <p className="text-xs text-v2-muted">
          Para revogar a permissão também na sua conta Spotify, acesse{" "}
          <a
            href="https://www.spotify.com/account/apps/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4"
          >
            spotify.com/account/apps
          </a>
          .
        </p>
      ) : null}

      {!configured ? (
        <p className="text-sm text-v2-muted">
          Defina SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REDIRECT_URI e
          SPOTIFY_TOKEN_ENCRYPTION_KEY no servidor para habilitar a conexão.
        </p>
      ) : !connected ? (
        <div>
          <a href="/api/spotify/auth/start?origin=settings" className={PRIMARY_LINK_CLASS}>
            Conectar Spotify
          </a>
        </div>
      ) : !confirming ? (
        <div>
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className={DESTRUCTIVE_BUTTON_CLASS}
          >
            Desconectar Spotify
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2 rounded-v2-control border border-v2-border bg-v2-control p-3">
          <p className="text-sm text-v2-foreground">
            Deseja remover os tokens locais da sua conta Spotify?
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={handleConfirmDisconnect}
              className={DESTRUCTIVE_BUTTON_CLASS}
            >
              Confirmar desconexão
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirming(false)}
              className={BUTTON_CLASS}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
