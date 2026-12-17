/**
 * Les zones cliquables des systèmes (SeekAreas), retrouvées depuis un point de l'écran : pour un
 * geste qui court d'un système ou d'une page à l'autre, comme le glissé d'un crochet du passage.
 */
import type { PlacedSystem } from "./engrave.ts";
import { nearestColumn } from "./geometry.ts";

/** Le système de chaque zone posée sur la page. */
export const systemAreas = new WeakMap<Element, PlacedSystem>();

/** L'instant du morceau de la case la plus proche de ce point de l'écran, dans le système le plus proche (null sans système affiché). */
export function tickAt(clientX: number, clientY: number): number | null {
  const area = areaAt(clientX, clientY) ?? nearestArea(clientX, clientY);
  const placed = area && systemAreas.get(area);
  const matrix = placed && (area as SVGGraphicsElement).getScreenCTM();
  if (!placed || !matrix) return null;
  const { x } = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  return (placed.sys.columns[nearestColumn(placed, x)] as { t: number }).t;
}

const areaAt = (clientX: number, clientY: number) =>
  document.elementsFromPoint(clientX, clientY).find((element) => systemAreas.has(element));

/** Hors des systèmes (au-dessus d'une portée, dans une marge) : la zone affichée la plus proche du point. */
function nearestArea(clientX: number, clientY: number) {
  let nearest: Element | undefined;
  let nearestDistance = Infinity;
  for (const element of document.querySelectorAll(".system-area")) {
    if (!systemAreas.has(element)) continue;
    const box = element.getBoundingClientRect();
    const distance = Math.hypot(Math.max(box.left - clientX, 0, clientX - box.right), Math.max(box.top - clientY, 0, clientY - box.bottom));
    if (distance < nearestDistance) [nearest, nearestDistance] = [element, distance];
  }
  return nearest;
}
