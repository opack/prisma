/**
 * Les couleurs, les polices et les traits de la page gravée : ce que partagent ses composants.
 *
 * Trois sortes de chiffres, trois apparences :
 *  - notes : gras, noir, droit (la seule chose à jouer) ; avec les temps accentués (option), en
 *    normal hors des temps, et les traits de tenue plus fins, pour lire les temps sans la règle ;
 *  - temps : plus petits, italiques, gris ;
 *  - octaves : onglet pâle couvrant le groupe, chiffre gris foncé.
 */
export const INK = "#1b1d1f";
export const GREY = "#8a8f94";
export const LIGHT = "#c9cdd1";
export const LIGHT_TEXT = "#aeb3b8";
export const TAB_TEXT = "#4a4f54";
/** Les petites notes : gris foncé, entre les notes et les tenues. */
export const GRACE = "#5a5f64";

/** La graisse des notes ; celle d'une note hors des temps quand les temps sont accentués (option). */
export const NOTE_WEIGHT = 600;
export const OFFBEAT_WEIGHT = 400;
/** L'épaisseur du trait de tenue ; plus fin quand les temps sont accentués, pour que les notes grasses ressortent. */
export const HOLD_WIDTH = 0.32;
export const THIN_HOLD_WIDTH = 0.2;
/** Les traits fins de la grille : entre deux temps, entre deux couloirs (option), en gris clair. */
export const GRID_WIDTH = 0.22;
/** Une barre de mesure simple : noire, un peu plus épaisse que la grille ; les reprises et les fins restent épaisses. */
export const BAR_WIDTH = 0.3;

export const FONT = `"Atkinson Hyperlegible", "Segoe UI", system-ui, sans-serif`;
/** Nuances en gras italique à empattements, comme sur une partition. */
export const DYNAMIC_FONT = `Georgia, "Times New Roman", serif`;
/** Paroles : à empattements, droites, pour ne pas les confondre avec les chiffres des notes. */
export const LYRIC_FONT = DYNAMIC_FONT;

/** Le trait d'une ondulation (trille, arpège, vibrato). */
export const WAVE = { fill: "none", stroke: INK, "stroke-width": 0.3, "stroke-linejoin": "round", "stroke-linecap": "round" } as const;

/** Un liseré blanc autour d'un texte : il reste lisible là où il traverse un trait. */
export const HALO = { stroke: "#fff", "stroke-width": 0.6, "paint-order": "stroke", "stroke-linejoin": "round" } as const;
