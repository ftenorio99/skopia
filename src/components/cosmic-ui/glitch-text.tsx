// Copiado do Cosmic UI, do registro do site (https://cosmic-ui.com/r/react/glitch-text.json, lido em
// 2026-12-29), de Left4code (LICENSE.txt, nesta pasta). Mudanças do Skopia: marcação React; a decodificação
// anda a cada 60 ms, e não a cada quadro, e dura 600 ms; sem o glitch ao apontar, porque o painel é tocado, e
// não apontado; o texto inteiro fica no lugar para o leitor de tela enquanto as letras embaralham.
"use client";

import { useEffect, useState } from "react";

const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&*+=<>/[]{}";
const STEP_MS = 60;
const DURATION_MS = 600;

const still = () =>
  document.hidden || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

// Cada letra assenta na sua hora, da esquerda para a direita.
function scramble(text: string, progress: number) {
  const chars = [...text];
  return chars
    .map((char, index) =>
      char === " " || progress > (index / chars.length) * 0.75 + 0.25
        ? char
        : GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
    )
    .join("");
}

export function GlitchText({ text }: { text: string }) {
  const [shown, setShown] = useState<{ text: string; glyphs: string } | null>(null);

  useEffect(() => {
    if (still()) return;
    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      const progress = (step * STEP_MS) / DURATION_MS;
      if (progress >= 1) {
        clearInterval(timer);
        setShown(null);
      } else {
        setShown({ text, glyphs: scramble(text, progress) });
      }
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [text]);

  if (shown?.text !== text) return text;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{shown.glyphs}</span>
    </>
  );
}
