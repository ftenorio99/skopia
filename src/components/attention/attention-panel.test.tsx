import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useSource } from "@/components/runtime/use-source";
import { AttentionFetchError, AttentionUnauthorizedError } from "@/lib/attention/fetch-attention";
import type {
  AttentionCategory,
  AttentionItem,
  AttentionRepo,
  AttentionSnapshot,
} from "@/lib/attention/types";
import type { SourceSnapshot } from "@/lib/runtime/runtime";

import { AttentionPanel, describeAttentionFailure } from "./attention-panel";

vi.mock("@/components/runtime/use-source", () => ({ useSource: vi.fn() }));

const NOW = new Date("2026-12-10T12:00:00Z");
const REPOS = ["fernando/skopia"];
const refresh = vi.fn();

let counter = 0;
function item(category: AttentionCategory, fields: Partial<AttentionItem> = {}): AttentionItem {
  counter += 1;
  return {
    id: `item-${counter}`,
    repo: "fernando/skopia",
    kind: "issue",
    number: counter,
    title: `Item ${counter}`,
    url: `https://github.com/fernando/skopia/issues/${counter}`,
    updatedAt: "2026-12-10T09:00:00Z",
    category,
    ...fields,
  };
}

function repo(fullName: string, fields: Partial<AttentionRepo> = {}): AttentionRepo {
  return {
    fullName,
    url: `https://github.com/${fullName}`,
    convention: "fabrica",
    status: "ok",
    archived: false,
    truncated: false,
    ...fields,
  };
}

function snapshot(items: AttentionItem[], repos = [repo("fernando/skopia")]): AttentionSnapshot {
  return { fetchedAt: NOW.toISOString(), viewer: "fernando", repos, items, rateLimit: null };
}

function show(state: Partial<SourceSnapshot<AttentionSnapshot>>) {
  vi.mocked(useSource).mockReturnValue({
    state: "ready",
    data: undefined,
    fetchedAt: NOW.getTime(),
    error: undefined,
    ...state,
    refresh,
  } as ReturnType<typeof useSource>);
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  counter = 0;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(useSource).mockReset();
});

const summary = () => screen.getByRole("group", { name: "Precisa de você" });
const listLinks = () => within(screen.getByTestId("attention-list")).queryAllByRole("link");

describe("resumo (CA2)", () => {
  it("soma as seis categorias e pinta cada contagem pela categoria; zero fica neutro", () => {
    show({
      data: snapshot([
        item("escalated"),
        item("ci_failed"),
        item("ready_for_review"),
        item("in_progress"),
        item("done"),
      ]),
    });
    render(<AttentionPanel repos={REPOS} />);

    expect(within(summary()).getByTestId("attention-total").textContent).toBe("3");
    expect(within(summary()).getByText("pedem você")).toBeDefined();
    const count = (category: string) =>
      screen.getByTestId(`attention-count-${category}`).querySelector(".font-mono")!;
    expect(count("escalated").textContent).toBe("1");
    expect(count("escalated").className).toContain("text-v2-danger");
    expect(count("ready_for_review").className).toContain("text-v2-accent");
    expect(count("awaiting_info").textContent).toBe("0");
    expect(count("awaiting_info").className).toContain("text-v2-muted");
    expect(within(summary()).getByText("Specs para aprovar")).toBeDefined();
  });

  it("usa o singular com um item", () => {
    show({ data: snapshot([item("awaiting_info")]) });
    render(<AttentionPanel repos={REPOS} />);
    expect(within(summary()).getByText("pede você")).toBeDefined();
  });
});

