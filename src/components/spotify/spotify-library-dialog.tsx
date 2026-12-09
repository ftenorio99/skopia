"use client";

import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import {
  fetchSpotifyDevices,
  fetchSpotifyPlaylists,
  type SpotifyCommandResult,
  SpotifyFetchError,
  SpotifyUnauthorizedError,
} from "@/lib/spotify/fetch-spotify";
import type {
  SpotifyCommandAction,
  SpotifyConnectDevice,
  SpotifyPlaylist,
  SpotifyPlaylistPage,
} from "@/lib/spotify/types";

import {
  SPOTIFY_ACCENT_BUTTON_CLASS,
  SPOTIFY_BUTTON_CLASS,
  V2_FOCUS_CLASS,
} from "@/lib/cabine-v2/classes";

import { SpotifyLogo } from "./spotify-brand";

// Botões do diálogo no Cabine v2 (SPEC-66): 44 px, raio da identidade; tocar e transferir em
// --v2-accent.
const controlClass = SPOTIFY_BUTTON_CLASS;
const actionClass = SPOTIFY_ACCENT_BUTTON_CLASS;

type Failure = { code: string; retryAfterSeconds?: number };
type ListResponse<T> = { request: { offset: number }; data?: T; failure?: Failure };

function listFailure(error: unknown): Failure {
  if (error instanceof SpotifyUnauthorizedError) {
    return { code: error.origin === "session" ? "unauthorized" : "spotify_unauthorized" };
  }
  if (error instanceof SpotifyFetchError) return error;
  return { code: "spotify_unavailable" };
}

function useListRequest<T>(
  read: (signal: AbortSignal, offset: number) => Promise<T>,
  enabled: boolean,
  merge?: (previous: T | undefined, page: T, offset: number) => T,
) {
  const [request, setRequest] = useState({ offset: 0 });
  const [response, setResponse] = useState<ListResponse<T> | null>(null);
  const pending = request !== response?.request;

  useEffect(() => {
    if (!enabled || !pending || document.visibilityState !== "visible") return;
    const controller = new AbortController();
    const { signal } = controller;

    void read(signal, request.offset).then(
      (page) => {
        if (!signal.aborted) {
          setResponse((prior) => ({
            request,
            data: merge ? merge(prior?.data, page, request.offset) : page,
          }));
        }
      },
      (error: unknown) => {
        if (!signal.aborted) {
          setResponse((prior) => ({ request, data: prior?.data, failure: listFailure(error) }));
        }
      },
    );
    return () => controller.abort();
  }, [enabled, pending, read, request, merge]);

  return {
    pending,
    data: response?.data,
    failure: pending ? undefined : response?.failure,
    load: (offset = 0) => setRequest({ offset }),
    retry: () => setRequest({ offset: request.offset }),
  };
}

function mergePlaylists(
  previous: SpotifyPlaylistPage | undefined,
  page: SpotifyPlaylistPage,
  offset: number,
) {
  const items = new Map<string, SpotifyPlaylist>();
  for (const item of offset === 0 ? [] : (previous?.items ?? [])) items.set(item.id, item);
  for (const item of page.items) {
    if (!items.has(item.id)) items.set(item.id, item);
  }
  return { items: [...items.values()], nextOffset: page.nextOffset };
}

function needsActionOutsideList(code?: string) {
  return (
    code === "unauthorized" ||
    code === "spotify_unauthorized" ||
    code === "spotify_playlist_scope_required" ||
    code === "spotify_not_configured"
  );
}

function FailureNotice({
  failure,
  retry,
  transfer,
}: {
  failure: Failure;
  retry?: () => void;
  transfer?: boolean;
}) {
  let message: string;
  let action: { href: string; label: string } | undefined;

  switch (failure.code) {
    case "unauthorized":
      message = "Sua sessão do skopia expirou.";
      action = { href: "/login", label: "Entrar novamente" };
      break;
    case "spotify_unauthorized":
      message = "Autorização do Spotify expirada ou revogada.";
      action = { href: "/api/spotify/auth/start?origin=panel", label: "Reconectar Spotify" };
      break;
    case "spotify_playlist_scope_required":
      message = "Autorize o acesso às playlists da sua conta Spotify.";
      action = {
        href: "/api/spotify/auth/start?origin=panel&consent=playlists",
        label: "Reconectar Spotify",
      };
      break;
    case "spotify_not_configured":
      message = "Spotify não configurado no servidor.";
      break;
    case "spotify_restricted":
      message = "Conta ou dispositivo restrito. Confira o Spotify Premium e o Spotify Connect.";
      break;
    case "spotify_rate_limited":
      message = `Limite de requisições do Spotify atingido. Aguarde ${failure.retryAfterSeconds ?? 30} s.`;
      break;
    case "spotify_target_unavailable":
      message = transfer ? "Dispositivo indisponível." : "Playlist ou dispositivo indisponível.";
      break;
    case "command_unconfirmed":
      message = "Não foi possível confirmar o comando. Confira o estado do Spotify.";
      break;
    default:
      message = "Spotify temporariamente indisponível.";
  }

  return (
    <div className="space-y-2">
      <p role="alert" className="text-sm text-v2-danger">
        {message}
      </p>
      {action ? (
        <a className={controlClass} href={action.href}>
          {action.label}
        </a>
      ) : retry && !needsActionOutsideList(failure.code) ? (
        <button type="button" className={controlClass} onClick={retry}>
          Tentar de novo
        </button>
      ) : null}
    </div>
  );
}

