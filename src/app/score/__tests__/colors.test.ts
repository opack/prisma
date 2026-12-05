import { describe, expect, it } from "vitest";
import { laneTint } from "../colors.ts";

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
    for (let index = 1; index < mixed.length; index++)
      expect([mixed[index - 1], mixed[index]].sort()).not.toEqual([red, green].sort());
  });
});
