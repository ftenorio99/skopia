// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({ getSession: vi.fn() }));

import { config, decide } from "./proxy";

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

describe("config.matcher", () => {
  // O Next aplica o matcher ao caminho inteiro, como um regex ancorado.
  const matcher = new RegExp(`^${config.matcher[0]}$`);

  it.each(["/", "/login", "/api/x", "/api/healthz", "/api/authx"])(
    "passa %s pelo proxy",
    (path) => {
      expect(matcher.test(path)).toBe(true);
    },
  );

  it.each([
    "/api/health",
    "/api/auth/sign-in/email",
    "/api/auth",
    "/_next/static/a.js",
    "/_next/image",
    "/favicon.ico",
  ])("deixa %s fora do proxy", (path) => {
    expect(matcher.test(path)).toBe(false);
  });
});
