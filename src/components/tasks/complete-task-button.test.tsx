import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CompleteTaskResult } from "@/app/tasks/actions";

import { CompleteTaskButton } from "./complete-task-button";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const DONE: CompleteTaskResult = { status: "completed" };

function error(
  code: Extract<CompleteTaskResult, { status: "error" }>["code"],
  retryAfterSeconds: number | null = null,
): CompleteTaskResult {
  return { status: "error", code, retryAfterSeconds };
}

function setup(action: ReturnType<typeof vi.fn>, onCompleted = vi.fn()) {
  render(
    <CompleteTaskButton
      task={{ id: "t-1", dueDate: "2026-11-25" }}
      onCompleted={onCompleted}
      action={action as never}
    />,
  );
  return { onCompleted, button: () => screen.getByRole("button") };
}

describe("CompleteTaskButton (SPEC-16, CA7 a CA10)", () => {
  it("CA7: o primeiro toque só marca a intenção; o segundo chama a ação com id e data", async () => {
    const action = vi.fn().mockResolvedValue(DONE);
    const { button, onCompleted } = setup(action);

    fireEvent.click(button());
    expect(button().textContent).toBe("Confirmar");
    expect(action).not.toHaveBeenCalled();

    fireEvent.click(button());
    expect(action).toHaveBeenCalledTimes(1);
    expect(action).toHaveBeenCalledWith({ id: "t-1", dueDate: "2026-11-25" });
    await waitFor(() => expect(onCompleted).toHaveBeenCalledTimes(1));
  });

  it("CA7: tarefa sem data chama a ação com dueDate null", async () => {
    const action = vi.fn().mockResolvedValue(DONE);
    render(
      <CompleteTaskButton
        task={{ id: "t-2", dueDate: null }}
        onCompleted={vi.fn()}
        action={action as never}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Concluir" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));

    expect(action).toHaveBeenCalledWith({ id: "t-2", dueDate: null });
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
  });

  it("CA8: a confirmação dura 4 s do primeiro toque e depois volta a Concluir, sem chamar a ação", () => {
    vi.useFakeTimers();
    const action = vi.fn().mockResolvedValue(DONE);
    const { button } = setup(action);

    fireEvent.click(button());
    act(() => vi.advanceTimersByTime(3999));
    expect(button().textContent).toBe("Confirmar");

    act(() => vi.advanceTimersByTime(1));
    expect(button().textContent).toBe("Concluir");

    fireEvent.click(button());
    expect(button().textContent).toBe("Confirmar");
    expect(action).not.toHaveBeenCalled();
  });

  it("CA9: durante a chamada, mostra Concluindo… desabilitado e ignora cliques; onCompleted roda uma vez", async () => {
    let finish: (result: CompleteTaskResult) => void = () => {};
    const action = vi.fn(() => new Promise<CompleteTaskResult>((resolve) => (finish = resolve)));
    const { button, onCompleted } = setup(action);

    fireEvent.click(button());
    fireEvent.click(button());
    fireEvent.click(button());
    expect(action).toHaveBeenCalledTimes(1);
    expect(button().textContent).toBe("Concluindo…");
    expect((button() as HTMLButtonElement).disabled).toBe(true);

    await act(async () => finish(DONE));
    await waitFor(() => expect(onCompleted).toHaveBeenCalledTimes(1));
    expect(action).toHaveBeenCalledTimes(1);
  });

  it.each([
    [error("not_found"), "Esta tarefa mudou no kairo. A lista foi atualizada."],
    [error("forbidden"), "O token do kairo não tem a permissão “leitura e conclusão”."],
    [error("unauthorized"), "O kairo recusou o token."],
    [error("rate_limited", 30), "Limite de chamadas do kairo. Tente de novo em 30 s."],
    [error("rate_limited"), "Limite de chamadas do kairo. Tente de novo em instantes."],
    [error("unavailable"), "O kairo não respondeu. Tente de novo."],
    [error("not_configured"), "O kairo não está configurado no servidor."],
    [error("invalid_request"), "Não foi possível concluir a tarefa."],
    [error("invalid_response"), "Não foi possível concluir a tarefa."],
    [error("unknown"), "Não foi possível concluir a tarefa."],
  ])("CA10: falha %j mostra o texto exato e volta a Concluir", async (result, message) => {
    const action = vi.fn().mockResolvedValue(result);
    const onCompleted = vi.fn();
    const { button } = setup(action, onCompleted);

    fireEvent.click(button());
    fireEvent.click(button());

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(message);
    expect(button().textContent).toBe("Concluir");
    expect(onCompleted).toHaveBeenCalledTimes(
      result.status === "error" && result.code === "not_found" ? 1 : 0,
    );
  });

  it("CA10: a ação que rejeita mostra a mensagem genérica", async () => {
    const action = vi.fn().mockRejectedValue(new Error("falha de rede"));
    const { button, onCompleted } = setup(action);

    fireEvent.click(button());
    fireEvent.click(button());

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Não foi possível concluir a tarefa.",
    );
    expect(onCompleted).not.toHaveBeenCalled();
  });

  it("CA10: o alerta some no próximo toque em Concluir", async () => {
    const action = vi.fn().mockResolvedValue(error("unavailable"));
    const { button } = setup(action);

    fireEvent.click(button());
    fireEvent.click(button());
    await screen.findByRole("alert");

    fireEvent.click(button());
    expect(screen.queryByRole("alert")).toBeNull();
    expect(button().textContent).toBe("Confirmar");
  });
});
