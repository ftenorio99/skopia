import { randomBytes } from "node:crypto";

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
  getSpotifyConfig,
  OFFICIAL_ACCOUNTS_URL,
  OFFICIAL_API_URL,
  validateExternalOrigin,
  validateRedirectUri,
} from "./config";
import {
  buildReturnUrl,
  isTrustedMutationRequest,
  isTrustedOAuthStartRequest,
  parseOAuthOriginParam,
} from "./origin";

describe("validação de origens, config e CSRF do Spotify", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    process.env.BETTER_AUTH_URL = "http://127.0.0.1:3001";
    process.env.SPOTIFY_CLIENT_ID = "cid";
    process.env.SPOTIFY_CLIENT_SECRET = "csec";
    process.env.SPOTIFY_REDIRECT_URI = "http://127.0.0.1:3001/api/spotify/auth/callback";
    process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  test("parseOAuthOriginParam assume panel quando ausente e rejeita valores inválidos", () => {
    expect(parseOAuthOriginParam(null)).toBe("panel");
    expect(parseOAuthOriginParam("panel")).toBe("panel");
    expect(parseOAuthOriginParam("settings")).toBe("settings");
    expect(parseOAuthOriginParam("")).toBeNull();
    expect(parseOAuthOriginParam("https://evil.example")).toBeNull();
    expect(parseOAuthOriginParam("//evil.example")).toBeNull();
  });

  test("buildReturnUrl gera apenas destinos internos enumerados", () => {
    expect(buildReturnUrl("panel", "connected")).toBe("/?panel=spotify&spotify=connected");
    expect(buildReturnUrl("settings", "cancelled")).toBe("/settings?spotify=cancelled");
  });

  test("isTrustedMutationRequest valida Origin/Referer contra BETTER_AUTH_URL", () => {
    const good = new Request("http://127.0.0.1:3001/api/spotify/player/command", {
      method: "POST",
      headers: { origin: "http://127.0.0.1:3001", "sec-fetch-site": "same-origin" },
    });
    expect(isTrustedMutationRequest(good)).toBe(true);

    const evilOrigin = new Request("http://127.0.0.1:3001/api/spotify/player/command", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(isTrustedMutationRequest(evilOrigin)).toBe(false);

    const crossSite = new Request("http://127.0.0.1:3001/api/spotify/auth", {
      method: "DELETE",
      headers: { origin: "http://127.0.0.1:3001", "sec-fetch-site": "cross-site" },
    });
    expect(isTrustedMutationRequest(crossSite)).toBe(false);

    const noHeaders = new Request("http://127.0.0.1:3001/api/spotify/auth", { method: "DELETE" });
    expect(isTrustedMutationRequest(noHeaders)).toBe(false);
  });

  test("isTrustedOAuthStartRequest bloqueia cross-site e referer estranho em same-origin", () => {
    const crossSite = new Request("http://127.0.0.1:3001/api/spotify/auth/start", {
      headers: { "sec-fetch-site": "cross-site" },
    });
    expect(isTrustedOAuthStartRequest(crossSite)).toBe(false);

    const sameOriginBadRef = new Request("http://127.0.0.1:3001/api/spotify/auth/start", {
      headers: { "sec-fetch-site": "same-origin", referer: "https://evil.example/x" },
    });
    expect(isTrustedOAuthStartRequest(sameOriginBadRef)).toBe(false);

    const directNav = new Request("http://127.0.0.1:3001/api/spotify/auth/start", {
      headers: { "sec-fetch-site": "none" },
    });
    expect(isTrustedOAuthStartRequest(directNav)).toBe(true);
  });

  test("origens externas são restritas em produção real e liberadas só com SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS=1", () => {
    vi.stubEnv("NODE_ENV", "production");
    delete process.env.SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS;

    expect(validateExternalOrigin(undefined, OFFICIAL_ACCOUNTS_URL)).toBe(OFFICIAL_ACCOUNTS_URL);
    expect(validateExternalOrigin("http://127.0.0.1:3104", OFFICIAL_API_URL)).toBeNull();
    expect(validateExternalOrigin("https://evil.example", OFFICIAL_API_URL)).toBeNull();
    expect(validateRedirectUri("http://127.0.0.1:3001/api/spotify/auth/callback")).toBeNull();
    expect(validateRedirectUri("https://skopia.example/api/spotify/auth/callback")).toBe(
      "https://skopia.example/api/spotify/auth/callback",
    );

    process.env.SPOTIFY_ALLOW_UNSAFE_LOCAL_URLS = "1";
    expect(validateExternalOrigin("http://127.0.0.1:3104", OFFICIAL_API_URL)).toBe(
      "http://127.0.0.1:3104",
    );
    expect(validateExternalOrigin("https://evil.example", OFFICIAL_API_URL)).toBeNull();
  });

  test("rejeita URLs com credenciais embutidas, query, fragmento e localhost", () => {
    expect(
      validateExternalOrigin("https://user:pass@accounts.spotify.com", OFFICIAL_ACCOUNTS_URL),
    ).toBeNull();
    expect(validateExternalOrigin("http://127.0.0.1:3104/?x=1", OFFICIAL_API_URL)).toBeNull();
    expect(validateExternalOrigin("http://127.0.0.1:3104/#frag", OFFICIAL_API_URL)).toBeNull();
    expect(validateRedirectUri("http://localhost:3001/api/spotify/auth/callback")).toBeNull();
    expect(validateRedirectUri("https://skopia.example/callback#frag")).toBeNull();
    expect(validateRedirectUri("https://skopia.example/callback?a=1")).toBeNull();
  });

  test("getSpotifyConfig retorna null quando chave ou variáveis faltam", () => {
    expect(getSpotifyConfig()).not.toBeNull();
    process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY = "invalida";
    expect(getSpotifyConfig()).toBeNull();
  });
});
