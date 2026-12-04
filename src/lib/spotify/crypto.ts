import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const VERSION = "v1";
const IV_BYTES = 12;
const KEY_BYTES = 32;

export class SpotifyCryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SpotifyCryptoError";
  }
}

// Interpreta `SPOTIFY_TOKEN_ENCRYPTION_KEY` em base64 (32 bytes) ou hex (64 caracteres).
// Nunca inclui a chave na mensagem de erro.
export function parseEncryptionKey(raw: string | undefined): Buffer | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, "hex");
  }

  // Aceita base64 padrão ou base64url que decodifique exatamente para 32 bytes.
  if (!/^[A-Za-z0-9+/=_-]{43,44}$/.test(trimmed)) return null;
  const normalized = trimmed.replace(/-/g, "+").replace(/_/g, "/");
  const buf = Buffer.from(normalized, "base64");
  if (buf.length !== KEY_BYTES) return null;
  return buf;
}

export function encryptToken(plaintext: string, key: Buffer): string {
  if (key.length !== KEY_BYTES) {
    throw new SpotifyCryptoError("Chave criptográfica inválida");
  }
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    VERSION,
    iv.toString("base64"),
    tag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

export function decryptToken(payload: string, key: Buffer): string {
  if (key.length !== KEY_BYTES) {
    throw new SpotifyCryptoError("Chave criptográfica inválida");
  }
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== VERSION) {
    throw new SpotifyCryptoError("Formato de token cifrado inválido");
  }
  const [, ivB64, tagB64, cipherB64] = parts;
  const iv = Buffer.from(ivB64, "base64");
  const tag = Buffer.from(tagB64, "base64");
  const ciphertext = Buffer.from(cipherB64, "base64");

  if (iv.length !== IV_BYTES || tag.length !== 16) {
    throw new SpotifyCryptoError("Metadados de cifra inválidos");
  }

  try {
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    throw new SpotifyCryptoError("Falha ao decifrar token");
  }
}

export function generateOAuthState(): string {
  return randomBytes(32).toString("base64url");
}

export function hashOAuthState(state: string): string {
  return createHash("sha256").update(state, "utf8").digest("hex");
}
