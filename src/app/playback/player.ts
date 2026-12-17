/**
 * Écoute : joue le morceau avec des instruments échantillonnés (bibliothèque smplr : le piano
 * « Splendid Grand Piano », les autres instruments en sons General MIDI), chacun chargé la première
 * fois qu'il sert puis gardé par le navigateur, et publie l'instant joué pour le curseur de la
 * gravure. Chaque portée sonne avec l'instrument de sa partie.
 *
 * Les notes telles qu'écrites, toutes les portées ensemble, au tempo choisi (celui du morceau par
 * défaut), reprises et ordre des sections déroulés, nuances et soufflets en intensité, pédale de résonance,
 * petites notes, trilles, arpèges, points d'orgue, articulations ; un métronome sur les temps, avec
 * ou sans les instruments ; des portées muettes, pour les jouer soi-même.
 */
import { PIANO, boostOf, instrumentLabel, soundOf } from "./instruments.ts";
import { TICKS_PER_BEAT } from "../../core/index.ts";
import type { Score } from "../../core/index.ts";
import {
  clicks,
  countIn,
  entryAt,
  entryStart,
  holds,
  inFirstBar,
  nextElsewhere,
  nextTick,
  passages,
  playedBars,
  playedLength,
  playedNotes,
  playedSections,
  playedTick,
  scoreTick,
  stretched,
  unstretched,
} from "./performance.ts";
import type { PlayedBar, PlayedSection } from "./performance.ts";
import type { Click, ClickGrid, ClickLevel, Hold, PlayedNote, Passage } from "./performance.ts";
import { fitPractice, playedBarsAt, practiceBeats, practiceSpan } from "./practice.ts";
import type { Practice } from "./practice.ts";
import { DEFAULT_CLICK_SOUNDS, click, clickVolume, loadClick } from "./metronome.ts";
import type { ClickSounds } from "./metronome.ts";

/** Tempo d'un morceau qui n'en indique pas. */
export const DEFAULT_BPM = 80;
/** Délai entre le clic et la première note, le temps de programmer le début. */
const LEAD_IN = 0.15;
/** Les notes sont programmées un peu à l'avance, par tranches. */
const LOOKAHEAD = 0.4;
const TICK_INTERVAL = 60;
/** Durée, au-delà de sa fin, pendant laquelle une note peut encore sonner (son extinction). */
const RELEASE = 1;
/** Deux clics sur « précédent » à moins de ce délai (ms) : la section d'avant, pas le début de celle-ci. */
const PREVIOUS_AGAIN = 800;
/** Laisser sonner la dernière note avant de s'arrêter. */
const TAIL = 1.5;

/** Une note à jouer, en secondes depuis le départ de l'écoute. */
export type PlayNote = { time: number; midi: number; duration: number; velocity: number; staff: number; filter?: number };

/** Durée d'un tick, en secondes, au tempo donné. */
export const secondsPerTick = (bpm: number) => 60 / bpm / TICKS_PER_BEAT;

/** Durée d'une petite note : brève, sans dépasser le sixième d'un temps aux tempos rapides. */
const GRACE = 0.07;
/** Une petite note peut commencer avant le départ de l'écoute, pendant le délai du début. */
const EARLIEST = -LEAD_IN;

/** Écart entre deux notes d'un arpège, sans que l'accord égrené dépasse la moitié d'un temps. */
const ROLL = 0.04;
/** Durée d'une note de trille : une douzaine de notes par seconde, sans dépasser le quart d'un temps. */
const TRILL = 0.08;

/**
 * Les notes à jouer à partir de l'instant joué `from` (en ticks, reprises comprises), dans l'ordre
 * où elles commencent : celles qui sonnent encore à cet instant sont rejouées dès le départ, pour ce
 * qui leur reste. Les petites notes se jouent juste avant leur note ; une trille alterne la note et
 * sa voisine, en commençant et en finissant par la note, qui sonne ensuite jusqu'au bout ; un arpège
 * égrène son accord à partir du temps.
 */
