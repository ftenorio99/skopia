// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { inflateSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import manifest from "./manifest";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readPngMetadata(relativePath: string) {
  const buf = readFileSync(resolve(process.cwd(), relativePath));
  expect(buf.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
  expect(buf.subarray(12, 16).toString("ascii")).toBe("IHDR");

  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const bitDepth = buf.readUInt8(24);
  const colorType = buf.readUInt8(25);

  // Coleta todos os chunks IDAT para decodificar o primeiro pixel (canto superior esquerdo).
  const idatChunks: Buffer[] = [];
  let offset = 8;
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
    if (type === "IDAT") {
      idatChunks.push(buf.subarray(offset + 8, offset + 8 + length));
    }
    if (type === "IEND") break;
    offset += 12 + length;
  }

  const raw = inflateSync(Buffer.concat(idatChunks));
  // Scanline 0: byte 0 é o tipo de filtro (0 = None, 1 = Sub, 2 = Up), seguido por RGB do pixel (0,0).
  const topLeftRgb = [raw[1], raw[2], raw[3]];

  return { width, height, bitDepth, colorType, topLeftRgb };
}

describe("manifest (CA1)", () => {
  it("retorna todos os campos da PWA standalone no tema escuro Cabine", () => {
    expect(manifest()).toEqual({
      name: "skopia",
      short_name: "skopia",
      description: "Painel de mesa para um celular em modo paisagem.",
      id: "/",
      start_url: "/",
      scope: "/",
      display: "standalone",
      orientation: "any",
      lang: "pt-BR",
      background_color: "#010101",
      theme_color: "#010101",
      icons: [
        {
          src: "/icons/icon-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/icons/icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/icons/icon-maskable-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    });
  });
});

describe("ativos de ícone estáticos (CA2)", () => {
  it.each([
    ["public/icons/icon-192.png", 192, 192],
    ["public/icons/icon-512.png", 512, 512],
    ["public/icons/icon-maskable-512.png", 512, 512],
    ["public/icons/apple-touch-icon.png", 180, 180],
  ])("%s é PNG RGB opaco %dx%d com fundo #010101 nos cantos", (file, width, height) => {
    const info = readPngMetadata(file);
    expect(info.width).toBe(width);
    expect(info.height).toBe(height);
    expect(info.bitDepth).toBe(8);
    // colorType 2 = RGB sem canal alfa (garante fundo opaco no iOS e maskable).
    expect(info.colorType).toBe(2);
    expect(info.topLeftRgb).toEqual([1, 1, 1]);
  });

  it("public/icons/icon.svg é um SVG válido com a paleta Cabine", () => {
    const svg = readFileSync(resolve(process.cwd(), "public/icons/icon.svg"), "utf8");
    expect(svg).toContain("<svg");
    expect(svg).toContain('viewBox="0 0 512 512"');
    expect(svg).toContain("#010101");
    expect(svg).toContain("#070707");
    expect(svg).toContain("#2e2e2e");
    expect(svg).toContain("#eeeeee");
    expect(svg).toContain("#00c66d");
  });

  it("public/favicon.ico é um arquivo ICO válido de 32x32", () => {
    const ico = readFileSync(resolve(process.cwd(), "public/favicon.ico"));
    // Cabeçalho ICONDIR: reserved=0, type=1 (ICO), count>=1.
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBeGreaterThanOrEqual(1);
    // Primeira entrada ICONDIRENTRY: largura e altura 32x32.
    expect(ico.readUInt8(6)).toBe(32);
    expect(ico.readUInt8(7)).toBe(32);
  });
});
