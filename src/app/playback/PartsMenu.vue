<script setup lang="ts">
/**
 * Les portées jouées : un bouton qui coupe ou rend la musique d'un clic (le métronome seul reste),
 * et sa flèche, qui ouvre la liste : l'ensemble, avec son volume, puis les parties et leurs portées,
 * chacune à entendre ou rendre muette (son haut-parleur, pour la jouer soi-même), à montrer ou masquer
 * sur la partition (son œil), avec son instrument et son volume. Une partie de plusieurs portées n'a
 * que ses bascules, qui valent pour toutes. La musique rendue retrouve les portées choisies avant.
 */
import { computed, watch } from "vue";
import type { Score } from "../../core/index.ts";
import { MAX_VOLUME, MIN_VOLUME } from "../options/piece.ts";
import { INSTRUMENTS, PIANO, instrumentLabel } from "./instruments.ts";
import { staffNames } from "./staves.ts";
import { Button } from "../ui/button";
import { ButtonGroup } from "../ui/button-group";
import PopoverPanel from "../ui/popover/PopoverPanel.vue";
import { ChevronDown, Volume1, Volume2, VolumeX } from "@lucide/vue";
import PlayIcon from "./PlayIcon.vue";
import StaffToggles from "./StaffToggles.vue";

const { score, muted, hidden, fromScore, instruments, volumes, volume } = defineProps<{
  score?: Score;
  /** Les portées muettes (leurs numéros) : on les joue soi-même pendant que l'app joue les autres. */
  muted: number[];
  /** Les portées masquées sur la partition (leurs numéros), pour lire seulement les autres. */
  hidden: number[];
  /** L'instrument de chaque portée dans la partition : celui de sa partie. */
  fromScore: string[];
  /** L'instrument de chaque portée. */
  instruments: string[];
  /** Le volume de chaque portée, en décibels (0 tel quel). */
  volumes: number[];
  /** Le volume de l'ensemble, ajouté à celui de chaque portée. */
  volume: number;
}>();
const emit = defineEmits<{
  muted: [staves: number[]];
  hidden: [staves: number[]];
  instrument: [staff: number, instrument: string];
  volume: [staff: number, decibels: number];
  ensembleVolume: [decibels: number];
}>();

const names = computed(() => (score ? staffNames(score.parts) : []));
// les portées de chaque partie, nommées sans le nom de la partie quand il les précède
const groups = computed(() => {
  let staffIndex = 0;
  return (score?.parts ?? []).map((part) => ({
    name: part.name,
    staves: Array.from({ length: part.staves }, () => {
      const full = names.value[staffIndex];
      const label = part.staves > 1 && full.includes(" — ") ? full.split(" — ")[1] : full;
      return { staff: staffIndex++, label: part.staves > 1 ? label[0].toUpperCase() + label.slice(1) : label };
    }),
  }));
});
type Group = (typeof groups.value)[number];
type Staff = Group["staves"][number];
/**
 * Les lignes de la liste : l'ensemble, puis chaque partie ; une partie d'une portée tient sur une
 * ligne, une autre a la sienne (son nom, ses bascules) suivie de celles de ses portées.
 */
const rows = computed(() => [
  { ensemble: true as const },
  ...groups.value.flatMap((group) =>
    group.staves.length === 1 ? [{ staff: group.staves[0] }] : [{ group }, ...group.staves.map((staff) => ({ staff }))],
  ),
]);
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
const toggles = ({ staff, label }: Staff) => ({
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
function partToggles({ name, staves }: Group) {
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
/** Le volume d'une ligne : celui de l'ensemble, ou d'une portée. */
const setVolume = (row: { ensemble: true } | { staff: Staff }, decibels: number) =>
  "ensemble" in row ? emit("ensembleVolume", decibels) : emit("volume", row.staff.staff, decibels);
const decibelsText = (decibels: number) => `${decibels > 0 ? `+${decibels}` : decibels < 0 ? `−${-decibels}` : "0"} dB`;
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
        <template v-for="(row, index) in rows" :key="index">
          <template v-if="'ensemble' in row">
            <!-- l'ensemble : son haut-parleur est le bouton de la musique ; pas d'œil, on ne masque pas tout -->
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
            <span />
          </template>
          <template v-else-if="'group' in row">
            <StaffToggles
              part
              v-bind="partToggles(row.group)"
              @shown="emit('hidden', switched(hidden, row.group.staves))"
              @heard="emit('muted', switched(muted, row.group.staves))"
            />
            <span class="col-span-2" />
          </template>
          <template v-else>
            <StaffToggles v-bind="toggles(row.staff)" @shown="toggleShown(row.staff.staff)" @heard="toggle(row.staff.staff)" />
            <span class="inline-flex items-center gap-1">
              <select
                class="max-w-[11em] px-1 py-0.5 bg-white border border-line rounded"
                :value="instruments[row.staff.staff] ?? PIANO"
                :aria-label="`Instrument : ${names[row.staff.staff]}`"
                :title="
                  instruments[row.staff.staff] !== fromScore[row.staff.staff]
                    ? `Choisi pour ce morceau ; la partition donne : ${instrumentLabel(fromScore[row.staff.staff])}`
                    : 'L\'instrument de la portée, à l\'écoute, tel que la partition le donne'
                "
                @change="emit('instrument', row.staff.staff, ($event.target as HTMLSelectElement).value)"
              >
                <option v-for="choice in INSTRUMENTS" :key="choice.id" :value="choice.id">{{ choice.label }}</option>
              </select>
              <Button
                v-if="instruments[row.staff.staff] !== fromScore[row.staff.staff]"
                variant="outline"
                size="sm"
                :title="`Reprendre l'instrument de la partition (${instrumentLabel(fromScore[row.staff.staff])})`"
                aria-label="Reprendre l'instrument de la partition"
                @click="emit('instrument', row.staff.staff, fromScore[row.staff.staff])"
              >
                ↺
              </Button>
            </span>
          </template>
          <!-- le volume : un réglage fin, pour équilibrer les portées, ou toute la musique avec le métronome (un double-clic le remet à 0) -->
          <label
            v-if="!('group' in row)"
            class="inline-flex items-center gap-1 text-dim text-[12px] cursor-pointer whitespace-nowrap"
            :title="
              'ensemble' in row
                ? 'Le volume de toute la musique à l\'écoute, pour ce morceau (double-clic : tel quel)'
                : 'Le volume de la portée à l\'écoute, pour ce morceau (double-clic : tel quel)'
            "
          >
            <input
              class="w-[72px] accent-brand"
              type="range"
              :min="MIN_VOLUME"
              :max="MAX_VOLUME"
              step="1"
              :value="'ensemble' in row ? volume : volumes[row.staff.staff]"
              :aria-label="'ensemble' in row ? 'Volume : Ensemble' : `Volume : ${names[row.staff.staff]}`"
              @input="setVolume(row, Number(($event.target as HTMLInputElement).value))"
              @dblclick="setVolume(row, 0)"
            />
            <output class="min-w-[3.6em] text-right tabular-nums">{{
              decibelsText("ensemble" in row ? volume : (volumes[row.staff.staff] ?? 0))
            }}</output>
          </label>
        </template>
      </div>
    </PopoverPanel>
  </ButtonGroup>
</template>
