import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { TokenRepositoryView } from "@/lib/attention/fetch-repositories";

import { AttentionReposField, buildRows } from "./attention-repos-field";

const repo = (
  fullName: string,
  fields: Partial<TokenRepositoryView> = {},
): TokenRepositoryView => ({
  fullName,
  private: false,
  archived: false,
  pushedAt: "2026-12-10T09:00:00Z",
  ...fields,
});

function respond(body: unknown, status = 200) {
  const fetch = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

// O campo dentro de um formulário, para ler o que o "Salvar" enviaria.
function renderField(saved: string[]) {
  const { container } = render(
    <form>
      <AttentionReposField saved={saved} />
    </form>,
  );
  return () => new FormData(container.querySelector("form")!);
}

const box = (name: string | RegExp) => screen.getByRole("checkbox", { name });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("buildRows", () => {
  it("põe os salvos no topo, na caixa do token, e marca os de fora", () => {
    expect(
      buildRows(
        ["FTENORIO99/skopia", "dono/sumiu"],
        [repo("outra/lib"), repo("ftenorio99/skopia")],
      ),
    ).toEqual([
      { fullName: "ftenorio99/skopia", private: false, archived: false, outside: false },
      { fullName: "dono/sumiu", private: false, archived: false, outside: true },
      { fullName: "outra/lib", private: false, archived: false, outside: false },
    ]);
  });
});

describe("lista do token (SPEC-91)", () => {
  it("carregando: avisa e mantém os salvos no envio", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    const data = renderField(["dono/app"]);
    expect(screen.getByRole("status").textContent).toBe("Carregando repositórios do token…");
    expect(data().get("attentionReposMode")).toBe("list");
    expect(data().getAll("attentionRepos")).toEqual(["dono/app"]);
  });

  it("lista com os escolhidos marcados e no topo, selos e envio das caixas marcadas (CA1)", async () => {
    const fetch = respond({
      repos: [
        repo("dono/novo", { private: true }),
        repo("dono/app"),
        repo("dono/velho", { archived: true }),
      ],
      truncated: false,
    });
    const data = renderField(["dono/app"]);
    await screen.findByRole("group", { name: "Repositórios acompanhados" });
    expect(fetch).toHaveBeenCalledWith("/api/attention/repositories", expect.anything());

    const names = screen.getAllByRole("checkbox").map((item) => item.getAttribute("value"));
    expect(names).toEqual(["dono/app", "dono/novo", "dono/velho"]);
    expect((box(/^dono\/app/) as HTMLInputElement).checked).toBe(true);
    expect(box("dono/novo, privado")).toBeTruthy();
    expect(box("dono/velho, arquivado")).toBeTruthy();
    expect(screen.getByText("1 de 10 escolhidos")).toBeTruthy();

    fireEvent.click(box(/^dono\/novo/));
    expect(data().get("attentionReposMode")).toBe("list");
    expect(data().getAll("attentionRepos")).toEqual(["dono/app", "dono/novo"]);
    expect(screen.getByText("2 de 10 escolhidos")).toBeTruthy();
  });

  it("com 10 marcados, as outras caixas ficam desabilitadas (CA2)", async () => {
    const all = Array.from(
      { length: 12 },
      (_, index) => `dono/repo-${String(index).padStart(2, "0")}`,
    );
    respond({ repos: all.map((name) => repo(name)), truncated: false });
    renderField(all.slice(0, 10));
    await screen.findByRole("group", { name: "Repositórios acompanhados" });
    expect(screen.getByText("10 de 10 escolhidos")).toBeTruthy();
    expect(
      screen.getByText("Limite de 10 atingido. Desmarque um para escolher outro."),
    ).toBeTruthy();
    expect((box("dono/repo-10") as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(box("dono/repo-00"));
    expect((box("dono/repo-10") as HTMLInputElement).disabled).toBe(false);
  });

  it("com mais de 10 repositórios, o filtro esconde sem desmarcar (CA3)", async () => {
    const all = Array.from({ length: 11 }, (_, index) => `dono/repo-${index}`);
    respond({ repos: [...all.map((name) => repo(name)), repo("outra/lib")], truncated: false });
    const data = renderField(["dono/repo-0"]);
    const filter = await screen.findByLabelText("Filtrar repositórios");
    fireEvent.change(filter, { target: { value: "LIB" } });
    expect(screen.getAllByRole("checkbox").map((item) => item.getAttribute("value"))).toEqual([
      "outra/lib",
    ]);
    expect(data().getAll("attentionRepos")).toEqual(["dono/repo-0"]);
  });

  it("sem filtro com até 10 repositórios", async () => {
    respond({ repos: [repo("dono/app")], truncated: false });
    renderField([]);
    await screen.findByRole("group", { name: "Repositórios acompanhados" });
    expect(screen.queryByLabelText("Filtrar repositórios")).toBeNull();
  });

  it("escolhido fora do token aparece marcado com aviso e pode ser desmarcado (CA4)", async () => {
    respond({ repos: [repo("dono/app")], truncated: false });
    const data = renderField(["dono/sumiu"]);
    const outside = await screen.findByRole("checkbox", {
      name: "dono/sumiu, sem acesso pelo token",
    });
    expect((outside as HTMLInputElement).checked).toBe(true);
    fireEvent.click(outside);
    expect(data().getAll("attentionRepos")).toEqual([]);
    expect(screen.getByRole("checkbox", { name: /dono\/sumiu/ })).toBeTruthy();
  });

  it("lista cortada avisa que mostra os 100 mais recentes", async () => {
    respond({ repos: [repo("dono/app")], truncated: true });
    renderField([]);
    expect(await screen.findByText(/Mostrando os 100 com atividade mais recente/)).toBeTruthy();
  });

  it("troca para o texto com os marcados e volta para a lista com o texto (CA5)", async () => {
    respond({ repos: [repo("dono/app"), repo("dono/novo")], truncated: false });
    const data = renderField(["dono/app"]);
    fireEvent.click(await screen.findByRole("button", { name: "Digitar a lista" }));
    const field = screen.getByLabelText(
      "Repositórios (um por linha, dono/nome)",
    ) as HTMLTextAreaElement;
    expect(field.value).toBe("dono/app");
    expect(data().get("attentionReposMode")).toBe("text");
    fireEvent.change(field, { target: { value: "dono/novo\n" } });
    expect(data().get("attentionReposText")).toBe("dono/novo\n");

    fireEvent.click(screen.getByRole("button", { name: "Escolher da lista" }));
    expect((box(/^dono\/novo/) as HTMLInputElement).checked).toBe(true);
    expect((box(/^dono\/app/) as HTMLInputElement).checked).toBe(false);
  });
});

describe("reserva no campo de texto (CA5)", () => {
  it.each([
    [
      { error: "github_not_configured" },
      503,
      "O token de leitura do GitHub não está configurado no servidor.",
    ],
    [{ error: "github_unauthorized" }, 403, "O GitHub recusou o token de leitura."],
    [
      { error: "github_rate_limited", retryAfterSeconds: 9 },
      429,
      "Limite do GitHub atingido. Tente de novo mais tarde.",
    ],
    [{ error: "github_unavailable" }, 502, "O GitHub não respondeu."],
    [{ repos: "x" }, 200, "O GitHub não respondeu."],
    [{ repos: [], truncated: false }, 200, "O token não enxerga nenhum repositório."],
  ])("%j (%i) mostra o motivo e o texto salvo", async (body, status, message) => {
    respond(body, status);
    const data = renderField(["dono/app"]);
    expect((await screen.findByTestId("attention-repos-reason")).textContent).toBe(message);
    const field = screen.getByLabelText(
      "Repositórios (um por linha, dono/nome)",
    ) as HTMLTextAreaElement;
    expect(field.value).toBe("dono/app");
    expect(data().get("attentionReposMode")).toBe("text");
    expect(screen.queryByRole("button", { name: "Escolher da lista" })).toBeNull();
  });

  it("falha de rede também cai no texto", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new TypeError("rede"))),
    );
    renderField([]);
    expect((await screen.findByTestId("attention-repos-reason")).textContent).toBe(
      "O GitHub não respondeu.",
    );
  });
});

it("a lista tem nome, contador ligado e caixas de 44 px", async () => {
  respond({ repos: [repo("dono/app")], truncated: false });
  renderField([]);
  const group = await screen.findByRole("group", { name: "Repositórios acompanhados" });
  expect(group.getAttribute("aria-describedby")).toBe(
    "attention-repos-count attention-repos-limit",
  );
  expect(within(group).getByRole("checkbox").closest("label")!.className).toContain("min-h-11");
  await act(async () => {});
});
