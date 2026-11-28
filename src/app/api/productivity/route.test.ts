// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { requireSession, type Session } from "@/lib/auth/session";
import { readProductivity, runProductivityAction } from "@/lib/productivity/store";
import type { ProductivityResponse } from "@/lib/productivity/types";

import { GET, POST } from "./route";

vi.mock("@/lib/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/lib/productivity/store", () => ({
  readProductivity: vi.fn(),
  runProductivityAction: vi.fn(),
}));

const BODY: ProductivityResponse = {
  pomodoro: {
    mode: "focus",
    status: "idle",
    durationMs: 1_500_000,
    endsAt: null,
    remainingMs: null,
    completedFocus: 0,
  },
  timer: { status: "idle", durationMs: 300_000, endsAt: null, remainingMs: null },
  durations: { focus: 25, shortBreak: 5, longBreak: 15 },
  serverNow: "2026-11-27T12:00:00.000Z",
};

function post(body: string, contentType: string | null = "application/json") {
  const init: RequestInit = { method: "POST", body };
  if (contentType) init.headers = { "Content-Type": contentType };
  return new Request("http://localhost/api/productivity", init);
}

beforeEach(() => {
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ user: { id: "user-1" } } as Session);
  vi.mocked(readProductivity).mockReset().mockResolvedValue(BODY);
  vi.mocked(runProductivityAction).mockReset().mockResolvedValue(BODY);
});

describe("GET /api/productivity", () => {
  it("com sessão devolve o estado do usuário da sessão, sem cache (CA9)", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(BODY);
    expect(readProductivity).toHaveBeenCalledWith("user-1");
  });

  it("sem sessão responde 401 sem tocar no banco (CA27)", async () => {
    vi.mocked(requireSession).mockRejectedValue(new Error("Não autenticado"));
    const response = await GET();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
    expect(readProductivity).not.toHaveBeenCalled();
  });

  it("falha do banco responde 500 com o código só", async () => {
    vi.mocked(readProductivity).mockRejectedValue(new Error("connection refused: segredo"));
    const response = await GET();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "internal" });
  });
});

describe("POST /api/productivity", () => {
  it("aplica a ação no usuário da sessão e devolve o estado novo", async () => {
    const response = await POST(post(JSON.stringify({ kind: "timer", action: "start" })));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(BODY);
    expect(runProductivityAction).toHaveBeenCalledWith("user-1", {
      kind: "timer",
      action: "start",
    });
  });

  it("aceita Content-Type com charset", async () => {
    const body = JSON.stringify({ kind: "pomodoro", action: "pause" });
    const response = await POST(post(body, "application/json; charset=utf-8"));
    expect(response.status).toBe(200);
  });

  it("sem sessão responde 401 sem tocar no banco (CA27)", async () => {
    vi.mocked(requireSession).mockRejectedValue(new Error("Não autenticado"));
    const response = await POST(post(JSON.stringify({ kind: "timer", action: "start" })));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
    expect(runProductivityAction).not.toHaveBeenCalled();
  });

  it.each<[string, Request]>([
    ["corpo que não é JSON", post("start")],
    [
      "Content-Type text/plain",
      post(JSON.stringify({ kind: "timer", action: "start" }), "text/plain"),
    ],
    ["sem Content-Type", post(JSON.stringify({ kind: "timer", action: "start" }), null)],
    ["kind desconhecido", post(JSON.stringify({ kind: "stopwatch", action: "start" }))],
    ["action desconhecida", post(JSON.stringify({ kind: "timer", action: "skip" }))],
    [
      "mode <script>",
      post(JSON.stringify({ kind: "pomodoro", action: "select-mode", mode: "<script>" })),
    ],
    ...[0, 7, 31, "10"].map(
      (minutes) =>
        [
          `minutes ${JSON.stringify(minutes)}`,
          post(JSON.stringify({ kind: "timer", action: "select-duration", minutes })),
        ] as [string, Request],
    ),
    ["userId no corpo", post(JSON.stringify({ kind: "timer", action: "start", userId: "outro" }))],
    [
      "corpo acima de 1 KB",
      post(JSON.stringify({ kind: "timer", action: "start", pad: "x".repeat(1100) })),
    ],
    ["corpo de 1 KB com espaços", post(`${" ".repeat(1020)}{"kind":"timer","action":"start"}`)],
  ])("%s responde 400 sem alterar a tabela (CA25)", async (_name, request) => {
    const response = await POST(request);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_request" });
    expect(runProductivityAction).not.toHaveBeenCalled();
  });

  it("falha do banco responde 500", async () => {
    vi.mocked(runProductivityAction).mockRejectedValue(new Error("deadlock"));
    const response = await POST(post(JSON.stringify({ kind: "timer", action: "start" })));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "internal" });
  });
});