export function playNotes(notes: PlayedNote[], bpm: number, from = 0, hs: Hold[] = []): PlayNote[] {
  const sec = secondsPerTick(bpm);
  // en secondes depuis le départ, points d'orgue compris
  const zero = stretched(hs, from);
  const at = (played: number) => (stretched(hs, played) - zero) * sec;
  const grace = Math.min(GRACE, 60 / bpm / 6);
  const out: PlayNote[] = [];
  for (const playedNote of notes) {
    if (playedNote.grace) {
      if (playedNote.start >= from)
        out.push({
          time: Math.max(EARLIEST, at(playedNote.start) - playedNote.grace * grace),
          midi: playedNote.midi,
          duration: grace,
          velocity: playedNote.velocity,
          staff: playedNote.staff,
        });
      continue;
    }
    if (playedNote.end <= from) continue;
    const begin = Math.max(playedNote.start, from);
    // une note d'arpège part un peu après la précédente, et reste tenue (sauf reprise en cours d'accord)
    const rolled =
      playedNote.roll && playedNote.start >= from ? playedNote.roll.rank * Math.min(ROLL, 60 / bpm / 2 / playedNote.roll.count) : 0;
    const time = at(begin) + rolled,
      end = at(playedNote.end);
    const trill = playedNote.trill && playedNote.trill.until > begin ? playedNote.trill : undefined;
    if (!trill) {
      out.push({
        time,
        midi: playedNote.midi,
        duration: end - time,
        velocity: playedNote.velocity,
        staff: playedNote.staff,
        ...(playedNote.filter ? { filter: playedNote.filter } : {}),
      });
      continue;
    }
    // un nombre impair de notes égales : la note, la voisine, la note… et la dernière est la note
    const span = at(trill.until) - at(begin);
    const count = Math.max(3, 2 * Math.round(span / Math.min(TRILL, 60 / bpm / 4) / 2) + 1);
    const step = span / count;
    for (let index = 0; index < count; index++) {
      const last = index === count - 1;
      out.push({
        time: time + index * step,
        midi: index % 2 ? trill.midi : playedNote.midi,
        duration: last ? end - time - index * step : step,
        velocity: playedNote.velocity,
        staff: playedNote.staff,
      });
    }
  }
  return out.sort((first, second) => first.time - second.time || first.midi - second.midi);
}

export type PlayerState = "idle" | "loading" | "playing" | "paused";
export type PlayerSnapshot = {
  state: PlayerState;
  /** Instant du morceau joué, en ticks, pour le curseur (null à l'arrêt). */
  tick: number | null;
  /** Rang, dans l'ordre de jeu, de la section jouée : le passage en cours d'une section jouée plusieurs fois. */
  entry: number | null;
  /** Nombre de sections dans l'ordre de jeu du morceau chargé (1 sans sections, 0 sans morceau). */
  entries: number;
  /** Instant joué, sur le déroulé du morceau (null à l'arrêt) : où en est la lecture. */
  played: number | null;
  /** Les mesures du morceau chargé, dans l'ordre où elles se jouent, et ses sections dans l'ordre de jeu. */
  bars: PlayedBar[];
  sections: PlayedSection[];
  /** Ses points d'orgue, qui allongent la durée de l'écoute. */
  holds: Hold[];
  /** Le passage de travail, s'il y en a un, et, quand il sert, les temps du morceau qu'il joue (la partition les montre). */
  practice: Practice | null;
  practiceBeats: ReturnType<typeof practiceBeats> | null;
  error?: string;
};

/** Ce que l'on entend : le métronome et ses réglages, et les portées rendues muettes (leurs numéros). */
/** Ce qu'on entend : le métronome, les portées muettes, le volume de chaque portée (en décibels), les clics. */
type Sound = {
  metronome: boolean;
  muted: number[];
  gains: number[];
  clickSounds: ClickSounds;
  clickGrid: ClickGrid;
  countIn: boolean;
  clickVolume: number;
};

/** Un instrument chargé : il joue une note et rend de quoi l'arrêter. */
type Voice = { start(n: { note: number; velocity: number; time: number; duration: number; lpfCutoffHz?: number }): () => void };

