import { expect, test } from "vitest";

import { identityCookieOptions, parseIdentityCookie } from "./identity-cookie";

test("aceita só as seis identidades (CA4; CA1 da SPEC-101)", () => {
  for (const identity of [
    "precision",
    "ambient",
    "cockpit",
    "relay",
    "station",
    "groove",
    "dock",
    "eva",
    "scifi",
    "cosmic",
    "glass",
    "neobrutal",
    "sketch",
    "sketch-board",
  ]) {
    expect(parseIdentityCookie(identity)).toBe(identity);
  }
});

test.each([
  undefined,
  "",
  "qualquer-coisa",
  "<script>alert(1)</script>",
  "PRECISION",
  "Relay",
  "frame2",
  "x".repeat(5000),
])("valor %#: ausente ou forjado vira cockpit (CA4)", (value) => {
  expect(parseIdentityCookie(value)).toBe("cockpit");
});

test("HttpOnly, SameSite=Lax, Path=/ e Secure só com URL base HTTPS (CA4)", () => {
  expect(identityCookieOptions("https://skopia.exemplo")).toEqual({
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 34_560_000,
    secure: true,
  });
  expect(identityCookieOptions("http://localhost:3000").secure).toBe(false);
  expect(identityCookieOptions(undefined).secure).toBe(false);
});
