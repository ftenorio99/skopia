import { DEFAULT_IDENTITY, isIdentity, type Identity } from "./options";

// Cookie só de apresentação (SPEC-72): guarda a identidade salva em Configurações para o
// /login, que não tem sessão, sair na mesma identidade. Não carrega nada além do nome.
export const IDENTITY_COOKIE = "skopia-identity";

// 400 dias, o máximo que os navegadores aceitam.
const MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

// Só os três nomes valem; ausente ou qualquer outro valor vira o padrão, sem alerta.
export function parseIdentityCookie(value: string | undefined): Identity {
  return isIdentity(value) ? value : DEFAULT_IDENTITY;
}

// `Secure` pelo mesmo critério dos cookies do Better Auth: a URL base em HTTPS.
export function identityCookieOptions(baseUrl: string | undefined) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: MAX_AGE_SECONDS,
    secure: baseUrl?.startsWith("https://") ?? false,
  };
}