describe("filtros e lista (CA3, CA4)", () => {
  const many = () => [
    ...Array.from({ length: 6 }, () => item("escalated")),
    item("in_progress", { kind: "pr", title: "Em curso" }),
    item("done", { kind: "pr", title: "Feito" }),
  ];

  it("mostra 4 por página, e trocar de filtro volta à página 1", () => {
    show({ data: snapshot(many()) });
    render(<AttentionPanel repos={REPOS} />);

    const attention = screen.getByRole("button", { name: /^Atenção/ });
    expect(attention.getAttribute("aria-pressed")).toBe("true");
    expect(attention.textContent).toContain("6");
    expect(listLinks()).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
    expect(screen.getByText("2 de 2")).toBeDefined();
    expect(listLinks()).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: /^Em andamento/ }));
    expect(screen.getByRole("button", { name: /^Em andamento/ }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(listLinks()).toHaveLength(1);
    expect(screen.queryByText(/de 2/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Atenção/ }));
    expect(screen.getByText("1 de 2")).toBeDefined();
  });

  it("o item é um link externo para a url do retrato, com etiqueta, repositório, número e idade", () => {
    show({
      data: snapshot([item("ready_for_review", { kind: "pr", number: 42, title: "Painel novo" })]),
    });
    render(<AttentionPanel repos={REPOS} />);

    const link = screen.getByRole("link", { name: "PR para revisar: Painel novo, skopia #42" });
    expect(link.getAttribute("href")).toBe("https://github.com/fernando/skopia/issues/1");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(within(link).getByText("PR para revisar")).toBeDefined();
    expect(within(link).getByText("skopia")).toBeDefined();
    expect(link.textContent).toContain("#42");
    expect(within(link).getByText("há 3 h")).toBeDefined();
    expect(link.querySelector('svg[data-kind="pr"]')).not.toBeNull();
  });

  it("o concluído de PR diz Mergeado, e o item de repositório não tem número", () => {
    show({
      data: snapshot([
        item("ci_failed", { kind: "repo", number: null, title: "CI falhou na main" }),
        item("done", { kind: "pr", title: "Feito" }),
      ]),
    });
    render(<AttentionPanel repos={REPOS} />);
    expect(
      screen.getByRole("link", { name: "CI falhou: CI falhou na main, skopia" }),
    ).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /^Concluído/ }));
    expect(screen.getByRole("link", { name: /^Mergeado: Feito/ })).toBeDefined();
  });

  it("mantém o dono quando os repositórios são de donos diferentes", () => {
    show({
      data: snapshot(
        [item("awaiting_info", { repo: "outra/lib", number: 7, title: "Dúvida" })],
        [repo("fernando/skopia"), repo("outra/lib")],
      ),
    });
    render(<AttentionPanel repos={["fernando/skopia", "outra/lib"]} />);
    expect(
      screen.getByRole("link", { name: "Aguardando info: Dúvida, outra/lib #7" }),
    ).toBeDefined();
  });
});

it("mostra título com HTML e Markdown como texto literal (CA5)", () => {
  const title = "<b>negrito</b> e **forte** [link](https://x.y)";
  show({ data: snapshot([item("escalated", { title })]) });
  render(<AttentionPanel repos={REPOS} />);
  const text = screen.getByTitle(title);
  expect(text.textContent).toBe(title);
  expect(text.querySelector("b")).toBeNull();
  expect(screen.getByTestId("attention-list").querySelector("b")).toBeNull();
});

describe("estados vazios e de configuração (CA6)", () => {
  it("sem repositórios: mensagem, link para as Configurações e nenhum número", () => {
    show({ data: snapshot([], []) });
    render(<AttentionPanel repos={[]} />);
    expect(screen.getByText("Escolha os repositórios que a Central acompanha.")).toBeDefined();
    expect(screen.getByRole("link", { name: "Abrir Configurações" }).getAttribute("href")).toBe(
      "/settings#central-de-atencao",
    );
    expect(within(summary()).queryByTestId("attention-total")).toBeNull();
    expect(screen.getByRole("button", { name: "Atenção" }).textContent).toBe("Atenção");
  });

  it("token ausente: a mensagem no lugar da lista", () => {
    show({
      state: "error",
      fetchedAt: undefined,
      error: new AttentionFetchError("not_configured"),
    });
    render(<AttentionPanel repos={REPOS} />);
    expect(
      within(screen.getByTestId("attention-list")).getByText(
        "O token de leitura do GitHub não está configurado no servidor.",
      ),
    ).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("token recusado: a mensagem no lugar da lista", () => {
    show({
      state: "unauthorized",
      fetchedAt: undefined,
      error: new AttentionUnauthorizedError("integration"),
    });
    render(<AttentionPanel repos={REPOS} />);
    expect(
      screen.getByText("O GitHub recusou o token de leitura. Troque o token no servidor."),
    ).toBeDefined();
    expect(screen.getByRole("status").textContent).toBe("Sem autorização");
  });

  it("nada pede você, e os vazios dos outros filtros", () => {
    show({ data: snapshot([]) });
    render(<AttentionPanel repos={REPOS} />);
    expect(screen.getByText("Nada pede você agora.")).toBeDefined();
    expect(screen.getByText("Os itens que precisam de você aparecem aqui.")).toBeDefined();
    expect(within(summary()).getByTestId("attention-total").textContent).toBe("0");
    fireEvent.click(screen.getByRole("button", { name: /^Em andamento/ }));
    expect(screen.getByText("Nada em andamento.")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /^Concluído/ }));
    expect(screen.getByText("Nada concluído nos últimos 7 dias.")).toBeDefined();
  });
});

