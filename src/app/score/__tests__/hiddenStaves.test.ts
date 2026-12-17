import { describe, expect, it } from "vitest";
import { parsePrisma } from "../../../core/index.ts";
import { engrave } from "../engrave.ts";
import { systemBand } from "../geometry.ts";
import { hiddenMarks, maskedStaves } from "../hiddenStaves.ts";

/** Un chant et un piano, la pédale sous la main gauche. */
const piece = [
  "---",
  "parts: Chant, Piano",
  "---",
  "",
  "m1 |1    |2  |3  |4   ||",
  "───┼─ Chant ─┼───┼────┼┼",
  "0  |8    |-  |10 |8   ||",
  "═══╪═ Piano ═╪═══╪════╪╪",
  "0  |5    |   |5  |    ||",
  "───┼─────┼───┼───┼────┼┼",
  "-1 |1    |-  |8  |-   ||",
  "@   Ped.          *",
  "",
].join("\n");
const score = parsePrisma(piece);
const placedWith = (hidden: number[]) => engrave(score, { hidden })[0].systems[0];
const all = placedWith([]);

describe("les portées masquées", () => {
  it("replient la hauteur du système sans toucher à sa largeur", () => {
    const withoutLeft = placedWith([2]);
    expect(withoutLeft.height).toBeLessThan(all.height);
    expect(withoutLeft.xs).toEqual(all.xs);
    expect(withoutLeft.ws).toEqual(all.ws);
    expect(withoutLeft.sys.staves[2].rows).toEqual([]);
    expect(withoutLeft.staves[2].hidden).toBe(true);
  });

  it("gardent la pédale sous la dernière portée montrée de la partie", () => {
    const withoutLeft = placedWith([2]);
    expect(withoutLeft.sys.staves[1].pedal.spans).toEqual(all.sys.staves[2].pedal.spans);
    expect(withoutLeft.staves[1].pedalBand).toBeGreaterThan(0);
  });

  it("retirent le trait épais entre deux portées d'une partie quand l'une manque", () => {
    expect(all.staves[2].separator).toBeDefined();
    expect(placedWith([1]).staves[2].separator).toBeUndefined();
  });

  it("font disparaître une partie toute masquée, et la suivante commence à la règle", () => {
    const withoutSinger = placedWith([0]);
    expect(withoutSinger.parts.map((part) => part.name)).toEqual(["Piano"]);
    expect(withoutSinger.parts[0].top).toBe(withoutSinger.rulerTop);
  });

  it("arrêtent le curseur au bas de la dernière portée montrée", () => {
    const withoutLeft = placedWith([2]);
    const { voiceTop, voiceBand } = withoutLeft.staves[1];
    expect(systemBand(withoutLeft).bottom).toBe(withoutLeft.y + voiceTop + voiceBand);
  });

  it("laissent toujours une portée à lire", () => {
    expect(maskedStaves([0, 1, 2], 3).size).toBe(0);
    expect([...maskedStaves([2, 5, -1], 3)]).toEqual([2]);
    expect(placedWith([0, 1, 2]).height).toBe(all.height);
  });

  it("laissent un œil barré par endroit masqué, à la hauteur où seraient les portées", () => {
    const marks = hiddenMarks(placedWith([0, 2]).staves);
    expect(marks.map((mark) => mark.staves)).toEqual([[0], [2]]);
    expect(hiddenMarks(placedWith([1, 2]).staves).map((mark) => mark.staves)).toEqual([[1, 2]]);
  });
});
