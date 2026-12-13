import { describe, expect, it } from "vitest";
import { layout, parsePrisma } from "../../../core/index.ts";
import { isPlainBar } from "../system/system.ts";

// quatre mesures à deux temps : le début et la fin d'une reprise, une barre simple, la fin du morceau
const text = [
  "---",
  "format: 1",
  "---",
  "",
  "m1 |1  |2  ||:1  |2  :||1  |2  ||1  |2  ||",
  "───┼───┼───┼┼───┼───┼┼───┼───┼┼───┼───┼┼",
  "0  |1  |3  ||:5  |6  :||8  |10 ||1  |3  ||",
].join("\n");
const metrics = { width: 999, prefix: 4, cell: 3, beatSep: 1, barSep: 2, repeatDots: 1 };
const [system] = layout(parsePrisma(text), metrics);
const bars = system.columns.flatMap((column, index) => (column.kind === "barSep" ? [index] : []));

describe("les barres de mesure simples", () => {
  it("l'option n'allège que les barres simples, ni les reprises ni la fin", () => {
    expect(bars.map((index) => isPlainBar(system, index))).toEqual([false, false, true, false]);
  });
});
