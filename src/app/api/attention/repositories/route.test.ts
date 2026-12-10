// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { attentionThrottle } from "@/lib/attention/throttle";
import { requireSession, type Session } from "@/lib/auth/session";
import { GitHubError } from "@/lib/github/errors";
import { getTokenRepositories } from "@/lib/github/repositories-query";

import { GET } from "./route";

vi.mock("@/lib/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/lib/github/repositories-query", () => ({ getTokenRepositories: vi.fn() }));

const T0 = Date.UTC(2026, 11, 10, 12, 0, 0);
const LIST = {
  repos: [{ fullName: "ftenorio99/skopia", private: true, archived: false, pushedAt: null }],
  truncated: false,
};
const request = () => new Request("http://localhost/api/attention/repositories");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  attentionThrottle.reset();
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ user: { id: "user-1" } } as Session);
  vi.mocked(getTokenRepositories).mockReset().mockResolvedValue(LIST);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("GET /api/attention/repositories (CA7)", () => {
  it("sem sessão responde 401 sem chamar o GitHub", async () => {
    vi.mocked(requireSession).mockRejectedValue(new Error("Não autenticado"));
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
    expect(getTokenRepositories).not.toHaveBeenCalled();
  });

  it("devolve só nomes e selos, no-store, com o signal da requisição", async () => {
    const req = request();
    const response = await GET(req);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(LIST);
    expect(getTokenRepositories).toHaveBeenCalledWith({ signal: req.signal });
  });

  it.each([
    ["not_configured", 503, "github_not_configured"],
    ["unauthorized", 403, "github_unauthorized"],
    ["unavailable", 502, "github_unavailable"],
    ["invalid_response", 502, "github_invalid_response"],
  ] as const)("%s vira %i %s", async (code, status, error) => {
    vi.mocked(getTokenRepositories).mockRejectedValue(new GitHubError(code));
    const response = await GET(request());
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
  });

  it("limite: 429 com Retry-After e a espera guardada, sem nova chamada", async () => {
    vi.mocked(getTokenRepositories).mockRejectedValue(
      new GitHubError("rate_limited", { retryAfterSeconds: 30 }),
    );
    const limited = await GET(request());
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe("30");
    expect(await limited.json()).toEqual({ error: "github_rate_limited", retryAfterSeconds: 30 });

    vi.mocked(getTokenRepositories).mockClear();
    const blocked = await GET(request());
    expect(blocked.status).toBe(429);
    expect(getTokenRepositories).not.toHaveBeenCalled();
  });

  it("erro desconhecido vira 500 internal", async () => {
    vi.mocked(getTokenRepositories).mockRejectedValue(new Error("x"));
    const response = await GET(request());
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "internal" });
  });
});
