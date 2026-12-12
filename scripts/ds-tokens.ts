// Grava docs/design-system/tokens.json a partir do código (SPEC-93). Rodado por `make ds-tokens`.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { serializeDesignSystemTokens } from "../src/lib/cabine-v2/design-system-tokens";

export const DS_TOKENS_PATH = "docs/design-system/tokens.json";

const target = resolve(process.cwd(), DS_TOKENS_PATH);
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, serializeDesignSystemTokens());
console.log(`Tokens do design system gravados em ${DS_TOKENS_PATH}.`);
