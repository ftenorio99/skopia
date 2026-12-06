import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import LoginPage from "./page";

vi.mock("./login-form", () => ({
  LoginForm: () => <form aria-label="Formulário de login" />,
}));

afterEach(cleanup);

test("aplica os quatro safe-area-inset-* independentemente no <main> de /login (CA6)", () => {
  render(<LoginPage />);

  const main = screen.getByRole("main");
  const classes = main.className.split(/\s+/);

  expect(classes).toContain("pt-[max(1rem,env(safe-area-inset-top))]");
  expect(classes).toContain("pr-[max(1rem,env(safe-area-inset-right))]");
  expect(classes).toContain("pb-[max(1rem,env(safe-area-inset-bottom))]");
  expect(classes).toContain("pl-[max(1rem,env(safe-area-inset-left))]");
  expect(main.className).not.toContain("px-[max(1rem,env(safe-area-inset-left))]");
  expect(main.className).not.toContain("py-[max(1rem,env(safe-area-inset-top))]");
});
