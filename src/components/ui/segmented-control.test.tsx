import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { SegmentedControl } from "./segmented-control";

afterEach(cleanup);

const classes = (element: Element) => element.getAttribute("class")?.split(/\s+/) ?? [];

const OPTIONS = [
  { value: "next", label: "Próximas", count: 5 },
  { value: "undated", label: "Sem data" },
] as const;

it("marca o ativo com aria-pressed e mostra a contagem", () => {
  render(<SegmentedControl label="Filtro" options={OPTIONS} value="next" onChange={() => {}} />);
  expect(screen.getByRole("group", { name: "Filtro" })).toBeTruthy();
  const active = screen.getByRole("button", { name: /^Próximas/ });
  expect(active.getAttribute("aria-pressed")).toBe("true");
  expect(classes(active)).toEqual(expect.arrayContaining(["bg-v2-accent", "min-h-11"]));
  expect(screen.getByRole("button", { name: "Sem data" }).getAttribute("aria-pressed")).toBe(
    "false",
  );
});

it("avisa a troca", () => {
  const onChange = vi.fn();
  render(<SegmentedControl label="Filtro" options={OPTIONS} value="next" onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: "Sem data" }));
  expect(onChange).toHaveBeenCalledWith("undated");
});

it("no Relay, cada botão é uma tecla e o ativo fica afundado (CA7 da SPEC-101)", () => {
  render(<SegmentedControl label="Filtro" options={OPTIONS} value="next" onChange={() => {}} />);
  const active = screen.getByRole("button", { name: /^Próximas/ });
  const other = screen.getByRole("button", { name: "Sem data" });
  expect(classes(active)).toContain("relay:relay-key-pressed");
  expect(classes(active)).not.toContain("relay:relay-key");
  expect(classes(other)).toEqual(expect.arrayContaining(["relay:relay-key"]));
});
