// Copiado do Cosmic UI (https://github.com/rizznme/cosmic-ui, commit 847dc60), arquivo
// `src/components/ui/react/animate/core.ts`, de Left4code (MIT, em LICENSE.txt, nesta pasta). Mudanças do
// Skopia: só os cinco efeitos em uso e só a entrada; sem o observador que anima toda peça da página; sem
// SVG de filtro nem camadas por cima; `blinky` alongado para caber em 3 piscadas por segundo.
//
// Cada efeito chega em degraus, como um terminal antigo redesenha a tela. Usa a Web Animations API e não
// deixa nada para trás: no fim, o elemento está como antes.

export type AnimatePreset = "blinky" | "glitch" | "stroke-n-fill" | "crash-n-blink" | "build-on";

export type AnimateHandle = {
  // Verdadeiro quando foi até o fim; falso quando foi cancelada. Nunca rejeita.
  finished: Promise<boolean>;
  cancel: () => void;
};

type Box = {
  w: number;
  h: number;
  // Molduras desenhadas pelo Frame dentro do elemento.
  frames: SVGSVGElement[];
};

type Track = {
  // O próprio elemento ou peças dentro dele.
  target: "self" | Element[];
  // Um quadro por degrau: cada um vale até o próximo, e o último é o repouso.
  frames: Keyframe[];
};

type Preset = { duration: number; tracks: (box: Box) => Track[] };

const REST: Keyframe = { opacity: 1, transform: "none", filter: "none" };
const HIDDEN: Keyframe = { opacity: 1, visibility: "hidden" };
const SHOWN: Keyframe = { opacity: 1, visibility: "visible" };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const rand = (min: number, max: number) => min + Math.random() * (max - min);

