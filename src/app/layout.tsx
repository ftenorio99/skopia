import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next } from "next/font/google";
import type { ReactNode } from "react";

import { EvaTouch } from "@/components/eva/lazy";
import { ScifiForms } from "@/components/scifi/lazy";
import { DISPLAY_FONT_VARIABLES } from "@/lib/cabine-v2/fonts";
import { getCurrentPreferences } from "@/lib/preferences/current";

import "./globals.css";
import { PreferencesAlert } from "./preferences-alert";

// Fontes do docs/design.md: texto e números (tabular-nums).
const sans = Atkinson_Hyperlegible_Next({
  subsets: ["latin"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-atkinson-next",
});

const mono = Atkinson_Hyperlegible_Mono({
  subsets: ["latin"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-atkinson-mono",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#010101",
};

export const metadata: Metadata = {
  title: "skopia",
  description: "Painel de mesa para um celular em modo paisagem.",
  applicationName: "skopia",
  appleWebApp: {
    capable: true,
    title: "skopia",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  // No Next.js 16.4.6, appleWebApp.capable emite apenas mobile-web-app-capable;
  // declaramos a tag legada da Apple para compatibilidade com iOS 16 (iPhone 8).
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
};

// O tema e a cor de ação vêm do servidor já no HTML, sem piscar (SPEC-10). Sem sessão
// (ex.: /login), valem os padrões. `data-identity` e `data-accent-choice` alimentam só os
// tokens do Cabine v2 (SPEC-63, ADR 0008); as telas atuais seguem `data-accent`. As variáveis
// das fontes display ficam aqui desde a SPEC-65, sem preload (src/lib/cabine-v2/fonts.ts).
export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const { theme, accent, identity, accentChoice, productivityAlerts, invalid } =
    await getCurrentPreferences();
  return (
    <html
      lang="pt-BR"
      data-accent={accent}
      data-identity={identity}
      data-accent-choice={accentChoice}
      className={`${theme} ${sans.variable} ${mono.variable} ${DISPLAY_FONT_VARIABLES}`}
    >
      <body className="bg-background font-sans text-foreground antialiased">
        <PreferencesAlert invalid={invalid} />
        {children}
        {identity === "eva" && <EvaTouch sound={productivityAlerts.alertMode === "visual-sound"} />}
        {identity === "scifi" && <ScifiForms />}
      </body>
    </html>
  );
}
