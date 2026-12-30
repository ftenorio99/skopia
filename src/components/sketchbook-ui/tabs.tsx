// Copiado do sketchbook-ui (https://github.com/SarthakRawat-1/sketchbook-ui, commit 1377765), arquivo
// `src/components/tabs/Tabs.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; o comportamento vem do Radix, que já está no projeto; só a variante em pílula; alvo de
// 44 px; foco com o anel da Cabine. O `PillGroup` é do Skopia: rádios nativos com o mesmo desenho.
"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import { useId, type ComponentProps, type ReactNode } from "react";

import { Outline } from "./outline";
import { pill } from "./paths";

const TAB = pill(140, 46);
const OPTION = pill(92, 56);

export const Tabs = TabsPrimitive.Root;
export const TabsContent = TabsPrimitive.Content;

export function TabsList({ className = "", ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List data-slot="tabs-list" className={`sk-tabs ${className}`} {...props} />;
}

export function TabsTrigger({ children, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger data-slot="tabs-trigger" className="sk-pill" {...props}>
      <Outline shape={TAB} />
      {children}
    </TabsPrimitive.Trigger>
  );
}

export function PillGroup({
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
    <div role="radiogroup" aria-label={label} data-slot="pill-group" className="sk-tabs">
      {options.map((option) => (
        <label key={option.value} data-slot="pill-group-item" className="sk-pill sk-option">
          <Outline shape={OPTION} />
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
