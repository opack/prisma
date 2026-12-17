/**
 * Le passage de travail du morceau ouvert : les gestes qui le posent (une section, une borne à la
 * mesure jouée, des mesures choisies), et sa mémoire. Il est gardé dans le navigateur d'une visite
 * à l'autre, pour la seule partition ouverte, et nulle part ailleurs (ni dans le fichier, ni dans
 * le lien de partage) ; ouvrir un autre morceau l'oublie.
 */
import { shallowRef, watch } from "vue";
import { barAt } from "./performance.ts";
import { player } from "./player.ts";
import { markPractice, sectionPractice } from "./practice.ts";
import type { Practice } from "./practice.ts";
import { usePlayer } from "./state.ts";
import { useSettings } from "../options/settings.ts";

const PRACTICE_KEY = "prisma:practice";

/** Le passage tel qu'il serait au lâcher, pendant qu'on en glisse un crochet sur la partition (sinon null). */
export const practiceDraft = shallowRef<Practice | null>(null);

function load(): Practice | null {
  try {
    const text = localStorage.getItem(PRACTICE_KEY);
    return text ? (JSON.parse(text) as Practice) : null;
  } catch {
    return null;
  }
}

function persist(practice: Practice | null) {
  try {
    if (practice) localStorage.setItem(PRACTICE_KEY, JSON.stringify(practice));
    else localStorage.removeItem(PRACTICE_KEY);
  } catch {
    /* stockage indisponible : sans conséquence */
  }
}

/** La mémoire du passage : relu au premier morceau chargé, retenu à chaque changement, oublié avec le morceau. */
export function usePractice() {
  const settings = useSettings();
  const playerState = usePlayer();
  const saved = load();
  let restored = false;
  watch(
    () => playerState.value.bars.length,
    (count) => {
      if (restored || !count) return;
      restored = true;
      player.setPractice(saved);
    },
    { immediate: true },
  );
  watch(
    () => playerState.value.practice,
    (practice) => restored && persist(practice),
  );
  // un autre morceau, même avant que le premier soit relu : pas de passage
  watch(
    () => settings.pieceId,
    () => {
      restored = true;
      player.setPractice(null);
      persist(null);
    },
  );
}

/** La mesure jouée en ce moment, ou celle de la pause (la première, à l'arrêt). */
const currentBar = () => {
  const { bars, played } = player.getSnapshot();
  return barAt(bars, played ?? 0);
};

/** Le bouton du passage : le remet en service ou le met en veille ; sans passage, prend la section jouée. */
export function togglePractice() {
  const { practice, sections } = player.getSnapshot();
  if (!sections.length) return;
  player.setPractice(practice ? { ...practice, active: !practice.active } : sectionPractice(sections, currentBar()));
}

/** Le passage sur toute la section de la mesure jouée `bar` (par défaut, celle qu'on joue). */
export function practiceSection(bar = currentBar()) {
  const { practice, sections } = player.getSnapshot();
  if (sections.length) player.setPractice(sectionPractice(sections, bar, practice?.loop ?? true));
}

/** Le passage commence, ou finit, à la mesure jouée `bar` (par défaut, celle qu'on joue). */
export function markPracticeHere(edge: "start" | "end", bar = currentBar()) {
  const { practice, bars } = player.getSnapshot();
  if (bars.length) player.setPractice(markPractice(practice, bar, edge, bars.length));
}

/** Le passage sur les mesures jouées [first, last] (comptées depuis 0), mis en service. */
export function setPracticeBars(first: number, last: number) {
  const { practice } = player.getSnapshot();
  player.setPractice({ first: Math.min(first, last), last: Math.max(first, last), loop: practice?.loop ?? true, active: true });
}

/** Le passage lu en boucle, ou une fois. */
export function setPracticeLoop(loop: boolean) {
  const { practice } = player.getSnapshot();
  if (practice) player.setPractice({ ...practice, loop });
}

/** Plus de passage : la lecture retrouve tout le morceau. */
export const clearPractice = () => player.setPractice(null);
