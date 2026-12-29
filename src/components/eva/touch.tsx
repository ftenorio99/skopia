"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import "./forms.css";

import { playSfx } from "@/components/evangelion/sfx";

const CHOICES = 'input[type="radio"], input[type="checkbox"], [role="radio"], [role="tab"]';
const COMMANDS = "button:not(:disabled), a[href]";

// Som de toque do kit (#127), uma vez por página, no layout raiz: `select` nas opções e `click` em
// botões e links. Só com "Visual e som"; o login, sem preferências carregadas, fica sempre mudo.
// O toque no rótulo chega aqui duas vezes, e só a do campo conta. Trazer esta peça também traz o
// eva.css, que veste Configurações e o login.
export function EvaTouch({ sound }: { sound: boolean }) {
  const enabled = usePathname() !== "/login" && sound;

  useEffect(() => {
    if (!enabled) return;
    function handleClick(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest(CHOICES)) void playSfx("select");
      else if (event.target.closest(COMMANDS)) void playSfx("click");
    }
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [enabled]);

  return null;
}
