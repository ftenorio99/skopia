// Copiado do neobrutalism-components (https://github.com/ekmas/neobrutalism-components, commit d9bc689), arquivo
// `src/components/ui/toggle-group.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; é um grupo de rádios nativos, porque só uma opção vale por vez; alvo de 44 px;
// foco com o anel da Cabine.
"use client";

import { useId, type ReactNode } from "react";

export function ToggleGroup({
  label,
  options,
  value,
  disabled = false,
  onChange,
}: {
  label: string;
  options: readonly { value: string; content: ReactNode }[];
  value: string | null;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} data-slot="toggle-group" className="nb-toggles">
      {options.map((option) => (
        <label key={option.value} data-slot="toggle-group-item" className="nb-toggle">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            disabled={disabled}
            onChange={() => onChange(option.value)}
          />
          {option.content}
        </label>
      ))}
    </div>
  );
}
