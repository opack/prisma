/**
 * L'écoute du morceau gravé : le morceau chargé dans le lecteur (arrêté quand on regrave), et ses
 * réglages, propres au morceau : les portées muettes, l'instrument de chaque portée (celui de sa
 * partie, ou choisi), son volume, le volume de l'ensemble, et le métronome des options. Un nouveau tempo écrit dans la
 * partition reprend la main sur le tempo choisi ; de nouvelles parties effacent les portées muettes
 * ou masquées, les instruments et les volumes des portées choisis (pas celui de l'ensemble).
 */
import { computed, watch, watchEffect } from "vue";
import type { Ref } from "vue";
import type { Score } from "../../core/index.ts";
import { instrumentsOf } from "./instruments.ts";
import { spread } from "../options/piece.ts";
import type { PieceSettings } from "../options/piece.ts";
import { player } from "./player.ts";
import { useSettings } from "../options/settings.ts";

export function usePieceSound(score: Ref<Score | undefined>) {
  const settings = useSettings();
  watch(score, (loaded) => player.load(loaded), { immediate: true });

  const muted = computed(() => settings.piece.muted ?? []);
  const setMuted = (staves: number[]) => settings.updatePiece({ muted: staves.length ? staves : undefined });

  const parts = computed(() => score.value?.parts ?? []);
  // l'instrument de chaque portée dans la partition : celui de sa partie
  const fromScore = computed(() => instrumentsOf(parts.value));
  /** Les choix du morceau, par portée ; ceux de réglages anciens, faits par partie, étalés sur ses portées. */
  const chosen = computed(() => {
    const { instruments, volumes, byPart } = settings.piece;
    const counts = parts.value.map((part) => part.staves);
    return {
      instruments: byPart ? spread(byPart.instruments ?? [], counts) : (instruments ?? []),
      volumes: byPart ? spread(byPart.volumes ?? [], counts) : (volumes ?? []),
    };
  });
  /** Un choix de portée : tous ceux de la partition, retenus par portée (les choix par partie n'ont plus cours). */
  function choose(patch: Pick<PieceSettings, "instruments" | "volumes">) {
    const instruments = patch.instruments ?? fromScore.value.map((_, staff) => chosen.value.instruments[staff] ?? null);
    const volumes = patch.volumes ?? fromScore.value.map((_, staff) => chosen.value.volumes[staff] ?? 0);
    settings.updatePiece({
      instruments: instruments.some((text) => text !== null) ? instruments : undefined,
      volumes: volumes.some((volume) => volume !== 0) ? volumes : undefined,
      byPart: undefined,
    });
  }

  // l'instrument de chaque portée : choisi, sinon celui de la partition
  const instruments = computed(() => instrumentsOf(parts.value, chosen.value.instruments));
  function setInstrument(staff: number, instrument: string) {
    // l'instrument de la partition n'est pas un choix : il n'est pas retenu
    const next = instruments.value.map((current, index) => {
      const wanted = index === staff ? instrument : current;
      return wanted === fromScore.value[index] ? null : wanted;
    });
    choose({ instruments: next });
  }
  watchEffect(() => void player.setInstruments(instruments.value));

  // un volume par portée, et celui de l'ensemble qui s'y ajoute ; 0 tel quel
  const volumes = computed(() => fromScore.value.map((_, staff) => chosen.value.volumes[staff] ?? 0));
  const setVolume = (staff: number, decibels: number) =>
    choose({ volumes: volumes.value.map((volume, index) => (index === staff ? decibels : volume)) });
  const volume = computed(() => settings.piece.volume ?? 0);
  const setEnsembleVolume = (decibels: number) => settings.updatePiece({ volume: decibels || undefined });
  const gains = computed(() => volumes.value.map((decibels) => decibels + volume.value));

  // de nouvelles parties, un nouveau tempo écrit : les réglages qui n'y correspondent plus s'effacent
  const partsKey = computed(() => JSON.stringify(score.value?.parts ?? []));
  const written = computed(() => score.value?.meta.bpm);
  let seen = { pieceId: settings.pieceId, partsKey: partsKey.value, written: written.value };
  watch([() => settings.pieceId, partsKey, written], ([pieceId, key, bpm]) => {
    // une partition illisible (une erreur à corriger) ne change rien : on compare à la dernière lue
    if (!score.value && seen.pieceId === pieceId) return;
    const before = seen;
    seen = { pieceId, partsKey: key, written: bpm };
    if (before.pieceId !== pieceId) return; // un autre morceau : ses réglages viennent d'être lus
    const { piece } = settings;
    if (before.partsKey !== key && (piece.muted || piece.hidden || piece.instruments || piece.volumes || piece.byPart))
      settings.updatePiece({ muted: undefined, hidden: undefined, instruments: undefined, volumes: undefined, byPart: undefined });
    if (before.written !== bpm && piece.tempo !== undefined) settings.updatePiece({ tempo: undefined });
  });

  watchEffect(() => {
    const { options } = settings;
    player.setSound({
      metronome: options.metronome,
      muted: muted.value,
      gains: gains.value,
      clickSounds: options.clickSounds,
      clickGrid: options.clickGrid,
      countIn: options.countIn,
      clickVolume: options.clickVolume,
    });
  });

  return { muted, setMuted, fromScore, instruments, setInstrument, volumes, setVolume, volume, setEnsembleVolume };
}
