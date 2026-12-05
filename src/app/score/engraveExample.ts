/**
 * La gravure d'un exemple (la référence, le site) : le texte lu puis gravé tel quel, aux options de
 * mise en page seules (sans pédales déduites d'un « Ped. simile », ni récapitulatif des grilles), ou
 * l'erreur qui l'empêche.
 */
import { ROW_SCALES, alignOf } from "../options/options.ts";
import type { RenderOptions } from "../options/options.ts";
import { engrave } from "./engrave.ts";
import type { Page } from "./engrave.ts";
import { parsePrisma } from "../../core/index.ts";

export function engraveExample(
  text: string,
  options: RenderOptions,
): { pages: Page[]; error?: undefined } | { pages?: undefined; error: string } {
  try {
    return {
      pages: engrave(parsePrisma(text), {
        compact: options.density === "compact",
        rowScale: ROW_SCALES[options.rowHeight],
        chords: options.chords,
        chordNames: options.chordNames,
        align: alignOf(options.notePosition),
        reminders: options.holdReminders,
        inlineSections: options.sections === "inline",
      }),
    };
  } catch (error) {
    return { error: (error as Error).message };
  }
}
