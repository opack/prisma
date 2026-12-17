/**
 * Réglages d'un morceau : ce qu'on choisit pour lui seul (le tempo, les portées muettes ou masquées,
 * l'instrument et le volume de chaque portée, le volume de l'ensemble, les options de son rendu), rangés dans un fichier à côté de lui, du même nom suivi de .json
 * (« gymnopedie.prisma.json »). La partition reste propre : on peut la diffuser sans ses choix
 * personnels. Une option du rendu définie pour le morceau y est écrite telle quelle, même égale
 * à l'option générale : le morceau garde son rendu sur un autre ordinateur, aux options
 * générales différentes. Celles qu'il ne définit pas suivent les options générales.
 */
import type { RenderOptions } from "./options.ts";
import { loadOptions } from "./options.ts";
import type { StoredFolder } from "../files/stored.ts";
import { isInstrument } from "../playback/instruments.ts";

/** Les options qu'une partition peut définir pour elle-même : tout ce qui fait son rendu. */
export const PIECE_KEYS = [
  "chords",
  "chordNames",
  "scoreNames",
  "chordChart",
  "qrCode",
  "namesEverySystem",
  "sections",
  "simile",
  "octavePosition",
  "octaveStyle",
  "laneColors",
  "laneShade",
  "laneLines",
  "width",
  "height",
  "rulerDetail",
  "barLines",
  "notePosition",
  "holdReminders",
  "beatAccent",
  "fingerings",
] as const;
export type PieceKey = (typeof PIECE_KEYS)[number];
export const isPieceKey = (key: string): key is PieceKey => (PIECE_KEYS as readonly string[]).includes(key);

/** Les options du rendu qu'un morceau définit pour lui-même. */
export type PieceOptions = Partial<Pick<RenderOptions, PieceKey>>;

export type PieceSettings = {
  /** Le tempo choisi pour l'écoute, à la place de celui de la partition. */
  tempo?: number;
  /** Les portées muettes (leurs numéros), qu'on joue soi-même. */
  muted?: number[];
  /** Les portées masquées (leurs numéros), qu'on ne lit pas pour travailler les autres. */
  hidden?: number[];
  /** L'instrument choisi pour chaque portée, dans l'ordre ; null : celui de sa partie. */
  instruments?: (string | null)[];
  /** Le volume de chaque portée à l'écoute, dans l'ordre : en décibels, 0 tel quel. */
  volumes?: number[];
  /** Le volume de l'ensemble, ajouté à celui de chaque portée : en décibels, 0 tel quel. */
  volume?: number;
  /**
   * Les instruments et les volumes des réglages d'avant la version 3, choisis pour chaque partie :
   * la partition, qu'il faut pour les étaler sur ses portées, n'est pas encore lue. Ils valent tant
   * qu'on n'a pas choisi un instrument ou un volume de portée.
   */
  byPart?: { instruments?: (string | null)[]; volumes?: number[] };
  /** Les options du rendu définies pour ce morceau : elles priment sur les générales. */
  options?: PieceOptions;
};

/**
 * La version des réglages. Elles se lisent encore toutes : la 1 nommait les options d'avant la 0.9.0
 * (voir renamedOptions) ; la 1 et la 2 rangeaient instruments et volumes par partie (voir byPart).
 */
const FORMAT = 3;
const FIRST_FORMAT = 1;
const BY_PART_FORMAT = 2;
export const MIN_TEMPO = 20;
export const MAX_TEMPO = 300;
/** Les volumes d'une portée, ou de l'ensemble : de beaucoup moins fort à un peu plus fort (en décibels). */
export const MIN_VOLUME = -12;
export const MAX_VOLUME = 6;

/** Le fichier des réglages d'un morceau. */
export const settingsName = (pieceName: string) => `${pieceName}.json`;

/** Rien à retenir ? */
export const isEmpty = (pieceSettings: PieceSettings) =>
  pieceSettings.tempo === undefined &&
  !pieceSettings.muted?.length &&
  !pieceSettings.hidden?.length &&
  !pieceSettings.instruments?.some((text) => text !== null) &&
  !pieceSettings.volumes?.some((volume) => volume !== 0) &&
  !pieceSettings.volume &&
  !pieceSettings.byPart &&
  !Object.keys(pieceSettings.options ?? {}).length;

/**
 * Lit des réglages : ce qui n'est pas compris est laissé de côté (une option inconnue, une valeur
 * hors de ses choix), le reste s'applique.
 */
export function parseSettings(text: string): PieceSettings {
  const raw = JSON.parse(text);
  if (typeof raw !== "object" || raw === null) throw new Error("réglages illisibles");
  if (![FIRST_FORMAT, BY_PART_FORMAT, FORMAT].includes(raw.format))
    throw new Error(`version ${raw.format ?? "?"} des réglages, attendu ${FORMAT}`);
  const out: PieceSettings = {};
  if (Number.isInteger(raw.tempo) && raw.tempo >= MIN_TEMPO && raw.tempo <= MAX_TEMPO) out.tempo = raw.tempo;
  const muted = staves(raw.muted);
  if (muted.length) out.muted = muted;
  const hidden = staves(raw.hidden);
  if (hidden.length) out.hidden = hidden;
  const instruments = parseInstruments(raw.instruments);
  const volumes = parseVolumes(raw.volumes);
  const chosen = { ...(instruments && { instruments }), ...(volumes && { volumes }) };
  // avant la version 3 : par partie, en attendant la partition
  if (raw.format === FORMAT) Object.assign(out, chosen);
  else if (instruments || volumes) out.byPart = chosen;
  if (Number.isInteger(raw.volume) && raw.volume) out.volume = volumeIn(raw.volume);
  const options = parseOptions(raw.format === FIRST_FORMAT ? renamedOptions(raw.options) : raw.options);
  if (Object.keys(options).length) out.options = options;
  return out;
}

