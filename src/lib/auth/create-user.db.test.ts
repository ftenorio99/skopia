import { verifyPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { account, session, user } from "@/db/schema";
import { resetAuthTables } from "@/test/db";

import { createOrResetUser } from "./create-user";

const PASSWORD = "senha-bem-longa-1";

async function counts() {
  const db = getDb();
  return {
    users: (await db.select().from(user)).length,
    accounts: (await db.select().from(account)).length,
  };
}

async function storedHash() {
  const [credential] = await getDb().select().from(account);
  return credential.password ?? "";
}

describe("createOrResetUser", () => {
  beforeEach(async () => {
    await resetAuthTables();
  });

  it("com o banco vazio, cria o usuário e a conta credential com hash", async () => {
    const result = await createOrResetUser({ email: "  Eu@Exemplo.com ", password: PASSWORD });

    expect(result).toEqual({ created: true });
    const [created] = await getDb().select().from(user);
    expect(created).toMatchObject({ email: "eu@exemplo.com", name: "eu" });
    const [credential] = await getDb().select().from(account);
    expect(credential).toMatchObject({
      providerId: "credential",
      accountId: created.id,
      userId: created.id,
    });
    expect(credential.password).not.toContain(PASSWORD);
    expect(await verifyPassword({ hash: credential.password ?? "", password: PASSWORD })).toBe(
      true,
    );
  });

  it("com o mesmo e-mail, troca a senha, apaga as sessões e não duplica nada", async () => {
    await createOrResetUser({ email: "eu@exemplo.com", password: PASSWORD });
    const [existing] = await getDb().select().from(user);
    await getDb()
      .insert(session)
      .values({
        id: "s1",
        token: "t1",
        userId: existing.id,
        expiresAt: new Date(Date.now() + 60_000),
        updatedAt: new Date(),
      });

    const result = await createOrResetUser({
      email: "EU@exemplo.com",
      password: "outra-senha-bem-longa",
    });

    expect(result).toEqual({ created: false });
    const hash = await storedHash();
    expect(await verifyPassword({ hash, password: PASSWORD })).toBe(false);
    expect(await verifyPassword({ hash, password: "outra-senha-bem-longa" })).toBe(true);
    expect(
      await getDb().select().from(session).where(eq(session.userId, existing.id)),
    ).toHaveLength(0);

    await createOrResetUser({ email: "eu@exemplo.com", password: "outra-senha-bem-longa" });
    expect(await counts()).toEqual({ users: 1, accounts: 1 });
  });

  it("com outro e-mail, recusa o segundo usuário sem alterar o banco", async () => {
    await createOrResetUser({ email: "eu@exemplo.com", password: PASSWORD });
    const before = await storedHash();

    await expect(
      createOrResetUser({ email: "outro@exemplo.com", password: PASSWORD }),
    ).rejects.toThrow("Já existe um usuário (eu@exemplo.com): o skopia tem um único usuário.");
    expect(await counts()).toEqual({ users: 1, accounts: 1 });
    expect(await storedHash()).toBe(before);
  });

  it.each([12, 128])("aceita senha de %i caracteres", async (length) => {
    await expect(
      createOrResetUser({ email: "eu@exemplo.com", password: "a".repeat(length) }),
    ).resolves.toEqual({
      created: true,
    });
  });

  it.each([11, 129])("recusa senha de %i caracteres sem gravar nada", async (length) => {
    await expect(
      createOrResetUser({ email: "eu@exemplo.com", password: "a".repeat(length) }),
    ).rejects.toThrow("A senha precisa ter de 12 a 128 caracteres.");
    expect(await counts()).toEqual({ users: 0, accounts: 0 });
  });

  it("recusa e-mail sem @ sem gravar nada", async () => {
    await expect(
      createOrResetUser({ email: "eu.exemplo.com", password: PASSWORD }),
    ).rejects.toThrow("E-mail inválido.");
    expect(await counts()).toEqual({ users: 0, accounts: 0 });
  });
});
