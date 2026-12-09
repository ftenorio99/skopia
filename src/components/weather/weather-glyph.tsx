import { CONDITION_LABELS } from "@/lib/weather/conditions";
import type { WeatherCondition } from "@/lib/weather/types";

// Ícones meteorológicos do painel Clima no Cabine v2 (SPEC-67, docs/design.md "Painel Clima"):
// dois tons por tokens, sem cor fixa. A estrutura (nuvem) fica em --v2-foreground com
// preenchimento em --v2-surface-raised; o sol e o raio em --v2-accent; gotas, flocos e faixas
// de neblina em --v2-muted. Cada desenho é reconhecível sem cor, pela forma.

const STRUCTURE = "fill-v2-surface-raised stroke-v2-foreground";
const ENERGY = "fill-v2-accent stroke-v2-accent";
const ENERGY_LINE = "fill-none stroke-v2-accent";
const WATER = "fill-v2-muted stroke-v2-muted";
const WATER_LINE = "fill-none stroke-v2-muted";

// Nuvem com a base em y = 19, de x ≈ 3 a x ≈ 20,5.
const CLOUD = "M7 19h10a3.5 3.5 0 0 0 .3-6.98a5 5 0 0 0-9.6-1.2A4.2 4.2 0 0 0 7 19Z";

// Gota em lágrima com a ponta em (x, y).
function drop(x: number, y: number) {
  return `M${x} ${y}c.8 1.2 1.2 1.9 1.2 2.5a1.2 1.2 0 0 1-2.4 0c0-.6.4-1.3 1.2-2.5Z`;
}

// Floco de seis pontas centrado em (x, y).
function flake(x: number, y: number) {
  const r = 1.6;
  const dx = r * Math.cos(Math.PI / 6);
  const dy = r / 2;
  return `M${x} ${y - r}V${y + r}M${x - dx} ${y - dy}L${x + dx} ${y + dy}M${x - dx} ${y + dy}L${x + dx} ${y - dy}`;
}

function Glyph({ condition }: { condition: WeatherCondition }) {
  switch (condition) {
    case "clear":
      return (
        <>
          <circle cx="12" cy="12" r="4.5" className={ENERGY} />
          <path
            className={ENERGY_LINE}
            d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"
          />
        </>
      );
    case "partly-cloudy":
      return (
        <>
          <circle cx="15" cy="8.5" r="3.5" className={ENERGY} />
          <path
            className={ENERGY_LINE}
            d="M15 2.5v1.5M21 8.5h-1.5M19.3 4.2l-1.1 1.1M10.7 4.2l1.1 1.1"
          />
          <path className={STRUCTURE} transform="translate(-1.5 1.5)" d={CLOUD} />
        </>
      );
    case "clouds":
      return (
        <>
          <path
            className="fill-none stroke-v2-muted"
            transform="translate(16 1) scale(0.72) translate(-12 0)"
            d={CLOUD}
          />
          <path className={STRUCTURE} transform="translate(-1 1)" d={CLOUD} />
        </>
      );
    case "fog":
      return (
        <>
          <path
            className="fill-none stroke-v2-foreground"
            d="M4.5 12.5a4 4 0 0 1 3.4-5.6a5 5 0 0 1 9.4 1.2a3.4 3.4 0 0 1 2.4 4.4"
          />
          <path className={WATER_LINE} d="M3.5 15.5h15M6.5 18.5h13M4.5 21.5h9" />
        </>
      );
    case "rain":
      return (
        <>
          <path className={STRUCTURE} transform="translate(0 -4)" d={CLOUD} />
          <path className={WATER} d={`${drop(8, 17)}${drop(12, 18.5)}${drop(16, 17)}`} />
        </>
      );
    case "snow":
      return (
        <>
          <path className={STRUCTURE} transform="translate(0 -4)" d={CLOUD} />
          <path
            className={WATER_LINE}
            d={`${flake(7.5, 18.5)}${flake(12, 20.5)}${flake(16.5, 18.5)}`}
          />
        </>
      );
    case "thunderstorm":
      return (
        <>
          <path className={STRUCTURE} transform="translate(0 -4)" d={CLOUD} />
          <path className={ENERGY} d="M12.8 13.5l-3 5h2.6l-1.6 4.5l4.2-6.2h-2.7l1.8-3.3Z" />
        </>
      );
    default:
      return (
        <>
          <path className="fill-none stroke-v2-muted" strokeDasharray="2 2" d={CLOUD} />
          <path
            className={WATER_LINE}
            d="M10.3 12.4a1.8 1.8 0 0 1 3.5.6c0 1.2-1.8 1.4-1.8 2.4M12 17.4h.01"
          />
        </>
      );
  }
}

type WeatherGlyphProps = {
  condition: WeatherCondition;
  className?: string;
  // Decorativo: sem `role="img"` nem nome, para quando o texto ao lado já diz tudo.
  decorative?: boolean;
};

export function WeatherGlyph({
  condition,
  className = "size-6",
  decorative = false,
}: WeatherGlyphProps) {
  const a11y = decorative
    ? ({ "aria-hidden": true } as const)
    : ({ role: "img", "aria-label": CONDITION_LABELS[condition] } as const);
  return (
    <svg
      {...a11y}
      data-condition={condition}
      viewBox="0 0 24 24"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 overflow-visible ${className}`}
    >
      <Glyph condition={condition} />
    </svg>
  );
}
