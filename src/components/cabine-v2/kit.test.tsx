import { render } from "@testing-library/react";
import { expect, test } from "vitest";

import * as cosmicPieces from "@/components/cosmic/pieces";
import * as evaPieces from "@/components/eva/pieces";
import * as glassPieces from "@/components/glass/pieces";
import * as neobrutalPieces from "@/components/neobrutal/pieces";
import * as scifiPieces from "@/components/scifi/pieces";
import * as sketchPieces from "@/components/sketch/pieces";
import { IDENTITIES, type Identity } from "@/lib/preferences/options";

import { KitPage, kitOf } from "./kit";

const PIECES: Partial<Record<Identity, Record<string, unknown>>> = {
  eva: evaPieces,
  scifi: scifiPieces,
  cosmic: cosmicPieces,
  glass: glassPieces,
  neobrutal: neobrutalPieces,
  sketch: sketchPieces,
  "sketch-board": sketchPieces,
};

test("só as identidades com componentes próprios estão no registro (#138)", () => {
  const withKit = IDENTITIES.map(({ code }) => code).filter((code) => kitOf(code) !== null);
  expect(withKit).toEqual(Object.keys(PIECES));
  const { container } = render(<KitPage identity="cockpit" sound />);
  expect(container.childElementCount).toBe(0);
});

test.each(Object.keys(PIECES) as Identity[])(
  "toda peça registrada da %s existe no pedaço dela, e nenhuma exportada fica de fora (#138)",
  (identity) => {
    const registered = Object.keys(kitOf(identity) ?? {}).filter((name) => name !== "playAlert");
    const exported = Object.keys(PIECES[identity] ?? {}).filter((name) => name !== "playSfx");
    expect(registered.toSorted()).toEqual(exported.toSorted());
  },
);
