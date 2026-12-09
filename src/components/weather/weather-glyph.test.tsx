import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CONDITION_LABELS } from "@/lib/weather/conditions";
import type { WeatherCondition } from "@/lib/weather/types";

import { WeatherGlyph } from "./weather-glyph";

const CONDITIONS = Object.keys(CONDITION_LABELS) as WeatherCondition[];

describe("WeatherGlyph (SPEC-67, CA5)", () => {
  it("desenha os 8 casos com o nome da condição e desenhos diferentes entre si", () => {
    const drawings = new Set<string>();
    for (const condition of CONDITIONS) {
      const { unmount } = render(<WeatherGlyph condition={condition} />);
      const icon = screen.getByRole("img", { name: CONDITION_LABELS[condition] });
      drawings.add(icon.innerHTML);
      unmount();
    }
    expect(CONDITIONS).toHaveLength(8);
    expect(drawings.size).toBe(8);
  });

  it("usa só classes de cor por token, sem cor fixa no SVG", () => {
    for (const condition of CONDITIONS) {
      const { container, unmount } = render(<WeatherGlyph condition={condition} />);
      const html = container.innerHTML;
      expect(html).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|oklch\(|currentColor/i);
      for (const shape of container.querySelectorAll("path, circle")) {
        expect(shape.getAttribute("class")).toMatch(/stroke-v2-/);
        expect(shape.hasAttribute("fill")).toBe(false);
        expect(shape.hasAttribute("stroke")).toBe(false);
      }
      unmount();
    }
  });

  it("pinta o sol e o raio no acento, a água no tom secundário e a nuvem no primeiro plano", () => {
    const { container: clear } = render(<WeatherGlyph condition="clear" />);
    expect(clear.querySelector("circle")?.getAttribute("class")).toContain("fill-v2-accent");
    const { container: storm } = render(<WeatherGlyph condition="thunderstorm" />);
    const [cloud, bolt] = storm.querySelectorAll("path");
    expect(cloud.getAttribute("class")).toContain("stroke-v2-foreground");
    expect(bolt.getAttribute("class")).toContain("fill-v2-accent");
    const { container: rain } = render(<WeatherGlyph condition="rain" />);
    expect(rain.querySelectorAll("path")[1].getAttribute("class")).toContain("fill-v2-muted");
  });

  it("no modo decorativo fica sem role e com aria-hidden", () => {
    const { container } = render(<WeatherGlyph condition="clear" decorative />);
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.hasAttribute("role")).toBe(false);
    expect(svg.hasAttribute("aria-label")).toBe(false);
  });
});
