"use client";

import { useState, useSyncExternalStore } from "react";

import { disconnectSpotifyAccount } from "@/lib/spotify/fetch-spotify";

import { SpotifyLogo } from "./spotify-brand";

const BUTTON_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-base border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";

const PRIMARY_LINK_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-base bg-primary px-4 text-sm font-semibold text-primary-foreground transition-transform duration-150 hover:opacity-90 active:scale-[0.96] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring";

const DESTRUCTIVE_BUTTON_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-base border border-destructive px-4 text-sm font-medium text-destructive transition-colors hover:bg-muted focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";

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
      className="flex flex-col gap-3 rounded-base border border-border bg-card p-4"
    >
      <div className="flex items-center gap-2">
        <SpotifyLogo className="size-5 shrink-0" />
        <h2 className="text-base font-semibold text-foreground">Spotify</h2>
        <span className="ml-auto text-xs text-muted-foreground">
          {!configured ? "Não configurado" : connected ? "Conectado" : "Desconectado"}
        </span>
      </div>

      {message ? (
        <p role="status" className="text-sm text-muted-foreground">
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
        <p className="text-xs text-muted-foreground">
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
        <p className="text-sm text-muted-foreground">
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
        <div className="flex flex-col gap-2 rounded-base border border-border bg-muted p-3">
          <p className="text-sm text-foreground">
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
