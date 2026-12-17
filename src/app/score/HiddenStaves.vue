<script setup lang="ts">
/**
 * Les portées masquées d'un système : un œil barré dans la marge, à l'endroit où elles seraient, qui
 * le rappelle (on rouvre le morceau des jours après) et les réaffiche d'un clic. Seulement à l'écran.
 */
import { computed } from "vue";
import { EyeOff } from "@lucide/vue";
import { PAGE } from "./engrave.ts";
import type { PlacedSystem } from "./engrave.ts";
import { HIDDEN_MARK, hiddenMarks } from "./hiddenStaves.ts";
import { onPage } from "./system/system.ts";
import { useHiddenStaves } from "./useHiddenStaves.ts";
import { staffNames } from "../playback/staves.ts";
import { GREY } from "./drawing.ts";

const { systems } = defineProps<{ systems: PlacedSystem[] }>();

const hiddenStaves = useHiddenStaves();

const marks = computed(() =>
  systems.flatMap((system, index) => {
    const names = staffNames(system.sys.parts);
    return hiddenMarks(onPage(system).staves).map((mark) => ({
      key: `${index}-${mark.staves[0]}`,
      y: mark.y,
      staves: mark.staves,
      label: `Montrer sur la partition : ${mark.staves.map((staff) => names[staff]).join(", ")}`,
    }));
  }),
);
const x = PAGE.marginX - HIDDEN_MARK.margin;

function show(staves: number[]) {
  hiddenStaves.setHidden(hiddenStaves.hidden.value.filter((staff) => !staves.includes(staff)));
}
</script>

<template>
  <g
    v-for="mark in marks"
    :key="mark.key"
    role="button"
    tabindex="0"
    class="cursor-pointer"
    :aria-label="mark.label"
    @click="show(mark.staves)"
    @keydown.enter.space.prevent="show(mark.staves)"
  >
    <title>{{ mark.label }}</title>
    <!-- une cible plus grande que l'œil, pour le doigt -->
    <rect
      :x="x - 1"
      :y="mark.y - HIDDEN_MARK.size / 2 - 1"
      :width="HIDDEN_MARK.size + 2"
      :height="HIDDEN_MARK.size + 2"
      fill="transparent"
    />
    <EyeOff :x="x" :y="mark.y - HIDDEN_MARK.size / 2" :size="HIDDEN_MARK.size" :color="GREY" />
  </g>
</template>
