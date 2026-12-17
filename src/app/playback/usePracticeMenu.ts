/**
 * Le passage de travail depuis la partition : un appui long (au doigt) ou un clic droit sur une
 * mesure ouvre un petit menu à cet endroit (PracticeMenuAt) : le passage commence ou finit à cette
 * mesure, ou prend toute sa section, ou se retire. Une mesure jouée plusieurs fois est prise comme
 * un clic la prendrait : au tour en cours, sinon au plus récent déjà joué.
 */
import { computed, onScopeDispose, shallowRef } from "vue";
import { barAt } from "./performance.ts";
import { player } from "./player.ts";
import { usePlayer } from "./state.ts";
import { clearPractice, markPracticeHere, practiceSection } from "./usePractice.ts";
import { pick } from "../score/pick.ts";
import type { ScreenPoint } from "../score/pick.ts";

/** Ce qu'offre le menu. */
export type PracticeAction = "start" | "end" | "section" | "clear";

export function usePracticeMenu() {
  const playerState = usePlayer();
  /** La mesure jouée désignée, et où ouvrir le menu. */
  const open = shallowRef<{ bar: number; where: ScreenPoint } | null>(null);

  const stopPick = pick.subscribe((at, where, kind) => {
    if (kind !== "practice") return;
    const played = player.playedAt(at.t);
    const { bars } = player.getSnapshot();
    open.value = played === null || !bars.length ? null : { bar: barAt(bars, played), where };
  });
  onScopeDispose(stopPick);

  const menu = computed(() => {
    const opened = open.value;
    if (!opened) return null;
    const { sections, practice } = playerState.value;
    const section = sections.find((candidate) => opened.bar >= candidate.first && opened.bar < candidate.first + candidate.count);
    return {
      x: opened.where.x,
      y: opened.where.y,
      title: `Mesure ${opened.bar + 1}${section?.label ? `, section ${section.label}` : ""}`,
      section: section?.label ?? "",
      practiced: !!practice,
    };
  });

  function act(action: PracticeAction) {
    const bar = open.value?.bar;
    open.value = null;
    if (bar === undefined) return;
    if (action === "start" || action === "end") markPracticeHere(action, bar);
    else if (action === "section") practiceSection(bar);
    else clearPractice();
  }

  return { menu, act, close: () => (open.value = null) };
}
