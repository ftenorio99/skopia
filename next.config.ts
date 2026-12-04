import type { NextConfig } from "next";

import { buildWindyCspFrameSrc } from "./src/lib/windy/config";

const nextConfig: NextConfig = {
  // Gera .next/standalone com um server.js mínimo, usado pela imagem Docker.
  output: "standalone",
  async headers() {
    const frameSrc = buildWindyCspFrameSrc();
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-src ${frameSrc}`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