/** Des instruments, lus : ce qui n'en est pas devient null (celui de la partie) ; aucun choix, rien. */
function parseInstruments(raw: unknown): (string | null)[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const instruments = raw.map((instrument: unknown) => (isInstrument(instrument) ? instrument : null));
  return instruments.some((instrument) => instrument !== null) ? instruments : undefined;
}

/** Un volume ramené dans ses bornes. */
const volumeIn = (decibels: number) => Math.min(MAX_VOLUME, Math.max(MIN_VOLUME, decibels));

/** Des volumes, lus : ce qui n'en est pas devient 0 (tel quel) ; tous tels quels, rien. */
function parseVolumes(raw: unknown): number[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const volumes = raw.map((volume: unknown) => (Number.isInteger(volume) ? volumeIn(volume as number) : 0));
  return volumes.some((volume) => volume !== 0) ? volumes : undefined;
}

/**
 * Des choix par partie étalés sur les portées : chaque portée reprend celui de sa partie (le nombre
 * de portées de chaque partie, dans l'ordre).
 */
export const spread = <Choice>(byPart: Choice[], staves: number[]): (Choice | undefined)[] =>
  staves.flatMap((count, part) => Array.from({ length: count }, () => byPart[part]));

/** Des numéros de portées, lus : sans doublon, dans l'ordre, ce qui n'en est pas laissé de côté. */
function staves(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const valid = raw.filter((staff: unknown) => Number.isInteger(staff) && (staff as number) >= 0);
  return [...new Set<number>(valid)].sort((first, second) => first - second);
}

/**
 * Les options écrites avant la 0.9.0 (les réglages de la version 1, les liens des versions 1 et 2),
 * sous leurs noms d'aujourd'hui : l'espacement (density) devient la largeur et la hauteur, la position
 * « Une ligne par note » (pitch) les notes ordonnées.
 */
export function renamedOptions(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const { density, ...options } = raw as Record<string, unknown>;
  if (density === "normal") Object.assign(options, { width: "normal", height: "normal" });
  if (density === "compact") Object.assign(options, { width: "narrow", height: "reduced" });
  if (options.notePosition === "pitch") options.notePosition = "ordered";
  return options;
}

/**
 * Lit les options du rendu d'un morceau : une option inconnue, ou une valeur hors de ses choix, est
 * laissée de côté.
 */
export function parseOptions(raw: unknown): PieceOptions {
  if (!raw || typeof raw !== "object") return {};
  // les valeurs se valident comme celles des options générales : une valeur refusée y reprend la valeur par défaut
  const checked = loadOptionsFrom(raw);
  const options: PieceOptions = {};
  for (const key of PIECE_KEYS)
    if (key in raw && checked[key] === (raw as Record<string, unknown>)[key]) (options as Record<string, unknown>)[key] = checked[key];
  return options;
}

/**
 * Écrit des réglages, à la dernière version ; ceux qui gardent leurs choix par partie (la partition
 * n'a pas été lue entre-temps), à la 2, pour ne pas les perdre.
 */
export function writeSettings(settings: PieceSettings): string {
  const { byPart } = settings;
  const out: Record<string, unknown> = { format: byPart ? BY_PART_FORMAT : FORMAT };
  if (settings.tempo !== undefined) out.tempo = settings.tempo;
  if (settings.muted?.length) out.muted = settings.muted;
  if (settings.hidden?.length) out.hidden = settings.hidden;
  const { instruments, volumes } = byPart ?? settings;
  if (instruments?.some((text) => text !== null)) out.instruments = instruments;
  if (volumes?.some((volume) => volume !== 0)) out.volumes = volumes;
  if (settings.volume) out.volume = settings.volume;
  if (settings.options && Object.keys(settings.options).length) out.options = settings.options;
  return JSON.stringify(out, null, 2) + "\n";
}

/** Valide des options comme celles enregistrées dans le navigateur. */
function loadOptionsFrom(raw: object): RenderOptions {
  return loadOptions(JSON.stringify(raw));
}

/** Les réglages d'un morceau, s'il y en a, dans le dossier du morceau. */
export async function readSettings(dir: StoredFolder, pieceName: string): Promise<PieceSettings | null> {
  let text: string;
  try {
    const file = await dir.file(settingsName(pieceName));
    if (!file) return null;
    text = await file.text();
  } catch {
    return null;
  }
  return parseSettings(text);
}

/** Enregistre les réglages d'un morceau à côté de lui ; sans réglage, le fichier disparaît. */
export async function saveSettings(dir: StoredFolder, pieceName: string, settings: PieceSettings) {
  const name = settingsName(pieceName);
  if (isEmpty(settings)) return dir.remove(name);
  await (await dir.create(name)).write(writeSettings(settings));
}
