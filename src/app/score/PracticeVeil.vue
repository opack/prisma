<script setup lang="ts">
/**
 * Le passage de travail sur la partition : un voile blanc sur les mesures qui n'en sont pas, qui
 * pâlit leur encre et laisse ressortir le passage, et un crochet à chacun de ses bouts. Une mesure
 * reprise dont un seul tour est dans le passage reste claire. Seulement à l'écran, quand le passage sert.
 */
import { computed } from "vue";
import type { PlacedSystem } from "./engrave.ts";
import { barsIn, systemBand } from "./geometry.ts";
import { edges } from "./system/system.ts";
import { usePlayer } from "../playback/state.ts";

const { systems } = defineProps<{ systems: PlacedSystem[] }>();

/** L'opacité du voile : l'encre hors du passage se lit encore, sans attirer l'œil. */
const VEIL = 0.65;
/** La largeur des becs d'un crochet, et l'épaisseur de son trait. */
const BRACKET = 1.2;
const BRACKET_WIDTH = 0.6;

const playerState = usePlayer();

const shapes = computed(() => {
  const lit = playerState.value.practiceBeats;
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
    </g>
  </g>
</template>
