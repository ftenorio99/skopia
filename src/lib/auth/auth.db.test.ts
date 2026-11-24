import { beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { user } from "@/db/schema";
import { getAuth } from "@/lib/auth";
import { createOrResetUser } from "@/lib/auth/create-user";
import { resetAuthTables } from "@/test/db";

const BASE_URL = process.env.BETTER_AUTH_URL ?? "http://127.0.0.1:3000";
const EMAIL = "eu@exemplo.com";
const PASSWORD = "senha-bem-longa-1";

let ipCounter = 0;

// Cada teste usa um IP próprio, para o limite de tentativas de um não afetar o outro.
function nextIp() {
  ipCounter += 1;
  return `203.0.113.${ipCounter}`;
}

function post(path: string, body: unknown, ip: string) {
  return getAuth().handler(
    new Request(`${BASE_URL}/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: BASE_URL, "x-forwarded-for": ip },
      body: JSON.stringify(body),
    }),
  );
}

function signIn(password: string, ip: string, email = EMAIL) {
  return post("/sign-in/email", { email, password }, ip);
}

function sessionCookie(response: Response) {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

describe("login (Better Auth)", () => {
  beforeEach(async () => {
    await resetAuthTables();
    await createOrResetUser({ email: EMAIL, password: PASSWORD });
  });

  it("entra com e-mail e senha certos, com o cookie de sessão", async () => {
    const response = await signIn(PASSWORD, nextIp());

    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie().join(";")).toMatch(/session_token=.*HttpOnly/i);
    const current = await getAuth().api.getSession({
      headers: new Headers({ cookie: sessionCookie(response) }),
    });
    expect(current?.user.email).toBe(EMAIL);
  });

  it("recusa a senha errada com 401 e sem cookie", async () => {
    const response = await signIn("senha-errada-123", nextIp());

    expect(response.status).toBe(401);
    expect(response.headers.getSetCookie()).toHaveLength(0);
  });

  it("aceita o e-mail com maiúsculas e espaços em volta", async () => {
    const response = await signIn(PASSWORD, nextIp(), "  EU@Exemplo.COM ");

    expect(response.status).toBe(200);
  });

  it("bloqueia a 6.ª tentativa do mesmo IP em 60 s, mesmo com a senha certa, e libera outro IP", async () => {
    const ip = nextIp();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 5; attempt++) {
      statuses.push((await signIn("senha-errada-123", ip)).status);
    }
    const last = await signIn(PASSWORD, ip);
    statuses.push(last.status);

    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
    expect(Number(last.headers.get("X-Retry-After"))).toBeGreaterThan(0);
    expect((await signIn(PASSWORD, nextIp())).status).toBe(200);
  });

  it("recusa o cadastro sem criar usuário", async () => {
    const response = await post(
      "/sign-up/email",
      { email: "novo@exemplo.com", password: PASSWORD, name: "Novo" },
      nextIp(),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "EMAIL_PASSWORD_SIGN_UP_DISABLED" });
    expect(await getDb().select().from(user)).toHaveLength(1);
  });
});
