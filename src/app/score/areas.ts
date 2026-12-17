/**
 * Les zones cliquables des systèmes (SeekAreas), retrouvées depuis un point de l'écran : pour un
 * geste qui court d'un système ou d'une page à l'autre, comme le glissé d'un crochet du passage.
 */
import type { PlacedSystem } from "./engrave.ts";
import { nearestColumn } from "./geometry.ts";

/** Le système de chaque zone posée sur la page. */
export const systemAreas = new WeakMap<Element, PlacedSystem>();

/** L'instant du morceau de la case sous ce point de l'écran (la plus proche dans son système), ou null hors des systèmes. */
export function tickAt(clientX: number, clientY: number): number | null {
  for (const element of document.elementsFromPoint(clientX, clientY)) {
    const placed = systemAreas.get(element);
    const matrix = placed && (element as SVGGraphicsElement).getScreenCTM();
    if (!placed || !matrix) continue;
    const { x } = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
    return (placed.sys.columns[nearestColumn(placed, x)] as { t: number }).t;
  }
  return null;
}
