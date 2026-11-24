import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import Home from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/auth/client", () => ({ authClient: { signOut: vi.fn() } }));

test("a página inicial mostra o carrossel com os painéis de exemplo e o botão Sair", () => {
  render(<Home />);

  expect(screen.getByRole("region", { name: "Painéis" })).toBeDefined();
  const groups = screen.getAllByRole("group", { hidden: true });
  expect(groups.map((group) => group.getAttribute("aria-label"))).toEqual([
    "1 de 3: Hoje",
    "2 de 3: Agenda",
    "3 de 3: Tarefas",
  ]);
  expect(
    groups.filter((group) => !group.hasAttribute("inert")).map((group) => group.textContent),
  ).toEqual(["HojeEm construção."]);
  expect(
    screen
      .getAllByRole("button", { name: /^Ir para o painel/ })
      .filter((dot) => dot.getAttribute("aria-current") === "true")
      .map((dot) => dot.getAttribute("aria-label")),
  ).toEqual(["Ir para o painel Hoje"]);
  expect(screen.getByRole("button", { name: "Sair" })).toBeDefined();
});
