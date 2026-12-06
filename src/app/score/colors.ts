/**
 * Couleur par couloir : chaque couloir (une octave, ou une corde) sur un fond pâle (plus vif au choix), toujours le
 * même pour une octave donnée, dans tous les morceaux, pour apprendre à situer les octaves.
 * L'onglet reprend la couleur un ton plus soutenu. Le numéro d'octave (ou de corde) reste dans
 * l'onglet : la couleur ne porte jamais seule l'information (impression en noir et blanc, daltonisme).
 */
/**
 * Les couleurs des couloirs : aucune (bandes grises alternées), ou une palette, dans l'ordre (une
 * progression qui dit aussi « plus haut » ou « plus bas ») ou mélangée (un ordre fixe où deux
 * octaves voisines ont toujours des teintes bien différentes ; l'octave 0 garde sa couleur).
 */
export type LaneColors = "none" | "rainbow" | "rainbowMixed" | "muted" | "mutedMixed" | "stickers" | "stickersMixed";

/** L'intensité du fond d'un couloir : pâle (le fond de la palette), vive (la couleur de son onglet), ou entre les deux. */
export type LaneShade = "pale" | "medium" | "vivid";

/** La part de la couleur de l'onglet dans le fond du couloir, pour chaque intensité. */
const SHADE: Record<LaneShade, number> = { pale: 0, medium: 0.5, vivid: 1 };

/** Une teinte : le fond du couloir et celui de son onglet. */
type Tint = { band: string; tab: string };

const RAINBOW = {
  greyviolet: { band: "#eeeaf2", tab: "#d9d2e2" },
  violet: { band: "#ebe3f6", tab: "#d6c8ec" },
  blue: { band: "#e2eaf8", tab: "#c7d6f1" },
  cyan: { band: "#ddf0f3", tab: "#bfe2e8" },
  green: { band: "#e3f3df", tab: "#c7e6bf" },
  yellow: { band: "#faf3d2", tab: "#f1e3a3" },
  orange: { band: "#fde8d3", tab: "#f8cfa6" },
  red: { band: "#fbe0dd", tab: "#f3bfb9" },
  pink: { band: "#f2e6ea", tab: "#e3cad3" },
};

// teintes feutrées : sourdes et douces, plus discrètes que l'arc-en-ciel
const MUTED = {
  gray: { band: "#f1f1ef", tab: "#e3e2e0" },
  brown: { band: "#f4eeee", tab: "#eee0da" },
  orange: { band: "#fbecdd", tab: "#fadec9" },
  yellow: { band: "#fbf3db", tab: "#fdecc8" },
  green: { band: "#edf3ec", tab: "#dbeddb" },
  blue: { band: "#e7f3f8", tab: "#d3e5ef" },
  purple: { band: "#f4f0f7", tab: "#e8deee" },
  pink: { band: "#faf1f5", tab: "#f5e0e9" },
  red: { band: "#fdebec", tab: "#ffe2dd" },
};

// gommettes : les neuf couleurs qu'on nomme sans hésiter (« l'octave bleue »), pour en coller de
// pareilles sur le clavier ; l'onglet franc, celui de la gommette, le couloir pâle sous les notes
const STICKERS = {
  gray: { band: "#ededed", tab: "#b3b3b3" },
  brown: { band: "#f2e6dc", tab: "#c99c78" },
  violet: { band: "#ede3f8", tab: "#b78fe8" },
  blue: { band: "#e1ebfb", tab: "#80a9f0" },
  green: { band: "#e0f2dd", tab: "#7fc778" },
  yellow: { band: "#fcf5cc", tab: "#f3d43c" },
  orange: { band: "#fde7d2", tab: "#f6a45e" },
  red: { band: "#fbe0dd", tab: "#ef8277" },
  pink: { band: "#fbe4ef", tab: "#f09dc6" },
};

/** Teinte de chaque octave, de -4 (le plus grave) à +4, pour chaque palette. */
const PALETTES: Record<Exclude<LaneColors, "none">, Tint[]> = {
  rainbow: [
    RAINBOW.greyviolet,
    RAINBOW.violet,
    RAINBOW.blue,
    RAINBOW.cyan,
    RAINBOW.green,
    RAINBOW.yellow,
    RAINBOW.orange,
    RAINBOW.red,
    RAINBOW.pink,
  ],
  rainbowMixed: [
    RAINBOW.yellow,
    RAINBOW.violet,
    RAINBOW.cyan,
    RAINBOW.orange,
    RAINBOW.green,
    RAINBOW.pink,
    RAINBOW.blue,
    RAINBOW.red,
    RAINBOW.greyviolet,
  ],
  muted: [MUTED.green, MUTED.yellow, MUTED.orange, MUTED.brown, MUTED.gray, MUTED.blue, MUTED.purple, MUTED.pink, MUTED.red],
  mutedMixed: [MUTED.red, MUTED.blue, MUTED.yellow, MUTED.purple, MUTED.gray, MUTED.green, MUTED.orange, MUTED.pink, MUTED.brown],
  stickers: [
    STICKERS.gray,
    STICKERS.brown,
    STICKERS.violet,
    STICKERS.blue,
    STICKERS.green,
    STICKERS.yellow,
    STICKERS.orange,
    STICKERS.red,
    STICKERS.pink,
  ],
  // le rouge jamais à côté du vert, qu'un daltonien confond
  stickersMixed: [
    STICKERS.gray,
    STICKERS.red,
    STICKERS.yellow,
    STICKERS.violet,
    STICKERS.green,
    STICKERS.orange,
    STICKERS.blue,
    STICKERS.pink,
    STICKERS.brown,
  ],
};

/** Sans couleurs (« Blanc et gris ») : un couloir sur deux en gris, plus soutenu selon l'intensité (l'autre reste blanc), et les onglets. */
const GRAYS: Record<LaneShade, Tint> = {
  pale: { band: "#f1f2ee", tab: "#e6e8e3" },
  medium: { band: "#e6e8e3", tab: "#dfe2dc" },
  vivid: { band: "#d8dbd4", tab: "#d8dbd4" },
};

/** Les gris de « Blanc et gris », à l'intensité choisie. */
export const grayTint = (shade: LaneShade = "pale"): Tint => GRAYS[shade];

/** Le mélange de deux couleurs (« #rrggbb »), avec la part de la seconde. */
const mix = (from: string, to: string, part: number) =>
  "#" +
  [1, 3, 5]
    .map((at) => {
      const channel = (color: string) => parseInt(color.slice(at, at + 2), 16);
      return Math.round(channel(from) + (channel(to) - channel(from)) * part)
        .toString(16)
        .padStart(2, "0");
    })
    .join("");

/**
 * Teinte d'un couloir : celle d'une octave (écart au do central, de -4 à +4 ; une corde prend 4 moins son numéro),
 * son fond à l'intensité choisie, ou rien sans couleurs.
 */
export function laneTint(colors: LaneColors, offset: number, shade: LaneShade = "pale"): Tint | undefined {
  if (colors === "none") return undefined;
  const { band, tab } = PALETTES[colors][Math.max(0, Math.min(8, offset + 4))];
  return { band: mix(band, tab, SHADE[shade]), tab };
}
