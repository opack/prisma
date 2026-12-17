/**
 * Les portées masquées du morceau (un réglage du morceau, comme ses portées muettes) : la partition
 * ne les dessine plus, le panneau des parties les choisit, et l'œil barré laissé à leur place les
 * réaffiche d'un clic.
 */
import { computed } from "vue";
import { useSettings } from "../options/settings.ts";

export function useHiddenStaves() {
  const settings = useSettings();
  const hidden = computed(() => settings.piece.hidden ?? []);
  const setHidden = (staves: number[]) => settings.updatePiece({ hidden: staves.length ? staves : undefined });
  /** Remontrer des portées masquées. */
  const show = (staves: number[]) => setHidden(hidden.value.filter((staff) => !staves.includes(staff)));
  return { hidden, setHidden, show };
}