/** Lecteur unique de l'application : un état, et des abonnés (les boutons, le curseur). */
class Player {
  private snapshot: PlayerSnapshot = {
    state: "idle",
    tick: null,
    entry: null,
    entries: 0,
    played: null,
    bars: [],
    sections: [],
    holds: [],
    practice: null,
    practiceBeats: null,
  };
  private listeners = new Set<() => void>();
  private context?: AudioContext;
  /** Les instruments chargés, par nom. */
  private voicesBy = new Map<string, Voice>();
  /** L'instrument de chaque portée. */
  private instruments: string[] = [];
  private timer?: number;
  private frame?: number;
  private run = 0; // numéro de la lecture en cours : une lecture interrompue ne reprend pas la main
  private score?: Score;
  /** Le déroulé du morceau et ses notes, en instants joués. */
  private passages: Passage[] = [];
  private notes: PlayedNote[] = [];
  private holds: Hold[] = [];
  private clicks: Click[] = [];
  private tick?: AudioBuffer;
  /** Ce que l'on entend : le métronome, les portées (sauf les muettes), le son de chaque niveau du métronome. */
  private sound: Sound = {
    metronome: false,
    muted: [],
    gains: [],
    clickSounds: DEFAULT_CLICK_SOUNDS,
    clickGrid: "cells",
    countIn: false,
    clickVolume: 1,
  };
  /** Instant joué de la pause (le curseur, lui, montre l'instant du morceau). */
  private pos = 0;
  private bpm = DEFAULT_BPM;
  /** Notes confiées au piano, à couper à la pause : smplr garde les notes à venir dans sa propre file. */
  private voices: { end: number; stop: () => void }[] = [];
  /** Instant joué selon l'horloge audio, plus juste que le dernier dessin du curseur. */
  private now = () => 0;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getSnapshot = () => this.snapshot;
  private set(next: Partial<PlayerSnapshot>) {
    this.snapshot = { ...this.snapshot, ...next };
    for (const listener of this.listeners) listener();
  }

  /** Le morceau à écouter : arrête l'écoute d'un autre et prépare son déroulé. */
  load(score: Score | undefined) {
    if (score === this.score) return;
    this.stop();
    this.score = score;
    this.passages = score ? passages(score) : [];
    this.notes = score ? playedNotes(score, this.passages) : [];
    this.holds = score ? holds(score, this.passages) : [];
    this.clicks = score ? clicks(score, this.passages, this.sound.clickGrid) : [];
    const bars = score ? playedBars(score, this.passages) : [];
    this.set({
      entries: this.passages.length ? this.passages[this.passages.length - 1].entry + 1 : 0,
      bars,
      sections: score ? playedSections(score, bars) : [],
      holds: this.holds,
    });
    // le passage de travail suit le morceau changé : ramené dans ses mesures, ou retiré
    this.publishPractice(fitPractice(this.snapshot.practice, bars.length));
  }

  /**
   * Le passage de travail (ou plus de passage) : la lecture s'y tient. En cours de lecture, elle
   * continue d'où elle en est si c'est dans le passage, sinon elle repart à son début ; en pause, elle s'y place.
   */
  setPractice(practice: Practice | null) {
    this.publishPractice(fitPractice(practice, this.snapshot.bars.length));
    const span = this.span();
    const { state } = this.snapshot;
    if (state === "playing") {
      const now = this.now();
      this.halt();
      this.start(span && (now < span.from || now >= span.to) ? span.from : now);
    } else if (state === "paused" && span && (this.pos < span.from || this.pos >= span.to)) this.pause(span.from);
  }

  private publishPractice(practice: Practice | null) {
    const { bars } = this.snapshot;
    this.set({ practice, practiceBeats: practice?.active ? practiceBeats(this.passages, bars, practice) : null });
  }

  /** Les temps du morceau que jouerait ce passage (un passage en train d'être glissé, que la partition montre). */
  practiceBeatsOf(practice: Practice) {
    return practiceBeats(this.passages, this.snapshot.bars, practice);
  }

  /** Les mesures jouées (une par tour) où se joue l'instant du morceau `tick`. */
  playedBarsOf(tick: number) {
    return playedBarsAt(this.passages, this.snapshot.bars, tick);
  }

