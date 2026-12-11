import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { Card } from "./card";

afterEach(cleanup);

const classes = (element: Element) => element.getAttribute("class")?.split(/\s+/) ?? [];

it("usa a superfície, o fio e o raio da identidade", () => {
  render(<Card data-testid="card">Conteúdo</Card>);
  const card = screen.getByTestId("card");
  expect(card.tagName).toBe("DIV");
  expect(classes(card)).toEqual(
    expect.arrayContaining(["bg-v2-surface", "border-v2-border", "rounded-v2-card"]),
  );
  expect(card.textContent).toContain("Conteúdo");
});

it("aceita outro elemento e classes extras", () => {
  render(
    <Card as="section" aria-label="Resumo" className="p-4">
      x
    </Card>,
  );
  const card = screen.getByRole("region", { name: "Resumo" });
  expect(classes(card)).toEqual(expect.arrayContaining(["p-4", "bg-v2-surface"]));
});
