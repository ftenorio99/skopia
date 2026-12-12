import { expect, test } from "@playwright/test";

// TEMPORÁRIO (#106 CA4/CA5): quebra o e2e de propósito para provar que o check `e2e` falha.
// Revertido antes do merge.
test("falha proposital para provar o check agregador", () => {
  expect(1).toBe(2);
});
