import { describe, expect, it } from "vitest";
import { layout, parsePrisma } from "../../../core/index.ts";
import { HOLD_WIDTH, NOTE_WEIGHT, OFFBEAT_WEIGHT, THIN_HOLD_WIDTH } from "../drawing.ts";
import { holdWidth, noteWeight, onBeat } from "../system/system.ts";

// un temps d'une note, un temps en deux, un triolet
const text = ["---", "format: 1", "---", "", "m1 |1  |2  *  |3  *  *  ||", "───┼───┼──────┼─────────┼┼", "0  |1  |3  5  |6  8  10 ||"].join(
  "\n",
);
const metrics = { width: 999, prefix: 4, cell: 3, beatSep: 1, barSep: 2, repeatDots: 1 };
const [system] = layout(parsePrisma(text), metrics);
const anchors = system.anchors.map((_, anchor) => anchor);

describe("les notes sur les temps", () => {
  it("une case commence un temps quand elle est la première du temps", () => {
    expect(anchors.map((anchor) => onBeat(system, anchor))).toEqual([true, true, false, true, false, false]);
  });

  it("temps accentués : grasses sur les temps, en normal entre deux", () => {
    expect(anchors.map((anchor) => noteWeight(system, anchor, true))).toEqual([
      NOTE_WEIGHT,
      NOTE_WEIGHT,
      OFFBEAT_WEIGHT,
      NOTE_WEIGHT,
      OFFBEAT_WEIGHT,
      OFFBEAT_WEIGHT,
    ]);
  });

  it("sans l'option, toutes les notes sont grasses", () => {
    expect(new Set(anchors.map((anchor) => noteWeight(system, anchor, false)))).toEqual(new Set([NOTE_WEIGHT]));
  });

  it("temps accentués : les traits de tenue s'affinent, pour laisser ressortir les notes grasses", () => {
    expect(holdWidth(true)).toBe(THIN_HOLD_WIDTH);
    expect(holdWidth(false)).toBe(HOLD_WIDTH);
    expect(THIN_HOLD_WIDTH).toBeLessThan(HOLD_WIDTH);
  });
});
