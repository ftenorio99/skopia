import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { NavRail, type NavRailItem } from "./nav-rail";

afterEach(cleanup);

const ITEMS: NavRailItem[] = [
  { id: "today", title: "Hoje", icon: "today" },
  {
    id: "tasks",
    title: "Tarefas",
    icon: "tasks",
    badge: { badge: { kind: "overdue" }, label: "2 atrasadas" },
  },
  {
    id: "attention",
    title: "Atenção",
    icon: "attention",
    badge: { badge: { kind: "count", text: "99+" }, label: "120 pedem você" },
  },
];

it("mostra um item por painel, na ordem, com o nome acessível", () => {
  render(<NavRail items={ITEMS} currentIndex={0} onSelect={() => {}} />);
  const nav = screen.getByRole("navigation", { name: "Navegação entre painéis" });
  const buttons = within(nav).getAllByRole("button");
  expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
    "Ir para o painel Hoje",
    "Ir para o painel Tarefas, 2 atrasadas",
    "Ir para o painel Atenção, 120 pedem você",
  ]);
});

it("marca o item atual com aria-current e a barra", () => {
  render(<NavRail items={ITEMS} currentIndex={1} onSelect={() => {}} />);
  const current = screen.getByRole("button", { name: /Tarefas/ });
  expect(current.getAttribute("aria-current")).toBe("true");
  expect(within(current).getByTestId("rail-current-bar")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Ir para o painel Hoje" }).hasAttribute("aria-current"),
  ).toBe(false);
  expect(screen.getAllByTestId("rail-current-bar")).toHaveLength(1);
});

it("troca de painel ao tocar num item", () => {
  const onSelect = vi.fn();
  render(<NavRail items={ITEMS} currentIndex={0} onSelect={onSelect} />);
  fireEvent.click(screen.getByRole("button", { name: /Atenção/ }));
  expect(onSelect).toHaveBeenCalledWith(2);
});

it("desenha os selos como decorativos, com o tipo de cada um", () => {
  render(
    <NavRail
      items={[
        ...ITEMS,
        {
          id: "agenda",
          title: "Agenda",
          icon: "agenda",
          badge: { badge: { kind: "soon" }, label: "compromisso em 5 min" },
        },
        {
          id: "productivity",
          title: "Produtividade",
          icon: "productivity",
          badge: { badge: { kind: "progress", fraction: 0.25 }, label: "foco rodando" },
        },
        {
          id: "spotify",
          title: "Spotify",
          icon: "spotify",
          badge: { badge: { kind: "playing" }, label: "tocando" },
        },
      ]}
      currentIndex={0}
      onSelect={() => {}}
    />,
  );
  const badges = screen.getAllByTestId("rail-badge");
  expect(badges.map((badge) => badge.getAttribute("data-kind"))).toEqual([
    "overdue",
    "count",
    "soon",
    "progress",
    "playing",
  ]);
  for (const badge of badges) expect(badge.getAttribute("aria-hidden")).toBe("true");
  expect(screen.getByText("99+")).toBeTruthy();
  expect(badges[3].getAttribute("data-fraction")).toBe("0.250");
});

it.each(["precision", "ambient", "cockpit"])("tem a mesma árvore no %s", (identity) => {
  render(
    <div data-identity={identity}>
      <NavRail items={ITEMS} currentIndex={0} onSelect={() => {}} />
    </div>,
  );
  expect(screen.getAllByRole("button")).toHaveLength(3);
});

it("no Relay, os itens são teclas e o atual fica afundado (CA7 da SPEC-101)", () => {
  render(<NavRail items={ITEMS} currentIndex={1} onSelect={() => {}} />);
  const classes = (element: Element) => element.getAttribute("class")?.split(/\s+/) ?? [];
  expect(classes(screen.getByRole("button", { name: /Tarefas/ }))).toContain(
    "relay:relay-key-pressed",
  );
  expect(classes(screen.getByRole("button", { name: "Ir para o painel Hoje" }))).toContain(
    "relay:relay-key",
  );
});
