"use client";

import { useState, useSyncExternalStore } from "react";

import { useKeepScreenOn } from "@/components/wake-lock/use-keep-screen-on";
import { isWakeLockSupported, writeKeepScreenOn } from "@/lib/wake-lock/keep-screen-on";

import { CONTROL_CLASS, LEGEND_CLASS, OPTION_CLASS } from "./settings-classes";

const subscribeNoop = () => () => {};

// Opções que valem só neste aparelho e na hora, sem o "Salvar" (#161). É um formulário próprio,
// sem envio, porque as identidades com kit vestem os controles por `main form`.
export function DeviceSection() {
  const keepScreenOn = useKeepScreenOn();
  // Nulo até a hidratação: antes dela, um toque marcaria a caixa sem guardar a escolha.
  const supported = useSyncExternalStore<boolean | null>(
    subscribeNoop,
    isWakeLockSupported,
    () => null,
  );
  const [saveFailed, setSaveFailed] = useState(false);

  return (
    <form aria-label="Opções deste aparelho" onSubmit={(event) => event.preventDefault()}>
      <fieldset>
        <legend className={LEGEND_CLASS}>Neste aparelho</legend>
        <div className="flex flex-col gap-3 rounded-v2-card border border-v2-border bg-v2-surface p-3">
          <label
            className={`${OPTION_CLASS} has-[:disabled]:cursor-not-allowed ${supported === false ? "opacity-50" : ""}`}
          >
            <input
              type="checkbox"
              checked={supported === true && keepScreenOn}
              disabled={supported !== true}
              onChange={(event) => setSaveFailed(!writeKeepScreenOn(event.target.checked))}
              className={CONTROL_CLASS}
            />
            Manter tela acesa
          </label>
          <p className="text-xs text-v2-muted">
            Vale só neste aparelho, com o Skopia aberto nos painéis e fora do horário do modo
            noturno. O aparelho pode recusar com pouca bateria ou em economia de energia.
          </p>
          {supported === false && (
            <p className="text-xs text-v2-muted">Este navegador não permite manter a tela acesa.</p>
          )}
          {saveFailed && (
            <p role="alert" className="text-sm text-v2-danger">
              Não foi possível guardar a opção neste navegador.
            </p>
          )}
        </div>
      </fieldset>
    </form>
  );
}
