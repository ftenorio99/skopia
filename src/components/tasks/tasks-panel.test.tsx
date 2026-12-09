import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { completeTaskAction } from "@/app/tasks/actions";
import { useSource } from "@/components/runtime/use-source";
import type { SourceSnapshot, SourceState } from "@/lib/runtime/runtime";
import { TasksFetchError, TasksUnauthorizedError } from "@/lib/tasks/fetch-tasks";
import type { TaskItem, TasksResponse } from "@/lib/tasks/types";

import { TaskList } from "./task-list";
import { TasksPanel } from "./tasks-panel";

vi.mock("@/components/runtime/use-source", () => ({ useSource: vi.fn() }));
vi.mock("@/app/tasks/actions", () => ({ completeTaskAction: vi.fn() }));

const NOW = new Date("2026-11-26T15:00:00Z");
const refresh = vi.fn();

function task(id: string, fields: Partial<TaskItem> = {}): TaskItem {
  return {
    id,
    title: id,
    dueDate: null,
    dueTime: null,
    listName: null,
    repeat: null,
    completedAt: null,
    createdAt: "2026-11-01T12:00:00Z",
    ...fields,
  };
}

// `total` tarefas de um filtro, na ordem do nome.
function many(prefix: string, total: number, fields: Partial<TaskItem> = {}) {
  return Array.from({ length: total }, (_, index) =>
    task(`${prefix} ${String(index + 1).padStart(2, "0")}`, fields),
  );
}

const upcoming = (total: number) => many("próxima", total, { dueDate: "2026-11-28" });

function response(tasks: TaskItem[], completedTruncated = false): TasksResponse {
  return { tasks, completedTruncated, syncedAt: NOW.toISOString() };
}

type Portrait = Partial<SourceSnapshot<TasksResponse>>;

function show(snapshot: Portrait) {
  vi.mocked(useSource).mockReturnValue({
    state: "ready",
    data: undefined,
    fetchedAt: NOW.getTime(),
    error: undefined,
    ...snapshot,
    refresh,
  } as ReturnType<typeof useSource>);
}

