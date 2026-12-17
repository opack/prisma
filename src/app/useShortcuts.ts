/**
 * Les raccourcis de l'application, partout : Ctrl+Entrée (mettre en page), Ctrl+S et Ctrl+Maj+S
 * (enregistrer), Ctrl+O (ouvrir), Ctrl+B (la bibliothèque), Ctrl+E (l'éditeur), Ctrl++, Ctrl+−,
 * Ctrl+0 (le zoom), F11 (plein écran). Les menus les rappellent. Hors d'un champ de saisie, [ et ]
 * posent le début et la fin du passage de travail à la mesure jouée.
 */
import { useEventListener } from "@vueuse/core";

type Actions = {
  engrave: () => void;
  save: (as: boolean) => void;
  open: () => void;
  library: () => void;
  editor: () => void;
  zoom: (direction: 1 | -1 | 0) => void;
  fullScreen: () => void;
  practice: (edge: "start" | "end") => void;
};

/** Un champ où l'on écrit (l'éditeur, une zone de texte, un nombre) : ses touches sont du texte. */
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

export function useShortcuts(actions: Actions) {
  useEventListener(window, "keydown", (event: KeyboardEvent) => {
    const ctrl = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    const run = (action: () => void) => (event.preventDefault(), action());
    if (ctrl && event.key === "Enter") run(actions.engrave);
    else if (ctrl && key === "s") run(() => actions.save(event.shiftKey));
    else if (ctrl && key === "o") run(actions.open);
    else if (ctrl && key === "b") run(actions.library);
    else if (ctrl && key === "e") run(actions.editor);
    else if (ctrl && ["+", "=", "-", "0"].includes(event.key)) run(() => actions.zoom(event.key === "0" ? 0 : event.key === "-" ? -1 : 1));
    else if (event.key === "F11") run(actions.fullScreen);
    else if (!ctrl && (event.key === "[" || event.key === "]") && !typing(event.target))
      run(() => actions.practice(event.key === "[" ? "start" : "end"));
  });
}
