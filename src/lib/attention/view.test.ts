import { describe, expect, it } from "vitest";

import type { AttentionCategory, AttentionItem, AttentionRepo } from "./types";
import {
  ATTENTION_PAGE_SIZE,
  categoryTone,
  filterAttention,
  formatCount,
  itemAccessibleName,
  itemTag,
  paginateAttention,
  relativeAge,
  repoNamer,
  summarizeAttention,
  truncatedRepos,
  unreachableLabel,
  unreachableRepos,
} from "./view";

const NOW = Date.parse("2026-12-10T12:00:00Z");

function item(category: AttentionCategory, fields: Partial<AttentionItem> = {}): AttentionItem {
  return {
    id: `${category}-${fields.number ?? 1}`,
    repo: "fernando/skopia",
    kind: "issue",
    number: 1,
    title: "Título",
    url: "https://github.com/fernando/skopia/issues/1",
    updatedAt: "2026-12-10T11:00:00Z",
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

describe("summarizeAttention (CA2)", () => {
  it("soma só as seis categorias de atenção, com a contagem de cada uma", () => {
    const summary = summarizeAttention([
      item("escalated"),
      item("ci_failed"),
      item("ci_failed", { number: 2 }),
      item("ready_for_review"),
      item("in_progress"),
      item("done"),
    ]);
    expect(summary.total).toBe(4);
    expect(summary.counts).toEqual({
      escalated: 1,
      external_action: 0,
      ci_failed: 2,
      spec_awaiting_approval: 0,
      awaiting_info: 0,
      ready_for_review: 1,
    });
  });

  it("dá perigo a escalonada, ação externa e CI; destaque às outras três; neutro ao resto", () => {
    expect(
      ["escalated", "external_action", "ci_failed"].map((c) => categoryTone(c as never)),
    ).toEqual(["danger", "danger", "danger"]);
    expect(
      ["spec_awaiting_approval", "awaiting_info", "ready_for_review"].map((c) =>
        categoryTone(c as never),
      ),
    ).toEqual(["accent", "accent", "accent"]);
    expect(categoryTone("in_progress")).toBe("neutral");
    expect(categoryTone("done")).toBe("neutral");
  });
});

describe("filtros e paginação (CA3, CA4)", () => {
  const items = [
    item("escalated"),
    item("awaiting_info"),
    item("in_progress"),
    item("done", { kind: "pr" }),
  ];

  it("separa atenção, em andamento e concluído, mantendo a ordem do retrato", () => {
    expect(filterAttention(items, "attention").map((i) => i.category)).toEqual([
      "escalated",
      "awaiting_info",
    ]);
    expect(filterAttention(items, "in_progress")).toHaveLength(1);
    expect(filterAttention(items, "done")).toHaveLength(1);
  });

  it("pagina de 4 em 4 e prende a página no intervalo", () => {
    const list = Array.from({ length: 9 }, (_, index) => index);
    expect(ATTENTION_PAGE_SIZE).toBe(4);
    expect(paginateAttention(list, 1)).toEqual({ items: [0, 1, 2, 3], page: 1, pageCount: 3 });
    expect(paginateAttention(list, 7)).toEqual({ items: [8], page: 3, pageCount: 3 });
    expect(paginateAttention([], 2)).toEqual({ items: [], page: 1, pageCount: 1 });
  });
});

describe("textos do item", () => {
  it("usa a categoria no singular e diz Mergeado no PR concluído", () => {
    expect(itemTag(item("spec_awaiting_approval"))).toBe("Spec para aprovar");
    expect(itemTag(item("ready_for_review"))).toBe("PR para revisar");
    expect(itemTag(item("done", { kind: "pr" }))).toBe("Mergeado");
    expect(itemTag(item("done"))).toBe("Concluída");
  });

  it("monta o nome acessível com repositório e número, e sem número no item de repositório", () => {
    expect(itemAccessibleName(item("escalated", { number: 42, title: "Deploy" }), "skopia")).toBe(
      "Escalonada: Deploy, skopia #42",
    );
    expect(
      itemAccessibleName(
        item("ci_failed", { kind: "repo", number: null, title: "CI falhou na main" }),
        "skopia",
      ),
    ).toBe("CI falhou: CI falhou na main, skopia");
  });

  it("mostra a idade relativa", () => {
    expect(relativeAge("2026-12-10T11:59:30Z", NOW)).toBe("agora");
    expect(relativeAge("2026-12-10T11:55:00Z", NOW)).toBe("há 5 min");
    expect(relativeAge("2026-12-10T09:00:00Z", NOW)).toBe("há 3 h");
    expect(relativeAge("2026-12-08T09:00:00Z", NOW)).toBe("há 2 d");
    expect(relativeAge("inválido", NOW)).toBe("agora");
  });

  it("corta em 99+", () => {
    expect(formatCount(99)).toBe("99");
    expect(formatCount(100)).toBe("99+");
  });

  it("tira o dono só quando todos os repositórios são do mesmo dono", () => {
    const same = repoNamer([repo("Fernando/skopia"), repo("fernando/kairo")]);
    expect(same("Fernando/skopia")).toBe("skopia");
    const mixed = repoNamer([repo("fernando/skopia"), repo("outra/lib")]);
    expect(mixed("outra/lib")).toBe("outra/lib");
  });
});

describe("avisos da barra (CA7)", () => {
  it("lista os repositórios sem acesso e os cortados", () => {
    const repos = [
      repo("a/ok", { truncated: true }),
      repo("a/proibido", { status: "forbidden" }),
      repo("a/sumiu", { status: "not_found" }),
    ];
    expect(unreachableRepos(repos)).toEqual(["a/proibido", "a/sumiu"]);
    expect(truncatedRepos(repos)).toEqual(["a/ok"]);
    expect(unreachableLabel(1)).toBe("1 repositório sem acesso");
    expect(unreachableLabel(2)).toBe("2 repositórios sem acesso");
  });
});
