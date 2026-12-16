import { describe, expect, it } from "vitest";
import { nameFromTitle, prismaName } from "../naming.ts";

describe("le nom de fichier d'un morceau", () => {
  it("reste un nom de fichier .prisma, sans dossier ni signe refusé", () => {
    expect(prismaName("Gymnopédie")).toBe("Gymnopédie.prisma");
    expect(prismaName("../secret/Gymnopédie.prisma")).toBe("Gymnopédie.prisma");
    expect(prismaName("Nocturne.musicxml")).toBe("Nocturne.prisma");
    expect(prismaName('Air: "doux"?')).toBe("Air doux.prisma");
    expect(prismaName("  ")).toBe("morceau.prisma");
  });

  it("jamais enregistré, se tire de son titre", () => {
    expect(nameFromTitle("---\nformat: 1\ntitle: Nocturne op. 9 n° 2\n---\n\n0 |1 ||\n")).toBe("Nocturne op. 9 n° 2.prisma");
  });

  it("sans titre, ou d'un en-tête illisible, est « morceau.prisma »", () => {
    expect(nameFromTitle("0 |1 ||\n")).toBe("morceau.prisma");
    expect(nameFromTitle("---\npas un en-tête\n---\n")).toBe("morceau.prisma");
  });
});
