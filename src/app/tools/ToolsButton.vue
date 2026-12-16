<script setup lang="ts">
/**
 * Le bouton des outils : il ouvre ou ferme leur panneau (le clic passe au bouton). Tant que le
 * métronome seul bat, panneau fermé ou non, il reste enfoncé et un point s'y allume à chaque temps :
 * on voit qu'il tourne, et où l'arrêter.
 */
import { Wrench } from "@lucide/vue";
import { Button } from "../ui/button";

const { open, running = false, lit = false } = defineProps<{ open: boolean; running?: boolean; lit?: boolean }>();
</script>

<template>
  <Button
    variant="ghost"
    size="icon"
    class="relative"
    :pressed="open || running"
    aria-controls="tools"
    :title="running ? 'Outils : le métronome bat' : 'Outils'"
    aria-label="Panneau des outils"
  >
    <Wrench />
    <span
      v-if="running"
      aria-hidden="true"
      :class="[
        'absolute top-1 right-1 size-2 rounded-full bg-primary-foreground transition-opacity duration-75',
        lit ? 'opacity-100' : 'opacity-25',
      ]"
    />
  </Button>
</template>
