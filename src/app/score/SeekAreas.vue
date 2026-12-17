<script setup lang="ts">
/**
 * Zones cliquables, une par système : un clic sur une colonne y place le curseur de lecture, d'où
 * la lecture démarre ou reprend (ou repart tout de suite si elle est en cours). Un double-clic,
 * ou au doigt deux touchers rapprochés, ouvre la retouche de la case ; sur la règle, celle du temps.
 * Un appui long du doigt, ou un clic droit, ouvre le passage de travail à cette mesure.
 */
import { rowLane } from "../../core/locate.ts";
import { METRICS } from "./engrave.ts";
import type { PlacedSystem } from "./engrave.ts";
import { systemAreas } from "./areas.ts";
import { follow } from "./follow.ts";
import { nearestColumn, systemBand } from "./geometry.ts";
import { pick } from "./pick.ts";
import { player } from "../playback/player.ts";

defineProps<{ systems: PlacedSystem[] }>();

/** Deux touchers du doigt font un double toucher s'ils sont aussi proches, dans le temps (ms) et sur la page (px). */
const TAP_DELAY = 350;
const TAP_SLOP = 30;
/** Un appui du doigt aussi long (ms), sans bouger, ouvre le passage de travail. */
const HOLD_DELAY = 500;

// le dernier toucher du doigt (quand, où), et le dernier double toucher, dont le navigateur peut
// donner aussi son double-clic
const tap = { touch: false, at: 0, x: 0, y: 0, double: 0 };
// l'appui long en cours (son minuteur, où il a commencé), et jusqu'à quand le clic du doigt levé ne compte pas
const hold = { timer: 0, x: 0, y: 0, swallowUntil: 0 };

function area(placed: PlacedSystem) {
  const { top, bottom } = systemBand(placed);
  const left = placed.xs[placed.sys.anchors[0]],
    last = placed.sys.anchors[placed.sys.anchors.length - 1];
  return { x: left, y: top, width: placed.xs[last] + placed.ws[last] - left, height: bottom - top };
}

/** Le signe sous le pointeur (sur la zone `area` du système) : son instant, sa portée, son octave, le contenu de sa case. */
function placeOf(placed: PlacedSystem, event: { clientX: number; clientY: number }, area = (event as MouseEvent).currentTarget) {
  const matrix = (area as SVGRectElement).getScreenCTM();
  if (!matrix) return undefined;
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  const { sys } = placed;
  // la colonne sous le clic, ou la plus proche quand on clique entre deux
  const best = nearestColumn(placed, x);
  const tick = (sys.columns[best] as { t: number }).t;
  // la ligne sous le clic (les places des portées se comptent depuis le haut du système)
  const dy = y - placed.y;
  // sur la règle : le temps, sans portée (son double-clic retouche le temps)
  if (dy < placed.rulerTop + METRICS.rulerH) return { at: { t: tick, staff: -1 }, where: { x: event.clientX, y: event.clientY } };
  const staff = placed.staves.findIndex(
    (staffPlace, index) => dy >= staffPlace.rowsTop && dy < staffPlace.rowsTop + sys.staves[index].rows.length * placed.rowH,
  );
  const nearest =
    staff >= 0
      ? staff
      : Math.max(
          0,
          placed.staves.findIndex((staffPlace) => dy < staffPlace.bottom),
        );
  const rows = sys.staves[nearest]?.rows ?? [];
  const row = staff >= 0 ? rows[Math.floor((dy - placed.staves[staff].rowsTop) / placed.rowH)] : undefined;
  const anchor = sys.anchors.indexOf(best);
  let content = row?.cells[anchor];
  // une tenue dit quelle note elle prolonge (« -7 ») : celle de la dernière attaque de sa ligne
  if (row && content?.startsWith("-") && !/\d/.test(content)) {
    for (let previous = anchor - 1; previous >= 0; previous--) {
      const cell = row.cells[previous] ?? "";
      const name = cell.match(/^-?(\d+)/)?.[1];
      if (name) {
        content = "-" + name;
        break;
      }
      if (!cell.startsWith("-")) break;
    }
  }
  return {
    at: { t: tick, staff: rows[0]?.staff ?? nearest, octave: row && rowLane(row), content },
    where: { x: event.clientX, y: event.clientY },
  };
}

// un clic place l'écoute (et le curseur du texte) ; un double-clic ouvre la retouche de la case
function seek(placed: PlacedSystem, event: MouseEvent) {
  // le doigt levé après un appui long : ce n'est pas un toucher
  if (performance.now() < hold.swallowUntil) return void (hold.swallowUntil = 0);
  if (tap.touch) {
    const now = performance.now(),
      near = Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= TAP_SLOP;
    const twice = now - tap.at <= TAP_DELAY && near;
    Object.assign(tap, { at: twice ? 0 : now, x: event.clientX, y: event.clientY });
    if (twice) {
      tap.double = now;
      return edit(placed, event);
    }
  }
  const place = placeOf(placed, event);
  if (!place) return;
  follow.release();
  player.seek(place.at.t);
  pick.emit(place.at, place.where, "click");
}

// un appui long du doigt : le passage de travail, s'il n'a pas bougé (sinon, il fait défiler)
function press(placed: PlacedSystem, event: PointerEvent) {
  tap.touch = event.pointerType === "touch";
  window.clearTimeout(hold.timer);
  if (!tap.touch) return;
  const area = event.currentTarget as SVGRectElement;
  const point = { clientX: event.clientX, clientY: event.clientY };
  Object.assign(hold, { x: event.clientX, y: event.clientY });
  hold.timer = window.setTimeout(() => {
    hold.swallowUntil = performance.now() + TAP_DELAY * 3;
    const place = placeOf(placed, point, area);
    if (place) pick.emit(place.at, place.where, "practice");
  }, HOLD_DELAY);
}
function slide(event: PointerEvent) {
  if (Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > TAP_SLOP) window.clearTimeout(hold.timer);
}
const release = () => window.clearTimeout(hold.timer);

// un clic droit : le même choix que l'appui long (au doigt, l'appui long s'en charge, et le menu du navigateur n'apparaît pas)
function practice(placed: PlacedSystem, event: MouseEvent) {
  event.preventDefault();
  if (tap.touch) return;
  const place = placeOf(placed, event);
  if (place) pick.emit(place.at, place.where, "practice");
}

function edit(placed: PlacedSystem, event: MouseEvent) {
  if (event.type === "dblclick" && performance.now() - tap.double <= TAP_DELAY) return;
  const place = placeOf(placed, event);
  if (place) pick.emit(place.at, place.where, "edit");
}
</script>

<template>
  <g class="seek">
    <rect
      v-for="(placed, index) in systems"
      :key="index"
      v-bind="area(placed)"
      :ref="(element) => element && systemAreas.set(element as Element, placed)"
      class="system-area cursor-pointer select-none [-webkit-touch-callout:none]"
      fill="transparent"
      :data-start="placed.sys.start"
      :data-end="placed.sys.end"
      :data-top="placed.y"
      :data-bottom="placed.y + placed.height"
      @pointerdown="press(placed, $event)"
      @pointermove="slide"
      @pointerup="release"
      @pointercancel="release"
      @click="seek(placed, $event)"
      @contextmenu="practice(placed, $event)"
      @dblclick="edit(placed, $event)"
    />
  </g>
</template>
