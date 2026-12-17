/**
 * Un clic sur la partition : le signe désigné (instant, portée, octave, contenu de la case), pour
 * qui veut le suivre ailleurs que dans l'écoute, comme l'éditeur qui y place son curseur. Un
 * double-clic demande la retouche de la case ; un appui long (un clic droit) le passage de travail.
 */
import type { ScorePlace } from "../../core/locate.ts";

/** Où le clic a eu lieu à l'écran, pour y ouvrir un choix. */
export type ScreenPoint = { x: number; y: number };
/** Un clic simple, un double-clic (la retouche), ou un appui long ou un clic droit (le passage de travail). */
export type PickKind = "click" | "edit" | "practice";

type Listener = (at: ScorePlace, where: ScreenPoint, kind: PickKind) => void;
const listeners = new Set<Listener>();

export const pick = {
  emit: (at: ScorePlace, where: ScreenPoint, kind: PickKind) => listeners.forEach((listener) => listener(at, where, kind)),
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};
