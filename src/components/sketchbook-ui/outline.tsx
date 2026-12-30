// Copiado do sketchbook-ui (https://github.com/SarthakRawat-1/sketchbook-ui, commit 1377765), `SketchPaper` e
// `SketchBorder` de `src/lib`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia: um componente só; o SVG estica
// com o elemento e o traço mantém a espessura, sem medir nada; sem o ruído e sem filtros, que quase não aparecem e
// pesam; a sombra é uma cópia deslocada da forma; as cores vêm do kit.css.
import type { ReactNode } from "react";

import type { SketchShape } from "./paths";

// Desenho de fundo de uma peça: papel, contorno e, com `shadow`, a sombra. Ocupa o elemento inteiro, que precisa ser
// posicionado. O SVG de fora não tem `viewBox`, então `x` e `y` dos de dentro são pixels.
export function Outline({
  shape,
  shadow = false,
  children,
}: {
  shape: SketchShape;
  shadow?: boolean;
  // Desenhos extras, na caixa da forma.
  children?: ReactNode;
}) {
  const box = {
    width: "100%",
    height: "100%",
    viewBox: `0 0 ${shape.width} ${shape.height}`,
    preserveAspectRatio: "none",
    overflow: "visible",
  };
  return (
    <svg aria-hidden="true" data-slot="outline" className="sk-outline">
      {shadow && (
        <svg {...box} x="3" y="3">
          <path d={shape.fill} className="sk-shadow" />
        </svg>
      )}
      <svg {...box}>
        <path d={shape.fill} className="sk-fill" />
        {children}
        <path d={shape.line} className="sk-line" />
      </svg>
      <svg {...box} x="1" y="1">
        <path d={shape.echo} className="sk-echo" />
      </svg>
    </svg>
  );
}
