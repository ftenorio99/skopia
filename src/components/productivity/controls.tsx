"use client";

import type { ReactNode } from "react";

import { useIsEva } from "@/components/cabine-v2/identity-context";
import { EvaCommandButton, EvaOptions } from "@/components/eva/lazy";
import {
  PRODUCTIVITY_OPTION_CLASS,
  PRODUCTIVITY_PRIMARY_CLASS,
  PRODUCTIVITY_SECONDARY_CLASS,
} from "@/lib/cabine-v2/classes";

import { ControlGlyph } from "./control-icons";

export type CommandButtonProps = {
  icon: "play" | "pause" | "reset" | "next" | "dismiss";
  primary?: boolean;
  disabled: boolean;
  onClick: () => void;
  children: string;
};

// Controle grande com ícone e texto. Na identidade Evangelion, o Button do kit (SPEC-122).
export function CommandButton(props: CommandButtonProps) {
  const eva = useIsEva();
  if (eva) return <EvaCommandButton {...props} />;
  const { icon, primary = false, disabled, onClick, children } = props;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={primary ? PRODUCTIVITY_PRIMARY_CLASS : PRODUCTIVITY_SECONDARY_CLASS}
    >
      <ControlGlyph icon={icon} />
      {children}
    </button>
  );
}

export type OptionsProps<T extends string | number> = {
  label: string;
  options: readonly { value: T; content: ReactNode }[];
  value: T | null;
  disabled: boolean;
  onSelect: (value: T) => void;
};

// Fases do pomodoro e durações do timer. Na identidade Evangelion, o Segmented Control do kit.
export function Options<T extends string | number>(props: OptionsProps<T>) {
  const eva = useIsEva();
  const { label, options, value, disabled, onSelect } = props;
  if (eva) {
    return (
      <EvaOptions
        label={label}
        options={options.map((option) => ({
          value: String(option.value),
          content: option.content,
        }))}
        value={value === null ? null : String(value)}
        disabled={disabled}
        onSelect={(selected) => {
          const option = options.find((item) => String(item.value) === selected);
          if (option) onSelect(option.value);
        }}
      />
    );
  }
  return (
    <div role="group" aria-label={label} className="flex gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          disabled={disabled}
          onClick={() => onSelect(option.value)}
          className={PRODUCTIVITY_OPTION_CLASS}
        >
          {option.content}
        </button>
      ))}
    </div>
  );
}
