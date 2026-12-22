// Acesso dos testes E2E ao Spotify falso (e2e/fake-spotify.ts), sem rede externa.

import { expect, type Locator, type Page } from "@playwright/test";

export const SPOTIFY_PORT = 3104;
export const SPOTIFY_URL = `http://127.0.0.1:${SPOTIFY_PORT}`;
export const SPOTIFY_CLIENT_ID = "fake-spotify-client-id";
export const SPOTIFY_CLIENT_SECRET = "fake-spotify-client-secret";
// Chave fixa de 32 bytes apenas para o servidor E2E local.
export const SPOTIFY_TEST_ENCRYPTION_KEY = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";

export const LEGACY_SPOTIFY_SCOPES = "user-read-playback-state user-modify-playback-state";

export type FakeSpotifyDevice = { id: string | null; name: string; is_restricted: boolean };
export type FakePlaylistPage = {
  status?: number;
  items?: { id: string; name: string }[];
  next?: string | null;
};

export type FakeSpotifyState = {
  tokenScope?: string | null;
  playlists?: Record<number, FakePlaylistPage>;
  devices?: FakeSpotifyDevice[];
  devicesStatus?: number;
  activeDeviceId?: string;
  delayActiveDevice?: boolean;
  authorizeOutcome?: "allow" | "deny";
  tokenStatus?: number;
  tokenError?: string;
  playerStatus?: number;
  retryAfter?: string;
  isPlaying?: boolean;
  volumePercent?: number | null;
  supportsVolume?: boolean;
  shuffleState?: boolean;
  repeatState?: "off" | "track" | "context";
  commandStatus?: number;
  commandError?: string;
  // Faixa tocando (SPEC-66): título, artistas e capa (`albumArt: false` = sem capa), para os
  // piores casos.
  trackName?: string;
  artistNames?: string[];
  albumArt?: boolean;
};

export type FakeSpotifyCall = {
  method: string;
  path: string;
  query: string;
  body?: unknown;
};

async function control(path: string, init?: RequestInit) {
  const response = await fetch(`${SPOTIFY_URL}/__control/${path}`, init);
  if (!response.ok) throw new Error(`spotify falso: ${path} respondeu ${response.status}`);
  return response;
}

// Clica no link que inicia o OAuth pelo painel e espera o retorno. O painel tira
// `spotify=connected` da URL logo depois de mostrar o aviso, então o retorno é conferido no
// `Location` do callback, e não na URL.
export async function connectThroughOAuth(page: Page, link: Locator) {
  const callback = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/spotify/auth/callback",
  );
  const loaded = page.waitForEvent("load");
  await link.click();
  expect((await callback).headers()["location"]).toContain("/?panel=spotify&spotify=connected");
  await loaded;
  await expect(page).not.toHaveURL(/spotify=/);
}

export async function setFakeSpotifyState(state: FakeSpotifyState) {
  await control("state", { method: "POST", body: JSON.stringify(state) });
}

export async function fakeSpotifyCalls(): Promise<FakeSpotifyCall[]> {
  return (await control("calls")).json() as Promise<FakeSpotifyCall[]>;
}

export async function resetFakeSpotify() {
  await control("reset", { method: "POST" });
}

export async function holdFakeSpotify(path: string) {
  await control("hold", { method: "POST", body: JSON.stringify({ path }) });
}

export async function releaseFakeSpotify(path: string) {
  await control("release", { method: "POST", body: JSON.stringify({ path }) });
}