describe("barra de baixo (CA7, CA8)", () => {
  it("avisa repositórios sem acesso, com os nomes, e lista cortada", () => {
    show({
      data: snapshot(
        [item("escalated")],
        [
          repo("fernando/skopia", { truncated: true }),
          repo("fernando/privado", { status: "forbidden" }),
          repo("fernando/sumiu", { status: "not_found" }),
        ],
      ),
    });
    render(<AttentionPanel repos={["fernando/skopia", "fernando/privado", "fernando/sumiu"]} />);
    expect(
      screen.getByRole("note", {
        name: "2 repositórios sem acesso: fernando/privado, fernando/sumiu",
      }).textContent,
    ).toBe("2 repositórios sem acesso");
    expect(screen.getByText("Lista cortada em skopia")).toBeDefined();
    expect(listLinks()).toHaveLength(1);
  });

  it("erro com cache mantém a lista, desatualizada, com a mensagem e o tentar de novo", () => {
    show({
      state: "stale",
      data: snapshot([item("escalated", { title: "Do cache" })]),
      error: new AttentionFetchError("unavailable"),
    });
    render(<AttentionPanel repos={REPOS} />);
    expect(screen.getByRole("link", { name: /Do cache/ })).toBeDefined();
    expect(screen.getByRole("status").textContent).toBe("Desatualizado");
    expect(screen.getByRole("alert").textContent).toBe("O GitHub não respondeu.");
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(refresh).toHaveBeenCalled();
  });

  it("erro sem cache: estado de erro e nenhum número", () => {
    show({ state: "error", fetchedAt: undefined, error: new AttentionFetchError("unavailable") });
    render(<AttentionPanel repos={REPOS} />);
    expect(screen.getByRole("status").textContent).toBe("Erro ao atualizar");
    expect(within(summary()).queryByTestId("attention-total")).toBeNull();
  });

  it("limite mostra a hora em que o GitHub volta", () => {
    const error = new AttentionFetchError("rate_limited", 600, NOW.getTime());
    show({ state: "error", fetchedAt: undefined, error });
    render(<AttentionPanel repos={REPOS} />);
    expect(screen.getByRole("alert").textContent).toBe(
      "Limite do GitHub atingido. Volta às 09:10.",
    );
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
  });

  it("sessão encerrada leva ao login; carregando e pausado aparecem no estado", () => {
    show({
      state: "unauthorized",
      fetchedAt: undefined,
      error: new AttentionUnauthorizedError("session"),
    });
    const { unmount } = render(<AttentionPanel repos={REPOS} />);
    expect(screen.getByRole("alert").textContent).toBe("Sessão encerrada.");
    expect(screen.getByRole("link", { name: "Entrar" }).getAttribute("href")).toBe("/login");
    unmount();

    show({ state: "loading", fetchedAt: undefined });
    const second = render(<AttentionPanel repos={REPOS} />);
    expect(screen.getByRole("status").textContent).toBe("Carregando…");
    second.unmount();

    show({ state: "paused", data: snapshot([]) });
    render(<AttentionPanel repos={REPOS} />);
    expect(screen.getByRole("status").textContent).toBe("Pausado");
  });
});

describe("describeAttentionFailure", () => {
  it("traduz as respostas inesperadas e o desconhecido", () => {
    expect(describeAttentionFailure(new AttentionFetchError("invalid_body")).message).toBe(
      "Resposta inesperada do GitHub.",
    );
    expect(describeAttentionFailure(new AttentionFetchError("rate_limited")).message).toBe(
      "Limite do GitHub atingido.",
    );
    expect(describeAttentionFailure(new Error("x"))).toEqual({
      message: null,
      action: "retry",
      setup: false,
    });
  });
});
