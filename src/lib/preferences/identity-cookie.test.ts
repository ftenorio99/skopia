import { expect, test } from "vitest";

import { identityCookieOptions, parseIdentityCookie } from "./identity-cookie";

test("aceita só as três identidades (CA4)", () => {
  expect(parseIdentityCookie("precision")).toBe("precision");
  expect(parseIdentityCookie("ambient")).toBe("ambient");
  expect(parseIdentityCookie("cockpit")).toBe("cockpit");
});

test.each([
  undefined,
  "",
  "qualquer-coisa",
  "<script>alert(1)</script>",
  "PRECISION",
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
