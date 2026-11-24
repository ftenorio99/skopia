import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import Home from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/auth/client", () => ({ authClient: { signOut: vi.fn() } }));

test("a página inicial mostra o título skopia e o botão Sair", () => {
  render(<Home />);

  expect(screen.getByRole("heading", { level: 1, name: "skopia" })).toBeDefined();
  expect(screen.getByRole("button", { name: "Sair" })).toBeDefined();
});
