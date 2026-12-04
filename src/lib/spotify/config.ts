import "server-only";

import { parseEncryptionKey } from "./crypto";

export const OFFICIAL_ACCOUNTS_URL = "https://accounts.spotify.com";
export const OFFICIAL_API_URL = "https://api.spotify.com";

export type SpotifyConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  encryptionKey: Buffer;
  accountsUrl: string;
  apiUrl: string;
};

function hasEmbeddedCredentialsOrExtra(url: URL): boolean {
  return Boolean(url.username || url.password || url.search || url.hash);
}

function isLoopbackHost(hostname: string): boolean {
  return hostname === "127.0.0.1" || hostname === "[::1]" || hostname === "::1";
}

function isUnsafeLocalAllowed(): boolean {
  return process.env.SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS === "1";
}

function isProductionEnv(): boolean {
  return process.env.NODE_ENV === "production";
}

// Valida SPOTIFY_ACCOUNTS_URL e SPOTIFY_API_URL: em produção, apenas origens oficiais;
// fora de produção (ou com SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS=1 em E2E), aceita loopback HTTP.
export function validateExternalOrigin(
  raw: string | undefined,
  officialOrigin: string,
): string | null {
  const value = raw?.trim();
  if (!value) return officialOrigin;

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }

  if (hasEmbeddedCredentialsOrExtra(parsed)) return null;
  if (parsed.pathname !== "/" && parsed.pathname !== "") return null;

  const origin = parsed.origin;
  if (origin === officialOrigin) return origin;

  // Em produção real, nunca aceita origem diferente da oficial.
  if (isProductionEnv() && !isUnsafeLocalAllowed()) return null;

  // Fora de produção (ou E2E controlado), aceita apenas loopback HTTP explícito.
  if (
    (!isProductionEnv() || isUnsafeLocalAllowed()) &&
    parsed.protocol === "http:" &&
    isLoopbackHost(parsed.hostname)
  ) {
    return origin;
  }

  return null;
}

// Valida SPOTIFY_REDIRECT_URI: HTTPS em produção; HTTPS ou loopback HTTP (sem localhost) em dev/E2E.
export function validateRedirectUri(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }

  if (hasEmbeddedCredentialsOrExtra(parsed)) return null;

  if (parsed.protocol === "https:") {
    return parsed.toString();
  }

  if (isProductionEnv() && !isUnsafeLocalAllowed()) return null;

  // Spotify proíbe `localhost` em Redirect URIs: exige IP de loopback explícito.
  if (parsed.protocol === "http:" && isLoopbackHost(parsed.hostname)) {
    return parsed.toString();
  }

  return null;
}

export function getTrustedAppOrigin(): string | null {
  const raw = process.env.BETTER_AUTH_URL?.trim();
  if (!raw) return null;

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }

  if (hasEmbeddedCredentialsOrExtra(parsed)) return null;
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  return parsed.origin;
}

// Lê e valida toda a configuração Spotify de forma preguiçosa (ADR 0006).
export function getSpotifyConfig(): SpotifyConfig | null {
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim();
  const redirectUri = validateRedirectUri(process.env.SPOTIFY_REDIRECT_URI);
  const encryptionKey = parseEncryptionKey(process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY);
  const accountsUrl = validateExternalOrigin(
    process.env.SPOTIFY_ACCOUNTS_URL,
    OFFICIAL_ACCOUNTS_URL,
  );
  const apiUrl = validateExternalOrigin(process.env.SPOTIFY_API_URL, OFFICIAL_API_URL);

  if (!clientId || !clientSecret || !redirectUri || !encryptionKey || !accountsUrl || !apiUrl) {
    return null;
  }

  return {
    clientId,
    clientSecret,
    redirectUri,
    encryptionKey,
    accountsUrl,
    apiUrl,
  };
}
