import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth/client";

import { INVALID_CREDENTIALS, LoginForm } from "./login-form";
import LoginPage from "./page";

const push = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/auth/client", () => ({ authClient: { signIn: { email: vi.fn() } } }));

const signInEmail = vi.mocked(authClient.signIn.email);
type SignInResult = Awaited<ReturnType<typeof signInEmail>>;

// Simula a resposta de erro do Better Auth: chama o onError com a resposta crua (de onde
// sai o X-Retry-After) e devolve o erro.
function failWith(status: number, headers: Record<string, string> = {}) {
  signInEmail.mockImplementation((async (
    _body: unknown,
    options?: { onError?: (context: unknown) => void },
  ) => {
    options?.onError?.({ response: new Response(null, { status, headers }) });
    return { data: null, error: { status, statusText: "" } };
  }) as never);
}

function fillAndSubmit(password = "senha-qualquer") {
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: " eu@exemplo.com " } });
  fireEvent.change(screen.getByLabelText("Senha"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
}

describe("página de login", () => {
  afterEach(() => cleanup());

  it("tem os campos com rótulo visível, autocomplete e o botão Entrar", () => {
    render(<LoginPage />);

    const email = screen.getByLabelText("E-mail") as HTMLInputElement;
    expect(email.type).toBe("email");
    expect(email.getAttribute("autocomplete")).toBe("username");
    expect(email.required).toBe(true);

    const password = screen.getByLabelText("Senha") as HTMLInputElement;
    expect(password.type).toBe("password");
    expect(password.getAttribute("autocomplete")).toBe("current-password");
    expect(password.required).toBe(true);

    expect(screen.getByRole("button", { name: "Entrar" })).toBeDefined();
    expect(screen.getByRole("heading", { level: 1, name: "skopia" })).toBeDefined();
  });
});

describe("HTML do servidor", () => {
  // Antes da hidratação, ou sem JavaScript, vale só o que está no HTML (SPEC-59).
  it("envia o formulário por POST para /login, sem query", () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(<LoginForm />);

    const form = container.querySelector("form");
    expect(form?.getAttribute("method")).toBe("post");
    expect(form?.getAttribute("action")).toBe("/login");
  });
});

describe("LoginForm", () => {
  beforeEach(() => {
    signInEmail.mockReset();
    push.mockReset();
  });
  afterEach(() => cleanup());

  it("credencial errada mostra a mensagem genérica em alerta e limpa a senha", async () => {
    failWith(401);
    render(<LoginForm />);

    fillAndSubmit();

    expect((await screen.findByRole("alert")).textContent).toBe(INVALID_CREDENTIALS);
    expect((screen.getByLabelText("Senha") as HTMLInputElement).value).toBe("");
    // O navegador (e o jsdom) apara o valor de um campo type="email".
    expect((screen.getByLabelText("E-mail") as HTMLInputElement).value).toBe("eu@exemplo.com");
    expect(screen.getByLabelText("Senha").getAttribute("aria-invalid")).toBe("true");
    expect(push).not.toHaveBeenCalled();
  });

  it("no limite de tentativas, mostra os segundos do X-Retry-After", async () => {
    failWith(429, { "X-Retry-After": "42" });
    render(<LoginForm />);

    fillAndSubmit();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Muitas tentativas. Tente de novo em 42 s.",
    );
  });

  it("sem rede, mostra o erro e permite tentar de novo sem recarregar (CA1, CA2 da #114)", async () => {
    signInEmail.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<LoginForm />);

    fillAndSubmit();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Não foi possível entrar. Tente de novo.",
    );
    expect(screen.getByRole("button", { name: "Entrar" })).toHaveProperty("disabled", false);
    expect((screen.getByLabelText("E-mail") as HTMLInputElement).value).toBe("eu@exemplo.com");
    expect((screen.getByLabelText("Senha") as HTMLInputElement).value).toBe("");
    expect(push).not.toHaveBeenCalled();

    let finish: (result: SignInResult) => void = () => {};
    signInEmail.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)) as never);
    fillAndSubmit();

    await screen.findByRole("button", { name: "Entrando…" });
    expect(screen.queryByRole("alert")).toBeNull();
    finish({ data: {}, error: null } as unknown as SignInResult);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
    expect(signInEmail).toHaveBeenCalledTimes(2);
  });

  it("com status sem mensagem própria ou 429 sem X-Retry-After, mantém as mensagens (CA4 da #114)", async () => {
    const cases: [number, string][] = [
      [400, INVALID_CREDENTIALS],
      [429, "Muitas tentativas. Tente de novo em alguns segundos."],
      [503, "Não foi possível entrar. Tente de novo."],
    ];
    for (const [status, message] of cases) {
      failWith(status);
      render(<LoginForm />);

      fillAndSubmit();

      expect((await screen.findByRole("alert")).textContent).toBe(message);
      cleanup();
    }
  });

  it("durante o envio, desabilita o botão com Entrando…", async () => {
    signInEmail.mockReturnValue(new Promise(() => {}) as never);
    render(<LoginForm />);

    fillAndSubmit();

    const button = (await screen.findByRole("button", { name: "Entrando…" })) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it("com sucesso, envia o e-mail sem espaços e vai para /", async () => {
    signInEmail.mockResolvedValue({ data: {}, error: null } as unknown as SignInResult);
    render(<LoginForm />);

    fillAndSubmit("senha-bem-longa");

    await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
    expect(signInEmail).toHaveBeenCalledWith(
      { email: "eu@exemplo.com", password: "senha-bem-longa" },
      expect.objectContaining({ onError: expect.any(Function) }),
    );
  });
});
