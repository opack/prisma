<script setup lang="ts">
/**
 * Les portées jouées : un bouton qui coupe ou rend la musique d'un clic (le métronome seul reste),
 * et sa flèche, qui ouvre la liste des parties, chacune avec son instrument et son volume, et de
 * leurs portées, chacune à entendre ou rendre muette (son haut-parleur, pour la jouer soi-même), et à
 * montrer ou masquer sur la partition (son œil). La musique rendue retrouve les portées choisies avant.
 */
import { computed, watch } from "vue";
import type { Score } from "../../core/index.ts";
import { MAX_VOLUME, MIN_VOLUME } from "../options/piece.ts";
import { INSTRUMENTS, PIANO, instrumentLabel, scoreInstrument } from "./instruments.ts";
import { staffNames } from "./staves.ts";
import { Button } from "../ui/button";
import { ButtonGroup } from "../ui/button-group";
import PopoverPanel from "../ui/popover/PopoverPanel.vue";
import { ChevronDown, Volume1, Volume2, VolumeX } from "@lucide/vue";
import PlayIcon from "./PlayIcon.vue";
import StaffToggles from "./StaffToggles.vue";

const { score, muted, hidden, instruments, volumes } = defineProps<{
  score?: Score;
  /** Les portées muettes (leurs numéros) : on les joue soi-même pendant que l'app joue les autres. */
  muted: number[];
  /** Les portées masquées sur la partition (leurs numéros), pour lire seulement les autres. */
  hidden: number[];
  /** L'instrument de chaque partie. */
  instruments: string[];
  /** Le volume de chaque partie, en décibels (0 tel quel). */
  volumes: number[];
}>();
const emit = defineEmits<{
  muted: [staves: number[]];
  hidden: [staves: number[]];
  instrument: [part: number, instrument: string];
  volume: [part: number, decibels: number];
}>();

const names = computed(() => (score ? staffNames(score.parts) : []));
// les portées de chaque partie, nommées sans le nom de la partie quand il les précède
const groups = computed(() => {
  let staffIndex = 0;
  return (score?.parts ?? []).map((part, index) => ({
    name: part.name,
    // l'instrument de la partition (écrit après le nom de la partie, ou deviné) ; un autre choix se rétablit d'un clic
    fromScore: scoreInstrument(part),
    staves: Array.from({ length: part.staves }, () => {
      const full = names.value[staffIndex];
      const label = part.staves > 1 && full.includes(" — ") ? full.split(" — ")[1] : full;
      return { staff: staffIndex++, label: part.staves > 1 ? label[0].toUpperCase() + label.slice(1) : label };
    }),
    instrument: instruments[index] ?? PIANO,
    decibels: volumes[index] ?? 0,
  }));
});
const all = computed(() => names.value.map((_, staff) => staff));
const silent = computed(() => names.value.length > 0 && muted.length >= names.value.length);
const title = computed(() =>
  !muted.length
    ? "Musique : toutes les portées jouées"
    : silent.value
      ? "Musique : coupée (le métronome seul)"
      : `Musique : ${muted.length} portée${muted.length > 1 ? "s" : ""} muette${muted.length > 1 ? "s" : ""} sur ${names.value.length}`,
);

// le dernier choix où une portée au moins jouait : la musique rendue le retrouve
let before: number[] = [];
watch(
  () => muted,
  (staves) => silent.value || (before = staves),
  { immediate: true },
);
const music = () => emit("muted", silent.value ? before : all.value);
/** La liste des portées, avec ou sans celle-ci. */
const toggled = (staves: number[], staff: number) =>
  staves.includes(staff) ? staves.filter((other) => other !== staff) : [...staves, staff].sort((first, second) => first - second);
const toggle = (staff: number) => emit("muted", toggled(muted, staff));
const toggleShown = (staff: number) => emit("hidden", toggled(hidden, staff));
/** La dernière portée montrée ne se masque pas : il reste toujours quelque chose à lire. */
// (une portée masquée que la partition n'a plus, dans des réglages anciens, ne compte pas)
const lastShown = (staff: number) =>
  !hidden.includes(staff) && hidden.filter((other) => other < names.value.length).length >= names.value.length - 1;
/** Ce que les bascules d'une portée montrent. */
const toggles = ({ staff, label }: { staff: number; label: string }) => ({
  label,
  hidden: hidden.includes(staff),
  muted: muted.includes(staff),
  lastShown: lastShown(staff),
});
/** Les numéros des portées d'une partie. */
const stavesOf = (staves: { staff: number }[]) => staves.map(({ staff }) => staff);
/**
 * Une partie basculée d'un coup : toutes ses portées rendues si toutes y étaient (masquées, muettes),
 * sinon toutes ajoutées.
 */
