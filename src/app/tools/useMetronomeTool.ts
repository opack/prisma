/**
 * Les réglages du métronome seul, propres à lui et gardés dans le navigateur : son tempo (lié par
 * défaut à celui de l'écoute du morceau : changer l'un change l'autre), sa mesure (temps et
 * découpage), ce qu'il bat. La mesure se prend à la partition, à la mesure du curseur ; on voit
 * quand elle en diffère. Les sons et le volume sont ceux des options du métronome.
 */
import { useStorage } from "@vueuse/core";
import { computed, watchEffect } from "vue";
import type { Ref } from "vue";
import type { Score } from "../../core/index.ts";
import { MAX_TEMPO, MIN_TEMPO } from "../options/piece.ts";
import { useSettings } from "../options/settings.ts";
import { DEFAULT_BPM } from "../playback/player.ts";
import { usePlayer } from "../playback/state.ts";
import { useExternal } from "../useExternal.ts";
import { beater } from "./beater.ts";
import { MAX_BEATS, MIN_BEATS, sameMeter, scoreMeter } from "./meter.ts";
import type { BeatGrid, Meter } from "./meter.ts";

type Saved = { linked: boolean; tempo: number; beats: number; division: number; grid: BeatGrid };
const DEFAULTS: Saved = { linked: true, tempo: DEFAULT_BPM, beats: 4, division: 2, grid: "beats" };
const GRIDS: BeatGrid[] = ["beats", "divisions", "subdivisions"];

const within = (value: number, min: number, max: number, fallback: number) =>
  Number.isInteger(value) && value >= min && value <= max ? value : fallback;

export function useMetronomeTool(score: Readonly<Ref<Score | undefined>>) {
  const settings = useSettings();
  const playerState = usePlayer();
  const saved = useStorage<Saved>("prisma:metronome", DEFAULTS, localStorage, { mergeDefaults: true });
  const state = useExternal(beater.subscribe, beater.getSnapshot);

  // le tempo : celui de l'écoute quand il y est lié (il faut un morceau), sinon le sien
  const written = computed(() => score.value?.meta.bpm ?? DEFAULT_BPM);
  const pieceTempo = computed(() => settings.piece.tempo ?? written.value);
  const canLink = computed(() => !!score.value);
  const linked = computed(() => canLink.value && saved.value.linked);
  const ownTempo = computed(() => within(saved.value.tempo, MIN_TEMPO, MAX_TEMPO, DEFAULT_BPM));
  const bpm = computed(() => (linked.value ? pieceTempo.value : ownTempo.value));
  /** Le tempo s'écarte de celui écrit dans la partition : ↺ y revient. */
  const chosen = computed(() => !!score.value && bpm.value !== written.value);
  function setTempo(picked: number) {
    if (linked.value) settings.updatePiece({ tempo: picked === written.value ? undefined : picked });
    else saved.value = { ...saved.value, tempo: picked };
  }
  /** Délier garde le tempo du moment ; lier reprend celui de l'écoute. */
  function toggleLink() {
    saved.value = linked.value ? { ...saved.value, linked: false, tempo: bpm.value } : { ...saved.value, linked: true };
  }

  const meter = computed<Meter>(() => ({
    beats: within(saved.value.beats, MIN_BEATS, MAX_BEATS, DEFAULTS.beats),
    division: saved.value.division === 3 ? 3 : 2,
  }));
  const setMeter = (next: Partial<Meter>) => (saved.value = { ...saved.value, ...next });
  const grid = computed<BeatGrid>(() => (GRIDS.includes(saved.value.grid) ? saved.value.grid : DEFAULTS.grid));
  const setGrid = (picked: BeatGrid) => (saved.value = { ...saved.value, grid: picked });

  // la mesure de la partition au curseur (ou sa première mesure complète), et si la nôtre en diffère
  const scoreBar = computed(() => (score.value ? scoreMeter(score.value, playerState.value.tick) : null));
  const differs = computed(() => !!scoreBar.value && !sameMeter(scoreBar.value, meter.value));
  const takeFromScore = () => scoreBar.value && setMeter(scoreBar.value);

  watchEffect(() =>
    beater.configure({
      bpm: bpm.value,
      meter: meter.value,
      grid: grid.value,
      sounds: settings.options.clickSounds,
      volume: settings.options.clickVolume,
    }),
  );

  return {
    state,
    toggle: () => beater.toggle(),
    bpm,
    written,
    chosen,
    setTempo,
    canLink,
    linked,
    toggleLink,
    meter,
    setMeter,
    grid,
    setGrid,
    scoreBar,
    differs,
    takeFromScore,
  };
}

export type MetronomeTool = ReturnType<typeof useMetronomeTool>;
