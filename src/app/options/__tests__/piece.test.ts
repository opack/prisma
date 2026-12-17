import { describe, expect, it } from "vitest";
import { isEmpty, parseSettings, settingsName, spread, writeSettings } from "../piece.ts";

describe("réglages d'un morceau", () => {
  it("se rangent à côté du morceau, du même nom suivi de .json", () => {
    expect(settingsName("gymnopedie.prisma")).toBe("gymnopedie.prisma.json");
  });

  it("gardent une option égale à la générale : le rendu suit la partition d'un ordinateur à l'autre", () => {
    expect(parseSettings(writeSettings({ options: { width: "normal" } }))).toEqual({ options: { width: "normal" } });
  });

  it("se relisent tels qu'écrits", () => {
    const settings = {
      tempo: 72,
      muted: [1],
      hidden: [0],
      options: { width: "narrow" as const, height: "reduced" as const, fingerings: false },
    };
    expect(parseSettings(writeSettings(settings))).toEqual(settings);
    expect(JSON.parse(writeSettings(settings))).toEqual({ format: 3, ...settings });
  });

  it("gardent les noms des notes de la partition, propres au morceau", () => {
    expect(parseSettings(writeSettings({ options: { scoreNames: "latin" } }))).toEqual({ options: { scoreNames: "latin" } });
    expect(parseSettings(JSON.stringify({ format: 2, options: { scoreNames: "keyboard" } }))).toEqual({});
  });

  it("laissent de côté ce qu'ils ne comprennent pas, et appliquent le reste", () => {
    const text = JSON.stringify({
      format: 2,
      tempo: 999,
      muted: [2, -1, "x", 2, 0],
      hidden: [1, 1, 1.5],
      options: { width: "énorme", sections: "inline", octaveStyle: "sign", metronome: true, inconnue: 1 },
    });
    // tempo hors limites, portée négative, valeur inconnue, option qui n'est pas du rendu : écartés
    expect(parseSettings(text)).toEqual({ muted: [0, 2], hidden: [1], options: { sections: "inline", octaveStyle: "sign" } });
  });

  it("gardent le volume de chaque portée, borné ; tous à 0, rien à retenir", () => {
    expect(parseSettings(writeSettings({ volumes: [3, 0, -6] }))).toEqual({ volumes: [3, 0, -6] });
    expect(parseSettings(JSON.stringify({ format: 3, volumes: [20, "x", -40, 1.5] }))).toEqual({ volumes: [6, 0, -12, 0] });
    expect(isEmpty({ volumes: [0, 0] })).toBe(true);
    expect(JSON.parse(writeSettings({ volumes: [0, 0] }))).toEqual({ format: 3 });
  });

  it("gardent le volume de l'ensemble, borné ; à 0, rien à retenir", () => {
    expect(parseSettings(writeSettings({ volume: -4 }))).toEqual({ volume: -4 });
    expect(parseSettings(JSON.stringify({ format: 3, volume: 40 }))).toEqual({ volume: 6 });
    expect(isEmpty({ volume: 0 })).toBe(true);
  });

  it("d'avant la version 3, gardent instruments et volumes par partie, pour les étaler sur les portées", () => {
    const old = JSON.stringify({ format: 2, tempo: 72, instruments: ["flute", "harpsichord"], volumes: [0, -3] });
    const settings = parseSettings(old);
    expect(settings).toEqual({ tempo: 72, byPart: { instruments: ["flute", "harpsichord"], volumes: [0, -3] } });
    // tant que la partition n'est pas lue, ils se réécrivent tels quels
    expect(JSON.parse(writeSettings(settings))).toEqual(JSON.parse(old));
    // une flûte, puis un clavecin à deux portées : chaque main reprend celui de la partie
    expect(spread(settings.byPart!.instruments!, [1, 2])).toEqual(["flute", "harpsichord", "harpsichord"]);
    expect(spread(settings.byPart!.volumes!, [1, 2])).toEqual([0, -3, -3]);
    expect(parseSettings(JSON.stringify({ format: 2, volumes: [0, 0] }))).toEqual({});
  });

  it("d'avant la 0.9.0, gardent leurs options sous leurs noms d'aujourd'hui", () => {
    const first = JSON.stringify({ format: 1, tempo: 72, options: { density: "compact", notePosition: "pitch", fingerings: false } });
    expect(parseSettings(first)).toEqual({
      tempo: 72,
      options: { width: "narrow", height: "reduced", notePosition: "ordered", fingerings: false },
    });
    expect(parseSettings(JSON.stringify({ format: 1, options: { density: "normal" } }))).toEqual({
      options: { width: "normal", height: "normal" },
    });
    // la version 2 ne lit que les noms d'aujourd'hui
    expect(parseSettings(JSON.stringify({ format: 2, options: { density: "compact", notePosition: "pitch" } }))).toEqual({});
  });

  it("refusent une autre version du format, en le disant", () => {
    expect(() => parseSettings(JSON.stringify({ format: 4 }))).toThrow(/version 4/);
    expect(() => parseSettings("pas du json")).toThrow();
  });

  it("vides, ne demandent pas de fichier", () => {
    expect(isEmpty({})).toBe(true);
    expect(isEmpty({ muted: [], options: {} })).toBe(true);
    expect(isEmpty({ tempo: 60 })).toBe(false);
  });
});
