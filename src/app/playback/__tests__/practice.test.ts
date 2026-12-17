import { describe, expect, it } from "vitest";
import { passages, playedBars, playedSections } from "../performance.ts";
import {
  dragPractice,
  fitPractice,
  markPractice,
  playedBarsAt,
  practiceBeats,
  practiceLabel,
  practiceSpan,
  sectionPractice,
} from "../practice.ts";
import { parsePrisma, TICKS_PER_BEAT } from "../../../core/index.ts";
import type { Score } from "../../../core/index.ts";

describe("le passage de travail", () => {
  /** Quatre mesures d'un temps, sections A (1 2) et B (3 4), jouées A B A, la mesure 4 reprise : 1 2 | 3 4 3 4 | 1 2. */
  const score: Score = {
    ...parsePrisma("m1 |1  ||\n0  |1  ||\n"),
    beats: Array.from(
      { length: 4 },
      (_, index) => ({ bar: String(index + 1), barIndex: index, label: 1, division: 2 }) as Score["beats"][number],
    ),
    markers: [
      { label: "A", barIndex: 0 },
      { label: "B", barIndex: 2 },
    ],
    order: ["A", "B", "A"],
    repeats: [{ barIndex: 3, end: true }],
  };
  const route = passages(score);
  const bars = playedBars(score, route);
  const sections = playedSections(score, bars);
  const practice = (first: number, last: number) => ({ first, last, loop: true, active: true });

  it("se prend sur le déroulé : ses instants joués courent d'une section à l'autre", () => {
    // de la 2e mesure jouée (fin de A) à la 4e (B, premier tour)
    expect(practiceSpan(bars, practice(1, 3))).toEqual({ from: 1 * TICKS_PER_BEAT, to: 4 * TICKS_PER_BEAT });
  });

  it("prend toute la section où tombe la mesure jouée", () => {
    expect(sectionPractice(sections, 4)).toEqual(practice(2, 5));
    expect(sectionPractice(sections, 7, false)).toEqual({ ...practice(6, 7), loop: false });
  });

  it("pose une borne à la mesure jouée ; sans passage, l'autre bout est celui du morceau", () => {
    expect(markPractice(null, 3, "start", 8)).toEqual(practice(3, 7));
    expect(markPractice(null, 3, "end", 8)).toEqual(practice(0, 3));
    expect(markPractice(practice(2, 5), 4, "end", 8)).toEqual(practice(2, 4));
    // une borne qui passe l'autre : une seule mesure
    expect(markPractice(practice(2, 5), 6, "start", 8)).toEqual(practice(6, 6));
    expect(markPractice(practice(2, 5), 1, "end", 8)).toEqual(practice(1, 1));
    // un passage en veille se remet en service
    expect(markPractice({ ...practice(2, 5), active: false }, 3, "start", 8).active).toBe(true);
  });

  it("se ramène dans un morceau raccourci, ou disparaît s'il n'y tient plus", () => {
    expect(fitPractice(practice(2, 9), 6)).toEqual(practice(2, 5));
    expect(fitPractice(practice(6, 7), 6)).toBeNull();
    expect(fitPractice(null, 6)).toBeNull();
  });

  it("montre sur la partition les mesures qu'il joue, une mesure reprise y compris pour un seul tour", () => {
    // le second tour de la mesure 4 (5e jouée) et le retour de A (6e et 7e) : mesures 4, 1 et 2
    const lit = practiceBeats(route, bars, practice(5, 7));
    expect([...lit.beats].sort()).toEqual([0, 1, 3]);
    expect(lit.first).toBe(3);
    expect(lit.last).toBe(1);
  });

  it("se glisse sur la partition : une mesure rejouée prend le tour le plus proche de l'autre borne", () => {
    // la mesure 4 (temps 3) se joue aux 4e et 6e mesures jouées ; la mesure 1, aux 1re et 7e
    expect(playedBarsAt(route, bars, 3 * TICKS_PER_BEAT)).toEqual([3, 5]);
    expect(playedBarsAt(route, bars, 0)).toEqual([0, 6]);
    // le début sur la mesure 4, la fin étant la 7e jouée : le second tour, le plus proche
    expect(dragPractice(practice(0, 6), "start", [3, 5])).toEqual(practice(5, 6));
    // la fin sur la mesure 1, le début étant la 3e jouée : le retour de A, seul après lui
    expect(dragPractice(practice(2, 4), "end", [0, 6])).toEqual(practice(2, 6));
    // la fin avant le début : le passage se réduit à cette mesure
    expect(dragPractice(practice(4, 5), "end", [1])).toEqual(practice(1, 1));
  });

  it("se dit en clair", () => {
    expect(practiceLabel(practice(2, 5))).toBe("mesures 3 à 6");
    expect(practiceLabel(practice(4, 4))).toBe("mesure 5");
  });
});
