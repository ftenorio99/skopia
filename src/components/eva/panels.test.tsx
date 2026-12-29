import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { summarizeAttention, type AttentionSummary } from "@/lib/attention/view";

import { EvaAttentionMap, EvaNumeral } from "./panels";

afterEach(cleanup);

const empty = summarizeAttention([]);

function summary(counts: Partial<AttentionSummary["counts"]>): AttentionSummary {
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  return { total, counts: { ...empty.counts, ...counts } };
}

describe("EvaNumeral", () => {
  it("lê o número uma vez só e desenha só os dígitos", () => {
    const { container } = render(<EvaNumeral text="99+" />);
    expect(container.querySelector(".sr-only")?.textContent).toBe("99+");
    expect(screen.getByTestId("seven-seg").getAttribute("aria-hidden")).toBe("true");
    expect(container.textContent).toBe("99+");
  });
});

describe("EvaAttentionMap", () => {
  it("dá a cada categoria o tom do resumo e deixa o zero apagado", () => {
    render(<EvaAttentionMap summary={summary({ escalated: 2, spec_awaiting_approval: 1 })} />);
    expect(screen.getByTestId("attention-total").querySelector(".sr-only")?.textContent).toBe("3");
    const tones = screen
      .getAllByTestId(/^attention-count-/)
      .map((node) => [node.textContent, node.dataset.tone]);
    expect(tones).toEqual([
      ["2 Escalonadas", "danger"],
      ["0 Ação externa", "idle"],
      ["0 CI falhou", "idle"],
      ["1 Specs para aprovar", "accent"],
      ["0 Aguardando info", "idle"],
      ["0 PRs para revisar", "idle"],
    ]);
  });

  it("diz a frase no singular com um item só", () => {
    render(<EvaAttentionMap summary={summary({ escalated: 1 })} />);
    expect(screen.getByText("pede você")).toBeTruthy();
  });

  it("não mostra números sem retrato", () => {
    render(<EvaAttentionMap summary={null} />);
    expect(screen.getByRole("group", { name: "Precisa de você" }).childElementCount).toBe(0);
  });
});