  /** Le passage de travail en instants joués, s'il sert, et s'il se lit en boucle. */
  private span() {
    const { practice, bars } = this.snapshot;
    return practice?.active ? { ...practiceSpan(bars, practice), loop: practice.loop } : null;
  }

  /** Joue le morceau, depuis l'endroit de la pause s'il y en a une, sinon depuis le début. */
  async play(score: Score, bpm: number) {
    this.load(score);
    const from = this.snapshot.state === "paused" ? this.pos : (this.span()?.from ?? 0);
    this.halt();
    this.bpm = bpm;
    const run = this.run;
    try {
      const context = this.audio();
      await context.resume();
      const missing = this.missing();
      if (missing.length) this.set({ state: "loading", tick: null, entry: null, played: null, error: undefined });
      await this.loadInstruments(missing);
      this.tick = await loadClick(context);
      clickVolume(context, this.sound.clickVolume);
    } catch (error) {
      if (run === this.run) this.set({ state: "idle", tick: null, entry: null, played: null, error: (error as Error).message });
      return;
    }
    if (run !== this.run) return; // arrêté pendant le chargement
    this.start(from, this.sound.countIn);
  }

  /** Le contexte audio de l'application, que le métronome seul partage : un seul par page. */
  audio(): AudioContext {
    return (this.context ??= new AudioContext());
  }

  /** Les instruments dont le morceau a besoin et qui ne sont pas encore chargés. */
  private missing() {
    const needed = new Set(this.instruments.length ? this.instruments : [PIANO]);
    return [...needed].filter((text) => !this.voicesBy.has(text));
  }

  /** Charge des instruments (la bibliothèque n'est téléchargée qu'à la première écoute). */
  private async loadInstruments(ids: string[]) {
    if (!ids.length) return;
    const { SplendidGrandPiano, Soundfont } = await import("smplr");
    await Promise.all(
      ids.map(async (id) => {
        try {
          // un son General MIDI, remonté au niveau du piano : le gain que smplr lui ajoute déjà (5), plus celui de l'instrument
          const extraGain = 5 * 10 ** (boostOf(id) / 20);
          const voice =
            id === PIANO
              ? await SplendidGrandPiano(this.context!).load
              : await Soundfont(this.context!, { instrument: soundOf(id), extraGain }).load;
          this.voicesBy.set(id, voice as Voice);
        } catch {
          throw new Error(
            `Impossible de charger le son ${id === PIANO ? "du piano" : `« ${instrumentLabel(id)} »`} (connexion internet ?)`,
          );
        }
      }),
    );
  }

  /**
   * L'instrument de chaque portée ; en cours de lecture, un instrument pas encore chargé se charge, et la
   * suite repart avec lui depuis l'instant joué.
   */
  async setInstruments(instruments: string[]) {
    if (JSON.stringify(instruments) === JSON.stringify(this.instruments)) return;
    this.instruments = instruments;
    if (this.snapshot.state !== "playing") return;
    const run = this.run;
    let error: string | undefined;
    try {
      await this.loadInstruments(this.missing());
    } catch (failure) {
      error = (failure as Error).message;
    }
    if (run !== this.run || this.snapshot.state !== "playing") return;
    const from = this.now();
    this.halt();
    this.start(from);
    // un instrument introuvable : on le dit, et sa portée se joue au piano
    if (error) this.set({ error });
  }

  /** Métronome, portées muettes et volumes ; en cours de lecture, la suite repart ainsi. */
  setSound(sound: Sound) {
    if (this.context) clickVolume(this.context, sound.clickVolume);
    // le volume s'applique aussitôt, le décompte au prochain départ : rien à reprogrammer
    const heard = (state: Sound) => JSON.stringify([state.metronome, state.muted, state.gains, state.clickSounds, state.clickGrid]);
    const restart = heard(sound) !== heard(this.sound);
    if (sound.clickGrid !== this.sound.clickGrid && this.score) this.clicks = clicks(this.score, this.passages, sound.clickGrid);
    this.sound = sound;
    if (!restart || this.snapshot.state !== "playing") return;
    const from = this.now();
    this.halt();
    this.start(from);
  }