function svg(w: number, h: number, body: string) {
  const src = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" shape-rendering="crispEdges">${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(src)}")`;
}

// Um retângulo com faixas cortadas nos lados, como um sinal rasgado.
function torn({ w, h }: Box) {
  const bands = 5;
  const cut = w * 0.35;
  const ys = [0];
  for (let i = 1; i < bands; i++) ys.push(Math.round((h * i) / bands + rand(-h / 12, h / 12)));
  ys.push(h);

  const right: string[] = [];
  const left: string[] = [];
  for (let i = 0; i < bands; i++) {
    const r = Math.random() < 0.5 ? 0 : rand(0, cut);
    const l = Math.random() < 0.5 ? 0 : rand(0, cut);
    right.push(`${w - r}px ${ys[i]}px`, `${w - r}px ${ys[i + 1]}px`);
    left.unshift(`${l}px ${ys[i + 1]}px`, `${l}px ${ys[i]}px`);
  }
  return `polygon(${[...right, ...left].join(", ")})`;
}

// Máscaras do `build-on`: uma grade de células acesas em ordem sorteada.
function pixelMasks({ w, h }: Box, steps: number) {
  const cell = clamp(Math.min(w, h) / 4, 6, 40);
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  const order = Array.from({ length: cols * rows }, (_, i) => i).sort(() => Math.random() - 0.5);

  const masks: string[] = [];
  for (let s = 1; s <= steps; s++) {
    const shown = Math.ceil((order.length * s) / (steps + 1));
    const fresh = Math.ceil(order.length / (steps + 1));
    // As células recém-acesas ficam um degrau a meia força.
    const rects = order
      .slice(0, shown)
      .map((i, n) => {
        const half = n >= shown - fresh ? ' fill-opacity=".45"' : "";
        return `<rect x="${i % cols}" y="${Math.floor(i / cols)}" width="1" height="1"${half}/>`;
      })
      .join("");
    masks.push(svg(cols, rows, `<g fill="#fff">${rects}</g>`));
  }
  return masks;
}

const presets: Record<AnimatePreset, Preset> = {
  blinky: {
    duration: 1400,
    tracks: () => [
      {
        target: "self",
        frames: [...[0, 1, 0, 0.6, 0, 1, 0.3].map((opacity) => ({ opacity })), REST],
      },
    ],
  },

  glitch: {
    duration: 640,
    tracks: (box) => {
      const dx = Math.min(box.w * 0.12, 18);
      const frame = (clipPath: string, x: number, opacity = 1) => ({
        opacity,
        clipPath,
        transform: `translateX(${x}px)`,
      });
      const whole = "inset(0px)";
      return [
        {
          target: "self",
          frames: [
            frame(whole, 0, 0),
            frame(torn(box), -dx),
            frame(torn(box), dx * 0.5),
            frame(whole, 0),
            frame(torn(box), -dx * 0.4),
            frame(whole, 0),
            frame(whole, 0),
            frame(torn(box), dx * 0.3),
            { ...REST, clipPath: whole },
          ],
        },
      ];
    },
  },

  // Primeiro o contorno das molduras, depois o preenchimento e, por fim, o que há dentro. O elemento fica
  // escondido e cada moldura aparece sozinha.
  "stroke-n-fill": {
    duration: 680,
    tracks: ({ frames }) => {
      const frame = (shown: boolean, fillOpacity: number) => ({
        visibility: shown ? "visible" : "hidden",
        fillOpacity,
      });
      return [
        { target: "self", frames: [HIDDEN, HIDDEN, HIDDEN, HIDDEN, HIDDEN, HIDDEN, SHOWN, SHOWN] },
        {
          target: frames,
          frames: [
            frame(false, 0),
            frame(true, 0),
            frame(false, 0),
            frame(true, 0),
            frame(true, 0.45),
            frame(true, 1),
            frame(true, 1),
            frame(true, 1),
          ],
        },
      ];
    },
  },

  "crash-n-blink": {
    duration: 660,
    tracks: ({ w, h }) => {
      const big = 1 + Math.min(0.7, 80 / Math.max(w, h));
      const frame = (scale: number, light: number, opacity = 1) => ({
        opacity,
        transform: `scale(${scale})`,
        filter: `brightness(${light})`,
      });
      return [
        {
          target: "self",
          frames: [
            frame(1, 1, 0),
            frame(big, 0.45),
            frame(big, 0.7),
            frame(1, 1, 0),
            frame(1, 0.55),
            frame(1, 1, 0),
            REST,
          ],
        },
      ];
    },
  },

  "build-on": {
    duration: 720,
    tracks: (box) => {
      const masks = pixelMasks(box, 6);
      const frame = (mask: string) => ({
        opacity: 1,
        maskImage: mask,
        maskSize: "100% 100%",
        maskRepeat: "no-repeat",
        webkitMaskImage: mask,
        webkitMaskSize: "100% 100%",
        webkitMaskRepeat: "no-repeat",
      });
      return [{ target: "self", frames: [{ ...REST, opacity: 0 }, ...masks.map(frame), REST] }];
    },
  },
};

// Quadros espaçados por igual, cada um parado até o próximo.
function stepped(frames: Keyframe[]): Keyframe[] {
  const last = frames.length - 1;
  return frames.map((frame, i) => ({ ...frame, offset: i / last, easing: "step-end" }));
}

// Com "Reduzir movimento", não faz nada e termina na hora.
export function animate(el: HTMLElement, preset: AnimatePreset): AnimateHandle {
  if (
    typeof el.animate !== "function" ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  ) {
    return { finished: Promise.resolve(true), cancel: () => {} };
  }

  // O Frame mede com getBoundingClientRect(), que uma escala distorce: desenha agora, antes de algo se
  // mexer, e de novo no fim.
  const frames = [
    ...el.querySelectorAll<SVGSVGElement & { render?: () => void }>("svg[data-frame]"),
  ];
  const redraw = () => frames.forEach((frame) => frame.render?.());
  redraw();

  const { duration, tracks } = presets[preset];
  const animations = tracks({ w: el.offsetWidth, h: el.offsetHeight, frames }).flatMap(
    ({ target, frames: steps }) =>
      (target === "self" ? [el] : target).map((node) =>
        node.animate(stepped(steps), { duration, fill: "backwards" }),
      ),
  );

  let done = false;
  const cleanup = () => {
    if (done) return;
    done = true;
    animations.forEach((animation) => animation.cancel());
    redraw();
  };
  return {
    finished: Promise.all(animations.map((animation) => animation.finished)).then(
      () => {
        cleanup();
        return true;
      },
      () => {
        cleanup();
        return false;
      },
    ),
    cancel: cleanup,
  };
}
