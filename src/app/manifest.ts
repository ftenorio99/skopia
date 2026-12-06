import type { MetadataRoute } from "next";

// Manifesto Web App (SPEC-49): publicado em /manifest.webmanifest para instalação
// como PWA standalone no iOS e navegadores modernos, no tema escuro Cabine.
export default function manifest(): MetadataRoute.Manifest {
  return {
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
  };
}
