// Copiado do sketchbook-ui (https://github.com/SarthakRawat-1/sketchbook-ui, commit 1377765), arquivo
// `src/components/spinner/Spinner.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// só a ampulheta, decorativa: o painel já anuncia a busca.
import {
  HOURGLASS_OUTLINE,
  HOURGLASS_SAND_BOT,
  HOURGLASS_SAND_TOP,
  HOURGLASS_STREAM,
} from "./paths";

export function Spinner() {
  return (
    <svg aria-hidden="true" data-slot="spinner" viewBox="0 0 40 40" className="sk-spinner">
      <path d={HOURGLASS_SAND_TOP} className="sk-sand" />
      <path d={HOURGLASS_SAND_BOT} className="sk-sand" />
      <path d={HOURGLASS_STREAM} className="sk-sand-stream" />
      <path d={HOURGLASS_OUTLINE} className="sk-line" />
    </svg>
  );
}
