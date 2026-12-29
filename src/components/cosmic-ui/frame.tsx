// Copiado do Cosmic UI (https://github.com/rizznme/cosmic-ui, commit 847dc60), arquivo
// `src/components/ui/react/frame.tsx`, de Left4code (MIT, em LICENSE.txt, nesta pasta). Mudanças do
// Skopia: só a forma `paths`, com os desenhos já em TypeScript (paths.ts); sem o `watchAppear`, sem os
// atributos da página de documentação; fora do leitor de tela; e o tamanho guardado sai na limpeza,
// para outro desenho no mesmo lugar ser refeito.
"use client";

import { type Paths, setupSvgRenderer } from "@left4code/svg-renderer";
import { useEffect, useLayoutEffect, useRef } from "react";

// No servidor o React avisa sobre o useLayoutEffect; no navegador, ele desenha antes da primeira
// pintura, para o texto nunca aparecer sem a moldura.
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function Frame({ paths, className }: { paths: Paths; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const renderer = setupSvgRenderer({ el, paths });
    return () => {
      renderer.destroy();
      el.removeAttribute("data-width");
    };
  }, [paths]);

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      data-frame=""
      className={className ? `cx-frame ${className}` : "cx-frame"}
      xmlns="http://www.w3.org/2000/svg"
    />
  );
}
