// Copiado do Evangelion UI (https://www.ff.bio/ui/evangelion), arquivo `hex-field.tsx`, licença MIT (LICENSE.txt
// nesta pasta). Mudanças do Skopia: sem o modo spread, as placas, as faixas e a interação com o ponteiro; cores por propriedade (`skin`); `paused`; 30 quadros
// por segundo; decorativo (`aria-hidden`).
"use client";

import { useEffect, useRef } from "react";
import type { FieldSkin } from "./field-skin";
import "./styles/evangelion-hex-field.css";

/**
 * EvaHexField: a live hexagonal lattice on a canvas. `operation` is a calm ember cluster; `breach`
 * is a crimson body that spreads over the field.
 */

export type EvaHexFieldMode = "operation" | "breach";

export interface EvaHexFieldProps {
  mode?: EvaHexFieldMode;
  /** 0 to 100: how strong the field reads */
  intensity?: number;
  /** Cores do canvas, que não lê CSS. */
  skin: FieldSkin;
  /** Congela o campo no último quadro (modo noturno, painel fora de vista). */
  paused?: boolean;
  className?: string;
}

// O campo se move devagar: 30 quadros por segundo bastam e poupam bateria, porque o painel fica
// ligado o dia todo. O original desenha a cada quadro da tela.
const FRAME_INTERVAL_MS = 1000 / 30 - 2;

