<script setup lang="ts">
/**
 * Le passage de travail : un bouton qui le met en service (sans passage, la section jouée) ou en
 * veille, et sa flèche, qui ouvre ses réglages : ses mesures, comptées comme sur la piste de lecture
 * (dans l'ordre où elles se jouent), ses bornes posées à la mesure jouée, toute la section, la
 * lecture en boucle ou une fois, et de quoi le retirer.
 */
import { computed } from "vue";
import { Button } from "../ui/button";
import { ButtonGroup } from "../ui/button-group";
import PopoverCheck from "../ui/popover/PopoverCheck.vue";
import PopoverHint from "../ui/popover/PopoverHint.vue";
import PopoverPanel from "../ui/popover/PopoverPanel.vue";
import { ChevronDown } from "@lucide/vue";
import PlayIcon from "./PlayIcon.vue";
import { practiceLabel } from "./practice.ts";
import { usePlayer } from "./state.ts";
import { clearPractice, markPracticeHere, practiceSection, setPracticeBars, setPracticeLoop, togglePractice } from "./usePractice.ts";

const { disabled } = defineProps<{ disabled: boolean }>();

/** Un nombre de mesure du panneau, et son nom. */
const NUMBER = "w-[4.5em] px-1.5 py-0.5 bg-white border border-line rounded tabular-nums";

const playerState = usePlayer();
const practice = computed(() => playerState.value.practice);
const barCount = computed(() => playerState.value.bars.length);
const active = computed(() => !!practice.value?.active);
// sans sections, « toute la section » serait tout le morceau : retirer le passage suffit
const hasSections = computed(() => playerState.value.sections.some((section) => section.label));
const title = computed(() => {
  const current = practice.value;
  if (!current) return "Passage : lire seulement la section jouée";
  const how = current.loop ? "en boucle" : "une fois";
  return current.active ? `Passage : ${practiceLabel(current)}, ${how}` : `Passage en veille (${practiceLabel(current)}) : le reprendre`;
});

/** Une borne saisie (comptée depuis 1), l'autre gardée. */
function setBound(edge: "first" | "last", event: Event) {
  const typed = Number((event.target as HTMLInputElement).value);
  if (!Number.isInteger(typed) || typed < 1 || typed > barCount.value) return;
  const { first, last } = practice.value ?? { first: 0, last: barCount.value - 1 };
  if (edge === "first") setPracticeBars(typed - 1, Math.max(typed - 1, last));
  else setPracticeBars(Math.min(first, typed - 1), typed - 1);
}
</script>

<template>
  <ButtonGroup class="ml-[5px]">
    <Button
      variant="outline"
      size="icon"
      :pressed="active"
      :disabled="disabled"
      :title="title"
      aria-label="Passage"
      @click="togglePractice"
    >
      <PlayIcon path="M2.5 2.5h3.5V4H4v8h2v1.5H2.5zM13.5 2.5H10V4h2v8h-2v1.5h3.5zM6.5 5v6l4-3z" />
    </Button>
    <PopoverPanel label="Passage" title="Passage" class="w-[300px]">
      <template #trigger>
        <Button
          :variant="active ? 'default' : 'outline'"
          size="icon"
          :disabled="disabled"
          title="Les mesures du passage, et sa lecture"
          aria-label="Réglages du passage"
        >
          <ChevronDown />
        </Button>
      </template>
      <div class="flex items-center gap-1.5 whitespace-nowrap">
        Mesures
        <input
          :class="NUMBER"
          type="number"
          min="1"
          :max="barCount"
          :value="practice ? practice.first + 1 : ''"
          placeholder="1"
          aria-label="Première mesure du passage"
          @change="setBound('first', $event)"
          @keydown.enter="setBound('first', $event)"
        />
        à
        <input
          :class="NUMBER"
          type="number"
          min="1"
          :max="barCount"
          :value="practice ? practice.last + 1 : ''"
          :placeholder="String(barCount)"
          aria-label="Dernière mesure du passage"
          @change="setBound('last', $event)"
          @keydown.enter="setBound('last', $event)"
        />
        <span class="text-dim">sur {{ barCount }}</span>
      </div>
      <div class="flex flex-wrap gap-1.5">
        <Button variant="outline" size="sm" title="Le passage commence à la mesure jouée (touche [)" @click="markPracticeHere('start')">
          Début ici
        </Button>
        <Button variant="outline" size="sm" title="Le passage finit à la mesure jouée (touche ])" @click="markPracticeHere('end')">
          Fin ici
        </Button>
        <Button v-if="hasSections" variant="outline" size="sm" title="Le passage sur toute la section jouée" @click="practiceSection"
          >Toute la section</Button
        >
      </div>
      <PopoverCheck v-if="practice" :model-value="practice.loop" @update:model-value="setPracticeLoop"> En boucle </PopoverCheck>
      <Button variant="outline" size="sm" class="justify-self-start" :disabled="!practice" @click="clearPractice">
        Retirer le passage
      </Button>
      <PopoverHint>
        Les mesures se comptent dans l'ordre où elles se jouent, reprises comprises, comme sur la piste de lecture. Les touches [ et ]
        posent le début et la fin à la mesure jouée.
      </PopoverHint>
    </PopoverPanel>
  </ButtonGroup>
</template>
