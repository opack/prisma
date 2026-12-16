/**
 * La mesure du métronome seul : combien de temps, découpés en 2 ou en 3, et ce qu'il en bat. Sans
 * partition : on la règle à la main, ou on la prend à la partition, à la mesure du curseur.
 */
import { TICKS_PER_BEAT } from "../../core/index.ts";
import type { Division, Score } from "../../core/index.ts";
import type { ClickLevel } from "../playback/performance.ts";

/** Une mesure : son nombre de temps, et le découpage de chacun. */
export type Meter = { beats: number; division: Division };

/** Ce que bat le métronome seul : les temps, puis leurs divisions, puis leurs subdivisions. */
export type BeatGrid = "beats" | "divisions" | "subdivisions";

export const MIN_BEATS = 1;
export const MAX_BEATS = 12;

/**
 * La mesure de la partition à l'instant `tick` (le curseur), sinon sa première mesure complète.
 * Une levée n'a pas toute sa mesure : c'est celle qui la suit qui compte.
 */
export function scoreMeter(score: Score, tick: number | null): Meter | null {
  const { beats } = score;
  if (!beats.length) return null;
  const at = tick === null ? undefined : beats[Math.floor(tick / TICKS_PER_BEAT)];
  // une mesure complète commence au temps 1 ; la première à partir du curseur, ou du début
  const from = at?.barIndex ?? -1;
  const barIndex = beats.find((beat) => beat.label === 1 && beat.barIndex >= from)?.barIndex ?? at?.barIndex ?? beats[0].barIndex;
  const bar = beats.filter((beat) => beat.barIndex === barIndex);
  return { beats: Math.max(...bar.map((beat) => beat.label)), division: bar[0].division };
}

export const sameMeter = (one: Meter, other: Meter) => one.beats === other.beats && one.division === other.division;

/** Une mesure en mots : « 3 temps, ternaire ». */
export const describeMeter = (meter: Meter) => `${meter.beats} temps${meter.division === 3 ? ", ternaire" : ", binaire"}`;

/**
 * Les coups d'un temps, en fractions du temps : le temps lui-même (le premier de la mesure marqué,
 * sauf dans une mesure d'un seul temps), puis, selon la grille, sa division en 2 ou en 3, et chaque
 * division coupée en deux.
 */
export function beatClicks(rank: number, meter: Meter, grid: BeatGrid): { offset: number; level: ClickLevel }[] {
  const out: { offset: number; level: ClickLevel }[] = [{ offset: 0, level: rank === 0 && meter.beats > 1 ? "downbeat" : "beat" }];
  if (grid === "beats") return out;
  const steps = 2 * meter.division;
  for (let step = 1; step < steps; step++) {
    const level: ClickLevel = step % 2 ? "subdivision" : "division";
    if (level === "division" || grid === "subdivisions") out.push({ offset: step / steps, level });
  }
  return out;
}
