import animesJson from "./animes.json";
import videogamesJson from "./videogames.json";
import { CharacterEntry, CharacterRole, FranchiseEntry } from "./types";
import type { DraftItem } from "@/services/themes/types";

export * from "./types";

export const MASTER_ANIMES = animesJson as FranchiseEntry[];
export const MASTER_VIDEOGAMES = videogamesJson as FranchiseEntry[];

export const MASTER_ANIME_BY_SUBTHEME: Record<string, FranchiseEntry> =
  Object.fromEntries(MASTER_ANIMES.map((a) => [a.subThemeId, a]));

export const MASTER_VG_BY_SUBTHEME: Record<string, FranchiseEntry> =
  Object.fromEntries(MASTER_VIDEOGAMES.map((g) => [g.subThemeId, g]));

const ROLE_LABEL: Record<CharacterRole, string> = {
  main: "Protagonista",
  secondary: "Secundario",
  antagonist: "Antagonista",
  deep_cut: "Modo Friki",
};

export function filterFranchiseCharacters(
  franchise: FranchiseEntry,
  includeDeepCuts: boolean
): CharacterEntry[] {
  if (includeDeepCuts) {
    return franchise.characters;
  }
  const casual = franchise.characters.filter((c) => c.role !== "deep_cut");
  return casual.length >= 15 ? casual : franchise.characters.slice(0, 25);
}

export function franchiseToDraftItems(
  franchise: FranchiseEntry,
  includeDeepCuts = true
): DraftItem[] {
  return filterFranchiseCharacters(franchise, includeDeepCuts).map((c) => ({
    id: `cat-${c.id}`,
    name: c.name,
    imageUrl: c.imageUrl ?? null,
    franchise: franchise.title,
    subtitle: c.description,
    roleTag: ROLE_LABEL[c.role],
    tags: c.tags,
    aliases: c.aliases,
  }));
}

export function getMasterAnimeCount(
  mode: "shonen" | "all" | "classic" | "modern"
): number {
  return MASTER_ANIMES.filter((a) => {
    if (mode === "shonen") return Boolean(a.isShonen);
    if (mode === "classic") return a.era === "classic";
    if (mode === "modern") return a.era === "modern";
    return true;
  }).reduce((acc, a) => acc + a.characters.length, 0);
}

export function getMasterGameCount(mode: "all" | "classic" | "modern"): number {
  return MASTER_VIDEOGAMES.filter((g) => {
    if (mode === "classic") return g.era === "classic";
    if (mode === "modern") return g.era === "modern";
    return true;
  }).reduce((acc, g) => acc + g.characters.length, 0);
}

export function buildMegaAnimePool(
  mode: "shonen" | "all" | "classic" | "modern",
  includeDeepCuts = true
): DraftItem[] {
  const list = MASTER_ANIMES.filter((a) => {
    if (mode === "shonen") return Boolean(a.isShonen);
    if (mode === "classic") return a.era === "classic";
    if (mode === "modern") return a.era === "modern";
    return true;
  });
  return list.flatMap((a) => franchiseToDraftItems(a, includeDeepCuts));
}

export function buildMegaGamePool(
  mode: "all" | "classic" | "modern",
  includeDeepCuts = true
): DraftItem[] {
  const list = MASTER_VIDEOGAMES.filter((g) => {
    if (mode === "classic") return g.era === "classic";
    if (mode === "modern") return g.era === "modern";
    return true;
  });
  return list.flatMap((g) => franchiseToDraftItems(g, includeDeepCuts));
}
