import { describe, expect, it } from "vitest";
import { grayTint, laneTint } from "../colors.ts";

const OFFSETS = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
const tabs = (colors: "stickers" | "stickersMixed") => OFFSETS.map((offset) => laneTint(colors, offset)!.tab);

describe("gommettes", () => {
  it("donnent une couleur à elle à chacune des neuf octaves du piano", () => {
    expect(new Set(tabs("stickers")).size).toBe(9);
    expect(new Set(tabs("stickersMixed"))).toEqual(new Set(tabs("stickers")));
  });

  it("mélangées, gardent la couleur de l'octave du do central", () => {
    expect(laneTint("stickersMixed", 0)).toEqual(laneTint("stickers", 0));
  });

  it("mélangées, ne mettent jamais le rouge à côté du vert", () => {
    const red = laneTint("stickers", 3)!.tab;
    const green = laneTint("stickers", 0)!.tab;
    const mixed = tabs("stickersMixed");
    for (let index = 1; index < mixed.length; index++) expect([mixed[index - 1], mixed[index]].sort()).not.toEqual([red, green].sort());
  });
});

describe("intensité des couloirs", () => {
  it("pâle par défaut : le fond de la palette, plus clair que l'onglet", () => {
    const tint = laneTint("stickers", 0)!;
    expect(laneTint("stickers", 0, "pale")).toEqual(tint);
    expect(tint.band).not.toBe(tint.tab);
  });

  it("vive : le couloir prend la couleur de son onglet", () => {
    const tint = laneTint("rainbow", 2, "vivid")!;
    expect(tint.band).toBe(tint.tab);
  });

  it("moyenne : à mi-chemin entre le fond pâle et l'onglet", () => {
    // gommette verte : #e0f2dd pâle, #7fc778 l'onglet
    expect(laneTint("stickers", 0, "medium")).toEqual({ band: "#b0ddab", tab: "#7fc778" });
  });

  it("sans couleurs, fonce le gris d'un couloir sur deux, de pâle à vive", () => {
    // le rouge d'un gris : plus il est bas, plus le gris est foncé
    const [pale, medium, vivid] = (["pale", "medium", "vivid"] as const).map((shade) => parseInt(grayTint(shade).band.slice(1, 3), 16));
    expect(grayTint()).toEqual(grayTint("pale"));
    expect(medium).toBeLessThan(pale);
    expect(vivid).toBeLessThan(medium);
  });

  it("ne change jamais l'onglet", () => {
    expect(new Set((["pale", "medium", "vivid"] as const).map((shade) => laneTint("muted", -1, shade)!.tab)).size).toBe(1);
  });
});
