import { describe, expect, it } from "vitest";
import { TICKS_PER_BEAT, parsePrisma } from "../../../core/index.ts";
import { HEIGHTS, METRICS, PAGE, QR_CARD, engrave, qrCardSize } from "../engrave.ts";
import { anchorAt, arpeggioPath, barsIn, columnAt, markWidth, nearestColumn, spacedWidths, systemBand, trillPath } from "../geometry.ts";

/** Deux mesures de deux temps, le premier temps coupé en deux cases : cinq cases en tout. */
const piece = ["m1 |1  *  |2  ||1  |2  ||", "0  |1  3  |5  ||8  |-  ||", ""].join("\n");
const placed = engrave(parsePrisma(piece))[0].systems[0];
const { anchors } = placed.sys;

describe("les cases d'un système", () => {
  it("range les cases par mesure, de gauche à droite", () => {
    expect(barsIn(placed)).toEqual([anchors.slice(0, 3), anchors.slice(3)]);
  });

  it("trouve la case qui sonne à un instant : la dernière commencée", () => {
    expect(anchorAt(placed, 0)).toBe(0);
    expect(anchorAt(placed, TICKS_PER_BEAT / 2)).toBe(1);
    // entre deux débuts de case, la case commencée sonne encore
    expect(anchorAt(placed, TICKS_PER_BEAT / 2 + 1)).toBe(1);
    expect(anchorAt(placed, 4 * TICKS_PER_BEAT - 1)).toBe(4);
    expect(columnAt(placed, TICKS_PER_BEAT)).toBe(anchors[2]);
  });

  it("trouve la case sous un clic, ou la plus proche entre deux cases", () => {
    const third = anchors[2];
    expect(nearestColumn(placed, placed.xs[third] + 0.1)).toBe(third);
    expect(nearestColumn(placed, 0)).toBe(anchors[0]);
    expect(nearestColumn(placed, 1000)).toBe(anchors[anchors.length - 1]);
  });

  it("donne la hauteur du curseur, de la règle au bas de la dernière portée", () => {
    const { top, bottom } = systemBand(placed);
    expect(top).toBe(placed.y + placed.rulerTop);
    expect(bottom).toBeGreaterThan(top);
  });
});

describe("les tracés", () => {
  it("ondule une trille d'un bout à l'autre, une demi-période par courbe", () => {
    const path = trillPath(10, 13.9, 5);
    expect(path.startsWith("M 10 5")).toBe(true);
    expect(path.match(/Q/g)).toHaveLength(6);
    expect(path.endsWith(" 13.9 5")).toBe(true);
  });

  it("ondule un arpège de haut en bas, avec sa flèche quand il descend", () => {
    const up = arpeggioPath(20, 0, 2.6, false);
    expect(up.match(/Q/g)).toHaveLength(4);
    expect(up).not.toContain("L");
    const down = arpeggioPath(20, 0, 2.6, true);
    // la même vaguelette, puis la flèche : sa pointe au bas de l'arpège
    expect(down.startsWith(up + " M ")).toBe(true);
    expect(down).toContain("L 20 2.6 L");
  });
});

describe("les largeurs", () => {
  it("estime une nuance plus large qu'un texte de même longueur", () => {
    expect(markWidth("mf", "dynamic")).toBeGreaterThan(markWidth("mf", "text"));
    expect(markWidth("", "text")).toBeCloseTo(0.9);
  });

  it("coupe la barre entre deux sections : la fin de l'une, un blanc, le début de l'autre", () => {
    const plain = spacedWidths({ kind: "barSep" }, 50, 10);
    expect(plain).toEqual({ close: METRICS.barSep, open: 0, gap: [50 + METRICS.barSep, 60] });
    const repeated = spacedWidths({ kind: "barSep", endRepeat: true, startRepeat: true }, 50, 10);
    expect(repeated.close).toBe(METRICS.barSep + METRICS.repeatDots);
    expect(repeated.open).toBe(METRICS.repeatDots + METRICS.beatSep);
    expect(repeated.gap).toEqual([50 + repeated.close, 60 - repeated.open]);
  });
});

describe("le cartouche du QR code, en fin de partition", () => {
  /** Le QR code de la Gymnopédie : 133 modules de côté. */
  const DENSE = 133;
  const pages = (qrModules?: number, text = piece) => engrave(parsePrisma(text), { qrModules });

  it("suit le dernier système, centré, sans rien déplacer", () => {
    const [page] = pages(DENSE);
    expect(page.qrCard!.y).toBeGreaterThan(page.systems.at(-1)!.y);
    expect(page.qrCard!.x + page.qrCard!.w / 2).toBe(PAGE.w / 2);
    expect(page.systems.map((system) => system.y)).toEqual(pages()[0].systems.map((system) => system.y));
    expect(pages()[0].qrCard).toBeUndefined();
  });

  it("grandit avec la densité du code, pour se lire sur papier ; un code peu dense garde une taille minimale", () => {
    // la Gymnopédie, essayée sur papier : lue à partir de 6 cm
    expect(qrCardSize(DENSE).side).toBeGreaterThanOrEqual(60);
    expect(qrCardSize(DENSE).side).toBeGreaterThan(qrCardSize(101).side);
    expect(qrCardSize(25).side).toBe(QR_CARD.minSide);
  });

  it("passe sur une nouvelle page quand il ne tient plus sur la dernière, jamais rétréci", () => {
    // le morceau répété autant qu'il tient sur une seule page : la page pleine, le cartouche (plus haut qu'un système) n'y tient plus
    const repeated = (times: number) => Array(times).fill(piece).join("\n");
    let times = 1;
    while (pages(undefined, repeated(times + 1)).length === 1) times++;
    const withCard = pages(DENSE, repeated(times));
    expect(withCard).toHaveLength(2);
    expect(withCard[1].systems).toHaveLength(0);
    expect(withCard[1].qrCard!.side).toBe(qrCardSize(DENSE).side);
    expect(withCard[1].qrCard!.y + withCard[1].qrCard!.h).toBeLessThanOrEqual(PAGE.h - PAGE.marginBottom);
  });
});

describe("la largeur et la hauteur de la partition", () => {
  const engraved = (options: Parameters<typeof engrave>[1]) => engrave(parsePrisma(piece), options)[0].systems;

  it("la largeur ne règle que les cases : la hauteur des lignes et l'écart des systèmes ne bougent pas", () => {
    const narrow = engraved({ narrow: true });
    expect(narrow[0].ws[narrow[0].sys.anchors[0]]).toBeLessThan(placed.ws[placed.sys.anchors[0]]);
    expect(narrow[0].rowH).toBe(METRICS.rowH);
  });

  it("la hauteur règle les lignes de notes et l'écart des systèmes, sans toucher aux cases", () => {
    const tight = engraved({ height: "tight" });
    expect(tight[0].rowH).toBe(HEIGHTS.tight.rowH);
    expect(tight[0].ws).toEqual(placed.ws);
    expect(tight[0].height).toBeCloseTo(placed.height - (METRICS.rowH - HEIGHTS.tight.rowH));
  });
});
