<script setup lang="ts">
/**
 * Les deux bascules d'une portée, ou d'une partie entière, dans le panneau des parties : l'œil, pour
 * la montrer ou la masquer sur la partition, et le haut-parleur, pour l'entendre ou la rendre muette
 * (la jouer soi-même) ; une partie dont une portée seulement est muette l'est « à moitié ». Le nom
 * suit, en gras pour une partie. Trois cellules, posées dans la grille du panneau.
 */
import { Eye, EyeOff, Volume1, Volume2, VolumeX } from "@lucide/vue";
import { Button } from "../ui/button";

const {
  label,
  hidden,
  muted,
  lastShown,
  part = false,
} = defineProps<{
  label: string;
  hidden: boolean;
  /** "some" : une partie dont certaines portées seulement sont muettes. */
  muted: boolean | "some";
  /** Rien d'autre n'est montré : elle ne se masque pas, il reste toujours quelque chose à lire. */
  lastShown: boolean;
  /** Une partie entière, et non une portée. */
  part?: boolean;
}>();
const emit = defineEmits<{ shown: []; heard: [] }>();
</script>

<template>
  <Button
    variant="ghost"
    size="icon-sm"
    :disabled="lastShown"
    :title="hidden ? `Montrer sur la partition : ${label}` : `Masquer sur la partition : ${label}`"
    :aria-label="hidden ? `Montrer sur la partition : ${label}` : `Masquer sur la partition : ${label}`"
    @click="emit('shown')"
  >
    <EyeOff v-if="hidden" />
    <Eye v-else />
  </Button>
  <Button
    variant="ghost"
    size="icon-sm"
    :title="muted === true ? `Entendre : ${label}` : `Rendre muette : ${label}`"
    :aria-label="muted === true ? `Entendre : ${label}` : `Rendre muette : ${label}`"
    @click="emit('heard')"
  >
    <VolumeX v-if="muted === true" />
    <Volume1 v-else-if="muted" />
    <Volume2 v-else />
  </Button>
  <span :class="['ml-1 whitespace-nowrap', part ? 'font-semibold' : '']">{{ label }}</span>
</template>