function renderWith(tasks: TaskItem[], completedTruncated = false) {
  show({ data: response(tasks, completedTruncated) });
  return render(<TasksPanel />);
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
const filterTexts = () =>
  Array.from(screen.getByRole("group", { name: "Filtros de tarefas" }).children).map((item) =>
    item.textContent?.replace(/\s/g, " "),
  );
const titles = () =>
  screen.queryAllByRole("listitem").map((item) => item.querySelector("p")!.textContent);
const footer = () => screen.getByTestId("tasks-footer").textContent;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  refresh.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const sample = [
  ...upcoming(5),
  ...many("avulsa", 2),
  ...many("feita", 3, { completedAt: "2026-11-25T12:00:00Z" }),
];

describe("filtros (CA10)", () => {
  it("abre em Próximas, com os contadores", () => {
    renderWith(sample);

    expect(filterTexts()).toEqual(["Próximas 5", "Sem data 2", "Concluídas 3"]);
    expect(button(/^Próximas/).getAttribute("aria-pressed")).toBe("true");
    expect(button(/^Sem data/).getAttribute("aria-pressed")).toBe("false");
    expect(button(/^Concluídas/).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("heading", { level: 2, name: "Tarefas" }).className).toBe("sr-only");
  });

  it("mostra 50+ quando as concluídas vieram cortadas", () => {
    renderWith(many("feita", 50, { completedAt: "2026-11-25T12:00:00Z" }), true);

    expect(filterTexts()).toEqual(["Próximas 0", "Sem data 0", "Concluídas 50+"]);
  });

  it("troca a lista e volta à página 1", () => {
    renderWith(sample);
    click("Próxima página");
    expect(titles()).toEqual(["próxima 05"]);

    click(/^Sem data/);
    expect(titles()).toEqual(["avulsa 01", "avulsa 02"]);
    expect(button(/^Sem data/).getAttribute("aria-pressed")).toBe("true");

    click(/^Próximas/);
    expect(titles()[0]).toBe("próxima 01");
    expect(footer()).toContain("1 de 2");
  });

  it("volta a Próximas ao montar de novo", () => {
    const view = renderWith(sample);
    click(/^Concluídas/);
    view.unmount();

    render(<TasksPanel />);

    expect(button(/^Próximas/).getAttribute("aria-pressed")).toBe("true");
  });

  it("sem dado, os botões mostram só o nome", () => {
    show({ state: "loading", fetchedAt: undefined });
    render(<TasksPanel />);

    expect(filterTexts()).toEqual(["Próximas", "Sem data", "Concluídas"]);
  });
});

describe("paginação (CA11)", () => {
  it("com 4 tarefas não há controles", () => {
    renderWith(upcoming(4));

    expect(titles()).toHaveLength(4);
    expect(screen.queryByRole("button", { name: "Página anterior" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Próxima página" })).toBeNull();
  });

  it("com 5 tarefas navega entre as duas páginas", () => {
    renderWith(upcoming(5));

    expect(footer()).toContain("1 de 2");
    expect(button("Página anterior").disabled).toBe(true);
    click("Próxima página");

    expect(titles()).toEqual(["próxima 05"]);
    expect(footer()).toContain("2 de 2");
    expect(button("Próxima página").disabled).toBe(true);
    click("Página anterior");
    expect(footer()).toContain("1 de 2");
  });

  it("vai para a última página que existe quando a lista encolhe, e fica nela", () => {
    const view = renderWith(upcoming(9));
    click("Próxima página");
    click("Próxima página");
    expect(footer()).toContain("3 de 3");

    show({ data: response(upcoming(5)) });
    view.rerender(<TasksPanel />);
    expect(footer()).toContain("2 de 2");
    expect(titles()).toEqual(["próxima 05"]);

    show({ data: response(upcoming(9)) });
    view.rerender(<TasksPanel />);
    expect(footer()).toContain("2 de 3");
  });
});

describe("lista vazia (CA12)", () => {
  it("mostra a mensagem do filtro", () => {
    renderWith([]);

    expect(screen.getByText("Nenhuma tarefa próxima.")).toBeDefined();
    click(/^Sem data/);
    expect(screen.getByText("Nenhuma tarefa sem data.")).toBeDefined();
    click(/^Concluídas/);
    expect(screen.getByText("Nenhuma tarefa concluída.")).toBeDefined();
  });

  it("carregando sem dado não mostra mensagem de lista vazia", () => {
    show({ state: "loading", fetchedAt: undefined });
    render(<TasksPanel />);

    expect(screen.queryByText(/^Nenhuma tarefa/)).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("Carregando…");
  });
});

describe("falhas (CA13)", () => {
  const rows: [string, SourceState, Error, string | null, "Entrar" | "Tentar de novo" | null][] = [
    [
      "sessão encerrada",
      "unauthorized",
      new TasksUnauthorizedError("session"),
      "Sessão encerrada.",
      "Entrar",
    ],
    [
      "token recusado",
      "unauthorized",
      new TasksUnauthorizedError("integration"),
      "Token do kairo recusado.",
      "Tentar de novo",
    ],
    [
      "sem configuração",
      "error",
      new TasksFetchError("not_configured"),
      "Kairo não configurado.",
      "Tentar de novo",
    ],
    ["limite", "error", new TasksFetchError("rate_limited"), "Limite do kairo atingido.", null],
    [
      "fora do ar",
      "error",
      new TasksFetchError("unavailable"),
      "O kairo não respondeu.",
      "Tentar de novo",
    ],
    [
      "fora do contrato",
      "error",
      new TasksFetchError("invalid_response"),
      "Resposta inesperada do kairo.",
      "Tentar de novo",
    ],
    ["interno", "error", new TasksFetchError("internal"), null, "Tentar de novo"],
    ["corpo inválido", "error", new TasksFetchError("invalid_body"), null, "Tentar de novo"],
    ["tempo esgotado", "error", new Error("Tempo esgotado"), null, "Tentar de novo"],
  ];

  describe.each(rows)("%s", (_name, state, error, message, action) => {
    it.each([
      ["com a lista antiga", response(upcoming(1))],
      ["sem dado", undefined],
    ])("mostra a mensagem e a ação, %s", (_case, data) => {
      show({ state, error, data });
      render(<TasksPanel />);

      if (message) expect(screen.getByRole("alert").textContent).toBe(message);
      else expect(screen.queryByRole("alert")).toBeNull();

      const login = screen.queryByRole("link", { name: "Entrar" });
      const retry = screen.queryByRole("button", { name: "Tentar de novo" });
      expect(login?.getAttribute("href") ?? null).toBe(action === "Entrar" ? "/login" : null);
      expect(retry !== null).toBe(action === "Tentar de novo");
      if (retry) {
        fireEvent.click(retry);
        expect(refresh).toHaveBeenCalledOnce();
      }

      expect(titles()).toEqual(data ? ["próxima 01"] : []);
      expect(filterTexts()[0]).toBe(data ? "Próximas 1" : "Próximas");
      expect(screen.queryByText(/^Nenhuma tarefa/)).toBeNull();
    });
  });

  it("com o estado ready não há alerta nem ação", () => {
    renderWith(upcoming(1));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("link", { name: "Entrar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("Atualizado agora");
  });
});

describe("item (CA9, CA14)", () => {
  const details = () =>
    screen.getAllByRole("listitem").map((item) => item.querySelectorAll("p")[1].textContent);

  it("mostra o detalhe, com Atrasada e Hoje em destaque", () => {
    renderWith([
      task("a", { dueDate: "2026-11-20", dueTime: "09:00" }),
      task("b", { dueDate: "2026-11-26", dueTime: "14:30", listName: "Casa" }),
      task("c", { dueDate: "2027-01-05" }),
    ]);

    expect(details()).toEqual(["Atrasada · 20/11 09:00", "Hoje · 14:30 · Casa", "05/01/2027"]);
    expect(screen.getByText("Atrasada").className).toContain("text-v2-danger");
    expect(screen.getByText("Atrasada").className).toContain("inset-ring-v2-danger");
    expect(screen.getByText("Hoje").className).toContain("text-v2-accent");
    expect(screen.getByText("Hoje").className).toContain("inset-ring-v2-accent");
    expect(screen.getByText("20/11 09:00").className).toContain("font-mono");
    for (const word of ["Atrasada", "Hoje"]) {
      expect(screen.getByText(word).className).toContain("font-semibold");
    }
  });

  it("o título longo fica inteiro no atributo title", () => {
    const title = "Um título muito longo ".repeat(10).trim();
    renderWith([task("a", { dueDate: "2026-11-28", title })]);

    expect(screen.getByTitle(title).textContent).toBe(title);
    expect(screen.getByTitle(title).className).toContain("truncate");
  });

  const actions = () =>
    Array.from(document.querySelectorAll('[data-slot="task-actions"]'), (slot) => slot.innerHTML);

  it("a lista põe o retorno de renderActions dentro de cada item, à direita", () => {
    render(
      <TaskList
        tasks={[task("a"), task("b")]}
        today="2026-11-26"
        renderActions={(item) => <span>ação {item.id}</span>}
      />,
    );

    expect(actions()).toEqual(["<span>ação a</span>", "<span>ação b</span>"]);
    for (const item of screen.getAllByRole("listitem")) {
      expect(item.lastElementChild?.getAttribute("data-slot")).toBe("task-actions");
    }
  });

  it("sem a prop o espaço fica vazio", () => {
    render(<TaskList tasks={[task("a")]} today="2026-11-26" />);

    expect(actions()).toEqual([""]);
  });

  it("o painel repassa renderActions para a lista", () => {
    show({ data: response(upcoming(1)) });
    render(<TasksPanel renderActions={() => <span>ação</span>} />);

    expect(actions()).toEqual(["<span>ação</span>"]);
  });
});

describe("concluir e criar tarefa no painel (SPEC-16, CA11, CA12)", () => {
  it("CA11: só a tarefa aberta e real ganha o botão Concluir", () => {
    renderWith([
      task("aberta", { dueDate: "2026-11-28" }),
      task("ocorrencia", { dueDate: "2026-11-29", virtual: true }),
    ]);

    expect(screen.getByText("aberta")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Concluir" })).toHaveLength(1);
  });

  it("CA11: uma tarefa concluída não ganha o botão", () => {
    show({ data: response([task("feita", { completedAt: "2026-11-25T12:00:00Z" })]) });
    render(<TasksPanel />);

    fireEvent.click(screen.getByRole("button", { name: /^Concluídas/ }));
    expect(screen.getByText("feita")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Concluir" })).toBeNull();
  });

  it("CA11: concluir uma tarefa chama o refresh da fonte", async () => {
    vi.mocked(completeTaskAction).mockResolvedValue({ status: "completed" });
    renderWith([task("aberta", { dueDate: "2026-11-28" })]);

    fireEvent.click(screen.getByRole("button", { name: "Concluir" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));

    // Com relógio falso, o waitFor não avança: as promessas da ação basta esvaziar.
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(completeTaskAction).toHaveBeenCalledWith({ id: "aberta", dueDate: "2026-11-28" });
  });

  it("CA12: mostra o link para criar tarefa com o endereço do servidor", () => {
    show({ data: response([]) });
    render(<TasksPanel kairoWebUrl="http://kairo.test" />);

    const link = screen.getByRole("link", { name: "Nova tarefa no kairo" });
    expect(link.getAttribute("href")).toBe("http://kairo.test/tarefas");
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("CA12: sem endereço, o link não aparece e o painel segue", () => {
    show({ data: response(upcoming(1)) });
    render(<TasksPanel kairoWebUrl={null} />);

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("próxima 01")).toBeTruthy();
  });
});

describe("Cabine v2 (SPEC-70)", () => {
  const summaryTexts = () =>
    Array.from(
      screen.getByRole("group", { name: "Resumo das tarefas" }).querySelectorAll("p"),
      (p) => p.textContent?.replace(/\s+/g, " "),
    );

  it("CA2: resume as pendências por prazo, somando os filtros", () => {
    renderWith([
      task("a1", { dueDate: "2026-11-20" }),
      task("a2", { dueDate: "2026-11-25" }),
      task("h1", { dueDate: "2026-11-26" }),
      task("h2", { dueDate: "2026-11-26", dueTime: "14:00" }),
      task("f1", { dueDate: "2026-11-28" }),
      task("f2", { dueDate: "2026-12-05" }),
      task("f3", { dueDate: "2027-01-05" }),
      ...many("avulsa", 2),
      ...many("feita", 5, { completedAt: "2026-11-25T12:00:00Z" }),
    ]);

    expect(summaryTexts()).toEqual([
      "9 pendentes",
      "2 atrasadas",
      "2 hoje",
      "3 futuras",
      "2 sem data",
    ]);
    expect(filterTexts()).toEqual(["Próximas 7", "Sem data 2", "Concluídas 5"]);
    expect(screen.getByTestId("tasks-pending-count").className).toContain("font-v2-display");
  });

  it("CA2: usa o singular com uma tarefa e mostra 0 pendentes sem tarefas", () => {
    renderWith([
      task("a", { dueDate: "2026-11-20" }),
      task("h", { dueDate: "2026-11-26" }),
      task("f", { dueDate: "2026-11-28" }),
      task("s"),
    ]);
    expect(summaryTexts()).toEqual([
      "4 pendentes",
      "1 atrasada",
      "1 hoje",
      "1 futura",
      "1 sem data",
    ]);
    cleanup();

    renderWith([task("p", { dueDate: "2026-11-28" })]);
    expect(summaryTexts()[0]).toBe("1 pendente");
    cleanup();

    renderWith([]);
    expect(summaryTexts()).toEqual([
      "0 pendentes",
      "0 atrasadas",
      "0 hoje",
      "0 futuras",
      "0 sem data",
    ]);
  });

  it("CA2: antes da primeira resposta, o resumo não mostra números", () => {
    show({ state: "loading", data: undefined, fetchedAt: undefined });
    render(<TasksPanel />);
    expect(screen.getByRole("group", { name: "Resumo das tarefas" }).textContent).toBe("");
  });

  it("CA6: a tarefa concluída tem o título riscado", () => {
    renderWith([task("feita", { completedAt: "2026-11-25T12:00:00Z" })]);
    click(/^Concluídas/);
    expect(screen.getByTitle("feita").className).toContain("line-through");
  });

  it.each([
    ["Próximas", "Nenhuma tarefa próxima.", "As tarefas com prazo aparecem aqui."],
    ["Sem data", "Nenhuma tarefa sem data.", "As tarefas sem prazo aparecem aqui."],
    ["Concluídas", "Nenhuma tarefa concluída.", "As tarefas concluídas aparecem aqui."],
  ])("CA8: o vazio de %s tem frase, linha de apoio e ícone decorativo", (name, empty, hint) => {
    renderWith([]);
    click(new RegExp(`^${name}`));
    const block = screen.getByText(empty).parentElement!;
    expect(block.textContent).toBe(`${empty}${hint}`);
    expect(block.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("CA13: o estado da fonte usa a paleta v2", () => {
    renderWith([]);
    expect(screen.getByRole("status").className).toContain("text-v2-muted");
  });
});
