import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { StatusBadge, type StatusLevel } from "./status-badge";

afterEach(cleanup);

const classes = (element: Element) => element.getAttribute("class")?.split(/\s+/) ?? [];

it.each<[StatusLevel, string, string]>([
  ["critical", "▲", "bg-v2-danger"],
  ["action", "●", "bg-v2-accent"],
  ["info", "○", "bg-v2-control"],
])("o nível %s tem forma, cor e rótulo", (level, symbol, color) => {
  render(<StatusBadge level={level}>CI falhou</StatusBadge>);
  const badge = screen.getByText("CI falhou");
  expect(classes(badge)).toEqual(expect.arrayContaining([color]));
  expect(badge.getAttribute("data-level")).toBe(level);
  const mark = screen.getByText(symbol);
  expect(mark.getAttribute("aria-hidden")).toBe("true");
});

it.each(["precision", "ambient", "cockpit"])("renderiza no %s", (identity) => {
  render(
    <div data-identity={identity}>
      <StatusBadge level="info">Em andamento</StatusBadge>
    </div>,
  );
  expect(screen.getByText("Em andamento")).toBeTruthy();
});
