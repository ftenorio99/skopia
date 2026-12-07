"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { authClient } from "@/lib/auth/client";

export const INVALID_CREDENTIALS = "E-mail ou senha incorretos.";
const UNEXPECTED_ERROR = "Não foi possível entrar. Tente de novo.";
const ERROR_ID = "login-error";

export function tooManyAttempts(retryAfter: string | null) {
  const seconds = Number(retryAfter);
  return Number.isFinite(seconds) && retryAfter
    ? `Muitas tentativas. Tente de novo em ${Math.ceil(seconds)} s.`
    : "Muitas tentativas. Tente de novo em alguns segundos.";
}

function errorMessage(status: number, retryAfter: string | null) {
  if (status === 429) return tooManyAttempts(retryAfter);
  if (status === 401 || status === 400) return INVALID_CREDENTIALS;
  return UNEXPECTED_ERROR;
}

// Classes dos tokens do docs/design.md ("Campos de texto" e "Botões").
const LABEL_CLASS = "text-xs uppercase tracking-[0.08em] text-muted-foreground";
const INPUT_CLASS =
  "min-h-11 w-full rounded-base border border-border bg-muted px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring aria-invalid:border-destructive disabled:opacity-50";
const BUTTON_CLASS =
  "min-h-11 w-full rounded-base bg-primary px-4 font-semibold text-primary-foreground transition-transform duration-150 hover:opacity-90 hover:shadow-primary-hover active:scale-[0.96] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    // O X-Retry-After do limite de tentativas só aparece na resposta crua.
    let retryAfter: string | null = null;
    const { error } = await authClient.signIn.email(
      { email: email.trim(), password },
      {
        onError: (context) => {
          retryAfter = context.response.headers.get("X-Retry-After");
        },
      },
    );

    if (error) {
      setError(errorMessage(error.status, retryAfter));
      setPassword("");
      setPending(false);
      return;
    }
    router.push("/");
  }

  // A mensagem não diz qual campo errou: com erro, os dois ficam marcados e ligados a ela.
  const invalid = error ? true : undefined;
  const describedBy = error ? ERROR_ID : undefined;

  return (
    // method e action valem quando o handler não está ligado (antes da hidratação ou sem
    // JavaScript): sem eles, o navegador manda e-mail e senha na URL (SPEC-59).
    <form method="post" action="/login" onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="email" className={LABEL_CLASS}>
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={INPUT_CLASS}
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="password" className={LABEL_CLASS}>
          Senha
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={INPUT_CLASS}
        />
      </div>
      <button type="submit" disabled={pending} className={BUTTON_CLASS}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
      {error && (
        <p id={ERROR_ID} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
