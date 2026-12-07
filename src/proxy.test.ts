// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({ getSession: vi.fn() }));

import { getSession } from "@/lib/auth/session";

import { config, decide, proxy } from "./proxy";

describe("decide", () => {
  it("sem sessão, manda as páginas para /login e responde 401 na API", () => {
    expect(decide("/", false)).toEqual({ action: "redirect", to: "/login" });
    expect(decide("/qualquer", false)).toEqual({ action: "redirect", to: "/login" });
    expect(decide("/api/x", false)).toEqual({ action: "unauthorized" });
    expect(decide("/api/spotify/player", false)).toEqual({ action: "unauthorized" });
    expect(decide("/api/spotify/auth/start", false)).toEqual({
      action: "redirect",
      to: "/login",
    });
    expect(decide("/api/spotify/auth/callback", false)).toEqual({
      action: "redirect",
      to: "/login",
    });
  });

  it("com sessão, deixa as páginas e a API seguirem", () => {
    expect(decide("/", true)).toEqual({ action: "next" });
    expect(decide("/api/x", true)).toEqual({ action: "next" });
  });

  it("abre /login sem sessão e manda para / quem já entrou", () => {
    expect(decide("/login", false)).toEqual({ action: "next" });
    expect(decide("/login", true)).toEqual({ action: "redirect", to: "/" });
  });
});

describe("POST /login (envio nativo do formulário)", () => {
  const getSessionMock = vi.mocked(getSession);

  beforeEach(() => {
    getSessionMock.mockReset();
  });

  // Com sessão, o redirecionamento 307 reenviaria o corpo para / (SPEC-59).
  it.each([
    ["sem sessão", null],
    ["com sessão", {} as Awaited<ReturnType<typeof getSession>>],
  ])("%s, responde 303 para /login sem ler o corpo", async (_label, session) => {
    getSessionMock.mockResolvedValue(session);
    const request = new NextRequest("https://skopia.exemplo.com/login?x=1", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "email=eu%40exemplo.com&password=senha-ficticia",
    });

    const response = await proxy(request);

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://skopia.exemplo.com/login");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(getSessionMock).not.toHaveBeenCalled();
    expect(request.bodyUsed).toBe(false);
  });
});

describe("config.matcher", () => {
  // O Next aplica o matcher ao caminho inteiro, como um regex ancorado.
  const matcher = new RegExp(`^${config.matcher[0]}$`);

  it.each([
    "/",
    "/login",
    "/settings",
    "/api/x",
    "/api/healthz",
    "/api/authx",
    "/manifest.webmanifest/extra",
    "/manifest.webmanifest.bak",
    "/icons",
    "/icons/",
    "/icons/outro.png",
    "/icons/icon-192.png/extra",
    "/icons/../settings",
    "/icons-privado",
    "/api/icons/icon-192.png",
    "/favicon.ico/x",
    "/_next/static-fake",
  ])("passa %s pelo proxy", (path) => {
    expect(matcher.test(path)).toBe(true);
  });

  it.each([
    "/api/health",
    "/api/auth/sign-in/email",
    "/api/auth",
    "/_next/static/a.js",
    "/_next/image",
    "/favicon.ico",
    "/manifest.webmanifest",
    "/icons/icon-192.png",
    "/icons/icon-512.png",
    "/icons/icon-maskable-512.png",
    "/icons/apple-touch-icon.png",
    "/icons/icon.svg",
  ])("deixa %s fora do proxy", (path) => {
    expect(matcher.test(path)).toBe(false);
  });
});
