<script setup lang="ts">
/** Un texte à saisir dans une fenêtre, sous son nom ; requis : la fenêtre ne se valide pas sans lui. */
import { FIELD, FIELD_LABEL } from "./field.ts";

defineProps<{ label: string; required?: boolean }>();
const value = defineModel<string>({ required: true });
</script>

<template>
  <label :class="FIELD_LABEL">
    {{ label }}
    <input v-model="value" :class="FIELD" type="text" :required="required" spellcheck="false" />
  </label>
</template>
