/**
 * Le passage de travail : quelques mesures qu'on écoute seules, en boucle ou une fois, pour les
 * travailler. Il se prend sur le déroulé (les mesures dans l'ordre où elles se jouent, reprises et
 * ordre des sections compris), comme la piste de lecture : il peut donc courir sur plusieurs
 * sections, et une mesure jouée deux fois n'y est prise que pour le tour choisi.
 */
import { TICKS_PER_BEAT } from "../../core/index.ts";
import { barAt, scoreTick } from "./performance.ts";
import type { Passage, PlayedBar, PlayedSection } from "./performance.ts";

/**
 * Les mesures jouées [first, last] du passage (leurs rangs dans le déroulé), lues en boucle ou une
 * fois. Un saut hors du passage le met en veille (active faux) : il reste, prêt à resservir.
 */
export type Practice = { first: number; last: number; loop: boolean; active: boolean };

/** Les instants joués où le passage commence et finit. */
export const practiceSpan = (bars: PlayedBar[], practice: Practice) => ({ from: bars[practice.first].at, to: bars[practice.last].end });

/** Le passage gardé pour un morceau de barCount mesures jouées : ramené dans le morceau, ou rien s'il n'y tient plus. */
export function fitPractice(practice: Practice | null, barCount: number): Practice | null {
  if (!practice || practice.first >= barCount) return null;
  return { ...practice, last: Math.min(practice.last, barCount - 1) };
}

/** Le passage d'une section entière : celle où tombe la mesure jouée `bar`. */
export function sectionPractice(sections: PlayedSection[], bar: number, loop = true): Practice {
  const section = sections.find((candidate) => bar >= candidate.first && bar < candidate.first + candidate.count) ?? sections[0];
  return { first: section.first, last: section.first + section.count - 1, loop, active: true };
}

/**
 * Le passage qui commence (edge "start") ou finit (edge "end") à la mesure jouée `bar`. Sans
 * passage, l'autre bout est celui du morceau ; une borne qui passe l'autre fait un passage d'une mesure.
 */
export function markPractice(practice: Practice | null, bar: number, edge: "start" | "end", barCount: number): Practice {
  const { first, last, loop } = practice ?? { first: 0, last: barCount - 1, loop: true };
  return edge === "start"
    ? { first: bar, last: Math.max(bar, last), loop, active: true }
    : { first: Math.min(first, bar), last: bar, loop, active: true };
}

/**
 * Le passage sur la partition : les temps du morceau (leurs rangs) qu'il joue, et ceux où il
 * commence et finit. Une mesure reprise dont un seul tour est dans le passage y est.
 */
export function practiceBeats(route: Passage[], bars: PlayedBar[], practice: Practice) {
  const beats = new Set<number>();
  const beatOf = (played: number) => Math.floor((scoreTick(route, played) ?? 0) / TICKS_PER_BEAT);
  for (let bar = practice.first; bar <= practice.last; bar++)
    for (let played = bars[bar].at; played < bars[bar].end; played += TICKS_PER_BEAT) beats.add(beatOf(played));
  const lastBar = bars[practice.last];
  return { beats, first: beatOf(bars[practice.first].at), last: beatOf(lastBar.end - TICKS_PER_BEAT) };
}

/** Les mesures jouées (leurs rangs) où se joue l'instant du morceau `tick` : une par tour, dans l'ordre. */
export function playedBarsAt(route: Passage[], bars: PlayedBar[], tick: number): number[] {
  const played = route.filter((passage) => tick >= passage.from && tick < passage.to).map((passage) => passage.at + tick - passage.from);
  return played.map((moment) => barAt(bars, moment));
}

/**
 * Une borne du passage glissée sur une mesure de la partition, jouée aux mesures `candidates` (une
 * par tour) : le tour le plus proche de l'autre borne, sans la passer ; sinon le plus proche, et
 * le passage se réduit à cette mesure.
 */
export function dragPractice(practice: Practice, edge: "start" | "end", candidates: number[]): Practice {
  if (!candidates.length) return practice;
  if (edge === "start") {
    const before = candidates.filter((bar) => bar <= practice.last);
    const first = before.length ? Math.max(...before) : Math.min(...candidates);
    return { ...practice, first, last: Math.max(first, practice.last) };
  }
  const after = candidates.filter((bar) => bar >= practice.first);
  const last = after.length ? Math.min(...after) : Math.max(...candidates);
  return { ...practice, first: Math.min(practice.first, last), last };
}

/** Les mesures jouées du passage, en clair : « mesures 3 à 8 », « mesure 3 ». */
export const practiceLabel = (practice: Practice) =>
  practice.first === practice.last ? `mesure ${practice.first + 1}` : `mesures ${practice.first + 1} à ${practice.last + 1}`;
