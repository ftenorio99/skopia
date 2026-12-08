import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { PreferencesAlert } from "./preferences-alert";

afterEach(() => {
  cleanup();
});

test("sem campo inválido, não mostra nada (CA2)", () => {
  render(<PreferencesAlert invalid={[]} />);
  expect(screen.queryByRole("alert")).toBeNull();
});

test("mostra uma linha por campo inválido num único alerta, com link para Configurações (CA8, CA9)", () => {
  render(
    <PreferencesAlert
      invalid={[
        "theme",
        "accent",
        "panels",
        "clocks",
        "weatherLocation",
        "nightMode",
        "pomodoroDurations",
        "productivityAlerts",
      ]}
    />,
  );

  const alert = screen.getByRole("alert");
  expect([...alert.querySelectorAll("p")].map((line) => line.textContent)).toEqual([
    'A preferência "Tema" tem um valor que o skopia não reconhece. Está valendo o padrão (Escuro). Para corrigir, salve suas preferências em Configurações.',
    'A preferência "Cor de ação" tem um valor que o skopia não reconhece. Está valendo o padrão (Verde). Para corrigir, salve suas preferências em Configurações.',
    'A preferência "Painéis" tem um valor que o skopia não reconhece. Está valendo o padrão (ordem original, abrindo no Hoje). Para corrigir, salve suas preferências em Configurações.',
    'A preferência "Relógios" tem um valor que o skopia não reconhece. Está valendo o padrão (nenhum relógio adicional). Para corrigir, salve suas preferências em Configurações.',
    'A preferência "Local do clima" tem um valor que o skopia não reconhece. Está valendo o padrão (nenhum local configurado). Para corrigir, salve suas preferências em Configurações.',
    'A preferência "Modo noturno" tem um valor que o skopia não reconhece. Está valendo o padrão (desligado, das 22:00 às 06:00). Para corrigir, salve suas preferências em Configurações.',
    'A preferência "Produtividade" tem um valor que o skopia não reconhece. Está valendo o padrão (foco de 25 min, pausa curta de 5 min e pausa longa de 15 min). Para corrigir, salve suas preferências em Configurações.',
    'A preferência "Produtividade" tem um valor que o skopia não reconhece. Está valendo o padrão (visual e som, sem notificações do navegador). Para corrigir, salve suas preferências em Configurações.',
  ]);
  for (const link of screen.getAllByRole("link", { name: "Configurações" })) {
    expect(link.getAttribute("href")).toBe("/settings");
  }
});

test("identidade inválida mostra a linha Identidade visual com o padrão Personal Cockpit (CA3 da SPEC-63)", () => {
  render(<PreferencesAlert invalid={["identity"]} />);

  expect(screen.getByRole("alert").textContent).toBe(
    'A preferência "Identidade visual" tem um valor que o skopia não reconhece. Está valendo o padrão (Personal Cockpit). Para corrigir, salve suas preferências em Configurações.',
  );
});

test("fica abaixo da barra do shell e usa os tokens do Cabine v2 (CA15 da SPEC-64)", () => {
  render(<PreferencesAlert invalid={["theme"]} />);

  const classes = screen.getByRole("alert").className.split(/\s+/);
  expect(classes).toContain("top-(--shell-notice-top)");
  expect(classes).toContain("max-w-[calc(100%-2rem)]");
  for (const token of ["bg-v2-canvas", "border-v2-border", "rounded-v2-card", "text-v2-danger"]) {
    expect(classes).toContain(token);
  }
  expect(screen.getByRole("link", { name: "Configurações" }).className).toContain(
    "text-v2-foreground",
  );
});
