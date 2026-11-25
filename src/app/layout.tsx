import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next } from "next/font/google";
import type { ReactNode } from "react";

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

export const metadata: Metadata = {
  title: "skopia",
  description: "Painel de mesa para um celular em modo paisagem.",
};

// O tema e a cor de ação vêm do servidor já no HTML, sem piscar (SPEC-10). Sem sessão
// (ex.: /login), valem os padrões.
export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const { theme, accent, invalid } = await getCurrentPreferences();
  return (
    <html
      lang="pt-BR"
      data-accent={accent}
      className={`${theme} ${sans.variable} ${mono.variable}`}
    >
      <body className="bg-background font-sans text-foreground antialiased">
        <PreferencesAlert invalid={invalid} />
        {children}
      </body>
    </html>
  );
}