  /** Change le tempo ; en cours de lecture, la suite repart au nouveau tempo depuis l'instant joué. */
  setTempo(bpm: number) {
    if (bpm === this.bpm) return;
    this.bpm = bpm;
    if (this.snapshot.state !== "playing") return;
    const from = this.now();
    this.halt();
    this.start(from);
  }

  /** L'instant joué d'un instant du morceau, comme le prendrait un clic dessus (dans une reprise, le passage en cours). */
  playedAt(tick: number): number | null {
    const { state } = this.snapshot;
    return playedTick(this.passages, tick, state === "playing" ? this.now() : state === "paused" ? this.pos : 0);
  }

  /**
   * Place la lecture à l'instant du morceau `tick` : elle y repart si elle est en cours, sinon elle
   * y reprendra. Dans une reprise, c'est le passage en cours qui compte.
   */
  seek(tick: number) {
    if (this.snapshot.state !== "loading") this.go(this.playedAt(tick));
  }

  /** Revient au tout début du morceau, ou du passage de travail. */
  rewind() {
    if (this.snapshot.state !== "loading") this.go(this.span()?.from ?? 0);
  }

  private previousAt = 0;
  private previousTo = 0;

  /**
   * Revient au début de la section jouée ; si l'on est encore dans sa première mesure, ou au second
   * clic rapproché, au début de la précédente.
   */
  previous() {
    if (this.snapshot.state === "loading") return;
    const now = performance.now();
    const state = this.snapshot.state;
    const pos = state === "playing" ? this.now() : state === "paused" ? this.pos : 0;
    const entry = this.snapshot.entry ?? 0;
    const back =
      now - this.previousAt < PREVIOUS_AGAIN
        ? this.previousTo
        : this.score && inFirstBar(this.score, this.passages, pos)
          ? entry
          : entry + 1;
    const to = Math.max(0, back - 1);
    this.previousAt = now;
    this.previousTo = to;
    this.seekEntry(to);
  }

  /** Va au début de la section suivante dans l'ordre de jeu. */
  next() {
    const to = (this.snapshot.entry ?? 0) + 1;
    if (this.snapshot.state !== "loading" && to < this.snapshot.entries) this.seekEntry(to);
  }

  /** Place la lecture à un instant joué (la piste de lecture). */
  seekPlayed(played: number) {
    if (this.snapshot.state !== "loading") this.go(played);
  }

  /** Place la lecture au début de la section de rang `entry` dans l'ordre de jeu (un clic sur sa lettre). */
  seekEntry(entry: number) {
    if (this.snapshot.state !== "loading") this.go(entryStart(this.passages, entry));
  }

  /** Place la lecture à l'instant joué pos ; hors du passage de travail, celui-ci se met en veille. */
  private go(pos: number | null) {
    if (pos === null) return;
    const span = this.span();
    if (span && (pos < span.from || pos >= span.to)) this.publishPractice({ ...this.snapshot.practice!, active: false });
    if (this.snapshot.state === "playing") {
      this.halt();
      this.start(pos);
    } else this.pause(pos);
  }

  /** Suspend la lecture, recalée sur la dernière attaque : la reprise rejoue la case surlignée. */
  pause(at?: number) {
    if (at === undefined && this.snapshot.state !== "playing") return;
    // l'horloge audio au moment du clic : une note déjà portée ne peut plus être retenue, elle
    // s'entend ; la pause se cale donc sur elle, même si le curseur n'a pas encore eu le temps d'y passer
    const played = at ?? this.now();
    this.halt();
    this.pos =
      at ??
      this.notes.reduce((latest, playedNote) => (playedNote.start <= played && playedNote.start > latest ? playedNote.start : latest), 0);
    this.set({ state: "paused", ...this.at(this.pos), error: undefined });
  }

  stop() {
    this.halt();
    if (this.snapshot.state !== "idle" || this.snapshot.tick !== null) this.set({ state: "idle", tick: null, entry: null, played: null });
  }

  /** L'instant du morceau en ce moment même, selon l'horloge audio (le curseur, lui, avance par cases). */
  position(): number | null {
    return this.snapshot.state === "playing" ? scoreTick(this.passages, this.now()) : this.snapshot.tick;
  }

