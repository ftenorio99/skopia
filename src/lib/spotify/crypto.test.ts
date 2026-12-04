import { randomBytes } from "node:crypto";

import { describe, expect, test } from "vitest";

import {
  decryptToken,
  encryptToken,
  generateOAuthState,
  hashOAuthState,
  parseEncryptionKey,
  SpotifyCryptoError,
} from "./crypto";

describe("crypto do Spotify (AES-256-GCM)", () => {
  const validKey = randomBytes(32);

  test("parseEncryptionKey aceita base64 (32 bytes) e hex (64 chars) e rejeita inválidas", () => {
    const b64 = validKey.toString("base64");
    const hex = validKey.toString("hex");
    expect(parseEncryptionKey(b64)?.equals(validKey)).toBe(true);
    expect(parseEncryptionKey(hex)?.equals(validKey)).toBe(true);
    expect(parseEncryptionKey(undefined)).toBeNull();
    expect(parseEncryptionKey("")).toBeNull();
    expect(parseEncryptionKey("curta")).toBeNull();
    expect(parseEncryptionKey(randomBytes(16).toString("base64"))).toBeNull();
  });

  test("encryptToken gera nonces únicos de 12 bytes e decryptToken recupera o texto", () => {
    const plain = "spotify-access-token-secret";
    const enc1 = encryptToken(plain, validKey);
    const enc2 = encryptToken(plain, validKey);

    expect(enc1).not.toBe(enc2);
    expect(enc1.startsWith("v1:")).toBe(true);
    expect(Buffer.from(enc1.split(":")[1], "base64")).toHaveLength(12);
    expect(decryptToken(enc1, validKey)).toBe(plain);
    expect(decryptToken(enc2, validKey)).toBe(plain);
  });

  test("decryptToken falha com chave alterada ou payload adulterado sem vazar segredos", () => {
    const plain = "super-secret-refresh-token";
    const enc = encryptToken(plain, validKey);
    const otherKey = randomBytes(32);

    let caught: unknown;
    try {
      decryptToken(enc, otherKey);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SpotifyCryptoError);
    expect((caught as Error).message).not.toContain(plain);
    expect((caught as Error).message).not.toContain(otherKey.toString("hex"));

    const parts = enc.split(":");
    const tampered = `${parts[0]}:${parts[1]}:${parts[2]}:AAAA`;
    expect(() => decryptToken(tampered, validKey)).toThrow(SpotifyCryptoError);
  });

  test("generateOAuthState e hashOAuthState produzem valores distintos e determinísticos", () => {
    const s1 = generateOAuthState();
    const s2 = generateOAuthState();
    expect(s1).not.toBe(s2);
    expect(s1.length).toBeGreaterThanOrEqual(40);
    expect(hashOAuthState(s1)).toHaveLength(64);
    expect(hashOAuthState(s1)).toBe(hashOAuthState(s1));
    expect(hashOAuthState(s1)).not.toBe(s1);
  });
});
