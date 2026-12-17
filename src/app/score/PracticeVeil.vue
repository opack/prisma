<script setup lang="ts">
/**
 * Le passage de travail sur la partition : un voile blanc sur les mesures qui n'en sont pas, qui
 * pâlit leur encre et laisse ressortir le passage, et un crochet à chacun de ses bouts. Une mesure
 * reprise dont un seul tour est dans le passage reste claire. Seulement à l'écran, quand le passage sert.
 *
 * Chaque crochet se glisse, à la souris ou au doigt, par sa languette : d'une mesure à l'autre,
 * d'un système ou d'une page à l'autre, le début calé sur un début de mesure, la fin sur une fin.
 * Le voile suit pendant le glissé ; le passage change au lâcher.
 */
import { computed, onScopeDispose } from "vue";
import { tickAt } from "./areas.ts";
import type { PlacedSystem } from "./engrave.ts";
import { barsIn, systemBand } from "./geometry.ts";
import { edges } from "./system/system.ts";
import { player } from "../playback/player.ts";
import { dragPractice } from "../playback/practice.ts";
import { usePlayer } from "../playback/state.ts";
import { practiceDraft, setPracticeBars } from "../playback/usePractice.ts";

const { systems } = defineProps<{ systems: PlacedSystem[] }>();

/** L'opacité du voile : l'encre hors du passage se lit encore, sans attirer l'œil. */
const VEIL = 0.65;
/** La largeur des becs d'un crochet, et l'épaisseur de son trait. */
const BRACKET = 1.2;
const BRACKET_WIDTH = 0.6;
/** La pastille d'un crochet, en haut. On le saisit sur toute sa hauteur, sur une largeur en pixels (quel que soit le zoom). */
const KNOB = 1.3;

const playerState = usePlayer();

// pendant un glissé, le passage tel qu'il serait au lâcher
const shown = computed(() => (practiceDraft.value ? player.practiceBeatsOf(practiceDraft.value) : playerState.value.practiceBeats));

const shapes = computed(() => {
  const lit = shown.value;
  if (!lit) return [];
  return systems.map((placed) => {
    const { xs, ws, sys } = placed;
    const { top, bottom } = systemBand(placed);
    const beatOf = (column: number) => (sys.columns[column] as { beatIndex: number }).beatIndex;
    // une mesure s'étend jusqu'au milieu de ses barres ; au bord du système, jusqu'au bord des couloirs
    const middle = (column: number) => (sys.columns[column]?.kind === "barSep" ? xs[column] + ws[column] / 2 : undefined);
    const veils: { x: number; width: number }[] = [];
    const brackets: { x: number; opening: boolean }[] = [];
    for (const bar of barsIn(placed)) {
      const first = bar[0],
        last = bar[bar.length - 1];
      const left = middle(first - 1) ?? edges(placed).left;
      const right = middle(last + 1) ?? xs[last] + ws[last];
      if (!lit.beats.has(beatOf(first))) veils.push({ x: left, width: right - left });
      if (beatOf(first) === lit.first) brackets.push({ x: left, opening: true });
      if (beatOf(last) === lit.last) brackets.push({ x: right, opening: false });
    }
    return { top: top - 1, bottom: bottom + 1, veils, brackets };
  });
});

// le crochet saisi : le début (opening) ou la fin du passage. Le glissé se suit sur la fenêtre :
// le crochet saisi disparaît de son système dès qu'il passe sur un autre. Un bouton relâché hors
// de la fenêtre n'y envoie pas de pointerup : on lâche au premier mouvement sans bouton, ou quand
// la fenêtre perd le focus
let grabbed: "start" | "end" | null = null;

function grab(opening: boolean, event: PointerEvent) {
  const practice = playerState.value.practice;
  if (!practice) return;
  event.stopPropagation();
  event.preventDefault();
  grabbed = opening ? "start" : "end";
  practiceDraft.value = practice;
  window.addEventListener("pointermove", drag);
  window.addEventListener("pointerup", drop);
  window.addEventListener("pointercancel", drop);
  window.addEventListener("blur", drop);
}
function drag(event: PointerEvent) {
  if (!grabbed || !practiceDraft.value) return;
  if (event.buttons === 0) return drop();
  const tick = tickAt(event.clientX, event.clientY);
  if (tick !== null) practiceDraft.value = dragPractice(practiceDraft.value, grabbed, player.playedBarsOf(tick));
}
function drop() {
  window.removeEventListener("pointermove", drag);
  window.removeEventListener("pointerup", drop);
  window.removeEventListener("pointercancel", drop);
  window.removeEventListener("blur", drop);
  const draft = practiceDraft.value;
  grabbed = null;
  practiceDraft.value = null;
  const practice = playerState.value.practice;
  if (draft && (draft.first !== practice?.first || draft.last !== practice?.last)) setPracticeBars(draft.first, draft.last);
}

onScopeDispose(() => grabbed && drop());

/** Un crochet, ouvert vers le passage : « [ » à son début, « ] » à sa fin. */
const bracketPath = (x: number, opening: boolean, top: number, bottom: number) => {
  const beak = opening ? BRACKET : -BRACKET;
  return `M ${x + beak} ${top} H ${x} V ${bottom} H ${x + beak}`;
};
</script>

<template>
  <g class="pointer-events-none">
    <g v-for="(shape, index) in shapes" :key="index">
      <rect
        v-for="(veil, veilIndex) in shape.veils"
        :key="veilIndex"
        :x="veil.x"
        :y="shape.top"
        :width="veil.width"
        :height="shape.bottom - shape.top"
        fill="#fff"
        :fill-opacity="VEIL"
      />
      <path
        v-for="(bracket, bracketIndex) in shape.brackets"
        :key="'b' + bracketIndex"
        :d="bracketPath(bracket.x, bracket.opening, shape.top, shape.bottom)"
        fill="none"
        class="stroke-brand"
        :stroke-width="BRACKET_WIDTH"
      />
      <!-- la languette : une pastille en haut du crochet, et la bande où on le saisit -->
      <g v-for="(bracket, bracketIndex) in shape.brackets" :key="'g' + bracketIndex">
        <circle :cx="bracket.x" :cy="shape.top" :r="KNOB" class="fill-brand" />
        <!-- un trait invisible, large de 16 px (44 px au doigt) à toute échelle, qu'on attrape -->
        <line
          :x1="bracket.x"
          :x2="bracket.x"
          :y1="shape.top - KNOB"
          :y2="shape.bottom"
          stroke="transparent"
          vector-effect="non-scaling-stroke"
          class="[stroke-width:16px] touch:[stroke-width:44px] pointer-events-auto touch-none cursor-ew-resize"
          :aria-label="bracket.opening ? 'Crochet du début du passage' : 'Crochet de la fin du passage'"
          @pointerdown="grab(bracket.opening, $event)"
          @click.stop
        />
      </g>
    </g>
  </g>
</template>
