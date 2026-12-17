/**
 * Où s'ouvre le panneau des options : sa portée (générales ou partition) et son onglet, gardés dans
 * le navigateur. Un lien d'ailleurs (le métronome seul) peut y mener droit à un onglet. Les deux
 * valeurs sont créées une fois, pour toute la page : le panneau et les liens se les partagent.
 */
import { useStorage } from "@vueuse/core";
import { TABS } from "./choices.ts";
import type { Tab } from "./choices.ts";
import type { Portee } from "./scope.ts";

const portee = useStorage<Portee>("prisma:options-scope", "general");
const tab = useStorage<Tab>("prisma:options-tab", "score");

export const useOptionsPortee = () => portee;
export const useOptionsTab = () => tab;

/** Prépare le panneau sur l'onglet `shown` ; un onglet sans réglage de partition ne se voit que côté général. */
export function placeOptions(shown: Tab) {
  if (!TABS.find((item) => item.id === shown)?.piece) portee.value = "general";
  tab.value = shown;
}
