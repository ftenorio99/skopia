import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { KEEP_SCREEN_ON_KEY } from "@/lib/wake-lock/keep-screen-on";
import { createFakeStorage } from "@/test/fake-storage";

import { DeviceSection } from "./device-section";

let storage: Storage;
const UNSUPPORTED = "Este navegador não permite manter a tela acesa.";
const checkbox = () =>
  screen.getByRole<HTMLInputElement>("checkbox", { name: "Manter tela acesa" });

beforeEach(() => {
  storage = createFakeStorage();
  vi.spyOn(window, "localStorage", "get").mockImplementation(() => storage);
  Object.defineProperty(navigator, "wakeLock", { configurable: true, value: {} });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, "wakeLock");
  vi.restoreAllMocks();
});

it("começa desligada, e a escolha vale na hora e ao reabrir (CA1)", () => {
  const view = render(<DeviceSection />);
  expect(checkbox().checked).toBe(false);
  expect(screen.queryByText(UNSUPPORTED)).toBeNull();
  fireEvent.click(checkbox());
  expect(checkbox().checked).toBe(true);
  view.unmount();

  render(<DeviceSection />);
  expect(checkbox().checked).toBe(true);
  fireEvent.click(checkbox());
  expect(checkbox().checked).toBe(false);
  expect(storage.getItem(KEEP_SCREEN_ON_KEY)).toBeNull();
});

it("valor guardado desconhecido vale desligada (CA1)", () => {
  storage.setItem(KEEP_SCREEN_ON_KEY, "sim");
  render(<DeviceSection />);
  expect(checkbox().checked).toBe(false);
});

it("sem a API, a caixa fica desabilitada, com o aviso (CA7)", () => {
  Reflect.deleteProperty(navigator, "wakeLock");
  storage.setItem(KEEP_SCREEN_ON_KEY, "1");
  render(<DeviceSection />);
  expect(checkbox().disabled).toBe(true);
  expect(checkbox().checked).toBe(false);
  expect(screen.getByText(UNSUPPORTED)).toBeTruthy();
});

it("sem poder guardar, a caixa volta e o motivo aparece (CA7)", () => {
  vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
    throw new Error("bloqueado");
  });
  render(<DeviceSection />);
  fireEvent.click(checkbox());
  expect(checkbox().checked).toBe(false);
  expect(screen.getByRole("alert").textContent).toBe(
    "Não foi possível guardar a opção neste navegador.",
  );
});

it("o HTML do servidor sai desligado, sem aviso e sem aceitar toque até a hidratação", () => {
  storage.setItem(KEEP_SCREEN_ON_KEY, "1");
  const html = renderToString(<DeviceSection />);
  expect(html).not.toContain('checked=""');
  expect(html).toContain('disabled=""');
  expect(html).not.toContain(UNSUPPORTED);
});
