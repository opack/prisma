<script setup lang="ts">
/**
 * Les séparations verticales d'une partie : le trait d'entrée, les temps (fins et clairs), les mesures
 * et les reprises. Une barre de mesure simple suit l'option : un trait fin sur toute la hauteur,
 * seulement dans la règle de comptage (au-dessus de la première portée), ou le trait clair d'un temps.
 */
import { computed } from "vue";
import { METRICS } from "../engrave.ts";
import type { PlacedSystem } from "../engrave.ts";
import type { BarLines } from "../../options/options.ts";
import { BAR_WIDTH, GRID_WIDTH, INK, LIGHT } from "../drawing.ts";
import BarLine from "./BarLine.vue";
import { edges, isPlainBar, rowTop } from "./system.ts";

const props = defineProps<{ placed: PlacedSystem; part: PlacedSystem["parts"][number]; barLines: BarLines }>();

const left = computed(() => edges(props.placed).left);
const bottom = computed(() => {
  const last = props.placed.staves[props.part.last];
  return last.voiceTop + last.voiceBand;
});
/** Le bas de la règle de comptage, quand elle est en tête de la partie. */
const rulerBottom = computed(() => {
  const ruler = props.placed.rulerTop + METRICS.rulerH;
  return props.part.top <= ruler ? ruler : undefined;
});
/** Le haut et le bas des lignes de chaque portée de la partie. */
const sections = computed(() => {
  const { placed, part } = props;
  return placed.sys.staves.flatMap((systemStaff, staff) =>
    staff >= part.first && staff <= part.last && systemStaff.rows.length
      ? [[rowTop(placed, staff, 0), rowTop(placed, staff, systemStaff.rows.length)]]
      : [],
  );
});

/** Un trait vertical de la partie, au milieu de sa colonne. */
type Stroke = { key: number; x: number; bottom: number; stroke: string; width: number };

/** Les temps, et les barres simples allégées par l'option ; les autres barres se dessinent entières (BarLine). */
const strokes = computed(() => {
  const { placed, barLines } = props;
  return placed.sys.columns.flatMap((column, index): Stroke[] => {
    const x = placed.xs[index] + placed.ws[index] / 2;
    const beat = { key: index, x, bottom: bottom.value, stroke: LIGHT, width: GRID_WIDTH };
    if (column.kind === "beatSep") return [beat];
    if (!isPlainBar(placed.sys, index)) return [];
    if (barLines === "full") return [{ ...beat, stroke: INK, width: BAR_WIDTH }];
    // dans la règle seulement : la barre pour compter les mesures, puis le trait clair d'un temps dessous
    if (barLines === "ruler" && rulerBottom.value !== undefined)
      return [beat, { key: -index - 1, x, bottom: rulerBottom.value, stroke: INK, width: BAR_WIDTH }];
    return [beat];
  });
});
</script>

<template>
  <g>
    <line :x1="left" :x2="left" :y1="part.top" :y2="bottom" :stroke="INK" stroke-width="0.45" />
    <line
      v-for="line in strokes"
      :key="line.key"
      :x1="line.x"
      :x2="line.x"
      :y1="part.top"
      :y2="line.bottom"
      :stroke="line.stroke"
      :stroke-width="line.width"
    />
    <template v-for="(column, index) in placed.sys.columns" :key="index">
      <BarLine
        v-if="column.kind === 'barSep' && !isPlainBar(placed.sys, index)"
        :x="placed.xs[index]"
        :width="placed.ws[index]"
        :column="column"
        :top="part.top"
        :bottom="bottom"
        :sections="sections"
        :end="index === placed.sys.columns.length - 1"
      />
    </template>
  </g>
</template>
