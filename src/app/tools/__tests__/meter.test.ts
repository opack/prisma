import { describe, expect, it } from "vitest";
import { parsePrisma, TICKS_PER_BEAT } from "../../../core/index.ts";
import { beatClicks, describeMeter, sameMeter, scoreMeter } from "../meter.ts";

describe("métronome seul : la mesure", () => {
  /** Une levée d'un temps, deux mesures à 4 temps, puis une à 3 temps. */
  const score = parsePrisma(
    "m0 |4  ||1  |2  |3  |4  ||1  |2  |3  |4  ||1  |2  |3  ||\n0  |1  ||1  |1  |1  |1  ||1  |1  |1  |1  ||1  |1  |1  ||\n",
  );
  const atBeat = (beat: number) => beat * TICKS_PER_BEAT;

  it("prend la première mesure complète sans curseur, pas la levée", () => {
    expect(scoreMeter(score, null)).toEqual({ beats: 4, division: 2 });
  });

  it("prend la mesure du curseur, et celle qui suit une levée", () => {
    expect(scoreMeter(score, atBeat(10))).toEqual({ beats: 3, division: 2 });
    expect(scoreMeter(score, atBeat(0))).toEqual({ beats: 4, division: 2 });
  });

  it("compare et décrit une mesure", () => {
    expect(sameMeter({ beats: 3, division: 3 }, { beats: 3, division: 2 })).toBe(false);
    expect(describeMeter({ beats: 2, division: 3 })).toBe("2 temps, ternaire");
  });
});

describe("métronome seul : les coups d'un temps", () => {
  const binary = { beats: 4, division: 2 } as const;

  it("marque le premier temps de la mesure, sauf dans une mesure d'un temps", () => {
    expect(beatClicks(0, binary, "beats")).toEqual([{ offset: 0, level: "downbeat" }]);
    expect(beatClicks(2, binary, "beats")).toEqual([{ offset: 0, level: "beat" }]);
    expect(beatClicks(0, { beats: 1, division: 2 }, "beats")).toEqual([{ offset: 0, level: "beat" }]);
  });

  it("ajoute la division en 2 ou en 3, puis chaque division coupée en deux", () => {
    expect(beatClicks(1, binary, "divisions")).toEqual([
      { offset: 0, level: "beat" },
      { offset: 1 / 2, level: "division" },
    ]);
    expect(beatClicks(1, { beats: 2, division: 3 }, "divisions").map((click) => click.offset)).toEqual([0, 1 / 3, 2 / 3]);
    expect(beatClicks(1, binary, "subdivisions")).toEqual([
      { offset: 0, level: "beat" },
      { offset: 1 / 4, level: "subdivision" },
      { offset: 1 / 2, level: "division" },
      { offset: 3 / 4, level: "subdivision" },
    ]);
  });
});