  /** L'instant du morceau qu'on jouera après until (la fin du système joué) : où regarder ensuite. */
  upcoming(until: number): number | null {
    const { state } = this.snapshot;
    if (state !== "playing" && state !== "paused") return null;
    return nextTick(this.passages, state === "playing" ? this.now() : this.pos, until);
  }

  /**
   * L'instant du morceau où l'on quittera [from, to) (le système joué) pour un autre : où regarder
   * ensuite quand une reprise ou une section rejouée y ramène d'abord.
   */
  elsewhere(from: number, to: number): number | null {
    const { state } = this.snapshot;
    if (state !== "playing" && state !== "paused") return null;
    return nextElsewhere(this.passages, state === "playing" ? this.now() : this.pos, from, to);
  }

  /** Ce que publie un instant joué : la case du morceau et la section de l'ordre de jeu. */
  private at(played: number) {
    return { tick: scoreTick(this.passages, played), entry: entryAt(this.passages, played), played };
  }

  /** Coupe le son et la programmation, sans toucher à l'état publié. */
  private halt() {
    this.run++;
    if (this.timer !== undefined) clearInterval(this.timer);
    if (this.frame !== undefined) cancelAnimationFrame(this.frame);
    this.timer = this.frame = undefined;
    for (const voice of this.voices) voice.stop();
    this.voices = [];
  }

