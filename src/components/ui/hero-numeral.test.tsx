import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { HeroNumeral, type HeroSize } from "./hero-numeral";

afterEach(cleanup);

const classes = (element: Element) => element.getAttribute("class")?.split(/\s+/) ?? [];

it.each<[HeroSize, string]>([
  ["xl", "text-[124px]"],
  ["l", "text-[88px]"],
  ["m", "text-[56px]"],
  ["s", "text-[32px]"],
])("o tamanho %s usa %s, tabular e na fonte display", (size, className) => {
  render(<HeroNumeral value="10:42" size={size} />);
  const value = screen.getByText("10:42");
  expect(classes(value)).toEqual(
    expect.arrayContaining([className, "tabular-nums", "font-v2-display"]),
  );
});

it("mostra o rótulo e a unidade quando passados", () => {
  render(<HeroNumeral value="27" unit="°C" label="Sensação 29°" />);
  expect(screen.getByText("°C")).toBeTruthy();
  expect(screen.getByText("Sensação 29°")).toBeTruthy();
});

it("o padrão é o xl", () => {
  render(<HeroNumeral value="7" />);
  expect(classes(screen.getByText("7"))).toEqual(expect.arrayContaining(["text-[124px]"]));
});

it("no Relay, o número fica no visor (CA7 da SPEC-101)", () => {
  render(<HeroNumeral value="10:42" />);
  expect(classes(screen.getByText("10:42"))).toContain("relay:relay-visor");
});
