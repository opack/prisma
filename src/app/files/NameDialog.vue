<script setup lang="ts">
/**
 * Fichier › Enregistrer dans la bibliothèque, pour un morceau jamais enregistré : le nom de son
 * fichier, proposé d'après son titre ; « .prisma » s'ajoute de lui-même.
 */
import { ref } from "vue";
import FormDialog from "../ui/dialog/FormDialog.vue";
import TextField from "../ui/dialog/TextField.vue";

const { suggested, library } = defineProps<{ suggested: string; library: string }>();
const emit = defineEmits<{ save: [name: string]; close: [] }>();

const name = ref(suggested.replace(/\.prisma$/i, ""));
</script>

<template>
  <FormDialog
    title="Nommer le morceau"
    :intro="`Il s'enregistre sous ce nom dans la bibliothèque (${library}).`"
    submit="Enregistrer"
    focus-field
    @submit="name.trim() && emit('save', name)"
    @close="emit('close')"
  >
    <TextField v-model="name" label="Nom du fichier" required />
  </FormDialog>
</template>
