"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";

import { ACCENTS, THEMES, type Accent, type Theme } from "@/lib/preferences/options";

import type { SaveState } from "./actions";

export type PanelItem = { id: string; title: string; visible: boolean };

export type SettingsFormProps = {
  theme: Theme;
  accent: Accent;
  // Todos os painéis do registro, na ordem salva.
  panels: PanelItem[];
  initial: string;
  action: (state: SaveState, formData: FormData) => Promise<SaveState>;
};

// Classes dos tokens do docs/design.md.
const LEGEND_CLASS = "mb-2 text-xs uppercase tracking-[0.08em] text-muted-foreground";
const OPTION_CLASS =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-base px-3 has-[:checked]:bg-muted has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring";
const CONTROL_CLASS = "size-5 accent-accent";
const SMALL_BUTTON_CLASS =
  "min-h-11 min-w-11 rounded-base border border-border px-3 text-sm text-foreground hover:bg-muted focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";
const BUTTON_CLASS =
  "min-h-11 w-full rounded-base bg-primary px-4 font-semibold text-primary-foreground transition-transform duration-150 hover:opacity-90 hover:shadow-primary-hover active:scale-[0.96] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none";

const IDLE: SaveState = { status: "idle" };

// Formulário de /settings (SPEC-10): tema, cor de ação e painéis, gravados juntos em "Salvar".
export function SettingsForm(props: SettingsFormProps) {
  const [theme, setTheme] = useState(props.theme);
  const [accent, setAccent] = useState(props.accent);
  const [panels, setPanels] = useState(props.panels);
  const [initial, setInitial] = useState(props.initial);
  const [state, formAction, pending] = useActionState(props.action, IDLE);

  // O FormData sai do DOM no envio, e o React não limpa o formulário depois da action
  // (o estado controlado continua com o que a pessoa escolheu). Enquanto um envio está em
  // andamento, outro não sai (CA14).
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  function move(index: number, delta: -1 | 1) {
    setPanels((current) => {
      const next = [...current];
      const [item] = next.splice(index, 1);
      next.splice(index + delta, 0, item);
      return next;
    });
  }

  function toggleVisible(id: string) {
    setPanels((current) =>
      current.map((panel) => (panel.id === id ? { ...panel, visible: !panel.visible } : panel)),
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <fieldset>
        <legend className={LEGEND_CLASS}>Tema</legend>
        <div className="flex flex-wrap gap-2">
          {THEMES.map((option) => (
            <label key={option.code} className={OPTION_CLASS}>
              <input
                type="radio"
                name="theme"
                value={option.code}
                checked={theme === option.code}
                onChange={() => setTheme(option.code)}
                className={CONTROL_CLASS}
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={LEGEND_CLASS}>Cor de ação</legend>
        <div className="flex flex-wrap gap-2">
          {ACCENTS.map((option) => (
            <label key={option.code} className={OPTION_CLASS}>
              <input
                type="radio"
                name="accent"
                value={option.code}
                checked={accent === option.code}
                onChange={() => setAccent(option.code)}
                className={CONTROL_CLASS}
              />
              <span
                data-accent={option.code}
                aria-hidden="true"
                className="size-4 rounded-full bg-accent"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={LEGEND_CLASS}>Painéis</legend>
        <ol className="flex flex-col gap-2">
          {panels.map((panel, index) => (
            <li
              key={panel.id}
              className="flex flex-wrap items-center gap-2 rounded-card border border-border bg-card px-3 py-2"
            >
              <input type="hidden" name="order" value={panel.id} />
              {!panel.visible && <input type="hidden" name="hidden" value={panel.id} />}
              <span className="min-w-24 flex-1 font-semibold">{panel.title}</span>
              <label className={OPTION_CLASS}>
                <input
                  type="checkbox"
                  checked={panel.visible}
                  onChange={() => toggleVisible(panel.id)}
                  aria-label={`${panel.title} visível`}
                  className={CONTROL_CLASS}
                />
                Visível
              </label>
              <label className={OPTION_CLASS}>
                <input
                  type="radio"
                  name="initial"
                  value={panel.id}
                  checked={initial === panel.id}
                  onChange={() => setInitial(panel.id)}
                  aria-label={`${panel.title} inicial`}
                  className={CONTROL_CLASS}
                />
                Inicial
              </label>
              <button
                type="button"
                onClick={() => move(index, -1)}
                disabled={index === 0}
                aria-label={`Subir ${panel.title}`}
                className={SMALL_BUTTON_CLASS}
              >
                Subir
              </button>
              <button
                type="button"
                onClick={() => move(index, 1)}
                disabled={index === panels.length - 1}
                aria-label={`Descer ${panel.title}`}
                className={SMALL_BUTTON_CLASS}
              >
                Descer
              </button>
            </li>
          ))}
        </ol>
      </fieldset>

      <button type="submit" disabled={pending} className={BUTTON_CLASS}>
        {pending ? "Salvando…" : "Salvar"}
      </button>
      {!pending && state.status === "saved" && (
        <p role="status" className="text-sm text-muted-foreground">
          Preferências salvas.
        </p>
      )}
      {!pending && state.status === "error" && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
    </form>
  );
}
