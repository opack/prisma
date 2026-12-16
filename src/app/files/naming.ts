/**
 * Le nom de fichier d'un morceau. Jamais enregistré, il n'en a pas : la barre dit « Sans nom », et
 * quand il en faut un (l'enregistrer, le partager), on part de son titre (`title:`).
 */
import { parseFrontmatter } from "../../core/index.ts";

/** Ce que montre la barre pour un morceau jamais enregistré. */
export const UNNAMED = "Sans nom";

/** Un nom de fichier sûr : sans dossier ni signe qu'un système refuse, en .prisma. */
export function prismaName(name: unknown) {
  const base = (typeof name === "string" ? name : "")
    .split(/[\\/]/)
    .pop()!
    .replace(/[:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return /\.prisma$/i.test(base) ? base : `${base.replace(/\.(musicxml|xml|txt)$/i, "") || "morceau"}.prisma`;
}

/** Le nom de fichier que donne le titre du morceau (« morceau.prisma » sans titre, ou un en-tête illisible). */
export function nameFromTitle(source: string) {
  try {
    return prismaName(parseFrontmatter(source.split(/\r?\n/)).meta.title);
  } catch {
    return prismaName("");
  }
}
