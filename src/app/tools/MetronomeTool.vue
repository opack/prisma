<script setup lang="ts">
/**
 * Le métronome seul, dans le panneau des outils : le bouton qui le lance et l'arrête, les temps de
 * la mesure qui s'allument tour à tour, puis ses réglages : le tempo (lié ou non à celui de
 * l'écoute), la mesure (prise à la partition au besoin), ce qu'il bat.
 */
import { Link2, Link2Off } from "@lucide/vue";
import type { Option } from "../options/choices.ts";
import OptionChoice from "../options/OptionChoice.vue";
import OptionRow from "../options/OptionRow.vue";
import TempoControl from "../playback/TempoControl.vue";
import { Button } from "../ui/button";
import { MAX_BEATS, MIN_BEATS, describeMeter } from "./meter.ts";
import type { BeatGrid } from "./meter.ts";
import type { MetronomeTool } from "./useMetronomeTool.ts";

const { metronome } = defineProps<{ metronome: MetronomeTool }>();
/** Le lien vers les options du métronome, où se règlent ses sons et son volume. */
const emit = defineEmits<{ sounds: [] }>();

const GRIDS: Option<BeatGrid>[] = [
  { value: "beats", label: "Temps", hint: "les temps seuls, le premier de la mesure marqué" },
  { value: "divisions", label: "Temps et divisions", hint: "chaque temps et sa division, en 2 ou en 3" },
  { value: "subdivisions", label: "Temps et subdivisions", hint: "en plus, chaque division coupée en deux" },
];
const BEAT_COUNTS = Array.from({ length: MAX_BEATS - MIN_BEATS + 1 }, (_, index) => MIN_BEATS + index);
const LINK = "p-0 text-brand underline bg-transparent border-0 cursor-pointer";
const SELECT = "flex-1 min-w-0 px-1.5 py-1 bg-white border border-line rounded";
</script>

<template>
  <div class="flex items-center gap-3 py-3 border-b border-[#ecece8]">
    <Button size="lg" class="min-w-[8em]" @click="metronome.toggle()">
      {{ metronome.state.value.running ? "Arrêter" : "Démarrer" }}
    </Button>
    <!-- les temps de la mesure, le premier plus gros ; celui qui sonne s'allume -->
    <span class="flex flex-wrap items-center gap-1.5" aria-hidden="true">
      <span
        v-for="rank in metronome.meter.value.beats"
        :key="rank"
        :class="[
          'rounded-full border border-brand',
          rank === 1 && metronome.meter.value.beats > 1 ? 'size-3.5' : 'size-2.5',
          metronome.state.value.running && metronome.state.value.lit && metronome.state.value.beat === rank - 1 ? 'bg-brand' : 'bg-white',
        ]"
      />
    </span>
  </div>
  <p v-if="metronome.state.value.error" class="my-2 text-brand" role="alert">{{ metronome.state.value.error }}</p>

  <OptionRow
    label="Tempo"
    :hint="
      metronome.linked.value
        ? 'lié au tempo de l\'écoute du morceau : changer l\'un change l\'autre'
        : metronome.canLink.value
          ? 'propre au métronome'
          : 'propre au métronome : pas de morceau ouvert, rien à quoi le lier'
    "
  >
    <TempoControl
      label="Tempo du métronome"
      :bpm="metronome.bpm.value"
      :written="metronome.written.value"
      :chosen="metronome.chosen.value"
      @tempo="metronome.setTempo"
    />
    <Button
      variant="outline"
      size="icon"
      :pressed="metronome.linked.value"
      :disabled="!metronome.canLink.value"
      :title="metronome.linked.value ? 'Délier du tempo de l\'écoute' : 'Lier au tempo de l\'écoute'"
      aria-label="Lier au tempo de l'écoute"
      @click="metronome.toggleLink()"
    >
      <Link2 v-if="metronome.linked.value" />
      <Link2Off v-else />
    </Button>
  </OptionRow>

  <OptionRow label="Temps" for="metronome-beats" hint="par mesure ; avec un seul, aucun n'est marqué">
    <select
      id="metronome-beats"
      :class="SELECT"
      :value="metronome.meter.value.beats"
      @change="metronome.setMeter({ beats: Number(($event.target as HTMLSelectElement).value) })"
    >
      <option v-for="count in BEAT_COUNTS" :key="count" :value="count">{{ count }}</option>
    </select>
  </OptionRow>
  <OptionRow
    label="Division"
    for="metronome-division"
    :hint="metronome.meter.value.division === 3 ? 'chaque temps en 3 : 6/8, 12/8, shuffle' : 'chaque temps en 2'"
  >
    <select
      id="metronome-division"
      :class="SELECT"
      :value="metronome.meter.value.division"
      @change="metronome.setMeter({ division: Number(($event.target as HTMLSelectElement).value) === 3 ? 3 : 2 })"
    >
      <option :value="2">Binaire</option>
      <option :value="3">Ternaire</option>
    </select>
  </OptionRow>
  <!-- la mesure de la partition, à la mesure du curseur : on voit quand la nôtre en diffère -->
  <div v-if="metronome.scoreBar.value" class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 border-b border-[#ecece8]">
    <Button
      variant="outline"
      size="sm"
      :disabled="!metronome.differs.value"
      title="Le nombre de temps et la division de la mesure du curseur (sinon de la première mesure complète)"
      @click="metronome.takeFromScore()"
    >
      Prendre la partition
    </Button>
    <span role="status" :class="metronome.differs.value ? 'text-brand font-semibold' : 'text-dim'">
      {{ metronome.differs.value ? `La partition : ${describeMeter(metronome.scoreBar.value)}` : "Comme la partition" }}
    </span>
  </div>

  <OptionChoice
    id="metronome-grid"
    :model-value="metronome.grid.value"
    label="Battre"
    :options="GRIDS"
    @update:model-value="metronome.setGrid"
  />
  <p class="mt-3 mb-0 text-dim text-[0.9em] leading-[1.4]">
    Les sons et le volume sont ceux des options du métronome :
    <button :class="LINK" @click="emit('sounds')">Partition › Options › Métronome</button>.
  </p>
</template>
