<script setup lang="ts">
/**
 * Le passage de travail, ouvert sur la partition par un appui long ou un clic droit sur une
 * mesure : il commence ou finit à cette mesure, prend toute sa section (s'il y a des sections), ou se retire. Le menu
 * s'ouvre à côté du doigt ; Échap ou un toucher ailleurs le ferme.
 */
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "../ui/dropdown-menu";
import type { PracticeAction } from "./usePracticeMenu.ts";

defineProps<{
  /** Où ouvrir le menu, à l'écran. */
  x: number;
  y: number;
  /** La mesure (comptée dans l'ordre où elle se joue) et sa section, pour le titre. */
  title: string;
  /** La lettre de sa section (vide sans sections). */
  section: string;
  /** Un passage est déjà posé : on peut le retirer. */
  practiced: boolean;
}>();
const emit = defineEmits<{ act: [action: PracticeAction]; close: [] }>();
</script>

<template>
  <DropdownMenu :open="true" :modal="false" @update:open="(open) => open || emit('close')">
    <!-- le point de l'appui, auquel le menu s'accroche -->
    <DropdownMenuTrigger as-child>
      <span class="fixed size-0" :style="{ left: `${x}px`, top: `${y}px` }" />
    </DropdownMenuTrigger>
    <DropdownMenuContent class="w-64" side="bottom" align="start" :side-offset="8" :align-offset="8" aria-label="Passage">
      <DropdownMenuLabel>{{ title }}</DropdownMenuLabel>
      <DropdownMenuItem class="touch:min-h-11" @select="emit('act', 'start')">Début du passage ici</DropdownMenuItem>
      <DropdownMenuItem class="touch:min-h-11" @select="emit('act', 'end')">Fin du passage ici</DropdownMenuItem>
      <DropdownMenuItem v-if="section" class="touch:min-h-11" @select="emit('act', 'section')"
        >Toute la section {{ section }}</DropdownMenuItem
      >
      <DropdownMenuItem v-if="practiced" class="touch:min-h-11" @select="emit('act', 'clear')">Retirer le passage</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
