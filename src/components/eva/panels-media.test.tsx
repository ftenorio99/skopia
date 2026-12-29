import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { monotonePath } from "@/components/evangelion/area-chart";

import { contourPaths } from "./contours";
import { EvaForecastChart } from "./panels-media";
import { EvaNumeral } from "./panels";

afterEach(cleanup);

const day = (min: number | null, max: number | null, index: number) => ({
  date: `2026-01-1${index}`,
  condition: "clear" as const,
  min,
  max,
});

describe("EvaForecastChart", () => {
  it("é decorativo e deixa de fora o dia sem temperatura", () => {
    render(<EvaForecastChart days={[day(1, 9, 0), day(null, 8, 1), day(2, 7, 2)]} />);
    const chart = screen.getByTestId("eva-area");
    expect(chart.getAttribute("aria-hidden")).toBe("true");
    expect(chart.querySelectorAll(".eu-ac-stop")).toHaveLength(2);
    expect(chart.innerHTML).not.toContain("NaN");
  });

  it("não desenha com menos de dois dias conhecidos", () => {
    const { container } = render(<EvaForecastChart days={[day(1, 9, 0), day(null, null, 1)]} />);
    expect(container.childElementCount).toBe(0);
  });

  it("aguenta todas as temperaturas iguais", () => {
    render(<EvaForecastChart days={[day(5, 5, 0), day(5, 5, 1)]} />);
    expect(screen.getByTestId("eva-area").innerHTML).not.toContain("NaN");
  });
});

describe("EvaNumeral", () => {
  it("mostra o sinal no mostrador e o grau ao lado", () => {
    const { container } = render(<EvaNumeral text="-12°" />);
    expect(container.textContent).toBe("-12°");
    expect(container.querySelector("[data-suffix]")?.getAttribute("data-suffix")).toBe("°");
  });
});

it("monotonePath passa pelos pontos dados", () => {
  expect(
    monotonePath([
      [0, 0],
      [10, 5],
    ]),
  ).toMatch(/^M0\.0,0\.0C.* 10\.0,5\.0$/);
});

it("contourPaths desenha um caminho por nível e nada acima do relevo", () => {
  const [low, none] = contourPaths([0.2, 9]);
  expect(low).toMatch(/^M[\d.]+ [\d.]+L/);
  expect(none).toBe("");
});
