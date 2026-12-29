import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { playSfx } from "@/components/evangelion/sfx";

import { EvaTouch } from "./touch";

let pathname = "/settings";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("@/components/evangelion/sfx", () => ({ playSfx: vi.fn(async () => true) }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  pathname = "/settings";
});

const page = (sound: boolean) => (
  <>
    <EvaTouch sound={sound} />
    <button type="button">
      <span>Salvar</span>
    </button>
    <button type="button" disabled>
      Subir
    </button>
    <label>
      <input type="checkbox" />
      Visível
    </label>
    <p>Texto</p>
  </>
);

describe("som de toque (#127, CA6)", () => {
  it("toca em botões e opções, uma vez por toque", () => {
    render(page(true));
    fireEvent.click(screen.getByText("Salvar"));
    expect(playSfx).toHaveBeenCalledExactlyOnceWith("click");
    vi.clearAllMocks();
    fireEvent.click(screen.getByText("Visível"));
    expect(playSfx).toHaveBeenCalledExactlyOnceWith("select");
  });

  it("fica mudo em texto e em botão desabilitado", () => {
    render(page(true));
    fireEvent.click(screen.getByText("Texto"));
    fireEvent.click(screen.getByText("Subir"));
    expect(playSfx).not.toHaveBeenCalled();
  });

  it("fica mudo sem 'Visual e som' e no login", () => {
    const { rerender } = render(page(false));
    fireEvent.click(screen.getByText("Salvar"));
    pathname = "/login";
    rerender(page(true));
    fireEvent.click(screen.getByText("Salvar"));
    expect(playSfx).not.toHaveBeenCalled();
  });
});
