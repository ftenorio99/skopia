import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { Pager } from "./pager";

afterEach(cleanup);

const classes = (element: Element) => element.getAttribute("class")?.split(/\s+/) ?? [];

it("mostra N de M e troca de página", () => {
  const onPrevious = vi.fn();
  const onNext = vi.fn();
  render(<Pager page={2} pageCount={3} onPrevious={onPrevious} onNext={onNext} />);
  expect(screen.getByText("2 de 3")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Página anterior" }));
  fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
  expect(onPrevious).toHaveBeenCalledTimes(1);
  expect(onNext).toHaveBeenCalledTimes(1);
});

it("desabilita nas pontas", () => {
  render(<Pager page={1} pageCount={1} onPrevious={() => {}} onNext={() => {}} />);
  expect(
    screen.getByRole("button", { name: "Página anterior" }) as HTMLButtonElement,
  ).toHaveProperty("disabled", true);
  expect(
    screen.getByRole("button", { name: "Próxima página" }) as HTMLButtonElement,
  ).toHaveProperty("disabled", true);
});

it("tem controles de 44 px", () => {
  render(<Pager page={1} pageCount={2} onPrevious={() => {}} onNext={() => {}} />);
  expect(classes(screen.getByRole("button", { name: "Próxima página" }))).toEqual(
    expect.arrayContaining(["size-11"]),
  );
});
