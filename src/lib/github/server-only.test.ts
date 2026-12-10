// @vitest-environment node
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

// CA10 (SPEC-84): o cliente do GitHub fica só no servidor, e nada do navegador o importa.
const SRC = join(process.cwd(), "src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__fixtures__" ? [] : files(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("isolamento do cliente do GitHub", () => {
  it("todo módulo de src/lib/github e o snapshot/classify têm server-only", () => {
    const serverModules = [
      ...files(join(SRC, "lib/github")),
      join(SRC, "lib/attention/classify.ts"),
      join(SRC, "lib/attention/snapshot.ts"),
    ];
    for (const path of serverModules) {
      expect(readFileSync(path, "utf8"), relative(SRC, path)).toMatch(/^import "server-only";/);
    }
    expect(readFileSync(join(SRC, "lib/attention/types.ts"), "utf8")).not.toMatch(
      /import "server-only"/,
    );
  });

  it('nenhum módulo com "use client" importa o cliente ou o snapshot', () => {
    for (const path of files(SRC)) {
      const text = readFileSync(path, "utf8");
      if (!/^["']use client["']/m.test(text)) continue;
      expect(text, relative(SRC, path)).not.toMatch(
        /@\/lib\/github\/|@\/lib\/attention\/(classify|snapshot)/,
      );
    }
  });
});