function switched(list: number[], staves: { staff: number }[]): number[] {
  const own = stavesOf(staves);
  return own.every((staff) => list.includes(staff))
    ? list.filter((staff) => !own.includes(staff))
    : [...new Set([...list, ...own])].sort((first, second) => first - second);
}
/** Ce que les bascules d'une partie montrent : masquée si toutes ses portées le sont, muette de même, ou « à moitié ». */
function partToggles({ name, staves }: { name?: string; staves: { staff: number }[] }) {
  const own = stavesOf(staves);
  const allMuted = own.every((staff) => muted.includes(staff));
  const allHidden = own.every((staff) => hidden.includes(staff));
  // les autres portées montrées : sans elles, la partie ne se masque pas
  const othersShown = names.value.some((_, staff) => !own.includes(staff) && !hidden.includes(staff));
  return {
    label: name || "Partie",
    hidden: allHidden,
    muted: allMuted || (own.some((staff) => muted.includes(staff)) ? ("some" as const) : false),
    lastShown: !allHidden && !othersShown,
  };
}
const decibelsText = (decibels: number) => `${decibels > 0 ? `+${decibels}` : decibels < 0 ? `−${-decibels}` : "0"} dB`;
const suffix = (name?: string) => (name ? ` : ${name}` : "");
</script>

<template>
  <ButtonGroup class="ml-[5px]">
    <Button variant="outline" size="icon" :pressed="!silent" :disabled="!names.length" :title="title" aria-label="Musique" @click="music">
      <PlayIcon path="M6 2.5 13 1v9.2a2.3 2.3 0 1 1-1.5-2.15V4.1L7.5 5v6.7A2.3 2.3 0 1 1 6 9.55z" />
    </Button>
    <PopoverPanel label="Parties et instruments" title="Parties et instruments" class="w-min min-w-[300px]">
      <template #trigger>
        <Button
          :variant="silent ? 'outline' : 'default'"
          size="icon"
          :disabled="!names.length"
          title="Portées jouées ou masquées, et instruments des parties"
          aria-label="Parties et instruments"
        >
          <ChevronDown />
        </Button>
      </template>
      <!-- une grille : l'œil, le haut-parleur, le nom, l'instrument, le volume, alignés d'une ligne à l'autre -->
      <div class="grid grid-cols-[repeat(5,auto)] items-center gap-x-1.5 gap-y-0.5">
        <!-- l'ensemble : son haut-parleur est le bouton de la musique -->
        <span />
        <Button
          variant="ghost"
          size="icon-sm"
          :title="title"
          :aria-label="silent ? 'Rendre la musique' : 'Couper toute la musique'"
          @click="music"
        >
          <VolumeX v-if="silent" />
          <Volume1 v-else-if="muted.length" />
          <Volume2 v-else />
        </Button>
        <span class="ml-1 font-semibold">Ensemble</span>
        <span class="col-span-2" />
        <template v-for="(group, index) in groups" :key="index">
          <!-- une partie d'une portée : une seule ligne ; sinon son nom, son instrument et son volume, puis ses portées -->
          <StaffToggles
            v-if="group.staves.length === 1"
            v-bind="toggles(group.staves[0])"
            @shown="toggleShown(group.staves[0].staff)"
            @heard="toggle(group.staves[0].staff)"
          />
          <StaffToggles
            v-else
            part
            v-bind="partToggles(group)"
            @shown="emit('hidden', switched(hidden, group.staves))"
            @heard="emit('muted', switched(muted, group.staves))"
          />
          <span class="inline-flex items-center gap-1">
            <select
              class="max-w-[11em] px-1 py-0.5 bg-white border border-line rounded"
              :value="group.instrument"
              :aria-label="`Instrument${suffix(group.name)}`"
              :title="
                group.instrument !== group.fromScore
                  ? `Choisi pour ce morceau ; la partition donne : ${instrumentLabel(group.fromScore)}`
                  : 'L\'instrument de la partie, à l\'écoute, tel que la partition le donne'
              "
              @change="emit('instrument', index, ($event.target as HTMLSelectElement).value)"
            >
              <option v-for="choice in INSTRUMENTS" :key="choice.id" :value="choice.id">{{ choice.label }}</option>
            </select>
            <Button
              v-if="group.instrument !== group.fromScore"
              variant="outline"
              size="sm"
              :title="`Reprendre l'instrument de la partition (${instrumentLabel(group.fromScore)})`"
              aria-label="Reprendre l'instrument de la partition"
              @click="emit('instrument', index, group.fromScore)"
            >
              ↺
            </Button>
          </span>
          <!-- le volume de la partie : un réglage fin, pour équilibrer les parties (un double-clic le remet à 0) -->
          <label
            class="inline-flex items-center gap-1 text-dim text-[12px] cursor-pointer whitespace-nowrap"
            title="Le volume de la partie à l'écoute, pour ce morceau (double-clic : tel quel)"
          >
            <input
              class="w-[72px] accent-brand"
              type="range"
              :min="MIN_VOLUME"
              :max="MAX_VOLUME"
              step="1"
              :value="group.decibels"
              :aria-label="`Volume${suffix(group.name)}`"
              @input="emit('volume', index, Number(($event.target as HTMLInputElement).value))"
              @dblclick="emit('volume', index, 0)"
            />
            <output class="min-w-[3.6em] text-right tabular-nums">{{ decibelsText(group.decibels) }}</output>
          </label>
          <template v-if="group.staves.length > 1">
            <template v-for="staff in group.staves" :key="staff.staff">
              <StaffToggles v-bind="toggles(staff)" @shown="toggleShown(staff.staff)" @heard="toggle(staff.staff)" />
              <span class="col-span-2" />
            </template>
          </template>
        </template>
      </div>
    </PopoverPanel>
  </ButtonGroup>
</template>