export function SpotifyLibraryDialog({
  kind,
  activeDeviceId,
  lostAuthorization,
  onAuthorizationRevoked,
  pendingCommand,
  runCommand,
  onClose,
}: {
  kind: "playlists" | "devices";
  activeDeviceId: string | null;
  lostAuthorization?: "unauthorized" | "spotify_unauthorized";
  onAuthorizationRevoked: () => void;
  pendingCommand: boolean;
  runCommand: (command: SpotifyCommandAction) => Promise<SpotifyCommandResult | null>;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const [playlist, setPlaylist] = useState<SpotifyPlaylist | null>(null);
  const [rejectedDevice, setRejectedDevice] = useState<string | null>(null);
  const [transferTarget, setTransferTarget] = useState<string | null>(null);
  const [commandFailure, setCommandFailure] = useState<Failure | null>(null);
  const viewingPlaylists = kind === "playlists" && playlist === null;
  const playlists = useListRequest(
    fetchSpotifyPlaylists,
    viewingPlaylists && !lostAuthorization,
    mergePlaylists,
  );
  const devices = useListRequest(fetchSpotifyDevices, !viewingPlaylists && !lostAuthorization);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    closeRef.current?.focus();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    if (kind === "playlists") titleRef.current?.focus();
  }, [kind, viewingPlaylists]);

  function close() {
    dialogRef.current?.close();
    onClose();
  }

  function containKeyboard(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") event.stopPropagation();
    if (event.key !== "Tab") return;
    const controls = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]"),
    ).filter((control) => control.getClientRects().length > 0);
    const destination = event.shiftKey ? controls.at(-1) : controls[0];
    const boundary = event.shiftKey ? controls[0] : controls.at(-1);
    if (
      destination &&
      (event.target === boundary || (event.shiftKey && event.target === titleRef.current))
    ) {
      event.preventDefault();
      destination.focus();
    }
  }

  async function play(item: SpotifyPlaylist, deviceId: string) {
    setCommandFailure(null);
    const result = await runCommand({ action: "play_playlist", playlistId: item.id, deviceId });
    if (!dialogRef.current?.open || !result) return;
    if (result.ok) {
      close();
    } else {
      if (result.code === "spotify_target_unavailable" || result.code === "spotify_restricted") {
        setRejectedDevice(deviceId);
      }
      setCommandFailure(result);
    }
  }

  function chooseDevice(item: SpotifyPlaylist) {
    setCommandFailure(null);
    devices.load();
    setPlaylist(item);
  }

  async function choose(device: SpotifyConnectDevice) {
    if (!device.id || device.isRestricted || devices.pending || pendingCommand) return;
    if (playlist) {
      await play(playlist, device.id);
      return;
    }
    if (device.isActive) return;

    setCommandFailure(null);
    setTransferTarget(null);
    const result = await runCommand({ action: "transfer_playback", deviceId: device.id });
    if (!dialogRef.current?.open || !result) return;

    if (result.ok) {
      setTransferTarget(device.id);
      devices.load();
    } else {
      setCommandFailure(result);
    }
  }

  const query = viewingPlaylists ? playlists : devices;
  const choices = devices.data ?? [];
  const confirmed = choices.some((device) => device.id === transferTarget && device.isActive);
  const canChoose = choices.some(
    (device) => device.id && !device.isRestricted && (playlist !== null || !device.isActive),
  );
  const failure = lostAuthorization
    ? { code: lostAuthorization }
    : (query.failure ?? commandFailure);
  const blocked = needsActionOutsideList(failure?.code);
  const authorizationRevoked = failure?.code === "spotify_unauthorized";
  let listStatus = "";
  if (query.pending && !lostAuthorization) {
    listStatus = viewingPlaylists ? "Carregando playlists…" : "Carregando dispositivos…";
  } else if (
    !failure &&
    viewingPlaylists &&
    playlists.data?.items.length === 0 &&
    playlists.data.nextOffset === null
  ) {
    listStatus = "Nenhuma playlist encontrada.";
  } else if (!failure && !viewingPlaylists && devices.data && !canChoose) {
    listStatus = "Abra o Spotify em um aparelho disponível e atualize a lista.";
  }

  useEffect(() => {
    if (authorizationRevoked) onAuthorizationRevoked();
  }, [authorizationRevoked, onAuthorizationRevoked]);

  function refreshList() {
    setCommandFailure(null);
    query.load();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={containKeyboard}
      onTouchStart={(event) => event.stopPropagation()}
      onTouchMove={(event) => event.stopPropagation()}
      onTouchEnd={(event) => event.stopPropagation()}
      onTouchCancel={(event) => event.stopPropagation()}
      className="fixed inset-[var(--dialog-top)_var(--dialog-right)_var(--dialog-bottom)_var(--dialog-left)] m-auto max-h-[calc(100dvh-var(--dialog-top)-var(--dialog-bottom))] w-[min(32rem,calc(100dvw-var(--dialog-left)-var(--dialog-right)))] [--dialog-top:max(0.75rem,env(safe-area-inset-top))] [--dialog-right:max(0.75rem,env(safe-area-inset-right))] [--dialog-bottom:max(0.75rem,env(safe-area-inset-bottom))] [--dialog-left:max(0.75rem,env(safe-area-inset-left))] overflow-hidden rounded-v2-card border border-v2-border bg-v2-canvas p-0 text-v2-foreground backdrop:bg-black/60 open:flex open:flex-col"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-v2-border px-3 py-2 sm:px-4">
        <SpotifyLogo className="size-5 shrink-0" />
        <h2
          id={titleId}
          ref={titleRef}
          tabIndex={-1}
          className="mr-auto rounded-[2px] text-base font-semibold focus-visible:outline-none"
        >
          {viewingPlaylists ? "Playlists" : playlist ? "Escolher dispositivo" : "Dispositivos"}
        </h2>
        {playlist ? (
          <button
            type="button"
            className={controlClass}
            disabled={pendingCommand}
            onClick={() => {
              setPlaylist(null);
              setCommandFailure(null);
            }}
          >
            Voltar
          </button>
        ) : null}
        <button ref={closeRef} type="button" className={controlClass} onClick={close}>
          Fechar
        </button>
      </header>

      <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain p-3 sm:p-4">
        {playlist ? (
          <p className="text-sm [overflow-wrap:anywhere]">Tocar {playlist.name} em</p>
        ) : null}
        <p role="status" className={listStatus ? "text-sm" : "sr-only"}>
          {listStatus}
        </p>
        {failure ? (
          <FailureNotice
            failure={failure}
            retry={query.failure ? query.retry : undefined}
            transfer={kind === "devices"}
          />
        ) : null}
        {transferTarget ? (
          <p role="status" className="text-sm">
            {confirmed ? "Reprodução transferida." : "Aguardando confirmação do dispositivo."}
          </p>
        ) : null}
        {viewingPlaylists && playlists.data && !blocked ? (
          <>
            <ul aria-busy={playlists.pending} className="divide-y divide-v2-border">
              {playlists.data.items.map((item) => (
                <li key={item.id} className="flex min-h-12 items-center gap-2 py-0.5">
                  <a
                    className={`flex min-h-11 min-w-11 flex-1 items-center rounded-[2px] text-sm underline underline-offset-4 [overflow-wrap:anywhere] ${V2_FOCUS_CLASS}`}
                    href={`https://open.spotify.com/playlist/${item.id}`}
                    aria-label={`Abrir ${item.name} no Spotify`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {item.name}
                  </a>
                  <button
                    type="button"
                    className={actionClass}
                    disabled={pendingCommand || Boolean(commandFailure)}
                    aria-label={`Tocar ${item.name}`}
                    onClick={() =>
                      activeDeviceId && activeDeviceId !== rejectedDevice
                        ? void play(item, activeDeviceId)
                        : chooseDevice(item)
                    }
                  >
                    Tocar
                  </button>
                </li>
              ))}
            </ul>
            {playlists.data.nextOffset !== null && !playlists.failure ? (
              <button
                type="button"
                className={controlClass}
                disabled={playlists.pending}
                onClick={() => {
                  const next = playlists.data?.nextOffset;
                  if (next != null) playlists.load(next);
                }}
              >
                Carregar mais
              </button>
            ) : null}
            {commandFailure && !blocked ? (
              <button type="button" className={controlClass} onClick={refreshList}>
                Atualizar playlists
              </button>
            ) : null}
          </>
        ) : null}

        {!viewingPlaylists && devices.data && !blocked ? (
          <>
            <ul aria-busy={devices.pending} className="divide-y divide-v2-border">
              {choices.map((device, index) => (
                <li
                  key={device.id ?? index}
                  className="flex min-h-12 items-center justify-between gap-2 py-0.5"
                >
                  <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
                    {device.name}
                    {device.isActive ? (
                      <span className="ml-2 inline-flex items-center gap-1 font-semibold text-v2-accent">
                        <span aria-hidden="true" className="size-2 rounded-full bg-v2-accent" />
                        Ativo
                      </span>
                    ) : null}
                    {device.isRestricted || !device.id ? (
                      <span className="ml-2 text-v2-muted">Indisponível</span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className={actionClass}
                    disabled={
                      pendingCommand ||
                      devices.pending ||
                      Boolean(failure) ||
                      !device.id ||
                      device.isRestricted ||
                      (!playlist && device.isActive)
                    }
                    aria-label={
                      playlist ? `Tocar em ${device.name}` : `Transferir para ${device.name}`
                    }
                    onClick={() => void choose(device)}
                  >
                    {playlist ? "Tocar" : "Transferir"}
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className={controlClass}
              disabled={devices.pending || pendingCommand}
              onClick={refreshList}
            >
              Atualizar dispositivos
            </button>
          </>
        ) : null}
      </div>
    </dialog>
  );
}
