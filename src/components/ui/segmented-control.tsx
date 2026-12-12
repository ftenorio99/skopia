"use client";

export type SegmentedOption<T extends string> = { value: T; label: string; count?: number };

type SegmentedControlProps<T extends string> = {
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
};

const BUTTON =
  "flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-v2-control px-3 text-[15px] font-semibold whitespace-nowrap transition-colors duration-200 ease-out motion-reduce:transition-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus";

// Grupo de botões de 44 px com `aria-pressed` (SPEC-93, item 1); o ativo em `--v2-accent`. No Relay
// (SPEC-101) cada botão é uma tecla física, e o ativo fica afundado.
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-wrap gap-1 rounded-v2-control bg-v2-control p-1"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`${BUTTON} ${active ? "bg-v2-accent text-v2-on-accent relay:relay-key-pressed" : "text-v2-foreground mouse:hover:bg-v2-surface-raised relay:bg-v2-surface-raised relay:relay-key"}`}
          >
            {option.label}
            {option.count !== undefined && <span className="tabular-nums">{option.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