  /**
   * Joue depuis l'instant joué `from`, après le décompte s'il est demandé (au départ). Avec un passage
   * de travail, la lecture s'arrête à sa fin et revient à son début ; en boucle, elle y repart, tour
   * après tour, chacun précédé du décompte s'il est demandé.
   */
  private start(from: number, counted = false) {
    const run = this.run;
    const context = this.context!;
    // chaque portée avec l'instrument de sa partie ; un instrument qui n'a pas pu se charger : le piano
    const fallback = this.voicesBy.get(PIANO);
    const voiceOf = (staff: number) => this.voicesBy.get(this.instruments[staff] ?? PIANO) ?? fallback;
    // le volume d'une portée joue sur l'intensité des notes (le son va comme son carré), dans les bornes MIDI
    const factor = this.sound.gains.map((db) => 10 ** (db / 40));
    const velocityOf = (playNote: PlayNote) =>
      factor[playNote.staff] ? Math.max(1, Math.min(127, Math.round(playNote.velocity * factor[playNote.staff]))) : playNote.velocity;
    const hs = this.holds;
    const span = this.span();
    const end = span?.to ?? playedLength(this.passages);
    // une portée muette n'est pas jouée : on la joue soi-même pendant que l'app joue les autres ;
    // dans un passage de travail, ce qui le dépasse est coupé à sa fin
    const muted = new Set(this.sound.muted);
    const heard = this.notes.flatMap((playedNote) =>
      muted.has(playedNote.staff) || (span && playedNote.start >= end)
        ? []
        : [span && playedNote.end > end ? cutAt(playedNote, end) : playedNote],
    );
    const sec = secondsPerTick(this.bpm);
    const beatSec = TICKS_PER_BEAT * sec;
    const sounds = this.sound.clickSounds;
    // un tour, depuis l'instant joué `at` : ses notes et les coups du métronome, en secondes depuis son début, et sa durée
    const lapFrom = (at: number) => {
      const zero = stretched(hs, at);
      return {
        notes: playNotes(heard, this.bpm, at, hs),
        beats: this.sound.metronome
          ? this.clicks.flatMap((planned) => {
              const sound = sounds[planned.level];
              return planned.at >= at && planned.at < end && sound !== "none"
                ? [{ time: (stretched(hs, planned.at) - zero) * sec, level: planned.level, sound }]
                : [];
            })
          : [],
        length: (stretched(hs, end) - zero) * sec,
      };
    };
    // un coup du décompte ; un niveau sans son prend celui du bois
    const countClick = (level: ClickLevel, at: number) => {
      const chosen = sounds[level];
      this.voices.push({
        end: at + 0.1,
        stop: click(context, this.tick!, at, level, chosen === "none" ? (level === "downbeat" ? "high" : "wood") : chosen),
      });
    };
    // le décompte : des temps au tempo de l'écoute, puis la musique
    const count = counted && this.score ? countIn(this.score, this.passages, from) : [];
    const start = context.currentTime + LEAD_IN + count.length * beatSec;
    count.forEach((level, index) => countClick(level, context.currentTime + LEAD_IN + index * beatSec));
    // le premier tour part de `from` ; en boucle, les suivants partent du début du passage, après leur décompte
    const first = lapFrom(from);
    const again = span?.loop ? lapFrom(span.from) : undefined;
    const lapCount = again && this.sound.countIn && this.score ? countIn(this.score, this.passages, span!.from) : [];
    const gap = lapCount.length * beatSec;
    // l'instant joué `elapsed` secondes après `at` : pendant un point d'orgue, il avance deux fois moins vite
    const after = (at: number, elapsed: number) => unstretched(hs, stretched(hs, at) + Math.max(0, elapsed) / sec);
    // l'instant joué après `elapsed` secondes ; pendant le décompte d'un tour, le début du passage
    const played = (elapsed: number) => {
      if (!again || elapsed < first.length) return after(from, elapsed);
      const inLap = (elapsed - first.length) % (gap + again.length);
      return inLap < gap ? span!.from : after(span!.from, inLap - gap);
    };
    this.now = () => played(context.currentTime - start);
    // le tour en cours : où il commence (en secondes depuis le départ), et ce qui en est déjà programmé
    let lap = { ...first, offset: 0, next: 0, nextBeat: 0 };
    // programmation par tranches : interrompre coupe aussi ce qui n'a pas encore été programmé
    const schedule = () => {
      const now = context.currentTime;
      const ahead = now - start + LOOKAHEAD;
      this.voices = this.voices.filter((voice) => voice.end > now);
      for (;;) {
        for (; lap.next < lap.notes.length && lap.offset + lap.notes[lap.next].time < ahead; lap.next++) {
          const note = lap.notes[lap.next];
          const voice = voiceOf(note.staff);
          if (!voice) continue;
          const time = start + lap.offset + note.time;
          const stop = voice.start({
            note: note.midi,
            velocity: velocityOf(note),
            time,
            duration: note.duration,
            ...(note.filter ? { lpfCutoffHz: note.filter } : {}),
          });
          this.voices.push({ end: time + note.duration + RELEASE, stop });
        }
        for (; lap.nextBeat < lap.beats.length && lap.offset + lap.beats[lap.nextBeat].time < ahead; lap.nextBeat++) {
          const beat = lap.beats[lap.nextBeat];
          const time = start + lap.offset + beat.time;
          this.voices.push({ end: time + 0.1, stop: click(context, this.tick!, time, beat.level, beat.sound) });
        }
        // le tour suivant, quand la fin de celui-ci approche : son décompte, puis sa musique
        const lapEnd = lap.offset + lap.length;
        if (!again || lap.next < lap.notes.length || lap.nextBeat < lap.beats.length || lapEnd >= ahead) break;
        lapCount.forEach((level, index) => countClick(level, start + lapEnd + index * beatSec));
        lap = { ...again, offset: lapEnd + gap, next: 0, nextBeat: 0 };
      }
    };
    schedule();
    this.timer = window.setInterval(schedule, TICK_INTERVAL);
    this.set({ state: "playing", ...this.at(from), error: undefined });
    const follow = () => {
      if (run !== this.run) return;
      const elapsed = context.currentTime - start;
      // la fin : du morceau, à l'arrêt ; d'un passage lu une fois, en pause à son début
      if (!again && elapsed > first.length + TAIL) return span ? this.pause(span.from) : this.stop();
      this.set(again || elapsed < first.length ? this.at(played(elapsed)) : { tick: null, entry: null, played: null });
      this.frame = requestAnimationFrame(follow);
    };
    this.frame = requestAnimationFrame(follow);
  }
}

/** Une note coupée à l'instant joué `end` (la fin d'un passage de travail), sa trille aussi. */
const cutAt = (playedNote: PlayedNote, end: number): PlayedNote => ({
  ...playedNote,
  end,
  ...(playedNote.trill ? { trill: { ...playedNote.trill, until: Math.min(playedNote.trill.until, end) } } : {}),
});

export const player = new Player();