export function EvaHexField({
  mode = "operation",
  intensity = 74,
  skin,
  paused = false,
  className,
}: EvaHexFieldProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ mode, intensity, skin, paused });
  // Ligado pelo efeito do canvas: redesenha e retoma (ou para) o laço quando as props mudam.
  const syncRef = useRef<() => void>(() => {});

  useEffect(() => {
    propsRef.current = { mode, intensity, skin, paused };
    syncRef.current();
  }, [mode, intensity, skin, paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let visible = true;
    let raf = 0;
    let lastFrame = 0;
    let cachedW = Math.max(1, Math.floor(canvas.clientWidth || wrap.clientWidth || 320));
    let cachedH = Math.max(1, Math.floor(canvas.clientHeight || wrap.clientHeight || 220));
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const startLoop = () => {
      if (reducedMotion || propsRef.current.paused || !visible || document.hidden || raf) return;
      raf = window.requestAnimationFrame(tick);
    };
    const stopLoop = () => {
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible) {
          drawNow();
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.05 },
    );
    io.observe(wrap);

    const drawHexPath = (cx: number, cy: number, r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        // Pointy-top hexagon: vertices at -90deg, -30deg, 30deg, 90deg, 150deg, 210deg
        const angle = (Math.PI / 3) * i - Math.PI / 2;
        const px = cx + r * Math.cos(angle);
        const py = cy + r * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    const draw = (now: number) => {
      const w = cachedW;
      const h = cachedH;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const t = reducedMotion ? 0 : now * 0.001;
      const { mode: curMode, intensity: rawInt, skin } = propsRef.current;
      const strength = Math.max(0.15, Math.min(1, rawInt / 100));

      // 1. Measured deep cobalt -> dark teal -> dark emerald void background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, skin.bg[0]);
      bgGrad.addColorStop(0.42, skin.bg[1]);
      bgGrad.addColorStop(1, skin.bg[2]);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Pointy-top hex lattice (~22 columns across width, matching measured 447px frame)
      const cols = Math.max(14, Math.min(24, Math.round(w / 20)));
      const dx = w / cols;
      const r = dx / Math.sqrt(3);
      const dy = r * 1.5;
      const rows = Math.ceil(h / dy) + 2;

      // Vertical phosphor wireframe gradient (#2c35a8 -> #1c7c88 -> #26b842)
      const wireGrad = ctx.createLinearGradient(0, 0, 0, h);
      wireGrad.addColorStop(0, skin.wire[0]);
      wireGrad.addColorStop(0.32, skin.wire[1]);
      wireGrad.addColorStop(0.68, skin.wire[2]);
      wireGrad.addColorStop(1, skin.wire[3]);

      // Evaluate energy per hex cell and fill hot cells first
      for (let row = -1; row <= rows; row++) {
        const y = row * dy + r * 0.4;
        const xOff = row % 2 === 0 ? 0 : dx * 0.5;
        for (let col = -1; col <= cols + 1; col++) {
          const x = col * dx + xOff;
          const nx = x / w;
          const ny = y / h;

          let e = 0;

          if (curMode === "operation") {
            // Tight centered orange-ember cluster (Image 1)
            const dist = Math.hypot((nx - 0.5) * 1.05, (ny - 0.43) * 1.05);
            const pulse = 0.012 * Math.sin(t * 2.6 + nx * 6 + ny * 5);
            const radius = 0.08 + strength * 0.065 + pulse;
            e = Math.max(0, 1 - dist / radius);
          } else {
            // Asymmetric crimson spatial breach + satellite cluster (Image 2)
            const swayX = 0.018 * Math.sin(t * 1.4);
            const swayY = 0.015 * Math.cos(t * 1.1);
            // Primary multi-lobe body
            const d1 = Math.hypot((nx - (0.43 + swayX)) * 1.15, (ny - (0.48 + swayY)) * 0.92);
            const d2 = Math.hypot((nx - (0.37 - swayX * 0.6)) * 1.35, (ny - 0.3) * 1.15);
            const d3 = Math.hypot((nx - (0.55 + swayX * 0.5)) * 1.15, (ny - 0.56) * 1.2);
            // Secondary lower-right satellite cluster
            const dSat = Math.hypot((nx - 0.77) * 1.25, (ny - 0.73) * 1.25);
            // Faint left scatter
            const dScat = Math.hypot((nx - 0.16) * 1.5, (ny - 0.36) * 1.1);

            const warp = 0.032 * Math.sin(nx * 14 + t * 1.8) * Math.cos(ny * 12 - t * 1.3);
            const s = 0.68 + strength * 0.56;

            const eMain = Math.max(
              1 - (d1 + warp) / (0.29 * s),
              1 - (d2 + warp) / (0.22 * s),
              1 - (d3 + warp) / (0.22 * s),
            );
            const eSat = (1 - dSat / (0.125 * s)) * 0.94;
            const eScat = (1 - dScat / (0.12 * s)) * 0.38;

            e = Math.max(0, eMain, eSat, eScat);
          }

          if (e > 0.08) {
            drawHexPath(x, y, r * 0.92);
            if (curMode === "operation") {
              if (e > 0.68) {
                ctx.fillStyle = skin.operation[0];
              } else if (e > 0.36) {
                ctx.fillStyle = skin.operation[1];
              } else {
                ctx.fillStyle = skin.operation[2];
              }
            } else {
              if (e > 0.52) {
                ctx.fillStyle = skin.breach[0];
              } else if (e > 0.28) {
                ctx.fillStyle = skin.breach[1];
              } else {
                ctx.fillStyle = skin.breach[2];
              }
            }
            ctx.fill();
          }
        }
      }

      // 3. Soft additive phosphor bloom over the focal breach / operation center
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      if (curMode === "operation") {
        const g = ctx.createRadialGradient(w * 0.5, h * 0.43, 4, w * 0.5, h * 0.43, w * 0.24);
        g.addColorStop(0, `rgba(${skin.bloomOperation[0]}, ${skin.bloomOperation[1]})`);
        g.addColorStop(1, `rgba(${skin.bloomOperation[0]}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      } else {
        const g = ctx.createRadialGradient(w * 0.44, h * 0.49, 8, w * 0.44, h * 0.49, w * 0.38);
        g.addColorStop(0, `rgba(${skin.bloomBreach[0]}, ${skin.bloomBreach[1]})`);
        g.addColorStop(1, `rgba(${skin.bloomBreach[0]}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();

      // 4. Stroke crisp pointy-top hex wireframe grid over the fills
      ctx.strokeStyle = wireGrad;
      ctx.lineWidth = skin.wireWidth;
      ctx.globalAlpha = skin.wireAlpha;
      ctx.beginPath();
      for (let row = -1; row <= rows; row++) {
        const y = row * dy + r * 0.4;
        const xOff = row % 2 === 0 ? 0 : dx * 0.5;
        for (let col = -1; col <= cols + 1; col++) {
          const x = col * dx + xOff;
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i - Math.PI / 2;
            const px = x + r * Math.cos(a);
            const py = y + r * Math.sin(a);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        }
      }
      ctx.stroke();

      // 5. Left & right vertical calibrated tick rulers (2.6% inset)
      const leftX = Math.round(w * 0.026) + 0.5;
      const rightX = Math.round(w * 0.974) - 0.5;
      ctx.globalAlpha = skin.rulerAlpha;
      ctx.lineWidth = skin.rulerWidth;
      ctx.beginPath();
      ctx.moveTo(leftX, 0);
      ctx.lineTo(leftX, h);
      ctx.moveTo(rightX, 0);
      ctx.lineTo(rightX, h);
      const tickStep = 9;
      let idx = 0;
      for (let y = 6; y < h - 4; y += tickStep) {
        const len = idx % 5 === 0 ? 9 : 4.5;
        ctx.moveTo(leftX, y);
        ctx.lineTo(leftX + len, y);
        ctx.moveTo(rightX, y);
        ctx.lineTo(rightX - len, y);
        idx++;
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      // 6. Subtle 1995 CRT vertical phosphor grille & scanline modulation
      ctx.fillStyle = `rgba(0, 0, 0, ${skin.grille[0]})`;
      for (let x = 0; x < w; x += 3) {
        ctx.fillRect(x, 0, 1, h);
      }
      ctx.fillStyle = `rgba(0, 0, 0, ${skin.grille[1]})`;
      for (let y = 0; y < h; y += 3) {
        ctx.fillRect(0, y, w, 1);
      }
    };

    const tick = (now: number) => {
      raf = 0;
      if (!visible || document.hidden || propsRef.current.paused) return;
      if (now - lastFrame >= FRAME_INTERVAL_MS) {
        lastFrame = now;
        draw(now);
      }
      if (!reducedMotion) {
        raf = window.requestAnimationFrame(tick);
      }
    };

    // Nenhum quadro sai em pausa, com a página oculta ou fora de vista (CA15 da SPEC-122).
    const drawNow = () => {
      if (propsRef.current.paused || !visible || document.hidden) return;
      draw(performance.now());
    };

    const onVis = () => {
      if (document.hidden) stopLoop();
      else {
        drawNow();
        startLoop();
      }
    };
    document.addEventListener("visibilitychange", onVis);

    drawNow();
    startLoop();
    syncRef.current = () => {
      if (propsRef.current.paused) {
        stopLoop();
        return;
      }
      drawNow();
      startLoop();
    };

    const ro = new ResizeObserver(() => {
      cachedW = Math.max(1, Math.floor(canvas.clientWidth || wrap.clientWidth || 320));
      cachedH = Math.max(1, Math.floor(canvas.clientHeight || wrap.clientHeight || 220));
      drawNow();
    });
    ro.observe(wrap);

    return () => {
      stopLoop();
      syncRef.current = () => {};
      document.removeEventListener("visibilitychange", onVis);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className={className ? `eu-atf ${className}` : "eu-atf"}
      data-mode={mode}
    >
      <canvas ref={canvasRef} className="eu-atf-canvas" />
    </div>
  );
}
