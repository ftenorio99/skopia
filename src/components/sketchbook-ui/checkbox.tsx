// Copiado do sketchbook-ui (https://github.com/SarthakRawat-1/sketchbook-ui, commit 1377765), arquivo
// `src/components/checkbox/Checkbox.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// só o desenho da caixa, sem o campo; o traço da marca se desenha só com `draw`.
import { Outline } from "./outline";
import { CHECK_MARK, CHECKBOX } from "./paths";

export function Checkbox({ checked, draw = false }: { checked: boolean; draw?: boolean }) {
  return (
    <span aria-hidden="true" data-slot="checkbox" data-checked={checked} className="sk-checkbox">
      <Outline shape={CHECKBOX}>
        {checked && (
          <path d={CHECK_MARK} pathLength={100} data-draw={draw} className="sk-check-mark" />
        )}
      </Outline>
    </span>
  );
}
