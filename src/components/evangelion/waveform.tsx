// Copiado do Evangelion UI (https://www.ff.bio/ui/evangelion), arquivo `waveform.tsx`, licença MIT (LICENSE.txt
// nesta pasta). Mudanças do Skopia: só o traço, decorativo, sem eixo, trilhos, títulos nem legenda; cores por
// propriedade (`skin`); acesa até `fraction` e apagada depois; 30 quadros por segundo.
"use client";

import { useEffect, useRef } from "react";

export type WaveSkin = {
  /** the dim carrier tube behind the signal */
  back: string;
  main: [string, string, string];
  offset: string;
};

export interface EvaWaveformProps {
  skin: WaveSkin;
  /** Parte acesa, de 0 a 1. */
  fraction: number;
  /** Para no último quadro, com a onda baixa. */
  paused: boolean;
  className?: string;
}

const FRAME_INTERVAL_MS = 1000 / 30 - 2;
const CYCLES = 2.25;
const DRIFT = 0.28;

export function EvaWaveform({ skin, fraction, paused, className }: EvaWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ skin, fraction, paused });
  const syncRef = useRef<() => void>(() => {});

  useEffect(() => {
    propsRef.current = { skin, fraction, paused };
    syncRef.current();
  }, [skin, fraction, paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let last = 0;
    let elapsed = 0;

    const paint = () => {
      const { skin: colors, fraction: lit, paused: still } = propsRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
      if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const amp = h * (still ? 0.16 : 0.36);

      const tube = (
        off: number,
        color: (f: number) => string,
        lineWidth: number,
        strands: number,
      ) => {
        const steps = 72;
        for (let k = 0; k < strands; k++) {
          const f = k / Math.max(1, strands - 1);
          ctx.beginPath();
          for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const y =
              h / 2 +
              Math.sin(u * Math.PI * 2 * CYCLES - elapsed * 1.55 + off + f * 1.25) *
                amp *
                (0.7 + 0.3 * Math.sin(u * 9 + elapsed * 0.6));
            if (i === 0) ctx.moveTo(u * w, y);
            else ctx.lineTo(u * w, y);
          }
          ctx.strokeStyle = color(f);
          ctx.lineWidth = lineWidth;
          ctx.stroke();
        }
      };
      const wave = () => {
        tube(1.9 + DRIFT * 0.7, () => colors.back, 1.4, 3);
        tube(0, (f) => colors.main[f < 0.35 ? 0 : f < 0.7 ? 1 : 2], 1.4, 7);
        tube(DRIFT + 0.35, () => colors.offset, 1.2, 3);
      };
      const part = (from: number, to: number, alpha: number) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(from, 0, to - from, h);
        ctx.clip();
        ctx.globalAlpha = alpha;
        wave();
        ctx.restore();
      };
      part(0, w * lit, 1);
      part(w * lit, w, 0.28);
    };

    const moving = () => !propsRef.current.paused && !motion.matches;
    const tick = (now: number) => {
      raf = 0;
      if (!moving()) return paint();
      if (now - last >= FRAME_INTERVAL_MS) {
        elapsed += last === 0 ? 0 : Math.min(0.08, (now - last) / 1000);
        last = now;
        paint();
      }
      raf = requestAnimationFrame(tick);
    };
    const sync = () => {
      canvas.dataset.moving = String(moving());
      if (moving()) {
        if (!raf) {
          last = 0;
          raf = requestAnimationFrame(tick);
        }
      } else {
        cancelAnimationFrame(raf);
        raf = 0;
        paint();
      }
    };
    syncRef.current = sync;
    sync();
    const observer = new ResizeObserver(() => {
      if (!raf) paint();
    });
    observer.observe(canvas);
    motion.addEventListener("change", sync);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      motion.removeEventListener("change", sync);
      syncRef.current = () => {};
    };
  }, []);

  return (
    <canvas ref={canvasRef} aria-hidden="true" data-testid="eva-waveform" className={className} />
  );
}
