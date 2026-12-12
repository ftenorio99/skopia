import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { PanelHeader } from "./panel-header";

afterEach(cleanup);

const classes = (element: Element) => element.getAttribute("class")?.split(/\s+/) ?? [];

it("mostra a marca, o título e as ações", () => {
  render(<PanelHeader title="Agenda" actions={<button type="button">Configurações</button>} />);
  expect(screen.getByTestId("shell-brand").textContent).toContain("skopia/Agenda");
  expect(screen.getByRole("button", { name: "Configurações" })).toBeTruthy();
  expect(classes(screen.getByTestId("panel-header"))).toEqual(expect.arrayContaining(["h-10"]));
});

it("sem título, mostra só a marca", () => {
  render(<PanelHeader />);
  expect(screen.getByTestId("shell-brand").textContent).toBe("skopia");
});

it("mostra o estado da fonte quando passado", () => {
  render(<PanelHeader title="Hoje" status={<span>Atualizado agora</span>} />);
  expect(screen.getByText("Atualizado agora")).toBeTruthy();
});

it("trunca o título", () => {
  render(<PanelHeader title="Um título muito comprido para caber" />);
  expect(classes(screen.getByText("Um título muito comprido para caber"))).toEqual(
    expect.arrayContaining(["truncate"]),
  );
});
