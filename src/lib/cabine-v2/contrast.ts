// Contraste das paletas do Cabine v2 (SPEC-63, CA11 e CA12). Funções puras: convertem os
// valores `oklch()` do src/app/globals.css para sRGB, compõem alfa sobre um fundo e medem o
// contraste pela fórmula da WCAG 2.x.

export type Oklch = { l: number; c: number; h: number; alpha: number };

// sRGB codificado (gama), cada canal de 0 a 1, com alfa.
export type Rgb = { r: number; g: number; b: number; alpha: number };

// Tolerância para considerar um canal dentro da gama sRGB (arredondamento da conversão).
const GAMUT_EPSILON = 0.0005;

function parseNumber(token: string, percentScale: number): number {
  const value = token.trim();
  if (value.endsWith("%")) return (Number(value.slice(0, -1)) / 100) * percentScale;
  return Number(value);
}

// Aceita `oklch(L C H)` e `oklch(L C H / A)`, com L e A em número ou porcentagem.
export function parseOklch(input: string): Oklch {
  const match = input.trim().match(/^oklch\(\s*([^)]+?)\s*\)$/i);
  if (!match) throw new Error(`valor oklch() inválido: ${input}`);
  const [channels, alphaPart] = match[1].split("/");
  const parts = channels.trim().split(/\s+/);
  if (parts.length !== 3) throw new Error(`valor oklch() inválido: ${input}`);
  const l = parseNumber(parts[0], 1);
  const c = parseNumber(parts[1], 0.4);
  const h = parts[2] === "none" ? 0 : Number(parts[2].replace(/deg$/, ""));
  const alpha = alphaPart === undefined ? 1 : parseNumber(alphaPart, 1);
  if ([l, c, h, alpha].some((n) => Number.isNaN(n))) {
    throw new Error(`valor oklch() inválido: ${input}`);
  }
  return { l, c, h, alpha };
}

function linearToEncoded(channel: number): number {
  return channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055;
}

function encodedToLinear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

// OKLCH → sRGB linear, sem recorte (Björn Ottosson, "A perceptual color space").
function oklchToLinearSrgb({ l, c, h }: Oklch): [number, number, number] {
  const radians = (h * Math.PI) / 180;
  const a = c * Math.cos(radians);
  const b = c * Math.sin(radians);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
}

// Se a cor cabe na gama sRGB: fora dela, o navegador recorta e o contraste medido mudaria.
export function isInSrgbGamut(color: Oklch): boolean {
  return oklchToLinearSrgb(color).every(
    (channel) => channel >= -GAMUT_EPSILON && channel <= 1 + GAMUT_EPSILON,
  );
}

// OKLCH → sRGB codificado, com recorte de gama por canal.
export function oklchToRgb(color: Oklch): Rgb {
  const [r, g, b] = oklchToLinearSrgb(color).map((channel) =>
    linearToEncoded(Math.min(1, Math.max(0, channel))),
  );
  return { r, g, b, alpha: color.alpha };
}

// Compõe uma cor com alfa sobre um fundo opaco, no espaço sRGB codificado (como o navegador).
export function composite(foreground: Rgb, background: Rgb): Rgb {
  const a = foreground.alpha;
  return {
    r: foreground.r * a + background.r * (1 - a),
    g: foreground.g * a + background.g * (1 - a),
    b: foreground.b * a + background.b * (1 - a),
    alpha: 1,
  };
}

export function relativeLuminance({ r, g, b }: Rgb): number {
  return 0.2126 * encodedToLinear(r) + 0.7152 * encodedToLinear(g) + 0.0722 * encodedToLinear(b);
}

// Razão de contraste da WCAG 2.x entre duas cores opacas (1 a 21).
export function contrastRatio(a: Rgb, b: Rgb): number {
  const [lighter, darker] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

export function hexToRgb(hex: string): Rgb {
  const match = hex.trim().match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (!match) throw new Error(`cor hex inválida: ${hex}`);
  const value = match[1];
  const channel = (offset: number) => parseInt(value.slice(offset, offset + 2), 16) / 255;
  const alpha = match[2] ? parseInt(match[2], 16) / 255 : 1;
  return { r: channel(0), g: channel(2), b: channel(4), alpha };
}

// Lê `oklch()` ou hex e devolve a cor sRGB, já composta sobre `background` se tiver alfa.
export function resolveColor(value: string, background?: Rgb): Rgb {
  const color = value.trim().startsWith("#") ? hexToRgb(value) : oklchToRgb(parseOklch(value));
  if (color.alpha >= 1) return color;
  if (!background) throw new Error(`cor com alfa sem fundo para compor: ${value}`);
  return composite(color, background);
}
