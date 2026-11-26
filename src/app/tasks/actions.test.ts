// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { requireSession } from "@/lib/auth/session";
import { getKairoClient } from "@/lib/kairo/client";
import { KairoError } from "@/lib/kairo/errors";

import { completeTaskAction } from "./actions";

vi.mock("@/lib/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/lib/kairo/client", () => ({ getKairoClient: vi.fn() }));

const completeTask = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireSession).mockResolvedValue({ user: { id: "u-1" } } as never);
  vi.mocked(getKairoClient).mockReturnValue({ completeTask } as never);
  completeTask.mockResolvedValue({ data: { id: "t-1" }, next: null, syncedAt: "x" });
});

describe("completeTaskAction (SPEC-16, CA6)", () => {
  it("CA6: sem sessão, rejeita sem chamar o kairo", async () => {
    vi.mocked(requireSession).mockRejectedValue(new Error("sem sessão"));

    await expect(completeTaskAction({ id: "t-1", dueDate: null })).rejects.toThrow("sem sessão");
    expect(getKairoClient).not.toHaveBeenCalled();
    expect(completeTask).not.toHaveBeenCalled();
  });

  it("CA6: com sessão, conclui e devolve só o status", async () => {
    const result = await completeTaskAction({ id: "t-1", dueDate: "2026-11-25" });

    expect(requireSession).toHaveBeenCalledTimes(1);
    expect(completeTask).toHaveBeenCalledWith("t-1", { dueDate: "2026-11-25" });
    expect(result).toEqual({ status: "completed" });
  });

  it("CA6: argumentos fora do formato dão invalid_request sem chamar o kairo", async () => {
    const bad: unknown[] = [
      null,
      "t-1",
      { id: 42, dueDate: null },
      { id: "t-1", dueDate: 20261125 },
      { id: "t-1" },
    ];
    for (const input of bad) {
      const result = await completeTaskAction(input as never);
      expect(result).toEqual({ status: "error", code: "invalid_request", retryAfterSeconds: null });
    }
    expect(completeTask).not.toHaveBeenCalled();
  });

  it("CA6: devolve o código do KairoError, com retryAfterSeconds", async () => {
    completeTask.mockRejectedValue(new KairoError("rate_limited", { retryAfterSeconds: 30 }));

    expect(await completeTaskAction({ id: "t-1", dueDate: null })).toEqual({
      status: "error",
      code: "rate_limited",
      retryAfterSeconds: 30,
    });

    completeTask.mockRejectedValue(new KairoError("forbidden", { status: 403 }));
    expect(await completeTaskAction({ id: "t-1", dueDate: null })).toEqual({
      status: "error",
      code: "forbidden",
      retryAfterSeconds: null,
    });
  });

  it("CA6: erro que não é KairoError dá unknown", async () => {
    completeTask.mockRejectedValue(new TypeError("bug"));

    expect(await completeTaskAction({ id: "t-1", dueDate: null })).toEqual({
      status: "error",
      code: "unknown",
      retryAfterSeconds: null,
    });
  });

  it("CA6: falha de configuração (sem KairoError no cliente) também vira erro, sem lançar", async () => {
    vi.mocked(getKairoClient).mockImplementation(() => {
      throw new KairoError("not_configured");
    });

    expect(await completeTaskAction({ id: "t-1", dueDate: null })).toEqual({
      status: "error",
      code: "not_configured",
      retryAfterSeconds: null,
    });
  });
});
