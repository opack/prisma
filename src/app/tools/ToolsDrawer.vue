<script setup lang="ts">
/**
 * Panneau des outils : un tiroir à droite, comme celui des options (l'un chasse l'autre), par-dessus
 * l'aperçu et sans rien pousser ; un onglet par outil. Le fermer n'arrête pas ce qui tourne : le
 * bouton des outils le montre.
 */
import { useStorage } from "@vueuse/core";
import { computed, provide, ref } from "vue";
import { PORTEE } from "../options/scope.ts";
import type { Portee } from "../options/scope.ts";
import { Button } from "../ui/button";
import MetronomeTool from "./MetronomeTool.vue";
import type { MetronomeTool as Metronome } from "./useMetronomeTool.ts";

const TABS = [{ id: "metronome", label: "Métronome" }] as const;
type Tab = (typeof TABS)[number]["id"];

defineProps<{ metronome: Metronome }>();
/** sounds : aller aux options du métronome (ses sons, son volume). */
const emit = defineEmits<{ close: []; sounds: [] }>();

// les lignes des options servent ici : des réglages sans portée, propres à l'outil
provide(PORTEE, ref<Portee>("general"));
const tabChoice = useStorage<Tab>("prisma:tools-tab", "metronome");
const tab = computed(() => (TABS.some((item) => item.id === tabChoice.value) ? tabChoice.value : "metronome"));
</script>

<template>
  <aside
    id="tools"
    data-drawer
    class="print:hidden! absolute top-0 right-0 bottom-0 z-15 flex flex-col w-[min(440px,100%)] bg-panel border-l border-line shadow-[-8px_0_24px_rgba(0,0,0,0.08)]"
    aria-label="Outils"
  >
    <header class="flex items-center justify-between px-4 pt-3 pb-1">
      <h2 class="m-0 text-[1rem]">Outils</h2>
      <Button variant="ghost" size="icon" aria-label="Fermer les outils" title="Fermer (Échap)" @click="emit('close')">×</Button>
    </header>
    <nav class="flex px-2 border-b border-line" role="tablist">
      <button
        v-for="item in TABS"
        :key="item.id"
        role="tab"
        :aria-selected="tab === item.id"
        :class="[
          'flex-[0_1_auto] -mb-px px-3 py-2 whitespace-nowrap bg-transparent border-0 border-b-2 rounded-none',
          tab === item.id ? 'text-ink border-b-brand font-semibold' : 'text-dim border-b-transparent hover:border-b-dim',
        ]"
        @click="tabChoice = item.id"
      >
        {{ item.label }}
      </button>
    </nav>
    <div class="overflow-auto px-4 pt-2 pb-4" role="tabpanel" :aria-label="TABS.find((item) => item.id === tab)?.label">
      <MetronomeTool v-if="tab === 'metronome'" :metronome="metronome" @sounds="emit('sounds')" />
    </div>
  </aside>
</template>
