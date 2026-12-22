"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { authClient } from "@/lib/auth/client";
import {
  LOGIN_BUTTON_CLASS,
  LOGIN_CARD_CLASS,
  LOGIN_INPUT_CLASS,
  WEATHER_LABEL_CLASS,
} from "@/lib/cabine-v2/classes";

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

    function fail(message: string) {
      setError(message);
      setPassword("");
      setPending(false);
    }

    // O X-Retry-After do limite de tentativas só aparece na resposta crua.
    let retryAfter: string | null = null;
    let result;
    try {
      result = await authClient.signIn.email(
        { email: email.trim(), password },
        {
          onError: (context) => {
            retryAfter = context.response.headers.get("X-Retry-After");
          },
        },
      );
    } catch {
      // Sem rede, o cliente rejeita em vez de devolver `error`.
      fail(UNEXPECTED_ERROR);
      return;
    }

    if (result.error) {
      fail(errorMessage(result.error.status, retryAfter));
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
    <form method="post" action="/login" onSubmit={handleSubmit} className={LOGIN_CARD_CLASS}>
      <div className="flex flex-col gap-2">
        <label htmlFor="email" className={WEATHER_LABEL_CLASS}>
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
          className={LOGIN_INPUT_CLASS}
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="password" className={WEATHER_LABEL_CLASS}>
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
          className={LOGIN_INPUT_CLASS}
        />
      </div>
      <button type="submit" disabled={pending} className={LOGIN_BUTTON_CLASS}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
      {error && (
        <p id={ERROR_ID} role="alert" className="flex items-start gap-2 text-sm text-v2-danger">
          <AlertIcon />
          <span>{error}</span>
        </p>
      )}
    </form>
  );
}

// Ícone de alerta decorativo: o erro não depende só da cor (SPEC-72).
function AlertIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      className="mt-0.5 size-4 shrink-0"
    >
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 4.75v3.75M8 11.25v.01" />
    </svg>
  );
}
