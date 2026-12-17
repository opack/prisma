<script setup lang="ts">
/**
 * Les deux bascules d'une portée, dans le panneau des parties : l'œil, pour la montrer ou la masquer
 * sur la partition, et le haut-parleur, pour l'entendre ou la rendre muette (la jouer soi-même).
 * Le nom de la portée suit.
 */
import { Eye, EyeOff, Volume2, VolumeX } from "@lucide/vue";
import { Button } from "../ui/button";

const { label, hidden, muted, lastShown } = defineProps<{
  label: string;
  hidden: boolean;
  muted: boolean;
  /** La dernière portée montrée : elle ne se masque pas, il reste toujours quelque chose à lire. */
  lastShown: boolean;
}>();
const emit = defineEmits<{ shown: []; heard: [] }>();
</script>

<template>
  <span class="flex items-center gap-0.5">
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
      :title="muted ? `Entendre : ${label}` : `Rendre muette : ${label}`"
      :aria-label="muted ? `Entendre : ${label}` : `Rendre muette : ${label}`"
      @click="emit('heard')"
    >
      <VolumeX v-if="muted" />
      <Volume2 v-else />
    </Button>
    <span class="ml-1 whitespace-nowrap">{{ label }}</span>
  </span>
</template>
