/**
 * Les portées masquées : on ne les dessine plus (la main gauche au piano, pour travailler la droite),
 * sans rien changer d'autre. Un système garde sa largeur, ses coupures et le rang de ses portées :
 * seule sa hauteur se replie. La pédale d'une portée masquée passe sous la dernière portée encore
 * montrée de sa partie, puisque le pied la joue toujours.
 */
import { firstStaves } from "../../core/index.ts";
import type { PedalLine, System, SystemStaff } from "../../core/index.ts";

const NO_PEDAL: PedalLine = { signs: [], texts: [], spans: [] };

/** Les portées à masquer parmi tant : aucune si toutes le seraient (il en reste toujours une à lire). */
export function maskedStaves(hidden: readonly number[], count: number): Set<number> {
  const masked = new Set(hidden.filter((staff) => staff >= 0 && staff < count));
  return masked.size < count ? masked : new Set();
}

/** Deux pédales sur une même portée : leurs signes dans l'ordre, leurs traits et leurs consignes. */
const joinPedals = (first: PedalLine, second: PedalLine): PedalLine => ({
  signs: [...first.signs, ...second.signs].sort((one, other) => one.anchor - other.anchor),
  texts: [...first.texts, ...second.texts].sort((one, other) => one.anchor - other.anchor),
  spans: [...first.spans, ...second.spans],
});

/**
 * Le système sans ses portées masquées : elles restent à leur rang, vides (ni lignes, ni indications,
 * ni pédale), et leurs petites notes gardent leur place, qui fait celle des notes des autres portées.
 */
export function hideStaves(system: System, masked: ReadonlySet<number>): System {
  if (!masked.size) return system;
  const staves: SystemStaff[] = system.staves.map((systemStaff, staff) =>
    masked.has(staff)
      ? { ...systemStaff, rows: [], voice: { marks: [], hairpins: [], effects: [], slurs: [], lyrics: [] }, pedal: NO_PEDAL }
      : systemStaff,
  );
  firstStaves(system.parts).forEach((first, part) => {
    const own = Array.from({ length: system.parts[part].staves }, (_, index) => first + index);
    const shown = own.filter((staff) => !masked.has(staff));
    if (!shown.length) return;
    const target = shown[shown.length - 1];
    for (const staff of own)
      if (masked.has(staff)) staves[target] = { ...staves[target], pedal: joinPedals(staves[target].pedal, system.staves[staff].pedal) };
  });
  return { ...system, staves };
}

/** L'œil barré laissé à la place des portées masquées, dans la marge : son côté, et la place qu'il prend à gauche des lignes. */
export const HIDDEN_MARK = { size: 3.2, margin: 5.4 };

/**
 * Où laisser l'œil barré d'un système placé : un par endroit où des portées sont masquées (des
 * portées masquées qui se suivent n'en font qu'un), à la hauteur où elles seraient.
 */
export function hiddenMarks(staves: readonly { hidden?: boolean; rowsTop: number }[]): { y: number; staves: number[] }[] {
  const marks: { y: number; staves: number[] }[] = [];
  staves.forEach((staffPlace, staff) => {
    if (!staffPlace.hidden) return;
    const last = marks[marks.length - 1];
    if (last && last.staves[last.staves.length - 1] === staff - 1) last.staves.push(staff);
    else marks.push({ y: staffPlace.rowsTop, staves: [staff] });
  });
  return marks;
}
