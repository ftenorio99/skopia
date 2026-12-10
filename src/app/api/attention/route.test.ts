// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getAttentionSnapshot } from "@/lib/attention/snapshot";
import { attentionThrottle } from "@/lib/attention/throttle";
import type { AttentionSnapshot } from "@/lib/attention/types";
import { requireSession, type Session } from "@/lib/auth/session";
import { GitHubError, type GitHubErrorCode } from "@/lib/github/errors";
import { getUserPreferences } from "@/lib/preferences/store";

import { GET } from "./route";

vi.mock("@/lib/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/lib/preferences/store", () => ({ getUserPreferences: vi.fn() }));
vi.mock("@/lib/attention/snapshot", () => ({ getAttentionSnapshot: vi.fn() }));

const T0 = Date.UTC(2026, 11, 10, 12, 0, 0);
const REPOS = ["ftenorio99/skopia", "dono/app"];

function snapshot(remaining = 4000): AttentionSnapshot {
  return {
    fetchedAt: new Date(T0).toISOString(),
    viewer: "eu",
    repos: [],
    items: [],
    rateLimit: { remaining, resetAt: new Date(T0 + 30 * 60_000).toISOString() },
  };
}

const request = () => new Request("http://localhost/api/attention");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  attentionThrottle.reset();
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ user: { id: "user-1" } } as Session);
  vi.mocked(getUserPreferences).mockReset().mockResolvedValue({
    theme: null,
    accent: null,
    panels: null,
    attentionRepos: REPOS,
  });
  vi.mocked(getAttentionSnapshot).mockReset().mockResolvedValue(snapshot());
});

afterEach(() => {
  vi.useRealTimers();
});

describe("GET /api/attention (CA5)", () => {
  it("sem sessão responde 401 unauthorized", async () => {
    vi.mocked(requireSession).mockRejectedValue(new Error("Não autenticado"));
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(getAttentionSnapshot).not.toHaveBeenCalled();
  });

  it("sem repositórios responde o retrato vazio sem chamar o GitHub", async () => {
    vi.mocked(getUserPreferences).mockResolvedValue(undefined);
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      fetchedAt: new Date(T0).toISOString(),
      viewer: null,
      repos: [],
      items: [],
      rateLimit: null,
    });
    expect(getAttentionSnapshot).not.toHaveBeenCalled();
  });

  it("responde o retrato dos repositórios salvos com o signal da requisição", async () => {
    const req = request();
    const response = await GET(req);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(snapshot());
    expect(getAttentionSnapshot).toHaveBeenCalledWith(REPOS, { signal: req.signal });
  });

  it.each<[GitHubErrorCode, number, string]>([
    ["unauthorized", 403, "github_unauthorized"],
    ["not_configured", 503, "github_not_configured"],
    ["unavailable", 502, "github_unavailable"],
    ["invalid_response", 502, "github_invalid_response"],
    ["invalid_request", 500, "internal"],
  ])("%s → %i %s", async (code, status, error) => {
    vi.mocked(getAttentionSnapshot).mockRejectedValue(new GitHubError(code));
    const response = await GET(request());
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("erro inesperado → 500 internal", async () => {
    vi.mocked(getAttentionSnapshot).mockRejectedValue(new Error("boom"));
    const response = await GET(request());
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "internal" });
  });
});

describe("GET /api/attention: limite do GitHub", () => {
  it("guarda a espera do 429 e não chama o GitHub antes dela (CA6)", async () => {
    vi.mocked(getAttentionSnapshot).mockRejectedValueOnce(
      new GitHubError("rate_limited", { retryAfterSeconds: 60 }),
    );
    const first = await GET(request());
    expect(first.status).toBe(429);
    expect(first.headers.get("Retry-After")).toBe("60");
    expect(await first.json()).toEqual({ error: "github_rate_limited", retryAfterSeconds: 60 });

    vi.setSystemTime(T0 + 59_000);
    const blocked = await GET(request());
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBe("1");
    expect(getAttentionSnapshot).toHaveBeenCalledTimes(1);

    vi.setSystemTime(T0 + 60_000);
    const after = await GET(request());
    expect(after.status).toBe(200);
    expect(getAttentionSnapshot).toHaveBeenCalledTimes(2);
  });

  it("com menos de 100 de limite, devolve o último retrato com throttled (CA7)", async () => {
    vi.mocked(getAttentionSnapshot).mockResolvedValue(snapshot(50));
    await GET(request());
    const cached = await GET(request());
    expect(await cached.json()).toEqual({ ...snapshot(50), throttled: true });
    expect(getAttentionSnapshot).toHaveBeenCalledTimes(1);
  });
});
