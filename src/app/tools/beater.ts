/**
 * Le métronome seul : il bat en boucle, sans partition, jusqu'à ce qu'on l'arrête. Il partage le
 * contexte audio et le son du lecteur ; l'un chasse l'autre : lancer l'écoute l'arrête, le lancer
 * met l'écoute en pause. Un changement de réglage s'entend au temps suivant, sans couper.
 */
import { click, clickVolume, DEFAULT_CLICK_SOUNDS, loadClick } from "../playback/metronome.ts";
import type { ClickSound, ClickSounds } from "../playback/metronome.ts";
import type { ClickLevel } from "../playback/performance.ts";
import { DEFAULT_BPM, player } from "../playback/player.ts";
import { beatClicks } from "./meter.ts";
import type { BeatGrid, Meter } from "./meter.ts";

/** Ce que bat le métronome, et avec quels sons (ceux des options) et quel volume. */
export type BeaterSettings = { bpm: number; meter: Meter; grid: BeatGrid; sounds: ClickSounds; volume: number };

/** Ce qu'on voit : s'il bat, le rang du temps en cours dans la mesure, et l'éclat qui marque chaque temps. */
export type BeaterSnapshot = { running: boolean; beat: number | null; lit: boolean; error?: string };

/** Délai avant le premier coup, le temps de le programmer. */
const LEAD_IN = 0.1;
/** Les coups sont programmés un peu à l'avance, par tranches. */
const LOOKAHEAD = 0.15;
const INTERVAL = 25;
/** Durée de l'éclat d'un temps, en millisecondes. */
const FLASH = 120;
/**
 * Un niveau sans son dans les options : c'est la grille choisie ici qui dit ce qu'on entend, il
 * prend donc un son par défaut (comme le décompte).
 */
const FALLBACK: Record<ClickLevel, Exclude<ClickSound, "none">> = { downbeat: "high", beat: "wood", division: "low", subdivision: "low" };

class Beater {
  private snapshot: BeaterSnapshot = { running: false, beat: null, lit: false };
  private listeners = new Set<() => void>();
  private settings: BeaterSettings = {
    bpm: DEFAULT_BPM,
    meter: { beats: 4, division: 2 },
    grid: "beats",
    sounds: DEFAULT_CLICK_SOUNDS,
    volume: 1,
  };
  private run = 0;
  private timer?: number;
  private voices: { end: number; stop: () => void }[] = [];
  private flashes: number[] = [];

  constructor() {
    // l'écoute qui démarre arrête le métronome seul
    player.subscribe(() => {
      const { state } = player.getSnapshot();
      if (this.snapshot.running && (state === "playing" || state === "loading")) this.stop();
    });
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getSnapshot = () => this.snapshot;
  private set(next: Partial<BeaterSnapshot>) {
    this.snapshot = { ...this.snapshot, ...next };
    for (const listener of this.listeners) listener();
  }

  /** Les réglages : le volume s'applique aussitôt, le reste au temps suivant. */
  configure(settings: BeaterSettings) {
    this.settings = settings;
    if (this.snapshot.running) clickVolume(player.audio(), settings.volume);
  }

  async start() {
    if (this.snapshot.running) return;
    const { state } = player.getSnapshot();
    if (state === "playing") player.pause();
    else if (state === "loading") player.stop();
    const run = ++this.run;
    this.set({ running: true, beat: null, lit: false, error: undefined });
    let buffer: AudioBuffer;
    let context: AudioContext;
    try {
      context = player.audio();
      await context.resume();
      buffer = await loadClick(context);
    } catch (error) {
      if (run === this.run) this.set({ running: false, error: (error as Error).message });
      return;
    }
    if (run !== this.run) return; // arrêté pendant le chargement
    clickVolume(context, this.settings.volume);
    let next = context.currentTime + LEAD_IN;
    let rank = 0;
    // programmation par tranches : chaque temps prend les réglages du moment
    const schedule = () => {
      const now = context.currentTime;
      this.voices = this.voices.filter((voice) => voice.end > now);
      while (next < now + LOOKAHEAD) {
        const { bpm, meter, grid, sounds } = this.settings;
        if (rank >= meter.beats) rank = 0;
        const beatSec = 60 / bpm;
        for (const { offset, level } of beatClicks(rank, meter, grid)) {
          const at = next + offset * beatSec;
          const sound = sounds[level] === "none" ? FALLBACK[level] : sounds[level];
          this.voices.push({ end: at + 0.1, stop: click(context, buffer, at, level, sound) });
        }
        this.flash(rank, next - now);
        rank++;
        next += beatSec;
      }
    };
    schedule();
    this.timer = window.setInterval(schedule, INTERVAL);
  }

  /** Allume l'éclat du temps `rank` dans `delay` secondes, puis l'éteint. */
  private flash(rank: number, delay: number) {
    const on = window.setTimeout(() => this.set({ beat: rank, lit: true }), Math.max(0, delay * 1000));
    const off = window.setTimeout(() => this.set({ lit: false }), Math.max(0, delay * 1000) + FLASH);
    this.flashes = [...this.flashes.slice(-8), on, off];
  }

  stop() {
    this.run++;
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
    for (const voice of this.voices) voice.stop();
    for (const flash of this.flashes) clearTimeout(flash);
    this.voices = [];
    this.flashes = [];
    if (this.snapshot.running || this.snapshot.lit) this.set({ running: false, beat: null, lit: false });
  }

  toggle() {
    if (this.snapshot.running) this.stop();
    else void this.start();
  }
}

export const beater = new Beater();
