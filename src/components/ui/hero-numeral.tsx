export type HeroSize = "xl" | "l" | "m" | "s";

// Tamanhos do número herói (SPEC-93): 124, 88, 56 e 32 px.
const SIZES: Record<HeroSize, string> = {
  xl: "text-[124px]",
  l: "text-[88px]",
  m: "text-[56px]",
  s: "text-[32px]",
};

type HeroNumeralProps = {
  value: string;
  size?: HeroSize;
  label?: string;
  unit?: string;
};

// Número herói na fonte display da identidade, com algarismos tabulares (SPEC-93, item 1). No Relay
// (SPEC-101) o número fica num visor OLED.
export function HeroNumeral({ value, size = "xl", label, unit }: HeroNumeralProps) {
  return (
    <div data-size={size} className="flex flex-col gap-1">
      <p className="flex items-baseline gap-1 text-v2-foreground">
        <span
          className={`font-v2-display leading-none tabular-nums [font-weight:var(--v2-display-weight)] [letter-spacing:var(--v2-display-tracking)] relay:relay-visor ${SIZES[size]}`}
        >
          {value}
        </span>
        {unit !== undefined && (
          <span className="text-[15px] font-semibold text-v2-muted">{unit}</span>
        )}
      </p>
      {label !== undefined && <p className="text-[13px] font-semibold text-v2-muted">{label}</p>}
    </div>
  );
}
