import { localizeSuperheroName } from "@/lib/latamLocalization";
import { fetchResilientJson } from "../http";
import { DraftItem } from "../types";

interface AkababHero {
  id: number;
  name: string;
  biography?: {
    publisher?: string | null;
    alignment?: string | null;
  };
  images?: {
    md?: string;
    lg?: string;
    sm?: string;
  };
}

export async function fetchSuperheroesSubTheme(
  subThemeId: string
): Promise<DraftItem[]> {
  const all = await fetchResilientJson<AkababHero[]>(
    "https://akabab.github.io/superhero-api/api/all.json"
  );

  const seenNames = new Set<string>();
  const result: DraftItem[] = [];

  for (const hero of all) {
    const pub = (hero.biography?.publisher || "").toLowerCase();
    const matchesPub =
      subThemeId === "marvel"
        ? pub.includes("marvel")
        : subThemeId === "dc"
          ? pub.includes("dc comics") || pub === "dc"
          : subThemeId === "comics_indie"
            ? Boolean(pub) &&
              !pub.includes("marvel") &&
              !pub.includes("dc comics") &&
              pub !== "dc"
            : false;

    if (!matchesPub) continue;
    if (!hero.images?.md && !hero.images?.lg) continue;

    const localizedName = localizeSuperheroName(hero.name);
    const dedupeKey = localizedName.trim().toLowerCase();
    if (!dedupeKey || seenNames.has(dedupeKey)) continue;
    seenNames.add(dedupeKey);

    const alignment = hero.biography?.alignment;
    const role =
      alignment === "bad"
        ? "Villano"
        : alignment === "good"
          ? "Héroe"
          : "Antihéroe";
    const franchise =
      subThemeId === "marvel"
        ? "Marvel"
        : subThemeId === "dc"
          ? "DC Comics"
          : hero.biography?.publisher || "Cómics";

    result.push({
      id: `hero-${hero.id}`,
      name: localizedName,
      imageUrl: hero.images?.md || hero.images?.lg || hero.images?.sm || null,
      franchise,
      subtitle: role,
    });
  }

  return result;
}
