/**
 * L'écran gardé allumé tant que Prisma est à l'écran (l'API Screen Wake Lock), pour lire la partition
 * sur une tablette sans qu'elle se mette en veille. Le choix est retenu d'une visite à l'autre, sur
 * cet appareil ; le navigateur rend la main quand on quitte l'onglet, useWakeLock la reprend au retour.
 * Sans l'API (supported faux), l'option n'est pas proposée ; un refus de l'appareil la décoche.
 */
import { useStorage, useWakeLock } from "@vueuse/core";
import { watch } from "vue";

export function useKeepAwake(onError: (message: string) => void) {
  const keepAwake = useStorage("prisma:awake", false, localStorage);
  const wakeLock = useWakeLock();

  watch(
    keepAwake,
    (wanted) => {
      if (!wakeLock.isSupported.value) return;
      const done = wanted ? wakeLock.request("screen") : wakeLock.release();
      done.catch(() => {
        keepAwake.value = false;
        onError("Impossible de garder l'écran allumé : votre appareil le refuse (économie de batterie ?)");
      });
    },
    { immediate: true },
  );

  const toggle = () => (keepAwake.value = !keepAwake.value);
  return { supported: wakeLock.isSupported, keepAwake, toggle };
}
